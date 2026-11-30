# Technical Architecture — JIOPULSE

## Overview

JIOPULSE is a full-stack network experience intelligence platform. It measures internet performance, diagnoses issues, maps community-reported problems, and generates actionable reports.

## Chosen Stack

| Layer | Technology | Rationale |
|-------|-----------|-----------|
| **Frontend** | Next.js 16 (App Router) + React 19 + TypeScript | Matches both speed-test-app and UrbanMesh; SSR for SEO; App Router for clean routing |
| **Styling** | Tailwind CSS 4 | Utility-first; matches source repos; fast iteration |
| **Maps** | Leaflet 1.9 + react-leaflet 5 + react-leaflet-cluster | From UrbanMesh; free, no API key, proven clustering |
| **Charts** | Recharts | From FiberTest/internet-monitor; React-native, easy to use |
| **Backend** | FastAPI (Python 3.12) | From UrbanMesh/internet-monitor; async; auto OpenAPI docs |
| **Database** | PostgreSQL | From both source repos; robust; JSONB for flexible metrics |
| **ORM** | SQLAlchemy 2.0 + Pydantic | Modern async ORM; Pydantic for validation |
| **Auth** | JWT (PyJWT) + Bcrypt | From UrbanMesh; simple, stateless, no external dependency |
| **Speed Test** | @cloudflare/speedtest (browser) | From speed-test-app; industry-standard accuracy |

## System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      CLIENT (Browser)                        │
│  ┌───────────────────────────────────────────────────────┐  │
│  │              Next.js 16 Frontend (Port 3000)           │  │
│  │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐  │  │
│  │  │ Landing  │ │  Speed   │ │   Map    │ │Dashboard │  │  │
│  │  │  Page    │ │  Test    │ │          │ │          │  │  │
│  │  └──────────┘ └──────────┘ └──────────┘ └──────────┘  │  │
│  │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐  │  │
│  │  │  AI      │ │Analytics │ │ Reports  │ │ JioCare  │  │  │
│  │  │Diagnosis │ │          │ │          │ │          │  │  │
│  │  └──────────┘ └──────────┘ └──────────┘ └──────────┘  │  │
│  └───────────────────────────────────────────────────────┘  │
└───────────────────────────┬─────────────────────────────────┘
                            │ HTTP/REST (JSON)
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                FastAPI Backend (Port 8000)                   │
│  ┌──────────────────────────────────────────────────────┐   │
│  │                  API Routes (v1)                      │   │
│  │  /auth  /users  /network-tests  /diagnosis           │   │
│  │  /community  /analytics  /reports  /support  /admin  │   │
│  └──────────────────────────────────────────────────────┘   │
│  ┌──────────────────────────────────────────────────────┐   │
│  │               Service Layer (Business Logic)          │   │
│  │  AuthService  TestService  DiagnosisEngine            │   │
│  │  CommunityService  AnalyticsService  ReportService    │   │
│  └──────────────────────────────────────────────────────┘   │
│  ┌──────────────────────────────────────────────────────┐   │
│  │              Database Access (SQLAlchemy)             │   │
│  └──────────────────────────────────────────────────────┘   │
└───────────────────────────┬─────────────────────────────────┘
                            │ SQL
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                    PostgreSQL Database                       │
│  users  user_preferences  network_tests  test_metrics       │
│  diagnoses  community_reports  geographic_cells             │
│  issue_clusters  diagnostic_reports  complaint_tracking     │
│  audit_logs  demo_data_markers                              │
└─────────────────────────────────────────────────────────────┘
```

## Backend Module Structure

```
jiopulse-backend/
├── app/
│   ├── __init__.py
│   ├── main.py              # FastAPI app, CORS, lifespan
│   ├── config.py            # Settings from env
│   ├── database/
│   │   ├── __init__.py
│   │   ├── connection.py    # Engine, session
│   │   └── models/          # SQLAlchemy models
│   │       ├── user.py
│   │       ├── network_test.py
│   │       ├── diagnosis.py
│   │       ├── community.py
│   │       └── report.py
│   ├── api/
│   │   ├── __init__.py
│   │   ├── auth.py          # /api/v1/auth
│   │   ├── users.py         # /api/v1/users
│   │   ├── network_tests.py # /api/v1/network-tests
│   │   ├── diagnosis.py     # /api/v1/diagnosis
│   │   ├── community.py     # /api/v1/community
│   │   ├── analytics.py     # /api/v1/analytics
│   │   ├── reports.py       # /api/v1/reports
│   │   ├── support.py       # /api/v1/support
│   │   └── admin.py         # /api/v1/admin
│   ├── services/
│   │   ├── auth_service.py
│   │   ├── diagnosis_engine.py    # Deterministic rules + stats
│   │   ├── quality_score.py       # 0-100 scoring
│   │   ├── analytics_service.py
│   │   └── report_service.py
│   ├── core/
│   │   ├── security.py      # JWT, password hashing
│   │   └── deps.py          # Dependencies (get_current_user)
│   └── utils/
│       └── seed_demo.py     # Demo data seeder
├── tests/
├── requirements.txt
└── alembic/                 # Migrations
```

## Frontend Module Structure

```
jiopulse-frontend/
├── src/
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── page.tsx                    # Landing
│   │   ├── (auth)/
│   │   │   ├── login/page.tsx
│   │   │   └── register/page.tsx
│   │   ├── (dashboard)/
│   │   │   ├── layout.tsx              # Dashboard shell + nav
│   │   │   ├── dashboard/page.tsx      # Main dashboard
│   │   │   ├── speed-test/page.tsx     # Live speed test
│   │   │   ├── diagnosis/page.tsx      # AI diagnosis
│   │   │   ├── map/page.tsx            # Community map
│   │   │   ├── report/page.tsx         # Submit community report
│   │   │   ├── analytics/page.tsx      # History & trends
│   │   │   ├── report-generator/page.tsx  # Diagnostic report
│   │   │   ├── jio-care/page.tsx       # Support assistant
│   │   │   ├── profile/page.tsx        # User settings
│   │   │   └── admin/page.tsx          # Issue intelligence
│   │   └── demo/page.tsx               # Demo mode entry
│   ├── components/
│   │   ├── layout/
│   │   │   ├── Header.tsx
│   │   │   ├── Sidebar.tsx
│   │   │   └── Footer.tsx
│   │   ├── speed-test/
│   │   │   ├── SpeedGauge.tsx          # From speed-test-app
│   │   │   ├── SpeedTestDashboard.tsx
│   │   │   ├── TestResults.tsx
│   │   │   └── QualityScore.tsx
│   │   ├── map/
│   │   │   ├── CommunityMap.tsx        # From UrbanMesh
│   │   │   ├── ReportForm.tsx
│   │   │   ├── MapControls.tsx
│   │   │   └── IssueCluster.tsx
│   │   ├── charts/
│   │   │   ├── SpeedTrendChart.tsx
│   │   │   ├── LatencyChart.tsx
│   │   │   └── AreaComparison.tsx
│   │   ├── diagnosis/
│   │   │   ├── DiagnosisCard.tsx
│   │   │   └── RecommendationList.tsx
│   │   └── ui/
│   │       ├── Button.tsx
│   │       ├── Card.tsx
│   │       ├── Input.tsx
│   │       └── Badge.tsx
│   ├── hooks/
│   │   ├── useAuth.ts
│   │   ├── useSpeedTest.ts             # From speed-test-app
│   │   └── useApi.ts
│   ├── lib/
│   │   ├── api.ts                      # API client
│   │   ├── quality.ts                  # From speed-test-app
│   │   └── diagnosis.ts                # Diagnosis rules
│   ├── context/
│   │   └── AuthContext.tsx             # From UrbanMesh
│   └── types/
│       └── index.ts
├── public/
├── tailwind.config.ts
├── tsconfig.json
└── package.json
```

## Database Schema

### Core Tables

**users**
- id (UUID, PK)
- email (unique, indexed)
- full_name
- hashed_password
- role (user | admin)
- created_at
- last_login

**user_preferences**
- id (UUID, PK)
- user_id (FK → users)
- theme (light | dark | system)
- default_test_duration
- data_retention_days
- notifications_enabled

**network_tests**
- id (UUID, PK)
- user_id (FK → users, nullable for demo)
- timestamp
- download_mbps
- upload_mbps
- ping_ms
- jitter_ms
- packet_loss_pct (nullable)
- isp_name
- ip_address
- connection_type
- source (real | demo) — **critical for data integrity**
- server_region (nullable)

**diagnoses**
- id (UUID, PK)
- network_test_id (FK → network_tests)
- user_id (FK → users, nullable)
- condition (high_latency | unstable | high_jitter | low_download | low_upload | congestion_possible | normal)
- severity (low | medium | high | critical)
- confidence (0.0 - 1.0)
- evidence (JSONB — supporting measurements)
- explanations (JSONB — likely causes)
- recommendations (JSONB — action items)
- created_at
- source (real | demo)

**community_reports**
- id (UUID, PK)
- user_id (FK → users, nullable for anonymous)
- latitude (rounded to 0.01° for privacy)
- longitude (rounded to 0.01°)
- geo_cell (text — coarse area identifier)
- issue_type (slow_internet | high_latency | no_connection | poor_upload | other)
- severity (low | medium | high)
- description (text, nullable)
- status (pending | approved | rejected | resolved)
- is_demo (boolean)
- created_at
- reviewed_at (nullable)
- reviewed_by (FK → users, nullable)

**diagnostic_reports**
- id (UUID, PK)
- user_id (FK → users)
- title
- summary (text)
- test_results (JSONB)
- diagnosis (JSONB)
- recommendations (JSONB)
- generated_at
- source (real | demo)

**complaint_tracking**
- id (UUID, PK)
- user_id (FK → users)
- reference_number
- status (submitted | in_progress | resolved | closed)
- issue_description
- created_at
- updated_at

**audit_logs**
- id (UUID, PK)
- user_id (FK → users, nullable)
- action
- entity_type
- entity_id
- metadata (JSONB)
- created_at

## API Endpoints

### Authentication
- `POST /api/v1/auth/register` — Create account
- `POST /api/v1/auth/login` — Login, returns JWT
- `POST /api/v1/auth/logout` — Invalidate token
- `GET /api/v1/auth/me` — Current user info

### Network Tests
- `POST /api/v1/network-tests` — Save a completed test
- `GET /api/v1/network-tests` — List user's tests (paginated, filterable)
- `GET /api/v1/network-tests/{id}` — Get single test
- `GET /api/v1/network-tests/latest` — Most recent test

### Diagnosis
- `POST /api/v1/diagnosis` — Generate diagnosis from test data
- `GET /api/v1/diagnosis/{id}` — Get diagnosis details
- `GET /api/v1/diagnosis/recent` — Recent diagnoses

### Community
- `GET /api/v1/community/reports` — List reports (bbox, filters)
- `POST /api/v1/community/reports` — Submit report
- `GET /api/v1/community/clusters` — Aggregated clusters
- `GET /api/v1/community/stats` — Area-wise statistics

### Analytics
- `GET /api/v1/analytics/summary` — Dashboard summary
- `GET /api/v1/analytics/trends` — Time-series data
- `GET /api/v1/analytics/area-comparison` — Geographic comparison

### Reports
- `POST /api/v1/reports/generate` — Create diagnostic report
- `GET /api/v1/reports` — List reports
- `GET /api/v1/reports/{id}` — Get report (for PDF export)

### Support
- `POST /api/v1/support/complaint` — Log a manual complaint
- `GET /api/v1/support/complaints` — List complaints
- `GET /api/v1/support/resources` — Official support links

### Admin
- `GET /api/v1/admin/reports` — All community reports
- `PUT /api/v1/admin/reports/{id}` — Moderate report
- `GET /api/v1/admin/stats` — Platform statistics
- `GET /api/v1/admin/users` — User management

## Security Design

1. **Authentication:** JWT tokens (7-day expiry), stored in httpOnly cookie or localStorage
2. **Password Hashing:** Bcrypt with salt
3. **CORS:** Configured for frontend origin only
4. **Input Validation:** Pydantic models on all endpoints
5. **Rate Limiting:** Basic per-IP limiting on auth endpoints
6. **Privacy:** Community report coordinates rounded to 0.01° (~1km); low-count clusters suppressed
7. **Data Source Tagging:** Every record tagged `real` or `demo` — never mixed without clear labeling

## Deployment Architecture

```
┌─────────────────────────────────────────┐
│           Vercel / Railway               │
│  ┌───────────────────────────────────┐  │
│  │  Next.js Frontend (Static/SSR)    │  │
│  └───────────────────────────────────┘  │
│  ┌───────────────────────────────────┐  │
│  │  FastAPI Backend (Container)      │  │
│  └───────────────────────────────────┘  │
│  ┌───────────────────────────────────┐  │
│  │  PostgreSQL (Managed / Container) │  │
│  └───────────────────────────────────┘  │
└─────────────────────────────────────────┘
```
