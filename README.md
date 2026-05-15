# TaskFlow — Team Task Management App

A full-stack collaborative task management app built with React, Node.js/Express, and SQLite.

---

## Project Structure

```
taskflow/
├── backend/          # Express API
│   ├── config/       # DB setup
│   ├── middleware/   # JWT auth
│   ├── routes/       # API routes
│   └── server.js
└── frontend/         # React app
    ├── public/
    └── src/
```

---

## Local Development

### Backend

```bash
cd backend
npm install
cp .env.example .env     # Edit as needed
npm run dev              # Runs on http://localhost:5000
```

### Frontend

```bash
cd frontend
npm install
cp .env.example .env     # Set REACT_APP_API_URL=http://localhost:5000
npm start                # Runs on http://localhost:3000
```

---

## 🚀 Deploying to Railway

### Step 1 — Create a Railway account
Go to [railway.app](https://railway.app) and sign up/log in.

---

### Step 2 — Deploy the Backend

1. In the Railway dashboard, click **"New Project"**
2. Choose **"Deploy from GitHub repo"** (connect your GitHub account and push this code first), OR choose **"Empty project"** → **"Add a service"** → **"GitHub Repo"**
3. Select your repository
4. In the service settings, set **Root Directory** to `backend`
5. Railway auto-detects Node.js. Under **Settings → Build**, set:
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
6. Under **Variables**, add these environment variables:
   ```
   JWT_SECRET=your_random_secret_here_make_it_long
   PORT=5000
   NODE_ENV=production
   ```
7. Click **Deploy**. Railway gives you a URL like `https://taskflow-backend-production.up.railway.app`

> **Note on SQLite:** Railway has an ephemeral filesystem — the SQLite DB resets on redeploy. For persistent data, add a **PostgreSQL** plugin in Railway and migrate to pg. For a demo/assignment this is fine as-is.

---

### Step 3 — Deploy the Frontend

1. In the same Railway project, click **"+ New Service"** → **"GitHub Repo"**
2. Select the same repository
3. Set **Root Directory** to `frontend`
4. Under **Settings → Build**, set:
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npx serve -s build -l $PORT`
5. Under **Variables**, add:
   ```
   REACT_APP_API_URL=https://YOUR-BACKEND-URL.up.railway.app
   ```
   (Replace with the actual backend URL from Step 2)
6. Click **Deploy**

---

### Step 4 — Update CORS on Backend

Once you have the frontend URL, go back to the backend service → **Variables** → add:
```
FRONTEND_URL=https://YOUR-FRONTEND-URL.up.railway.app
```
Then redeploy the backend.

---

### Step 5 — Install `serve` for frontend static hosting

In the frontend service, under **Variables**, add:
```
NPM_CONFIG_PRODUCTION=false
```
This ensures devDependencies install so `serve` is available, or add `serve` to frontend `dependencies`:
```bash
cd frontend && npm install serve --save
```
Then use start command: `npx serve -s build -l $PORT`

---

## Features

| Feature | Admin | Member |
|---|---|---|
| Create/delete projects | ✅ | ❌ |
| Add/remove members | ✅ | ❌ |
| Create/edit/delete tasks | ✅ | ❌ |
| Update task status | ✅ | ✅ (own tasks) |
| View project & tasks | ✅ | ✅ |
| Dashboard & stats | ✅ | ✅ |

## API Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | /api/auth/signup | ❌ | Register |
| POST | /api/auth/login | ❌ | Login |
| GET | /api/auth/me | ✅ | Current user |
| GET | /api/projects | ✅ | List projects |
| POST | /api/projects | ✅ | Create project |
| GET | /api/projects/:id | ✅ | Get project |
| PUT | /api/projects/:id | ✅ Admin | Update project |
| DELETE | /api/projects/:id | ✅ Admin | Delete project |
| POST | /api/projects/:id/members | ✅ Admin | Add member |
| DELETE | /api/projects/:id/members/:uid | ✅ Admin | Remove member |
| GET | /api/tasks/project/:id | ✅ | Get tasks |
| POST | /api/tasks | ✅ Admin | Create task |
| PUT | /api/tasks/:id | ✅ | Update task |
| DELETE | /api/tasks/:id | ✅ Admin | Delete task |
| GET | /api/dashboard | ✅ | Dashboard data |
