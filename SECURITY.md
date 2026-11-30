# Security Policy — JIOPULSE

At **PULSEFORGE**, the security of JIOPULSE and the privacy of its users are top priorities. This document outlines our security practices, supported versions, and how to report vulnerabilities.

---

## 🛡️ Security Practices

JIOPULSE is built with security-by-design principles. Key measures implemented in the codebase:

### Authentication & Authorization
- **JWT-based authentication** (PyJWT) with configurable expiry
- **Bcrypt** password hashing with salt
- **Admin-gated** endpoints for moderation and user management
- **Session versioning** for revocation support
- Password reset challenges with expiration

### Data Protection
- **CORS** restricted to explicit origins (wildcards rejected)
- **Input validation** via Pydantic models on all endpoints
- **Rate limiting** on authentication and public speed-test endpoints
- **Audit logging** for sensitive operations
- **Secrets** managed via environment variables (`.env`, never committed)

### Privacy by Design
- Community report coordinates **rounded to 0.01°** (~1km granularity)
- **Low-count cluster suppression** (< 3 reports per cell) on public map
- **Data source tagging** (`real` vs `demo`) to prevent data mixing
- **User-controlled retention** (30/60/90/180/365 days)
- **Account deletion** permanently removes contributed data
- **Demo data** is clearly labelled and excluded from analytics

### Infrastructure
- **HTTPS required** for production deployment
- **Single-origin reverse proxy** pattern (Nginx examples provided)
- **Database separation** — SQLite for dev, PostgreSQL for production
- **No migration on startup** in production (`create_all` disabled)

---

## 🚨 Reporting a Vulnerability

We take security reports seriously. If you discover a potential vulnerability, **please do NOT open a public issue**.

### How to Report

1. **Email** the PULSEFORGE team at: **security@jiopulse.dev** (replace with your contact)
2. Include:
   - A clear description of the vulnerability
   - Steps to reproduce (if applicable)
   - Potential impact
   - Suggested fix (optional)
3. You will receive an **acknowledgment within 48 hours**
4. We will provide a **status update within 5 business days**
5. A **resolution timeline** will be communicated based on severity

### What to Expect

| Severity | Target Response | Target Resolution |
|----------|-----------------|-------------------|
| **Critical** (RCE, auth bypass, data leak) | 24 hours | 7 days |
| **High** (privilege escalation, injection) | 48 hours | 14 days |
| **Medium** (XSS, CSRF, info disclosure) | 5 days | 30 days |
| **Low** (best practices, minor issues) | 10 days | Next release |

### Recognition

With your permission, we'd like to acknowledge your contribution in our security advisories. Credit is always optional.

---

## ⚠️ Out of Scope

The following are **not** considered vulnerabilities in JIOPULSE:

- The speed test measures **browser-to-API-server** path, not certified ISP line speed (documented limitation)
- Browser-submitted metrics are **self-reported** and cannot be independently certified
- Demo data is simulated and clearly labelled
- Public community reports include coarse coordinates by design (privacy trade-off documented)
- Password-reset email delivery is **not configured** in the current release

---

## 🔐 Secure Deployment Checklist

Before deploying JIOPULSE to production:

- [ ] Set `APP_ENV=production`
- [ ] Generate a **unique, random `SECRET_KEY`** (≥ 32 characters)
- [ ] Configure `BACKEND_CORS_ORIGINS` to exact frontend origin(s)
- [ ] Use **PostgreSQL** (not SQLite) with a dedicated, restricted DB user
- [ ] Provision a **valid TLS certificate** (HTTPS required)
- [ ] Set up a **reverse proxy** (Nginx) with rate/bandwidth limits
- [ ] **Never** run `seed_demo.py` on production
- [ ] **Never** commit `.env` or database files
- [ ] Review and test **schema migrations** before rollout
- [ ] Enable **monitoring and alerting**
- [ ] Configure **backups** with tested restore procedures

See `deploy/*.conf.example` for reverse-proxy configurations.

---

## 📜 Data Retention & Deletion

JIOPULSE respects user data lifecycle:

- Users can set **data retention** preferences (30–365 days)
- **Account deletion** (`DELETE /api/v1/users/me`) permanently removes contributed data
- **Retention sweep** script (`scripts/retention_sweep.py`) enforces expiry
- Public community reports and saved reports: **90-day** lifetime
- Complaint records and audit logs: **365-day** lifetime

> ⚠️ Deletion does **not** erase already-downloaded exports, caches, external logs, or database backups.

---

## 🔄 Security Updates

Security patches will be released as soon as possible after verification. Follow the repository or check the [CHANGELOG.md](CHANGELOG.md) for updates.

---

## 📚 Related Documentation

- [README.md](README.md) — Setup and security notes
- [docs/DEPLOYMENT_BLOCKERS.md](docs/DEPLOYMENT_BLOCKERS.md) — Production readiness
- [backend/PHASE3_PRIVACY.md](backend/PHASE3_PRIVACY.md) — Privacy operations
- [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) — Third-party licenses

---

**Thank you for helping keep JIOPULSE and its users safe.**

**— The PULSEFORGE Team**
