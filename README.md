# Studyday — Study Planner

Studyday is a learning project for organizing subjects, exam dates, and study tasks. It includes a NestJS API, PostgreSQL storage, JWT sign-in, and a Next.js dashboard.

The dashboard uses a simple deadline-based suggestion and can send browser push notifications for unfinished tasks with deadlines. Push notifications can arrive while the website is closed, as long as the browser permits them and the backend is running.

## What is included

- Account registration and sign-in
- Private subjects and tasks for each signed-in user
- Subject exam dates and task deadlines
- Task completion tracking and a progress view
- A responsive dashboard with upcoming work and a basic planner insight
- Browser push notifications for task deadlines
- Input validation and JWT-protected API routes

## Requirements

- Node.js and npm
- PostgreSQL

## 1. Set up the database

Create a PostgreSQL database named `study_planner`, or use another name and update `DB_DATABASE` below.

## 2. Start the backend

Open a terminal in `backend` and install its packages:

```bash
npm install
```

Keep your existing `.env` so you do not lose your database settings. If it does not exist, copy `.env.example` to `.env`, then make sure `JWT_SECRET` is a long random value. Generate a VAPID key pair with `npx web-push generate-vapid-keys` and set `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT`; keep `.env` private because it is ignored by Git.

Start the API:

```bash
npm run start:dev
```

The API listens on `http://localhost:7001` by default. In development, TypeORM synchronizes the database tables automatically. Do not use automatic synchronization as a production migration strategy.

## 3. Start the frontend

Open another terminal in `frontend` and install its packages:

```bash
npm install
```

Copy `.env.example` to `.env.local` if the API is not at `http://localhost:7001`. The default value works with the backend defaults.

Start the dashboard:

```bash
npm run dev
```

Open `http://localhost:3000`, create an account, and sign in. The backend allows this frontend origin by default; set `FRONTEND_URL` in the backend `.env` if you use another port.

To enable push reminders, sign in, select **Enable push reminders**, and allow browser notifications. The backend checks at 9 AM in `NOTIFICATION_TIME_ZONE` and sends due tasks through the browser push service. The frontend must use HTTPS when deployed; localhost is supported for local development. The backend must be running at reminder time.

## Checks

From `backend`:

```bash
npm test -- --runInBand
npm run build
```

From `frontend`:

```bash
npm run lint
npx tsc --noEmit
npm run build -- --webpack
```

## Next steps

For reminders, enable push notifications in the dashboard. The backend checks due tasks every minute after 9 AM in the configured time zone. Local development uses `Asia/Dhaka` by default.

## Free demo deployment

1. Create a free PostgreSQL project in Neon and copy its pooled connection string into Render as `DATABASE_URL`.
2. Create a Render Blueprint from this repository. The included `render.yaml` deploys the backend from `backend/` on the Free plan. Add `FRONTEND_URL`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT` when Render prompts for them. Copy the VAPID pair from your private local `.env`; never put it in GitHub.
3. Import the GitHub repository into Vercel, set its root directory to `frontend`, and add `NEXT_PUBLIC_API_URL` using the Render service URL.
4. Replace Render's `FRONTEND_URL` with the Vercel URL, then redeploy the backend.

This free setup is for demos. Render's free backend sleeps after 15 minutes without traffic, so scheduled reminders may be delayed until it wakes. Use an always-on backend for reminders at a reliable time. Neon Free currently provides 1 GB per project and 100 compute-hours per month; check your usage and keep a database backup.
