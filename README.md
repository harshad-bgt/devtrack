# DevTrack — Developer Project & Issue Management Platform

DevTrack is a full-stack MERN (MongoDB, Express.js, React, Node.js) project, task, and issue management platform built for developers and small workflows. It is submitted for the **Frigga Cloud Software Developer Intern** assessment.

- **Repository**: https://github.com/harshad-bgt/devtrack

---

## Project Purpose & Objectives

Developers and small engineering teams need a lightweight, focused workspace to track projects, actionable tasks, and bug reports without complex enterprise tooling. DevTrack provides a clean, single-dashboard workflow where authenticated users can:

- Register, sign in securely, and maintain their profile and password.
- Organize projects with timelines (`startDate`, `deadline`), statuses, and priorities.
- Track tasks and bug/issue reports tied directly to owned projects.
- Filter and search items quickly across projects, statuses, priorities, and severities.
- Monitor real-time completion metrics computed directly from MongoDB.

---

## Main Features

- **Authentication & Profile Management**
  - User registration, login, and logout with JWT authentication and `bcryptjs` password hashing (`cost 12`).
  - Rate-limited authentication routes (`/api/auth/login` and `/api/auth/register`) via `express-rate-limit`.
  - Server-side JWT invalidation on logout and password change using a per-user `tokenVersion` field.
  - Persistent login session across page refreshes and automatic redirect on `401` unauthorized responses.
  - Profile page to view account details, update display name, change password, and log out.
- **Dashboard**
  - Live statistics aggregated from MongoDB (total projects, total tasks, pending tasks, in-progress tasks, completed tasks, and issue breakdown).
  - Overall task completion progress bar and recent projects/tasks overview.
- **Project Management**
  - Create, view, edit, and delete projects (deleting a project cascades cleanup to its tasks and issues).
  - Dedicated Project Details view displaying timeline, completion rate, tasks, and reported issues.
  - Search and filter projects by status (`Planning`, `Active`, `Completed`) and priority (`Low`, `Medium`, `High`).
- **Task Management**
  - Create, edit, and delete tasks linked to owned projects.
  - Quick inline status updates (`Todo`, `In Progress`, `Done`) and priority updates (`Low`, `Medium`, `High`).
  - Search and filter tasks by project, status, and priority.
- **Issue & Bug Tracking**
  - Report, edit, and delete bugs/issues linked to owned projects.
  - Track severity (`Low`, `Medium`, `High`, `Critical`) and inline status (`Open`, `In Progress`, `Resolved`).
  - Search and filter issues by project, severity, and status.
- **Responsive Design & Isolation**
  - Responsive desktop sidebar and mobile slide-over drawer built with Tailwind CSS v4 and Lucide React.
  - Strict per-user data ownership across every API endpoint.

---

## Technology Stack

**Frontend**
- React 19
- Vite 8
- Tailwind CSS v4 (`@tailwindcss/vite`)
- React Router v7
- Axios
- Lucide React

**Backend**
- Node.js
- Express 5
- MongoDB Atlas
- Mongoose 9
- JSON Web Tokens (`jsonwebtoken`)
- `bcryptjs`
- `helmet`, `cors`, `express-rate-limit`, `morgan`, `dotenv`

---

## System & Three-Tier Architecture

DevTrack separates presentation, API logic, and database persistence into three distinct tiers:

```mermaid
flowchart LR
    Browser["Browser"] --> Frontend["Frontend Tier: React 19 + Vite 8 + Tailwind CSS v4 (client/)"]
    Frontend -->|"REST JSON + Bearer JWT"| Backend["Backend Tier: Node.js + Express 5 API (server/)"]
    Backend -->|"Mongoose 9 ODM"| Database[("Database Tier: MongoDB Atlas")]
```

1. **Frontend Tier (`client/`)**: Handles UI rendering, client-side routing (`GuestRoute` / `ProtectedRoute`), form validation, Axios interceptors (`Authorization: Bearer <token>` and `401` session expiration events), and state management via `AuthContext` and page hooks.
2. **Backend Tier (`server/`)**: Separates Express app assembly ([`server/src/app.js`](server/src/app.js)) from server startup ([`server/src/server.js`](server/src/server.js)). Enforces security headers, CORS, JSON body limits (`10kb`), rate limiting, JWT `protect` middleware, input validation, per-user ownership checks, and MongoDB aggregations.
3. **Database Tier (MongoDB Atlas)**: Stores `users`, `projects`, `tasks`, and `issues` collections defined by Mongoose schemas with references and indexes.

See [Architecture Documentation](docs/ARCHITECTURE.txt) for sequence diagrams and detailed middleware flow.

---

## Project Folder Structure

```text
devtrack/
├── .gitignore
├── README.md
├── docs/
│   ├── API_DOCUMENTATION.txt
│   ├── ARCHITECTURE.txt
│   ├── ASSESSMENT_SUBMISSION.txt
│   ├── CODE0_USAGE.txt
│   ├── DATABASE_DESIGN.txt
│   ├── FINAL_CODE0_ASSESSMENT.txt
│   ├── KNOWN_LIMITATIONS.txt
│   ├── SECURITY.txt
│   ├── TESTING.txt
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

## Authentication Workflow

1. **Register / Login**: `POST /api/auth/register` hashes passwords with `bcryptjs` (`12` rounds), stores `tokenVersion: 0`, and returns a `7d` JWT (`{ userId, tokenVersion }`). `POST /api/auth/login` verifies credentials against `.select("+password")`.
2. **Persistence**: The React app stores the JWT in `localStorage` (`devtrack_token`) and calls `GET /api/auth/me` on mount to restore the authenticated session after page refresh.
3. **Verification**: [`protect`](server/src/middleware/authMiddleware.js) verifies the JWT, loads the user, and checks `(decoded.tokenVersion ?? 0) === (user.tokenVersion ?? 0)`.
4. **Logout & Password Change**: `POST /api/auth/logout` (when a valid Bearer token is sent) and `PUT /api/auth/password` increment `user.tokenVersion` in MongoDB, rejecting previously issued tokens on protected routes.

---

## Database Design & Collections

| Collection | Model | Key Fields | References & Indexes |
| --- | --- | --- | --- |
| `users` | `User` | `name`, `email`, `password` (`select: false`), `avatar`, `tokenVersion` | `email` (`unique: true`) |
| `projects` | `Project` | `name`, `description`, `startDate`, `deadline`, `status`, `priority`, `user` | `user` (`ref: "User"`, indexed) |
| `tasks` | `Task` | `title`, `description`, `project`, `status`, `priority`, `dueDate`, `user` | `project` (`ref: "Project"`, indexed), `user` (`ref: "User"`, indexed) |
| `issues` | `Issue` | `title`, `description`, `project`, `severity`, `status`, `user` | `project` (`ref: "Project"`, indexed), `user` (`ref: "User"`, indexed) |

Deleting a project cascades via `Task.deleteMany` and `Issue.deleteMany` for that project and user. Full schema tables and ER diagram are available in [Database Design](docs/DATABASE_DESIGN.txt).

---

## API Overview

All private endpoints require authenticated sessions. See [API Documentation](docs/API_DOCUMENTATION.txt) for request/response payloads and error codes.

| Resource | Endpoints | Access |
| --- | --- | --- |
| **Root / Health** | `GET /`, `GET /api/health` | Public |
| **Auth** | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout` | Public (register/login rate-limited) |
| **Profile** | `GET /api/auth/me`, `PUT /api/auth/profile`, `PUT /api/auth/password` | Private |
| **Dashboard** | `GET /api/dashboard` | Private |
| **Projects** | `GET /api/projects`, `POST /api/projects`, `GET /api/projects/:id`, `PUT /api/projects/:id`, `DELETE /api/projects/:id` | Private |
| **Tasks** | `GET /api/tasks`, `POST /api/tasks`, `GET /api/tasks/:id`, `PUT /api/tasks/:id`, `PATCH /api/tasks/:id/status`, `DELETE /api/tasks/:id` | Private |
| **Issues** | `GET /api/issues`, `POST /api/issues`, `GET /api/issues/:id`, `PUT /api/issues/:id`, `PATCH /api/issues/:id/status`, `DELETE /api/issues/:id` | Private |

---

## Installation & Setup

### Prerequisites
- [Node.js](https://nodejs.org/) **v20.19.0 or higher** (`v20.19+`, `v22.13+`, or `v24+` recommended for Vite 8, ESLint 10, and Mongoose 9)
- `npm` (included with Node.js)
- A [MongoDB Atlas](https://www.mongodb.com/atlas) cluster (with your client IP added under **Network Access → IP Access List**) or a local MongoDB instance

### 1. Clone the Repository

```bash
git clone https://github.com/harshad-bgt/devtrack.git
cd devtrack
```

### 2. Backend Setup (`server/`)

```bash
cd server
npm install
```

Create `server/.env` from [`server/.env.example`](server/.env.example) with your MongoDB connection string and a long random `JWT_SECRET`:

```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-url>/devtrack?retryWrites=true&w=majority
JWT_SECRET=replace_with_a_long_random_jwt_secret
# Optional separate URI for automated tests (defaults to MONGODB_URI with dbName=devtrack_automated_test)
# TEST_MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-url>/devtrack_test?retryWrites=true&w=majority
```

> **MongoDB Connection Notes:** Ensure your Atlas database user has read/write permissions on the target database, URL-encode special characters in database passwords, and whitelist your development IP address in MongoDB Atlas Network Access before starting the API server.

### 3. Frontend Setup (`client/`)

Open a new terminal from the repository root:

```bash
cd client
npm install
```

Optionally create `client/.env` from [`client/.env.example`](client/.env.example) (defaults to `http://localhost:5000/api` if omitted):

```env
VITE_API_URL=http://localhost:5000/api
```

---

## Running the Application Locally

Open two terminals from the repository root:

**Terminal 1 — Backend API (`http://localhost:5000`)**
```bash
cd server
npm run dev
```

**Terminal 2 — Frontend Client (`http://localhost:5173`)**
```bash
cd client
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

---

## Running Automated Tests & Checks

```bash
# Backend integration tests (runs against isolated dbName: devtrack_automated_test)
cd server
npm test

# Frontend lint and production build
cd client
npm run lint
npm run build
```

See [Testing Documentation](docs/TESTING.txt) for the full list of test cases and observed results.

---

## Screenshots

### Dashboard
![DevTrack Dashboard displaying project, task, and issue statistics](docs/screenshots/dashboard.png)
*Dashboard overview showing live MongoDB statistics, task completion progress bar, and recent projects and tasks.*

### Projects
![DevTrack Projects page with search, filters, and project cards](docs/screenshots/projects.png)
*Projects view with search, status/priority filtering, task progress bars, and open issue counts.*

### Project Details
![DevTrack Project Details view with nested tasks and issues](docs/screenshots/project-details.png)
*Project Details page showing project metadata, completion progress, inline task status updates, and reported issues.*

### Tasks
![DevTrack Tasks management table with inline status and priority controls](docs/screenshots/tasks.png)
*Tasks page with multi-criteria filters and inline status/priority dropdowns.*

### Issues
![DevTrack Issues tracking table with severity badges and status dropdowns](docs/screenshots/issues.png)
*Issues page displaying severity badges, inline resolution status controls, and filtering.*

### Profile
![DevTrack User Profile page for updating name and password](docs/screenshots/profile.png)
*Profile page showing user details, display name form, password change form, and logout action.*

---

## Security, Validation & Error Handling

- **Security**: `bcryptjs` password hashing, `jsonwebtoken` with `7d` expiry and `tokenVersion` invalidation, `express-rate-limit` on `/login` and `/register`, `helmet`, strict `cors`, `10kb` JSON payload cap, and per-user `{ _id, user }` MongoDB ownership queries. Details in [Security Documentation](docs/SECURITY.txt).
- **Validation & Error Handling**: Shared text/enum/date/ObjectId validators in [`server/src/utils/validators.js`](server/src/utils/validators.js), `escapeRegex` for search filters, `deadline >= startDate` checks, `400` responses for malformed JSON / `ValidationError` / `CastError`, and generic `500` error messages that never expose internal stack traces or database errors.

---

## Known Limitations & Future Improvements

- **Known Limitations**: Refer to [Known Limitations](docs/KNOWN_LIMITATIONS.txt) for implementation scope boundaries and improvement candidates.
- **Future Improvements**: `HttpOnly` cookie-based authentication, Redis-backed rate limiting, email password reset, pagination, and expanded frontend/backend test coverage.

See [Known Limitations](docs/KNOWN_LIMITATIONS.txt) for the complete breakdown.

---

## Assessment Submission Documentation

Prepared for the **Frigga Cloud Software Developer Intern** assessment:

- [Assessment Submission Summary](docs/ASSESSMENT_SUBMISSION.txt) — Evaluator guide, technical decisions, and demo walkthrough
- [Architecture Documentation](docs/ARCHITECTURE.txt) — System architecture and request/aggregation flows
- [API Documentation](docs/API_DOCUMENTATION.txt) — Complete REST endpoint reference
- [Database Design](docs/DATABASE_DESIGN.txt) — MongoDB schemas, relationships, indexes, and cascade rules
- [Security Documentation](docs/SECURITY.txt) — Implemented security controls and limitations
- [Testing Documentation](docs/TESTING.txt) — Automated test suite, commands, and actual results
- [Known Limitations](docs/KNOWN_LIMITATIONS.txt) — Limitations, excluded scope, and roadmap
- [Code0 Usage Documentation](docs/CODE0_USAGE.txt) — Code0 AI usage documentation and independent verification
- [Final Code Quality & Security Assessment](docs/FINAL_CODE0_ASSESSMENT.txt) — Comprehensive read-only audit report
