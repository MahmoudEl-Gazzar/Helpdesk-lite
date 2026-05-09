<<<<<<< HEAD
# HelpDesk Lite (MVP)

Node.js + Express + SQLite + HTML/CSS/JS helpdesk ticketing MVP.

## Features

- Login system (session cookie)
- RBAC: employee / agent / manager
- Create ticket (title, description, category, priority)
- Assign ticket to an agent (manager)
- Update ticket status (Open, In Progress, Resolved, Closed)
- Ticket list + details + filters (status/category)
- Dashboard (counts + workload)
- Notifications (assignment + status change)

## Prerequisites

- Node.js 18+ (or 20+)
- SQLite (local file; no server needed)

## 1) Setup database (SQLite)

No external DB is required. The app will create a SQLite database file and schema automatically on first run.

## 2) Configure environment

Copy `.env.example` to `.env` and edit values if needed:

```bash
copy .env.example .env
```

## 3) Install dependencies

```bash
cd server
npm install
```

## 4) Seed demo data (users + categories)

```bash
npm run seed
```

This creates demo users:

- Employee: `employee@company.com` / `Employee123!`
- Agent: `agent@company.com` / `Agent123!`
- Manager: `manager@company.com` / `Manager123!`

## 5) Run the server

```bash
npm run dev
```

Open:

- `http://localhost:3000/login.html`

## Notes

- This MVP uses in-memory sessions (fine for local dev). For production, use a persistent session store and HTTPS cookies.
- All client requests use `fetch(..., { credentials: 'include' })` so the session cookie is sent.

=======
# ICareer_Task
This task to learn how git &amp; github work 
>>>>>>> 7b608f8e0d5545119a0e0696d5f79981a1b5dce3
