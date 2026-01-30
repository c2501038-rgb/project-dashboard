# Project Dashboard

A lightweight, opinionated project management dashboard with Kanban boards, WIP limits, and heartbeat/staleness detection.

## Features

- 🎯 **Kanban Board** - Backlog → Next → Doing → Waiting → Done
- 🚦 **WIP Limits** - Visual warnings when "Doing" column exceeds limit (default: 3)
- 💓 **Heartbeat Detection** - Projects turn amber/red based on cadence
- 📝 **Card Questions** - Every card answers: What? Blocking? Next action?
- 🔄 **Progress Logging** - Log updates to reset staleness
- 🎨 **Dark Mode UI** - Clean, minimal interface

## Tech Stack

- **Backend**: Node.js + Express
- **Database**: sql.js (SQLite in-browser)
- **Frontend**: Vanilla HTML/CSS/JS (no frameworks)

## Quick Start

```bash
cd project-dashboard
npm install
npm start
```

Open http://localhost:8000

## Deployment Options

### Option 1: Railway / Render / Fly.io (Recommended for Node.js)
These platforms handle Node.js servers easily:

1. Push to GitHub
2. Connect repo to Railway/Render
3. Build command: `npm install`
4. Start command: `npm start`
5. Done!

### Option 2: AWS EC2
1. Launch EC2 instance
2. Clone repo
3. `npm install && npm start`
4. Use PM2 for process management: `pm2 start server.js`
5. Configure security group for port 8000

### Option 3: Docker
```dockerfile
FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
EXPOSE 8000
CMD ["node", "server.js"]
```

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/projects` | List all projects |
| POST | `/api/projects` | Create project |
| GET | `/api/projects/:id/cards` | Get cards for project |
| POST | `/api/cards` | Create card |
| PATCH | `/api/cards/:id` | Update card |
| DELETE | `/api/cards/:id` | Delete card |
| POST | `/api/cards/:id/progress` | Log progress |
| GET | `/api/dashboard/stats` | Dashboard statistics |

## Project Cadence Options

- `daily` - Turns amber after 1 day, red after 2
- `weekly` - Turns amber after 7 days, red after 14
- `fortnightly` - Turns amber after 14 days, red after 21

## Security

The dashboard is protected with **Basic Authentication**. Set environment variables:

| Variable | Default | Description |
|----------|---------|-------------|
| `AUTH_USER` | `admin` | Username |
| `AUTH_PASS` | `password123` | Password |

Example:
```bash
AUTH_USER=bigboy AUTH_PASS=somethingstrong npm start
```

## License

MIT
