# DevTrack — Developer Project & Issue Management Platform

DevTrack is a full-stack MERN (MongoDB, Express.js, React, Node.js) project, task, and issue management platform built for developers and small engineering teams. Originally completed as part of the **Frigga Cloud Software Developer Intern** assessment, this branch hardens the application for production use with `HttpOnly` cookie JWT authentication, CSRF protection, API pagination and sorting, compound MongoDB indexes, automated backend and frontend test suites, and responsive UX improvements.

- **Repository**: https://github.com/harshad-bgt/devtrack

---

## Project Purpose & Objectives

Developers and small teams need a fast, focused workspace to track projects, actionable tasks, and bug reports without heavy enterprise tooling. DevTrack enables authenticated users to:

- Register, authenticate via `HttpOnly` cookies protected against CSRF, and manage their profile and password.
- Organize projects with timelines (`startDate`, `deadline`), statuses, and priorities.
- Track tasks and bug/issue reports strictly isolated to their own projects.
- Filter, search, sort, and paginate large collections without stale UI responses.
- Monitor real-time completion metrics aggregated directly from MongoDB.

---

## Main Features

- **Authentication, Session & Profile Management**
  - User registration, login, and logout backed by `bcryptjs` password hashing (`cost 12`) and `7d` JWTs stored in `HttpOnly` cookies (`devtrack_token`).
  - Double-submit cookie CSRF protection (`devtrack_csrf` + `X-CSRF-Token`) and `Origin` validation on mutating requests.
  - Per-user `tokenVersion` revocation on logout and password change (`PUT /api/auth/password` rotates the active cookie and invalidates earlier sessions).
  - Layered rate limiting (`authLimiter` on `/register` & `/login`, `passwordLimiter` on `/password`, and general `apiLimiter`).
  - Session persistence across browser refreshes via `GET /api/auth/me` and graceful expiration redirects to `/login`.
- **Dashboard**
  - Live MongoDB aggregations and lean field projections for total projects, task breakdowns (`Todo`, `In Progress`, `Done`), issue breakdowns (`Open`, `In Progress`, `Resolved`), overall completion progress bar, and top 5 recent projects/tasks.
- **Project Management**
  - Create, inspect (`/projects/:id`), filter, search, sort, paginate, edit, and atomically cascade-delete projects (removing linked tasks and issues cleanly via MongoDB transactions with standalone fallback).
- **Task & Issue Tracking**
  - Full CRUD, quick inline status/priority updates, multi-criteria filtering, regex-escaped text search, deterministic sorting, and pagination.
  - Clear loading, empty, success, and retryable error states across all views.
- **Responsive Design & Accessibility**
  - Desktop sidebar and mobile slide-over drawer built with Tailwind CSS v4 and Lucide React, keyboard focus-visible indicators, modal focus restoration, and non-duplicative desktop/mobile control IDs.

---

## Technology Stack

**Frontend**
- React 19
- Vite 8
- Tailwind CSS v4 (`@tailwindcss/vite`)
- React Router v7
- Axios (`withCredentials: true` + CSRF interceptor)
- Lucide React
- Vitest & React Testing Library (unit and component tests)

**Backend**
- Node.js (v20.19.0+)
- Express 5
- MongoDB Atlas & Mongoose 9
- JSON Web Tokens (`jsonwebtoken`) in `HttpOnly` cookies
- `bcryptjs`
- `helmet`, `cors`, `express-rate-limit`, `morgan`, `dotenv`
- Node.js built-in test runner (`node --test`)

---

## System & Three-Tier Architecture

DevTrack separates presentation, API logic, and database persistence into three tiers:

```mermaid
flowchart LR
    Browser["Browser"] --> Frontend["Frontend Tier: React 19 + Vite 8 + Tailwind CSS v4 (client/)"]
    Frontend -->|"REST JSON + HttpOnly Cookie + X-CSRF-Token"| Backend["Backend Tier: Node.js + Express 5 API (server/)"]
    Backend -->|"Mongoose 9 ODM"| Database[("Database Tier: MongoDB Atlas")]
```

1. **Frontend Tier (`client/`)**: Handles SPA rendering, navigation guards (`GuestRoute` / `ProtectedRoute`), decoupled resource API services ([`client/src/api/resources.js`](client/src/api/resources.js)), automatic CSRF header injection & `401` expiration events ([`client/src/api/axios.js`](client/src/api/axios.js)), `AbortController` request cancellation, pagination, and shared feedback banners.
2. **Backend Tier (`server/`)**: Separates Express factory/app assembly ([`server/src/app.js`](server/src/app.js)) from server startup ([`server/src/server.js`](server/src/server.js)). Enforces `trust proxy`, `helmet()`, strict multi-origin `cors`, `10kb` JSON limit, NoSQL operator key sanitization ([`sanitizeMiddleware.js`](server/src/middleware/sanitizeMiddleware.js)), layered rate limiting, double-submit CSRF validation ([`csrfMiddleware.js`](server/src/middleware/csrfMiddleware.js)), JWT `protect` middleware ([`authMiddleware.js`](server/src/middleware/authMiddleware.js)), pagination/date/text validators, strict `{ _id, user }` ownership scoping, and MongoDB aggregations.
3. **Database Tier (MongoDB Atlas)**: Stores `users`, `projects`, `tasks`, and `issues` documents with schema validation, `ObjectId` references, and query-matched compound indexes.

See [Architecture Documentation](docs/ARCHITECTURE.txt) for request lifecycle sequence diagrams and detailed module responsibilities.

---

## Project Directory Structure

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
│       │   ├── axios.js
│       │   └── resources.js
│       ├── components/
│       │   ├── AlertBanner.jsx
│       │   ├── Badge.jsx
│       │   ├── ConfirmModal.jsx
│       │   ├── GuestRoute.jsx
│       │   ├── IssueFormModal.jsx
│       │   ├── Layout.jsx
│       │   ├── LoadingSpinner.jsx
│       │   ├── Modal.jsx
│       │   ├── Pagination.jsx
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
│       ├── test/
│       │   ├── AuthPages.test.jsx
│       │   ├── ProtectedAndDashboard.test.jsx
│       │   ├── ResourceViews.test.jsx
│       │   └── setup.js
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
    │   │   ├── authMiddleware.js
    │   │   ├── csrfMiddleware.js
    │   │   └── sanitizeMiddleware.js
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
    │   │   ├── cookies.js
    │   │   ├── generateToken.js
    │   │   └── validators.js
    │   ├── app.js
    │   └── server.js
    └── tests/
        └── api.test.js
```

---

## Installation & Environment Configuration

### Prerequisites
- [Node.js](https://nodejs.org/) **v20.19.0 or higher** (`v20.19+`, `v22.13+`, or `v24+` recommended for Vite 8, ESLint 10, Vitest 5, and Mongoose 9)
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

Create `server/.env` from [`server/.env.example`](server/.env.example):

```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-url>/devtrack?retryWrites=true&w=majority
JWT_SECRET=replace_with_a_long_random_jwt_secret_at_least_32_chars
# Cookie and proxy settings (in production, defaults to secure=true and trust proxy=1)
COOKIE_SAME_SITE=lax
COOKIE_SECURE=false
TRUST_PROXY=0
# Optional separate URI for automated tests (defaults to MONGODB_URI with dbName=devtrack_automated_test)
# TEST_MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-url>/devtrack_test?retryWrites=true&w=majority
```

> **MongoDB & Production Secret Notes:**
> - Ensure your Atlas database user has read/write access, URL-encode special characters in database passwords, and add your client IP to MongoDB Atlas Network Access.
> - In `NODE_ENV=production`, [`server/src/server.js`](server/src/server.js) enforces a minimum `JWT_SECRET` length of `32` characters, and [`server/src/utils/cookies.js`](server/src/utils/cookies.js) enables `Secure` cookies (`SameSite=None` requires HTTPS `Secure=true` for cross-origin deployments).
> - Never commit `.env` files — root [`.gitignore`](.gitignore) excludes `.env`, `.env.*` (except `!.env.example`), `node_modules/`, `dist/`, `.vite/`, logs, and `coverage/`.

### 3. Frontend Setup (`client/`)

Open a second terminal from the repository root:

```bash
cd client
npm install
```

Optionally create `client/.env` from [`client/.env.example`](client/.env.example) (defaults to `http://localhost:5000/api` when omitted):

```env
VITE_API_URL=http://localhost:5000/api
```

---

## Running the Application Locally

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

## API Overview

Private endpoints require a valid `HttpOnly` `devtrack_token` cookie (or explicit `Authorization: Bearer <token>` header) and all state-changing cookie requests (`POST`, `PUT`, `PATCH`, `DELETE`) require a valid `devtrack_csrf` cookie paired with a matching `X-CSRF-Token` header. List endpoints support `page`, `limit`, `sortBy`, and `sortOrder` query parameters and return `{ success, count, <resource>, pagination }`.

See [API Documentation](docs/API_DOCUMENTATION.txt) for complete request/response schemas and error codes.

| Resource | Endpoints | Access |
| --- | --- | --- |
| **Root / Health** | `GET /`, `GET /api/health` | Public |
| **Auth / CSRF** | `GET /api/auth/csrf-token`, `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout` | Public (`authLimiter` on register/login; CSRF required on POST) |
| **Profile** | `GET /api/auth/me`, `PUT /api/auth/profile`, `PUT /api/auth/password` | Private (`passwordLimiter` on `/password`) |
| **Dashboard** | `GET /api/dashboard` | Private |
| **Projects** | `GET /api/projects`, `POST /api/projects`, `GET /api/projects/:id`, `PUT /api/projects/:id`, `DELETE /api/projects/:id` | Private |
| **Tasks** | `GET /api/tasks`, `POST /api/tasks`, `GET /api/tasks/:id`, `PUT /api/tasks/:id`, `PATCH /api/tasks/:id/status`, `DELETE /api/tasks/:id` | Private |
| **Issues** | `GET /api/issues`, `POST /api/issues`, `GET /api/issues/:id`, `PUT /api/issues/:id`, `PATCH /api/issues/:id/status`, `DELETE /api/issues/:id` | Private |

---

## Authentication, Security & Database Design

- **Security Architecture**: `HttpOnly` cookie JWT storage (`devtrack_token`), double-submit cookie CSRF middleware (`devtrack_csrf` + `X-CSRF-Token`) + `Origin` verification, `tokenVersion` server-side invalidation on logout and password change, `bcryptjs` (`cost 12`), Express 5-safe NoSQL operator key sanitization (`rejectMongoOperators`), `helmet`, multi-origin `cors`, `10kb` JSON limit, `authLimiter`/`passwordLimiter`/`apiLimiter`, and strict `{ _id, user }` ownership scoping. Full details in [Security Documentation](docs/SECURITY.txt).
- **Database Design**: Four MongoDB collections (`users`, `projects`, `tasks`, `issues`) with query-matched compound indexes (`user`-prefixed `ESR` indexes on statuses, priorities, severities, projects, and `createdAt`), strict calendar-date validation (`YYYY-MM-DD` rollover rejection), and transactional cascade deletion (`session.withTransaction` with standalone MongoDB fallback). Full schema tables and ER diagram in [Database Design](docs/DATABASE_DESIGN.txt).

---

## Testing & Verification Commands

```bash
# Backend integration tests (runs against guarded *_test database: devtrack_automated_test)
cd server
npm test

# Frontend unit & component tests (Vitest + React Testing Library)
cd client
npm test

# Frontend lint and production build
cd client
npm run lint
npm run build

# Production dependency vulnerability checks
cd server && npm audit --omit=dev
cd client && npm audit --omit=dev
```

See [Testing Documentation](docs/TESTING.txt) for the full list of `14` backend integration tests, `10` frontend tests, safety guards against production database cleanup, and live browser QA verification results.

---

## Screenshots

### Dashboard
![DevTrack Dashboard displaying project, task, and issue statistics](docs/screenshots/dashboard.png)
*Dashboard overview showing live MongoDB statistics, task completion progress bar, and recent projects and tasks.*

### Projects
![DevTrack Projects page with search, filters, and project cards](docs/screenshots/projects.png)
*Projects view with search, status/priority filtering, sorting, task progress bars, and open issue counts.*

### Project Details
![DevTrack Project Details view with nested tasks and issues](docs/screenshots/project-details.png)
*Project Details page showing project metadata, completion progress, inline task status updates, and reported issues.*

### Tasks
![DevTrack Tasks management table with inline status and priority controls](docs/screenshots/tasks.png)
*Tasks page with multi-criteria filters, sorting, and inline status/priority dropdowns.*

### Issues
![DevTrack Issues tracking table with severity badges and status dropdowns](docs/screenshots/issues.png)
*Issues page displaying severity badges, inline resolution status controls, and filtering.*

### Profile
![DevTrack User Profile page for updating name and password](docs/screenshots/profile.png)
*Profile page showing user details, display name form, password change form, and logout action.*

---

## Known Limitations & Future Improvements

- **Known Limitations**: Account-wide `tokenVersion` invalidation logs out all devices simultaneously; rate limiters use the default in-memory store (single-process unless backed by Redis); `GET /api/projects/:id` returns project tasks/issues without nested pagination; password reset/email verification is out of scope.
- **Future Improvements**: Shared Redis rate-limit store for horizontal scaling, per-session/device refresh token tracking, transactional email verification/password recovery, and automated Playwright E2E regression runs in CI.

See [Known Limitations](docs/KNOWN_LIMITATIONS.txt) for details.

---

## Documentation Index

- [Architecture Documentation](docs/ARCHITECTURE.txt) — Three-tier design, cookie/CSRF lifecycle, middleware pipeline, and aggregations
- [API Documentation](docs/API_DOCUMENTATION.txt) — Complete REST endpoint, pagination, and error reference
- [Database Design](docs/DATABASE_DESIGN.txt) — MongoDB schemas, compound indexes, validation, and cascade rules
- [Security Documentation](docs/SECURITY.txt) — Implemented security controls and remaining considerations
- [Testing Documentation](docs/TESTING.txt) — Backend & frontend test suites, DB safety guards, and observed results
- [Known Limitations](docs/KNOWN_LIMITATIONS.txt) — Current limitations, excluded scope, and roadmap
- [Assessment Submission Summary](docs/ASSESSMENT_SUBMISSION.txt) — Frigga Cloud evaluator summary and demo walkthrough
- [Code0 Usage Documentation](docs/CODE0_USAGE.txt) — Historical record of Code0 review and verification
- [Final Code Quality & Security Assessment](docs/FINAL_CODE0_ASSESSMENT.txt) — Pre-hardening read-only audit baseline
