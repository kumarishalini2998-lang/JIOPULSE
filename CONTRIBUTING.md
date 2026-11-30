# Contributing to JIOPULSE

Thank you for considering contributing to **JIOPULSE** — the network experience intelligence platform by **PULSEFORGE**. This document outlines how you can help make JIOPULSE better for everyone.

Whether you're fixing a bug, adding a feature, improving documentation, or reporting an issue, your contributions are welcome and appreciated.

---

## 🚀 Quick Start

1. **Fork** the repository
2. **Clone** your fork locally
3. Create a **feature branch** (`git checkout -b feature/amazing-feature`)
4. Make your changes
5. **Test** thoroughly
6. **Commit** your changes (`git commit -m 'Add some amazing feature'`)
7. **Push** to your fork (`git push origin feature/amazing-feature`)
8. Open a **Pull Request**

---

## 🛠️ Development Setup

### Prerequisites

- **Python 3.10+** (for backend)
- **Node.js 20+** (for frontend; Node 22 recommended)
- **Git**

### Backend

```bash
cd backend
pip3 install -r requirements.txt
# Optional: seed demo data (local only)
python3 -m app.utils.seed_demo
# Start the server
python3 -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

API docs available at `http://localhost:8000/docs`.

### Frontend

```bash
cd frontend
npm ci
npm run dev -- --host 0.0.0.0
```

Frontend runs at `http://localhost:5173` and proxies `/api` to the backend.

---

## 🧪 Testing

We value quality. Please run tests before submitting a PR.

### Backend Tests

```bash
cd backend
python3 -m unittest discover -s tests -v
```

### Frontend Tests

```bash
cd frontend
npm run test:unit          # Node-level unit tests
npm run test:e2e           # Playwright end-to-end tests
npm run test:a11y          # Accessibility tests
npm run lint               # ESLint (quiet mode)
npm run build              # Production build check
```

> ⚠️ **Note:** The broad `unittest discover` suite shares global test-rate-limit state. If unrelated registration tests fail, run modules in isolation.

---

## 📐 Code Style

### Backend (Python)

- Follow **PEP 8** guidelines
- Use **type hints** where practical
- The project uses **Ruff** for linting — keep `.ruff_cache/` out of commits
- Docstrings for public functions and services

### Frontend (JavaScript/JSX)

- Follow the existing **ESLint** config (`eslint.config.js`)
- Use **functional components** with hooks
- Keep components small and focused
- Use the existing **shadcn/ui** component library (`src/components/ui/`)
- Add tests for new lib/api modules

---

## 🌿 Branching Model

We follow a simple, hackathon-friendly workflow:

| Branch | Purpose |
|--------|---------|
| `main` | Stable, production-ready code |
| `feature/*` | New features and enhancements |
| `fix/*` | Bug fixes |
| `docs/*` | Documentation changes |
| `test/*` | Test additions or improvements |

---

## 📝 Commit Messages

Write clear, meaningful commit messages:

- ✅ `feat: add area comparison analytics endpoint`
- ✅ `fix: correct community clusters query for SQLite`
- ✅ `docs: update deployment blockers section`
- ❌ `fixed stuff` / `wip` / `update`

---

## 🐛 Reporting Bugs

Use the **Bug Report** issue template. Include:

- **Steps to reproduce**
- **Expected vs. actual behavior**
- **Environment** (OS, Python/Node versions, browser)
- **Logs or screenshots** if applicable

---

## 💡 Suggesting Features

Use the **Feature Request** issue template. Include:

- **The problem** you're trying to solve
- **Proposed solution**
- **Alternatives considered**
- **Additional context**

---

## 📄 Pull Request Process

1. Ensure your branch is up to date with `main`
2. Add or update tests as needed
3. Update documentation if behavior changes
4. Ensure all tests pass
5. Write a clear PR description with:
   - What the change does
   - Why it's needed
   - Any testing performed
   - Screenshots (for UI changes)

---

## 🔒 Security

Do **not** submit secrets, credentials, or personal data in PRs. See [SECURITY.md](SECURITY.md) for our security policy and how to report vulnerabilities responsibly.

---

## 🤝 Code of Conduct

Please be respectful and constructive. See our [Code of Conduct](CODE_OF_CONDUCT.md).

---

## 📚 Resources

- [README.md](README.md) — Project overview and setup
- [docs/TECHNICAL_ARCHITECTURE.md](docs/TECHNICAL_ARCHITECTURE.md) — System design
- [docs/PROGRESS.md](docs/PROGRESS.md) — Development status
- [API Documentation](http://localhost:8000/docs) — OpenAPI/Swagger (when backend is running)

---

## 🙏 Thank You!

Every contribution — big or small — helps JIOPULSE grow. Whether it's a one-line fix, a documentation improvement, or a thoughtful bug report, you're helping build a better network experience for everyone.

**— The PULSEFORGE Team**
