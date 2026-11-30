# Changelog — JIOPULSE

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to a hackathon-driven development cycle.

---

## [Unreleased]

### Added
- Full open-source project packaging: LICENSE (MIT), CONTRIBUTING, SECURITY, CODE_OF_CONDUCT
- Hackathon pitch deck (`PITCH.md`) and demo walkthrough (`DEMO.md`)
- GitHub issue templates (Bug Report, Feature Request) and PR template
- CI workflow (`.github/workflows/ci.yml`) and staging smoke test workflow

### Known Limitations
- Speed test measures browser-to-API-server path, not certified ISP line speed
- Password-reset email delivery not configured (endpoints return clear unavailable error)
- No general versioned migration/rollback framework; `phase2_report_links.sql` covers two columns only
- Browser-submitted metrics are self-reported and not independently certified

---

## [1.0.0] — 2026-11-28

### Added — Phase 3 (Frontend)
- React 19 + Vite SPA with TanStack Router (replaces Next.js prototype)
- Authentication pages: login, register, forgot/reset password
- Dashboard: analytics cards, trends chart, latency/jitter bars, area table, recent tests
- Speed test runner with manual input + quality grade display (A–F)
- Diagnosis view with condition, severity, evidence, explanations, recommendations
- Community map (Leaflet + clustering) with report submission form
- Reports page: generate and view diagnostic reports, PDF export
- JioCare assistance page: support links + private complaint tracking
- Admin dashboard: stats, moderation queue, user list
- Global search, mobile tab bar, responsive sidebar, dark/light theme
- Production build succeeds for all pages

### Added — Phase 2 (Backend)
- FastAPI backend with SQLite persistence (`jiopulse.db`)
- JWT + bcrypt authentication (register / login / me)
- Network test CRUD with quality scoring (A–F grades)
- Diagnosis engine: deterministic rules for latency, jitter, upload, download, instability, packet loss
- Analytics: summary, 30-day trends, ISP/server area comparison (with demo fallback)
- Community reports with moderation workflow (pending → approved/rejected/resolved)
- Geo-clustering with suppression (< 3 reports per coarse cell)
- Diagnostic report generation with PDF snapshot
- Support resources + private in-app complaint tracking
- Admin panel: stats, report moderation, user management
- Demo seed script (`scripts/seed_demo.py`)

### Added — Phase 3 Privacy & Retention
- User-controlled data retention preferences (30/60/90/180/365 days)
- Account deletion endpoint (`DELETE /api/v1/users/me`) with hard confirmation
- Retention sweep script (`scripts/retention_sweep.py`) for enforcing expiry
- Privacy endpoint (`GET /api/v1/users/me/privacy`) with aggregate counts
- Session versioning for revocation support
- Audit logging for moderation and case status updates

### Security
- CORS restricted to explicit origins (wildcards rejected)
- Rate limiting on auth and public speed-test endpoints
- Admin-gated moderation and case management endpoints
- Input validation via Pydantic on all endpoints
- Audit logs for sensitive operations
- Password reset challenge expiration and cleanup

### Testing
- 32 backend tests passing (unittest)
- 39 frontend Node-level tests passing
- Playwright E2E journeys, smoke, and accessibility tests
- ESLint (quiet) and Vite production build passing

### Documentation
- `docs/TECHNICAL_ARCHITECTURE.md` — stack, data model, integration plan
- `docs/PROGRESS.md` — development status and test results
- `docs/DEPLOYMENT_BLOCKERS.md` — production readiness checklist
- `docs/INTEGRATION_PLAN.md`, `REPOSITORY_AUDIT.md`, `PHASE3_RELEASE_STATUS.md`
- `THIRD_PARTY_NOTICES.md` — third-party license attribution
- Nginx production/staging/example configs in `deploy/`

### Changed
- Frontend migrated from Next.js prototype to React 19 + Vite SPA
- Direct REST API client replaces Base44 SDK integration
- Diagnosis response standardized: evidence, explanations, recommendations
- Community status/issue/map filters distinguish demo records

### Fixed
- `community/clusters` 500 error (`func.func` → `func.avg` for SQLite)
- Analytics empty for new users (added demo fallback)
- Community stats non-string keys (`getattr(enum, "value", str(...))`)

### Removed
- Base44 runtime and SDK integration
- TanStack Start server (single-origin SPA model)

---

## [0.1.0] — 2026-11-20 (Prototype)

### Added
- Initial repository inspection and architecture documentation
- Prototype stack selection (Next.js 16, FastAPI, PostgreSQL)
- Entity schemas under `frontend/base44/`

---

[Unreleased]: https://github.com/<your-username>/JIOPULSE/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/<your-username>/JIOPULSE/releases/tag/v1.0.0
[0.1.0]: https://github.com/<your-username>/JIOPULSE/releases/tag/v0.1.0
