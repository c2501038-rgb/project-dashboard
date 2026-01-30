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
- **Hosting**: AWS Amplify

## Quick Start

```bash
cd project-dashboard
npm install
npm start
```

Open http://localhost:8000

## Deployment to AWS Amplify

1. Push to GitHub
2. Go to [AWS Amplify Console](https://console.aws.amazon.com/amplify)
3. Connect your repository
4. Build settings (auto-detected):
   - Build command: `npm install && npm start`
   - Start command: `npm start`
5. Add environment variables if needed
6. Deploy!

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

## License

MIT
