# DevTrack — Developer Project & Issue Management Platform

DevTrack is a full-stack MERN (MongoDB, Express.js, React, Node.js) web application built for developers and small teams to manage projects, organize tasks, track bugs/issues, and monitor progress from a clean, responsive dashboard.

---

## Features

- **Authentication & Profile Management**
  - User registration and login with JWT authentication and `bcryptjs` password hashing
  - Rate-limited authentication endpoints (`/api/auth/login`, `/api/auth/register`) via `express-rate-limit`
  - Server-side session invalidation on logout and password change via a per-user `tokenVersion` check
  - Persistent login session across page refreshes and automatic redirect on unauthorized responses
  - Profile page to update display name, change password, and log out
- **Dashboard**
  - Live statistics computed from MongoDB (total projects, total tasks, pending tasks, in-progress tasks, completed tasks, and issue breakdown)
  - Overall task completion progress bar
  - Recent projects and recent tasks overview
- **Project Management**
  - Create, view, edit, and delete projects (with cascade cleanup of associated tasks and issues)
  - Project details page displaying timeline, completion progress, tasks, and reported issues
  - Search and filter projects by status (`Planning`, `Active`, `Completed`) and priority (`Low`, `Medium`, `High`)
- **Task Management**
  - Create, edit, and delete tasks linked to owned projects
  - Quick inline status updates (`Todo`, `In Progress`, `Done`) and priority updates (`Low`, `Medium`, `High`)
  - Search and filter tasks by project, status, and priority
- **Issue & Bug Tracking**
  - Report, edit, and delete bugs/issues linked to owned projects
  - Track severity (`Low`, `Medium`, `High`, `Critical`) and inline status (`Open`, `In Progress`, `Resolved`)
  - Search and filter issues by project, severity, and status

---

## Technology Stack

**Frontend**
- React 19 + Vite 8
- Tailwind CSS v4
- React Router v7
- Axios
- Lucide React

**Backend**
- Node.js + Express.js v5
- MongoDB Atlas + Mongoose v9
- JSON Web Tokens (`jsonwebtoken`)
- `bcryptjs`
- `express-rate-limit`, `dotenv`, `cors`, `helmet`, `morgan`

---

## Project Folder Structure

```text
devtrack/
├── .gitignore
├── README.md
├── docs/
│   └── screenshots/
│       ├── dashboard.png
│       ├── issues.png
│       ├── profile.png
│       ├── project-details.png
│       ├── projects.png
│       └── tasks.png
├── client/
│   ├── .env.example
│   ├── .gitignore
│   ├── eslint.config.js
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   ├── public/
│   │   └── favicon.svg
│   └── src/
│       ├── api/
│       │   └── axios.js
│       ├── components/
│       │   ├── Badge.jsx
│       │   ├── ConfirmModal.jsx
│       │   ├── GuestRoute.jsx
│       │   ├── IssueFormModal.jsx
│       │   ├── Layout.jsx
│       │   ├── Modal.jsx
│       │   ├── ProjectFormModal.jsx
│       │   ├── ProtectedRoute.jsx
│       │   └── TaskFormModal.jsx
│       ├── context/
│       │   └── AuthContext.jsx
│       ├── pages/
│       │   ├── Dashboard.jsx
│       │   ├── Issues.jsx
│       │   ├── Login.jsx
│       │   ├── Profile.jsx
│       │   ├── ProjectDetails.jsx
│       │   ├── Projects.jsx
│       │   ├── Register.jsx
│       │   └── Tasks.jsx
│       ├── utils/
│       │   └── formatters.js
│       ├── App.jsx
│       ├── index.css
│       └── main.jsx
└── server/
    ├── .env.example
    ├── package.json
    ├── src/
    │   ├── config/
    │   │   └── db.js
    │   ├── controllers/
    │   │   ├── authController.js
    │   │   ├── dashboardController.js
    │   │   ├── issueController.js
    │   │   ├── projectController.js
    │   │   └── taskController.js
    │   ├── middleware/
    │   │   └── authMiddleware.js
    │   ├── models/
    │   │   ├── Issue.js
    │   │   ├── Project.js
    │   │   ├── Task.js
    │   │   └── User.js
    │   ├── routes/
    │   │   ├── authRoutes.js
    │   │   ├── dashboardRoutes.js
    │   │   ├── issueRoutes.js
    │   │   ├── projectRoutes.js
    │   │   └── taskRoutes.js
    │   ├── utils/
    │   │   ├── generateToken.js
    │   │   └── validators.js
    │   ├── app.js
    │   └── server.js
    └── tests/
        └── api.test.js
```

---

## Prerequisites

- [Node.js](https://nodejs.org/) **v20.19.0 or higher** (`v20.19+`, `v22.13+`, or `v24+` recommended for Vite 8, ESLint 10, and Mongoose 9)
- npm (included with Node.js)
- A [MongoDB Atlas](https://www.mongodb.com/atlas) cluster (or MongoDB connection string)

---

## Installation & Setup

### 1. Clone the Repository

```bash
git clone <your-repository-url>
cd devtrack
```

### 2. Install Backend Dependencies

```bash
cd server
npm install
```

### 3. Configure Backend Environment Variables

Create `server/.env` based on `server/.env.example`:

```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-url>/devtrack?retryWrites=true&w=majority
JWT_SECRET=replace_with_a_long_random_jwt_secret
```

### 4. Install Frontend Dependencies

```bash
cd ../client
npm install
```

### 5. Configure Frontend Environment Variables (Optional)

Create `client/.env` based on `client/.env.example` (defaults to `http://localhost:5000/api` if omitted):

```env
VITE_API_URL=http://localhost:5000/api
```

---

## Running the Application

Open two terminals from the project root:

**Terminal 1 — Start Backend (`http://localhost:5000`)**
```bash
cd server
npm run dev
```

**Terminal 2 — Start Frontend (`http://localhost:5173`)**
```bash
cd client
npm run dev
```

Then open [http://localhost:5173](http://localhost:5173) in your browser.

---

## Running Automated Tests & Checks

**Backend Integration Tests** (`server/`)
```bash
cd server
npm test
```
Tests run with Node's built-in `node --test` runner against an isolated database (`devtrack_automated_test`, or `TEST_MONGODB_URI` if set) so your primary database records are not modified.

**Frontend Lint & Production Build** (`client/`)
```bash
cd client
npm run lint
npm run build
```

---

## API Endpoint Overview

All private endpoints require an `Authorization: Bearer <token>` header.

### Health
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Server and database connection status |

### Authentication & Profile
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Register a new user and return JWT (rate limited) |
| `POST` | `/api/auth/login` | Public | Authenticate user and return JWT (rate limited) |
| `POST` | `/api/auth/logout` | Public | Increment `tokenVersion` for provided Bearer token and log out |
| `GET` | `/api/auth/me` | Private | Get currently authenticated user |
| `PUT` | `/api/auth/profile` | Private | Update logged-in user's name |
| `PUT` | `/api/auth/password` | Private | Change password, bump `tokenVersion`, and return refreshed token |

### Dashboard
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/dashboard` | Private | Get project/task/issue statistics and recent items |

### Projects
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/projects` | Private | List projects (supports `status`, `priority`, `search`) |
| `POST` | `/api/projects` | Private | Create a project |
| `GET` | `/api/projects/:id` | Private | Get project details with its tasks and issues |
| `PUT` | `/api/projects/:id` | Private | Update project details |
| `DELETE` | `/api/projects/:id` | Private | Delete project and its tasks/issues |

### Tasks
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/tasks` | Private | List tasks (supports `project`, `status`, `priority`, `search`) |
| `POST` | `/api/tasks` | Private | Create a task under an owned project |
| `GET` | `/api/tasks/:id` | Private | Get a single task |
| `PUT` | `/api/tasks/:id` | Private | Update task details |
| `PATCH` | `/api/tasks/:id/status` | Private | Update task status |
| `DELETE` | `/api/tasks/:id` | Private | Delete a task |

### Issues
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/issues` | Private | List issues (supports `project`, `severity`, `status`, `search`) |
| `POST` | `/api/issues` | Private | Report an issue under an owned project |
| `GET` | `/api/issues/:id` | Private | Get a single issue |
| `PUT` | `/api/issues/:id` | Private | Update issue details |
| `PATCH` | `/api/issues/:id/status` | Private | Update issue status |
| `DELETE` | `/api/issues/:id` | Private | Delete an issue |

---

## Screenshots

### Dashboard
![DevTrack Dashboard](docs/screenshots/dashboard.png)

### Projects
![DevTrack Projects](docs/screenshots/projects.png)

### Project Details
![DevTrack Project Details](docs/screenshots/project-details.png)

### Tasks
![DevTrack Tasks](docs/screenshots/tasks.png)

### Issues
![DevTrack Issues](docs/screenshots/issues.png)

### Profile
![DevTrack Profile](docs/screenshots/profile.png)

---

## Future Improvements

- Team collaboration with shared project invitations and member assignments
- Task comments and activity history logs
- Due date reminders and overdue task badges
- Exportable project summary reports (CSV / JSON)
