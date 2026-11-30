# Integration Plan — JIOPULSE

## Stage 1: Repository Inspection ✅ COMPLETE

All six repositories extracted and audited. See `REPOSITORY_AUDIT.md` for details.

## Stage 2: Component Selection ✅ COMPLETE

### Selected Sources

| Component | Source | Action |
|-----------|--------|--------|
| Speed test engine (browser) | speed-test-app (`@cloudflare/speedtest`) | Integrate directly |
| Quality score algorithm | speed-test-app (`src/lib/quality.ts`) | Port to backend + frontend |
| Speed gauge UI | speed-test-app (`SpeedGauge.tsx`) | Adapt styling to JIOPULSE theme |
| History charting | speed-test-app (`SpeedChart.tsx`) | Rebuild with Recharts |
| Community map | UrbanMesh (`MapView.tsx`) | Integrate + extend |
| Report submission form | UrbanMesh (`MapView.tsx` inline form) | Extract to component |
| Auth context | UrbanMesh (`AuthContext.tsx`) | Adapt to our JWT system |
| Backend auth | UrbanMesh (`auth.py`) | Rebuild with PyJWT |
| Issue moderation | UrbanMesh (`main.py` admin routes) | Extend for our schema |
| Quality classification | internet-monitor (README thresholds) | Port to diagnosis engine |
| Map layers/search | drone-map (README patterns) | Re-implement in map component |
| Moderation workflow | opensafetymap (README) | Re-implement |

### Rejected

- **FiberTest** — Duplicate speed test with inferior engine
- **opensafetymap full stack** — Node/Express/MySQL stack mismatch
- **internet-monitor full stack** — Desktop/system-level, not browser-compatible
- **drone-map full stack** — Client-only, no backend

## Stage 3: Architecture Establishment ✅ COMPLETE

See `TECHNICAL_ARCHITECTURE.md` for the full design.

**Key decisions:**
- Single frontend: Next.js 16 (App Router) + React 19 + TypeScript + Tailwind 4
- Single backend: FastAPI + Python 3.12 + SQLAlchemy + Pydantic
- Single database: PostgreSQL
- Maps: Leaflet + react-leaflet + react-leaflet-cluster
- Charts: Recharts
- Auth: JWT + Bcrypt

## Stage 4: Build Order

1. **Backend foundation** — FastAPI app, database, models, auth
2. **Backend API** — All route modules
3. **Frontend foundation** — Next.js app, layout, theme, auth context
4. **Speed test module** — Port engine + gauge + results
5. **Diagnosis module** — Rules engine + UI
6. **Community map module** — Map + report form + clustering
7. **Analytics module** — Charts + trends
8. **Reports module** — Report generation + PDF export
9. **Support module** — JioCare assistant
10. **Admin module** — Issue intelligence dashboard
11. **Demo mode** — Seed data + demo entry point
12. **Integration testing** — Full user journey

## Stage 5: Data Integrity Rules

1. Every `network_tests` record has `source` = 'real' or 'demo'
2. Every `community_reports` record has `is_demo` boolean
3. Every `diagnoses` record has `source` field
4. Demo data is seeded with clearly identifiable timestamps/locations
5. Frontend displays "DEMO" badge on all simulated records
6. Real user data and demo data are queryable separately

## Stage 6: Privacy Rules

1. Community report coordinates rounded to 2 decimal places (~1.1km precision)
2. Geographic clusters with < 3 reports are suppressed
3. No personal user information exposed in map markers
4. Anonymous reports allowed (no user_id required)
5. Report descriptions scrubbed of obvious PII

## Stage 7: Testing Checklist

- [ ] Backend starts and serves API docs
- [ ] Database migrations run
- [ ] User registration + login works
- [ ] Speed test runs in browser and returns real measurements
- [ ] Test result persists to database
- [ ] Diagnosis generates from test data
- [ ] Community report submits and appears on map
- [ ] Map clusters display correctly
- [ ] Analytics charts render with real data
- [ ] Diagnostic report generates
- [ ] Demo mode loads sample data
- [ ] Mobile responsive layout works
- [ ] All navigation links functional
- [ ] All forms validate and submit
