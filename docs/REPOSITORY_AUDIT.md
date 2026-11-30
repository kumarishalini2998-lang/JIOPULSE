# Repository Audit — JIOPULSE

This document records the detailed inspection of the six uploaded repositories used as the foundation for JIOPULSE.

---

## Summary Table

| # | Repository | Stack | Decision | Build Status |
|---|-----------|-------|----------|--------------|
| 1 | `speed-test-app-main` | Next.js 16 + React 19 + TypeScript, Cloudflare Speed Test, Drizzle ORM, PostgreSQL | **Integrate selected components** — primary speed test engine + quality score | Needs deps install |
| 2 | `UrbanMesh-main` | Next.js 16 + React 19 + Leaflet, FastAPI + SQLModel, PostgreSQL/PostGIS | **Reuse selected UI + backend logic** — community map + reporting + auth | Needs deps install |
| 3 | `opensafetymap-main` | Node.js + Express + MySQL, vanilla JS + Leaflet | **Architectural reference only** — moderation workflow, anonymous reporting pattern | Not integrated (stack mismatch) |
| 4 | `internet-monitor-main` | FastAPI + SQLite, React + Vite + Recharts | **Reuse monitoring logic reference** — burst probing, quality classification, statistics | Not integrated (desktop-focused) |
| 5 | `drone-map-main` | React + Vite + Leaflet + Tailwind | **Reuse mapping UI patterns** — layer switching, search, zoom controls | Not integrated (client-only) |
| 6 | `FiberTest-main` | Next.js 16 + React 19 + Tailwind, CDN-based speed test | **Reject** — duplicates speed-test-app functionality with inferior engine | Not integrated |

---

## 1. speed-test-app-main

**Author:** Yacin (Yac0z) | **License:** MIT

### Technology Stack
- **Frontend:** Next.js 16 (App Router), React 19, TypeScript 5, Tailwind CSS 4
- **Speed Test Engine:** `@cloudflare/speedtest` (browser SDK) + custom `packages/core` engine using direct Cloudflare edge HTTP
- **Database:** PostgreSQL + Drizzle ORM
- **Auth:** Clerk (optional)
- **Charts:** lightweight-charts
- **CLI:** Commander.js + Chalk + Ora
- **MCP:** @modelcontextprotocol/sdk

### Useful Modules
- `packages/core/src/engine.ts` — Clean, well-documented speed test engine (ping/download/upload phases, parallel connections, adaptive chunk sizing)
- `src/hooks/useSpeedTest.ts` — React hook wrapping Cloudflare Speed Test SDK with live progress
- `src/lib/quality.ts` — Transparent quality scoring (0-100, A-F grade) with documented weights
- `src/components/speed-test/` — SpeedGauge (SVG neon gauge), SpeedTestDashboard, TestResults, QualityScore
- `src/components/history/` — SpeedChart, StatsSummary, DateFilter, ExportButton
- `src/models/Schema.ts` — Drizzle schema for speed_test_results, user_preferences, servers
- `src/app/[locale]/(marketing)/api/speed/` — API routes for download, upload, ping, cloudflare

### Build/Test Status
- Has comprehensive test suite (Vitest + Playwright)
- Requires Node.js >= 20
- Many heavy dev dependencies (Storybook, Sentry, Arcjet) — most not needed for integration

### Security Concerns
- Clerk auth is optional; can be replaced with simpler JWT
- `.env` files present — must not be copied

### Integration Decision: **INTEGRATE SELECTED COMPONENTS**
This is the strongest speed test implementation. We will reuse:
- The quality scoring algorithm (`quality.ts`)
- The SpeedGauge component (adapted styling)
- The history charting patterns
- The speed test engine logic (Cloudflare-based, works in browser)

---

## 2. UrbanMesh-main

**Author:** Arpon Biswas | **License:** MIT

### Technology Stack
- **Frontend:** Next.js 16 (App Router), React 19, TypeScript 5, Tailwind CSS 4, Leaflet 1.9 + react-leaflet 5 + react-leaflet-cluster
- **Backend:** Python 3.10+, FastAPI, SQLModel, Pydantic
- **Database:** PostgreSQL + PostGIS
- **Auth:** JWT (jose) + Bcrypt

### Useful Modules
- `frontend/app/components/MapView.tsx` — Full map with marker clustering, click-to-pin, report form modal, auth gate
- `frontend/app/components/MapClickHandler.tsx` — Map click coordinate capture
- `frontend/app/components/MapControls.tsx` — Zoom/locate controls with glassmorphism styling
- `frontend/app/components/IssueMapModal.tsx` — Admin issue location modal
- `frontend/app/context/AuthContext.tsx` — Global auth state management
- `backend/main.py` — FastAPI routes for auth, issues, admin
- `backend/models.py` — SQLModel schemas for User, Issue
- `backend/auth.py` — Password hashing + JWT utilities

### Build/Test Status
- Frontend has no test suite visible
- Backend is minimal but functional
- Hardcoded DB URL in `database.py` — needs env var config

### Security Concerns
- Hardcoded JWT secret in `auth.py` — must be moved to env
- Hardcoded DB credentials in `database.py` — must be moved to env
- CORS restricted to localhost only

### Integration Decision: **REUSE SELECTED UI + BACKEND LOGIC**
This is the strongest community mapping implementation. We will reuse:
- MapView pattern (Leaflet + clustering + report form)
- AuthContext pattern for session management
- Backend issue submission/admin pattern (adapted to our schema)
- MapControls styling

---

## 3. opensafetymap-main

**Author:** Chad Ohman | **License:** MIT

### Technology Stack
- **Backend:** Node.js 20, TypeScript 5, Express 4, MySQL 8
- **Frontend:** Vanilla JS + ES6 modules, Leaflet.js + MarkerCluster
- **Auth:** OAuth 2.0 (Google, Apple, Mastodon, Bluesky)
- **Storage:** Amazon S3

### Useful Patterns
- Anonymous submission with email/phone follow-up
- Moderator review workflow (pending → approved/rejected)
- Severity-colored markers (green/orange/red)
- Hash-based shareable URLs
- Three-way dark mode toggle

### Integration Decision: **ARCHITECTURAL REFERENCE ONLY**
Stack mismatch (Express + MySQL + vanilla JS). The moderation workflow and anonymous reporting patterns are valuable references but will be re-implemented in our chosen stack (FastAPI + PostgreSQL + Next.js).

---

## 4. internet-monitor-main

**Author:** Mai Tan Duc | **License:** MIT

### Technology Stack
- **Backend:** Python 3.12, FastAPI, async monitoring, SQLite
- **Frontend:** React 18 + TypeScript, Vite, Tailwind CSS 3, Recharts
- **CLI:** Click + httpx
- **Packaging:** systemd service

### Useful Patterns
- Burst probing (10-20 paced ICMP/TCP probes per check)
- RFC 3550 jitter calculation
- Quality classification (excellent/good/fair/poor thresholds)
- Two-tier storage (raw + hourly downsampled)
- Stability scoring (IQR + loss based)
- Outage detection with threshold checks

### Integration Decision: **ARCHITECTURAL REFERENCE ONLY**
This is a desktop/system-level monitor (ICMP sockets, systemd). Not suitable for browser-based cellular network testing. However, the quality classification thresholds and stability scoring formulas are excellent references for our diagnosis engine.

---

## 5. drone-map-main

**Author:** ashwin-90 | **License:** MIT (implied)

### Technology Stack
- **Frontend:** React 19 + TypeScript, Vite 7, Tailwind CSS 3, Leaflet 1.9 + react-leaflet 5
- **Testing:** Playwright

### Useful Patterns
- Layer switching (Satellite/Street)
- Location search with map centering
- Zoom controls
- GeoJSON export
- Responsive mobile/desktop UI

### Integration Decision: **REUSE MAPPING UI PATTERNS**
Client-only app with no backend. The layer switching and search patterns are useful references but will be re-implemented within our UrbanMesh-derived map component.

---

## 6. FiberTest-main

**Author:** henglyrepo | **License:** MIT (referenced in README, no LICENSE file present)

### Technology Stack
- **Frontend:** Next.js 16, React 19, TypeScript 5, Tailwind CSS 4, Recharts
- **Speed Test:** Custom CDN-based (Cloudflare, Hetzner, OVH) using XHR

### Assessment
- Duplicate functionality with speed-test-app-main
- Inferior engine (XHR-based, single-file downloads vs parallel adaptive streaming)
- No database persistence
- No history feature
- Glassmorphism UI is visually appealing but less functional

### Integration Decision: **REJECT**
Fully superseded by speed-test-app-main. The glassmorphism styling may inspire our visual design, but no code will be reused.

---

## Duplicate Functionality Analysis

### speed-test-app vs FiberTest
Both provide browser-based speed testing. **speed-test-app is superior** because:
1. Uses `@cloudflare/speedtest` SDK with parallel adaptive connections
2. Has database persistence (Drizzle + PostgreSQL)
3. Has history/charts feature
4. Has quality scoring
5. Has CLI and MCP server extensions

FiberTest uses simple XHR downloads from fixed CDN endpoints — less accurate, no persistence.

**Decision:** Use speed-test-app as the primary speed test engine. Discard FiberTest.

### UrbanMesh vs OpenSafetyMap vs DroneMap
All three provide mapping functionality. **UrbanMesh is superior** because:
1. Full-stack (frontend + backend + auth)
2. Marker clustering
3. Report submission workflow
4. Admin dashboard
5. Modern Next.js 16 + React 19 stack (matches speed-test-app)

OpenSafetyMap uses vanilla JS + Express + MySQL (stack mismatch). DroneMap is client-only.

**Decision:** Use UrbanMesh as the primary mapping foundation. Reference OpenSafetyMap for moderation patterns.

---

## Final Integration Matrix

| JIOPULSE Module | Source Repository | Reuse Type |
|-----------------|-------------------|------------|
| Speed Test Engine | speed-test-app | Direct integration |
| Quality Score | speed-test-app | Direct integration |
| Speed Gauge UI | speed-test-app | Adapted styling |
| History Charts | speed-test-app | Adapted |
| Community Map | UrbanMesh | Direct integration |
| Report Submission | UrbanMesh | Direct integration |
| Auth System | UrbanMesh | Adapted (JWT) |
| Admin Dashboard | UrbanMesh | Adapted |
| Diagnosis Engine | internet-monitor (reference) | Re-implemented |
| Quality Classification | internet-monitor (reference) | Re-implemented |
| Map Layer Switching | drone-map (reference) | Re-implemented |
| Moderation Workflow | opensafetymap (reference) | Re-implemented |
