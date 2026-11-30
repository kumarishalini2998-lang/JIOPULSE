 <div align="center">

# ⚡ JioPulse

### NETWORK EXPERIENCE INTELLIGENCE PLATFORM

**Measure. Diagnose. Understand. Improve.**

A full-stack network intelligence platform that transforms connectivity measurements into actionable insights through real-time browser-based testing, personal performance analytics, diagnostic intelligence, and community-driven network reporting.

<p align="center">
  <a href="https://jiopulse.vercel.app/">
    <img src="https://img.shields.io/badge/🌐_LIVE_DEMO-Explore_JioPulse-00C853?style=for-the-badge" alt="Live Demo"/>
  </a>
  <a href="https://jiopulse-api.onrender.com/health">
    <img src="https://img.shields.io/badge/API-Backend_Health-009688?style=for-the-badge&logo=fastapi&logoColor=white" alt="Backend Health"/>
  </a>
</p>

<p align="center">
  <a href="https://react.dev/">
    <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React"/>
  </a>
  <a href="https://fastapi.tiangolo.com/">
    <img src="https://img.shields.io/badge/FastAPI-Backend-009688?style=flat-square&logo=fastapi&logoColor=white" alt="FastAPI"/>
  </a>
  <a href="https://www.python.org/">
    <img src="https://img.shields.io/badge/Python-3.10+-3776AB?style=flat-square&logo=python&logoColor=white" alt="Python"/>
  </a>
  <a href="https://vite.dev/">
    <img src="https://img.shields.io/badge/Vite-Build_Tool-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite"/>
  </a>
  <img src="https://img.shields.io/badge/Deployment-Vercel%20%7C%20Render-000000?style=flat-square&logo=vercel&logoColor=white" alt="Deployment"/>
  <img src="https://img.shields.io/badge/API-REST%20%7C%20JSON-64748B?style=flat-square" alt="REST API"/>
</p>

<p align="center">
  <b>🌐 Live Application:</b>
  <a href="https://jiopulse.vercel.app/">jiopulse.vercel.app</a>
  &nbsp; • &nbsp;
  <b>⚙️ Backend:</b>
  <a href="https://jiopulse-api.onrender.com/health">Render API Health</a>
</p>

</div>

---

## 🌐 Overview

**JioPulse is a Network Experience Intelligence Platform designed to make connectivity measurable, understandable, and easier to investigate.**

Traditional network measurements often present users with isolated numbers. JioPulse takes a broader approach by connecting network testing, historical performance analysis, diagnostic interpretation, and community-reported connectivity experiences into a unified full-stack application.

Instead of simply displaying speed-test results, JioPulse helps users explore their network experience through multiple layers of information.

### The JioPulse intelligence workflow

| Layer | Capability | Purpose |
|---|---|---|
| 📡 Measurement | Network Testing | Measure browser-to-server connectivity |
| 📊 Intelligence | Personal Analytics | Understand historical performance |
| 🔍 Diagnosis | Rule-Based Analysis | Interpret network measurements |
| 🌍 Community | Network Reports | Explore moderated connectivity reports |
| 📄 Documentation | Report Snapshots | Preserve diagnostic findings |
| 🎫 Case Management | Private Support Cases | Track in-app connectivity cases |
| 🛡️ Administration | Moderation Dashboard | Manage reports and case statuses |

> **Engineering philosophy:** Transform raw connectivity measurements into understandable network-experience insights without overstating what the underlying measurements can prove.

---

## 🚀 Live Deployment

<blockquote>
**JioPulse is deployed and accessible through a live web application.**

Explore the frontend and backend endpoints below.
</blockquote>

<div align="center">

| Component | Deployment Platform | Live Endpoint |
|---|---|---|
| 🌐 Frontend | Vercel | [Open JioPulse](https://jiopulse.vercel.app/) |
| ⚙️ Backend | Render | [Backend Health](https://jiopulse-api.onrender.com/health) |
| 🔌 API | FastAPI | REST / JSON services |

</div>

### Deployment architecture

```mermaid
flowchart TB
    USER(["👤 User / Browser"])

    subgraph CLOUD["CLOUD DEPLOYMENT"]
        subgraph VERCEL["Vercel — Frontend"]
            REACT["React 19 + Vite"]
            UI["JioPulse Web Application"]
        end

        subgraph RENDER["Render — Backend"]
            FASTAPI["FastAPI Application"]
            API["REST API Services"]
            SERVICES["Diagnosis & Application Services"]
        end
    end

    DB[("SQLAlchemy Database")]

    USER --> REACT
    REACT --> UI
    UI -->|HTTPS API Requests| FASTAPI
    FASTAPI --> API
    API --> SERVICES
    API --> DB
```

### Explore the live application

- **Live frontend:** https://jiopulse.vercel.app/
- **Backend health endpoint:** https://jiopulse-api.onrender.com/health

The application provides access to network testing, connectivity analytics, community reporting, and diagnostic insights.

*Deployment availability and runtime behaviour depend on the hosting providers and their current service configuration. A live deployment does not by itself constitute production security or load certification.*

---

## ✨ Why JioPulse?

JioPulse brings several traditionally separate capabilities into one connected application.

- **Beyond speed testing:** Combines ping, download, and upload probes with historical analytics.
- **Measurement-driven insights:** Converts saved measurements into understandable, rule-based diagnostic results.
- **Personal performance intelligence:** Maintains private user-associated network history and trends.
- **Community-powered visibility:** Provides a moderated view of connectivity reports with coarse location context.
- **Persistent reporting:** Stores diagnostic report snapshots associated with individual network tests.
- **Account-scoped case management:** Supports private in-app connectivity cases.
- **Administrative oversight:** Provides moderation and case-management functionality.
- **Live cloud deployment:** Makes the application accessible through a Vercel-hosted frontend and Render-hosted backend.

---

## 🏗️ System Architecture

JioPulse follows a modular full-stack architecture built around a React single-page application and a FastAPI backend.

The frontend communicates with backend services through REST/JSON endpoints. SQLAlchemy handles persistence, while dedicated backend services manage authentication, diagnosis, and community operations.

### High-level architecture

```mermaid
flowchart TB
    USER(["👤 User / Browser"])

    subgraph FRONTEND["FRONTEND — React 19 + Vite"]
        APP["React SPA"]
        ROUTER["TanStack Router"]

        TEST["📡 Network Testing"]
        ANALYTICS["📊 Personal Analytics"]
        COMMUNITY["🌍 Community Intelligence"]
        REPORTS["📄 Diagnostic Reports"]

        APP --> ROUTER
        ROUTER --> TEST
        ROUTER --> ANALYTICS
        ROUTER --> COMMUNITY
        ROUTER --> REPORTS
    end

    subgraph BACKEND["BACKEND — FastAPI"]
        API["REST API · /api/v1"]
        PROBES["Network Probes · /api/net"]
        AUTH["JWT Authentication"]
        DIAG["Diagnosis & Quality Services"]
        ADMIN["Administration & Moderation"]
    end

    DB[("SQLAlchemy Database<br/>SQLite · Local Development")]

    USER --> APP

    TEST --> PROBES
    ANALYTICS --> API
    COMMUNITY --> API
    REPORTS --> API

    API --> AUTH
    API --> DIAG
    API --> ADMIN

    API --> DB
    PROBES --> DB
```

### Network measurement and diagnostic lifecycle

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Frontend as React Application
    participant Backend as FastAPI
    participant Database as SQL Database
    participant Engine as Diagnosis Service

    User->>Frontend: Initiate network test

    Frontend->>Backend: Ping / Download / Upload probes
    Backend-->>Frontend: Probe measurements

    Frontend->>Backend: Save valid network test
    Backend->>Database: Persist user-associated measurement
    Database-->>Backend: Confirmation

    User->>Frontend: Request diagnosis
    Frontend->>Backend: POST /api/v1/diagnosis

    Backend->>Engine: Evaluate measurements
    Engine-->>Backend: Rule-based diagnostic result

    Backend-->>Frontend: Diagnosis response

    User->>Frontend: Generate diagnostic report
    Frontend->>Backend: POST /api/v1/reports/generate

    Backend->>Database: Save report snapshot
    Database-->>Backend: Snapshot confirmation

    Backend-->>Frontend: Saved report details
```

### Technology Stack

| Layer | Technology | Responsibility |
|---|---|---|
| Frontend | React 19 | Interactive user interface |
| Routing | TanStack Router | Client-side navigation |
| Build System | Vite | Development and production builds |
| Backend | FastAPI | REST API and application services |
| Language | Python 3.10+ | Backend implementation |
| ORM | SQLAlchemy | Database abstraction and persistence |
| Local Database | SQLite | Local development storage |
| Authentication | JWT / PyJWT | Token-based authentication |
| Password Security | bcrypt | Password hashing |
| Communication | REST / JSON | Frontend-backend integration |
| Frontend Hosting | Vercel | Live frontend deployment |
| Backend Hosting | Render | Live API deployment |

---

## 🚀 Core Capabilities

### 01 — 📡 Browser-Based Network Testing

Measure the connectivity experience between a user's browser and the configured JioPulse API server.

**Supported measurements:**

- Ping endpoint for request/response timing.
- Download endpoint for browser-observed download throughput.
- Upload endpoint for browser-observed upload throughput.
- Validation to prevent failed measurements from being saved as valid results.

**Measurement integrity**

JioPulse measures the browser-to-configured-server path. It does not independently certify the user's complete ISP line speed.

Results can be influenced by server location, network routing, browser conditions, server capacity, and other factors.

### 02 — 📊 Personal Network Analytics

Transform individual network measurements into a historical performance view.

**Features:**
- Paginated private network-test history.
- Latest measurement retrieval.
- Per-user performance summaries.
- Historical performance trends.
- Comparisons grouped by ISP/server labels.
- Separation of demo records from genuine measured analytics.

### 03 — 🔍 Rule-Based Network Diagnosis

JioPulse evaluates available network measurements using a dedicated diagnostic service.

The system interprets saved measurements and generates diagnostic results intended to help users understand potential network-performance issues.

**Key characteristics:**
- Measurement-driven evaluation.
- Rule-based diagnostic interpretation.
- Structured diagnostic responses.
- Integration with saved network tests.

> Diagnosis is rule-based, not an AI assessment or an operator-side network diagnosis.

### 04 — 🌍 Community Network Intelligence

A moderated reporting system that provides visibility into connectivity experiences shared by users.

**Capabilities:**
- Community report submission.
- Administrative moderation workflow.
- Approved/resolved public report feeds.
- Coarse location-based report visualisation.
- Map clustering with a minimum of three visible reports per coarse cell.

**Privacy-conscious design**

Community reports use coarse coordinates and cluster suppression to reduce location precision. These measures do not guarantee anonymity, and individual reports or descriptions may still reveal contextual information.

### 05 — 📄 Persistent Diagnostic Reports

Convert diagnostic findings into persistent, retrievable report snapshots.

**Capabilities:**
- Generate a report from a real network test.
- Save report snapshots on the backend.
- Retrieve previously generated snapshots.
- Enforce account ownership for saved reports.
- Preserve stored diagnostic facts when retrieving snapshots.

Optional community context can be included in PDF exports, but is not added to the saved diagnostic snapshot.

PDFs generated without a diagnosis and demo PDFs remain local-only.

### 06 — 🎫 Private In-App Support Management

JioPulse includes an application-level support-case management workflow.

**Features:**
- Create private connectivity cases.
- Retrieve account-associated cases.
- Track case statuses.
- Administrative case review and status management.

**Important distinction:** These are internal JioPulse application records. They are not submitted to Jio, do not create official telecom-operator tickets, and are not assigned Jio support reference numbers.

### 07 — 🛡️ Administrative Management

Administrative functionality provides oversight of community and application-level support workflows.

- Community report moderation.
- Report approval and resolution.
- Case review.
- Case-status updates.
- Administrative statistics.

---

## 📁 Project Structure

```text
JIOPULSE_UNIFIED/
│
├── backend/
│   ├── app/
│   │   ├── api/                 # REST API endpoints
│   │   ├── core/                # Security and configuration
│   │   ├── database/            # SQLAlchemy models and connection
│   │   ├── services/            # Diagnosis and quality services
│   │   └── main.py              # FastAPI application entry point
│   │
│   ├── scripts/
│   │   └── seed_demo.py         # Local demo data seeder
│   │
│   └── requirements.txt
│
├── frontend/
│   ├── src/
│   │   ├── api/                 # Backend API clients
│   │   ├── components/          # Reusable UI components
│   │   ├── lib/                 # Utilities, hooks and helpers
│   │   ├── routes/              # TanStack Router definitions
│   │   └── main.jsx             # Frontend entry point
│   │
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
│
├── docs/
│   ├── STEP4_ACCEPTANCE.md
│   ├── STEP6_RELEASE_ACCEPTANCE.md
│   ├── DEPLOYMENT_BLOCKERS.md
│   └── STAGE5_OPERATIONS.md
│
├── deploy/
│   └── nginx.conf.example
│
└── README.md
```

---

## ⚙️ Getting Started

Follow these steps to run JioPulse locally.

### Prerequisites

- Python 3.10 or higher.
- Node.js 20 or higher (Node.js 22 recommended).
- npm.
- Git.

### 1. Clone the Repository

```bash
git clone <YOUR_REPOSITORY_URL>
cd JIOPULSE_UNIFIED
```

Replace the repository URL with your actual GitHub repository URL.

### 2. Configure and Start the Backend

```bash
cd backend

pip install -r requirements.txt
```

Optionally generate local demo accounts and sample data:

```bash
python scripts/seed_demo.py
```

> Never execute the demo seeder against a public or production database.

Start the FastAPI server:

```bash
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

Backend endpoints:

| Resource | URL |
|---|---|
| API Base | `http://localhost:8000` |
| Interactive API Docs | `http://localhost:8000/docs` |

### 3. Configure and Start the Frontend

Open a second terminal:

```bash
cd frontend

npm ci

npm run dev -- --host 0.0.0.0
```

Open the application:

```text
http://localhost:5173
```

Vite proxies same-origin `/api` requests to the backend at `127.0.0.1:8000` during development.

**Access from another device on the same network**

```text
http://<SERVER-LAN-IP>:5173
```

Both frontend and backend processes must run on the server machine.

If the backend runs on another machine, configure the proxy target before starting Vite:

```bash
API_PROXY_TARGET=http://<BACKEND-ADDRESS>:8000
```

Do not configure `VITE_API_URL` to `localhost` for remote visitors.

### 4. Build for Production

```bash
cd frontend

npm run build

npm run preview
```

Production frontend assets are generated in:

```text
frontend/dist/
```

> Vite preview is intended for local build evaluation, not as a production web server.

---

## 🔌 API Overview

JioPulse exposes two main API namespaces.

| API | Base Path | Purpose |
|---|---|---|
| Application API | `/api/v1` | Authentication, analytics, diagnosis and management |
| Network Probe API | `/api/net` | Browser-based network measurements |

### Authentication

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/v1/auth/register` | Register an account |
| POST | `/api/v1/auth/login` | Authenticate and receive JWT |
| GET | `/api/v1/auth/me` | Retrieve current user profile |

### Network Testing & Analytics

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/v1/network-tests` | Retrieve network-test records |
| POST | `/api/v1/network-tests` | Save a network test |
| GET | `/api/v1/network-tests/latest` | Retrieve latest test |
| GET | `/api/v1/analytics/history` | Paginated private history |
| GET | `/api/v1/analytics/summary` | Per-user performance summary |
| GET | `/api/v1/analytics/trends` | Historical performance trends |
| GET | `/api/v1/analytics/area-comparison` | ISP/server-label comparison |

### Diagnosis & Reporting

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/v1/diagnosis` | Generate a rules-based diagnosis |
| POST | `/api/v1/reports/generate` | Generate and save a report snapshot |
| GET | `/api/v1/reports` | List saved report snapshots |
| GET | `/api/v1/reports/{id}` | Retrieve a saved report |

### Community & Support

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/v1/community/reports` | Retrieve approved/resolved reports |
| POST | `/api/v1/community/reports` | Submit a community report |
| POST | `/api/v1/support/complaint` | Create a private in-app case |
| GET | `/api/v1/support/complaints` | Retrieve personal cases |

### Administration

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/v1/admin/stats` | Retrieve administrative statistics |
| GET / PUT | `/api/v1/admin/reports` | Review and moderate reports |
| GET / PUT | `/api/v1/admin/reports/{id}` | Update individual report |
| GET / PUT | `/api/v1/admin/cases` | Review and manage cases |
| GET / PUT | `/api/v1/admin/cases/{id}` | Update individual case |

### Network Probe Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/net/ping` | Ping measurement probe |
| GET | `/api/net/download` | Download throughput probe |
| POST | `/api/net/upload` | Upload throughput probe |

Interactive API documentation:

```text
http://localhost:8000/docs
```

---

## 🔄 Data Flow & Trust Boundaries

JioPulse separates personal measurements, diagnostic processing, community moderation, and demo data.

```mermaid
flowchart TD
    A["Browser-Based Measurements"] --> B["FastAPI Backend"]
    B --> C[("Database")]

    C --> D["Private User History"]
    C --> E["Rule-Based Diagnosis"]
    C --> F["Saved Report Snapshots"]

    G["Community Report Submission"] --> H["Admin Moderation"]

    H -->|Approved / Resolved| I["Public Community Feed"]
    I --> J["Map Visualisation"]

    K["Seeded Demo Records"] -.->|Labelled Separately| C
    K -.->|Excluded from Real Analytics| D
```

### Data integrity principles

- Browser-submitted metrics are self-reported and cannot be independently certified by the API.
- This implementation cannot measure true packet loss through browser probes.
- Community submissions remain private until approved/resolved.
- Public map summaries represent the visible, capped community feed.
- Demo records are explicitly separated from genuine measurements.
- Personal histories, saved snapshots, and in-app cases are account-scoped.

---

## 🚢 Configuration & Deployment

### Cloud Deployment Architecture

JioPulse uses a split frontend/backend deployment model.

| Component | Platform | Responsibility |
|---|---|---|
| Frontend | Vercel | React application hosting |
| Backend | Render | FastAPI application hosting |
| API Communication | HTTPS / REST | Frontend-to-backend requests |

**Live application:**

https://jiopulse.vercel.app/

**Backend health endpoint:**

https://jiopulse-api.onrender.com/health

### Local and Remote Hosting

For a same-origin production deployment, use an HTTPS reverse proxy that:

1. Serves the React production build.
2. Forwards `/api/v1/` requests to FastAPI.
3. Forwards `/api/net/` requests to FastAPI.
4. Supports SPA route fallback.

An example Nginx configuration is provided:

```text
deploy/nginx.conf.example
```

For a separately hosted API:

- Configure `VITE_API_URL` to the public HTTPS `/api/v1` base before building.
- Set `BACKEND_CORS_ORIGINS` to the exact frontend origin.
- Separately proxy `/api/net` through the frontend origin.
- Use HTTPS for remote credentials and browser geolocation.

Same-origin API requests do not require CORS. Wildcard CORS origins are rejected.

### Production Configuration

Before operating a production environment:

- Set `APP_ENV=production`.
- Generate a unique random `SECRET_KEY` of at least 32 characters.
- Use PostgreSQL with a restricted database account.
- Keep `.env`, database files, TLS private keys, and secrets outside version control.
- Keep the API port private behind an HTTPS reverse proxy.
- Configure monitoring, backups, and operational logging.
- Establish a tested database migration and rollback process.
- Do not expose Vite development or preview servers publicly.

Configuration examples:

```text
backend/env.example
```

**Security warning:** Never put secrets in `VITE_*` variables. Vite embeds build-time variables in public frontend assets.

### ⚠️ Release Readiness & Operational Validation

**Repository release acceptance: OPEN / HOLD**

JioPulse has a live cloud deployment. However, the repository's Step 6 release acceptance record remains open.

Live accessibility and production approval are different milestones. Before declaring the application fully production-approved, an authorized release owner must document evidence for:

- Deployed HTTPS staging and production verification.
- Manual keyboard and screen-reader review.
- Real Wi-Fi and mobile-browser measurement tests.
- Shared-traffic, byte-limit, and failure drills.
- SMTP and alert behaviour.
- PostgreSQL migration verification.
- Isolated backup and restore testing.

Review the following release documents:

```text
docs/STEP6_RELEASE_ACCEPTANCE.md
docs/DEPLOYMENT_BLOCKERS.md
docs/STEP4_ACCEPTANCE.md
docs/STAGE5_OPERATIONS.md
```

The supplied Nginx configuration is an additional deployment example, not the architecture used by the current Vercel/Render deployment.

### Database & Release Cautions

- The local `backend/jiopulse.db` contains known demo accounts. Never distribute or deploy it.
- Never run `backend/scripts/seed_demo.py` against a production database.
- `backend/scripts/check_release.py --database /absolute/path/to/candidate.db` checks for known demo identities without modifying the database. A passing check is not a security certification.
- Development startup uses SQLAlchemy `create_all`, which does not modify existing tables.
- Production startup does not automatically create tables.
- No general-purpose migration framework or tested upgrade/rollback process is currently established.
- Existing PostgreSQL databases require a reviewed backup and application of `backend/migrations/phase2_report_links.sql` once before deploying report-link changes. This migration covers only two report-link columns.
- Existing SQLite databases also require a reviewed schema upgrade or a fresh disposable database.
- Readiness checks validate database connectivity, not complete schema compatibility.

### Example Host Preparation

The included Nginx configuration is an alternative deployment example, not a turnkey production deployment.

1. Provision a Linux host with Python, Node.js, Nginx, persistent storage, DNS, and ports 80/443.
2. Configure a valid TLS certificate and renewal process.
3. Build the frontend using `npm ci && npm run build`.
4. Deploy `frontend/dist` to the configured Nginx root.
5. Configure backend environment values and provision the database schema.
6. Run FastAPI on a private interface such as `127.0.0.1:8000`.
7. Configure Nginx hostname, certificate paths, and frontend root.
8. Validate using `nginx -t` before reloading.
9. Verify HTTPS, API routing, SPA refreshes, registration, real browser tests, history, diagnosis, and PDF export on staging.

**Measurement caveat:** The example Nginx download-throughput cap deliberately limits measured speeds. Per-IP limits may also affect users sharing an address, including carrier NAT. Tune capacity controls before relying on speed results.

---

## 🧪 Testing & Validation

JioPulse includes backend unit tests and frontend API/library regression checks.

### Backend Tests

```bash
cd backend

python -m unittest discover -s tests -v
```

### Frontend Tests

```bash
cd frontend

node --test src/api/*.test.js src/lib/*.test.js
```

### Code Quality

```bash
npx eslint src --quiet
```

### Production Build Validation

```bash
npm run build
```

These checks validate backend unit functionality, frontend API/library behaviour, linting, and production build generation.

They do not constitute a deployed HTTPS browser end-to-end acceptance suite. Complete the documented staging and browser checks before launch.

---

## 📌 Known Limitations

Transparency is a core engineering principle of JioPulse. The following boundaries are important when interpreting application results.

| Area | Current Limitation |
|---|---|
| Speed Measurement | Measures browser-to-configured-server performance, not certified ISP line speed |
| Packet Loss | True packet loss cannot be measured by this browser implementation |
| Measurement Provenance | Browser metrics are self-reported |
| Diagnosis | Rule-based, not AI-powered or operator-side |
| Community Reports | Only approved/resolved reports are publicly visible |
| Location Privacy | Coarse coordinates do not guarantee anonymity |
| Community Analytics | Reflect the visible, capped feed |
| Support System | Internal application cases, not official Jio tickets |
| Password Reset | Email delivery is not configured; endpoints return unavailable errors |
| Database | SQLite is for local development; PostgreSQL requires reviewed schema provisioning |
| Release Approval | Step 6 remains OPEN / HOLD |

---

## 🎯 Engineering Principles

JioPulse is built around five core principles.

**01 — Transparency over inflated claims**

Measurements and diagnostic outputs should communicate what they actually establish.

**02 — Separation of real and demo data**

Demo records are labelled and excluded from genuine measurement analytics.

**03 — Moderation before publication**

Community-submitted reports must pass through administrative review before becoming publicly visible.

**04 — Account-scoped information**

Personal histories, diagnostic snapshots, and support cases are associated with their respective user accounts.

**05 — Evidence-driven deployment**

Live deployment, passing local tests, and production certification are separate milestones. Deployment requires documented security, database, and operational validation.

---

## 🔮 Project Vision

JioPulse brings together network measurement, personal performance intelligence, diagnostic interpretation, and community connectivity reporting in a single application.

Its broader engineering direction is to make network experiences easier to observe, compare, understand, and investigate.

**The goal is not just to measure connectivity. It is to make connectivity more understandable.**

---

<div align="center">

# ⚡ JioPulse

### Understand Your Network. Beyond the Speed Test.

**Measure. Diagnose. Understand. Improve.**

<p>
  <a href="https://jiopulse.vercel.app/">
    <img src="https://img.shields.io/badge/EXPLORE_LIVE_APPLICATION-00C853?style=for-the-badge" alt="Explore JioPulse"/>
  </a>
</p>

<sub>Built with ❤️ using React, FastAPI, and Python.</sub>

<sub>Network Experience Intelligence Platform · Full-Stack Engineering Project</sub>

</div>
