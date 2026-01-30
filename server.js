const express = require('express');
const cors = require('cors');
const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');
const auth = require('express-basic-auth');

const app = express();
const PORT = process.env.PORT || 8001;

// Basic Auth middleware
const authMiddleware = auth({
  users: {
    [process.env.AUTH_USER || 'admin']: process.env.AUTH_PASS || 'password123'
  },
  challenge: true,
  realm: 'Project Dashboard'
});

// Apply auth to all routes except health check
app.use((req, res, next) => {
  if (req.path === '/health') return next();
  authMiddleware(req, res, next);
});

app.use(cors());
app.use(express.json());
app.use(express.static('static'));

let db;
const DB_FILE = 'dashboard.db';

const STATUSES = ['backlog', 'next', 'doing', 'waiting', 'done'];
const CADENCE_DAYS = { daily: 1, weekly: 7, fortnightly: 14 };
const WIP_LIMITS = { doing: 3 };

// Helper functions
function run(stmt, params = []) {
  db.run(stmt, params);
  saveDB();
}

function get(stmt, params = []) {
  const stmtObj = db.prepare(stmt);
  if (params.length > 0) stmtObj.bind(params);
  if (stmtObj.step()) {
    const row = stmtObj.getAsObject();
    stmtObj.free();
    return row;
  }
  stmtObj.free();
  return null;
}

function all(stmt, params = []) {
  const results = [];
  const stmtObj = db.prepare(stmt);
  stmtObj.bind(params);
  while (stmtObj.step()) {
    results.push(stmtObj.getAsObject());
  }
  stmtObj.free();
  return results;
}

function saveDB() {
  const data = db.export();
  const buffer = Buffer.from(data);
  fs.writeFileSync(DB_FILE, buffer);
}

async function initDB() {
  const SQL = await initSqlJs();
  
  // Load existing DB or create new
  if (fs.existsSync(DB_FILE)) {
    const buffer = fs.readFileSync(DB_FILE);
    db = new SQL.Database(buffer);
  } else {
    db = new SQL.Database();
  }
  
  // Create tables
  db.run(`
    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT,
      cadence TEXT NOT NULL DEFAULT 'weekly',
      last_progress_date TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);
  
  db.run(`
    CREATE TABLE IF NOT EXISTS cards (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER,
      title TEXT NOT NULL,
      what TEXT,
      blocking TEXT,
      next_action TEXT,
      status TEXT NOT NULL DEFAULT 'backlog',
      position INTEGER DEFAULT 0,
      last_progress_date TEXT,
      due_date TEXT,
      FOREIGN KEY (project_id) REFERENCES projects(id)
    )
  `);
  
  // Add due_date column if it doesn't exist (for existing databases)
  try {
    db.run('ALTER TABLE cards ADD COLUMN due_date TEXT');
  } catch (e) {
    // Column already exists
  }
  
  saveDB();
  console.log('Database initialized');
}

// API Routes

app.get('/api/projects', (req, res) => {
  const projects = all('SELECT * FROM projects ORDER BY created_at DESC');
  res.json(projects);
});

app.post('/api/projects', (req, res) => {
  const { name, description, cadence } = req.body;
  run('INSERT INTO projects (name, description, cadence) VALUES (?, ?, ?)', [name, description, cadence]);
  const project = get(`SELECT * FROM projects WHERE name = ? ORDER BY id DESC LIMIT 1`, [name]);
  res.json(project);
});

app.get('/api/projects/:id/cards', (req, res) => {
  const cards = all('SELECT * FROM cards WHERE project_id = ? ORDER BY status, position', [req.params.id]);
  res.json(cards);
});

app.post('/api/cards', (req, res) => {
  const { project_id, title, what, blocking, next_action, status, due_date } = req.body;
  
  const maxPos = get('SELECT COALESCE(MAX(position), -1) as max FROM cards WHERE status = ? AND project_id = ?', [status, project_id]);
  
  run(`
    INSERT INTO cards (project_id, title, what, blocking, next_action, status, position, due_date)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `, [project_id, title, what, blocking, next_action, status, (maxPos?.max || -1) + 1, due_date || null]);
  
  const card = get(`SELECT * FROM cards WHERE title = ? AND project_id = ? ORDER BY id DESC LIMIT 1`, [title, project_id]);
  res.json(card);
});

app.patch('/api/cards/:id', (req, res) => {
  const { title, what, blocking, next_action, status, position, due_date } = req.body;
  const updates = [];
  const values = [];
  
  if (title !== undefined) { updates.push('title = ?'); values.push(title); }
  if (what !== undefined) { updates.push('what = ?'); values.push(what); }
  if (blocking !== undefined) { updates.push('blocking = ?'); values.push(blocking); }
  if (next_action !== undefined) { updates.push('next_action = ?'); values.push(next_action); }
  if (status !== undefined) { updates.push('status = ?'); values.push(status); }
  if (position !== undefined) { updates.push('position = ?'); values.push(position); }
  if (due_date !== undefined) { updates.push('due_date = ?'); values.push(due_date); }
  
  if (updates.length === 0) return res.status(400).json({ error: 'No fields to update' });
  
  values.push(req.params.id);
  run(`UPDATE cards SET ${updates.join(', ')} WHERE id = ?`, values);
  
  const card = get('SELECT * FROM cards WHERE id = ?', [req.params.id]);
  res.json(card);
});

app.delete('/api/cards/:id', (req, res) => {
  run('DELETE FROM cards WHERE id = ?', [req.params.id]);
  res.json({ status: 'deleted' });
});

app.post('/api/cards/:id/progress', (req, res) => {
  const cardId = req.params.id;
  const now = new Date().toISOString();
  
  run('UPDATE cards SET last_progress_date = ? WHERE id = ?', [now, cardId]);
  res.json({ status: 'success' });
});

app.get('/api/dashboard/stats', (req, res) => {
  // Card counts by status
  const statusCounts = {};
  const statusRows = all('SELECT status, COUNT(*) as count FROM cards GROUP BY status');
  for (const row of statusRows) {
    statusCounts[row.status] = row.count;
  }
  
  // WIP counts per project
  const wipCounts = {};
  const wipRows = all('SELECT project_id, COUNT(*) as count FROM cards WHERE status = "doing" GROUP BY project_id');
  for (const row of wipRows) {
    wipCounts[row.project_id] = row.count;
  }
  
  // Stale projects
  const staleProjects = [];
  const projectRows = all(`
    SELECT p.id, p.name, p.cadence, MAX(c.last_progress_date) as last_progress
    FROM projects p
    LEFT JOIN cards c ON p.id = c.project_id
    GROUP BY p.id
  `);
  
  for (const row of projectRows) {
    if (row.last_progress) {
      const daysSince = Math.floor((Date.now() - new Date(row.last_progress)) / (1000 * 60 * 60 * 24));
      const threshold = CADENCE_DAYS[row.cadence] || 7;
      const amber = threshold;
      const red = threshold * 2;
      
      if (daysSince >= amber) {
        staleProjects.push({
          id: row.id,
          name: row.name,
          days_since: daysSince,
          status: daysSince >= red ? 'red' : 'amber'
        });
      }
    }
  }
  
  res.json({ status_counts: statusCounts, wip_counts: wipCounts, stale_projects: staleProjects });
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'static', 'index.html'));
});

app.get('/health', (req, res) => res.json({ status: 'ok' }));

// Start server
initDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Dashboard running at http://localhost:${PORT}`);
  });
});
