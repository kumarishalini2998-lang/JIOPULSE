# 🎬 JIOPULSE — Live Demo Walkthrough

A step-by-step guide to demonstrating JIOPULSE at the **JioCoder Hackathon 2026**.

**Team:** PULSEFORGE  
**Duration:** ~8–10 minutes  
**Audience:** Judges, mentors, fellow hackers

---

## 🎯 Demo Goal

Show how JIOPULSE turns raw network data into **actionable intelligence** — for the individual user, the community, and the operator.

---

## 🛠️ Pre-Demo Setup (5 min)

### 1. Start the Backend

```bash
cd backend
pip3 install -r requirements.txt          # first time only
python3 -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

Verify: open `http://localhost:8000/docs` → Swagger UI loads.

### 2. Start the Frontend

```bash
cd frontend
npm ci                                    # first time only
npm run dev -- --host 0.0.0.0
```

Verify: open `http://localhost:5173` → Landing page loads.

### 3. (Optional) Seed Demo Data

If you want rich demo data pre-loaded (10 Indian cities, 40+ tests):

```bash
cd backend
python3 -m app.utils.seed_demo
```

> ⚠️ Only for local demo. Never run on production.

### 4. Prepare Accounts

- **Demo user:** `demo@jiopulse.com` / `demo123` (if seeded)
- **Admin:** `admin@jiopulse.com` / `admin123` (if seeded)
- Or register a fresh account during the demo.

---

## 🎬 Demo Script

### Scene 1: Landing & Instant Speed Test (1 min)

**Narration:** *"Every great network experience starts with visibility. JIOPULSE gives you that in seconds — no signup required."*

1. Open the landing page (`http://localhost:5173`)
2. Highlight the **hero** and the instant speed test call-to-action
3. Click **Run Speed Test** (or navigate to Speed Test)
4. Let the test run; show download/upload/latency/jitter updating live
5. Show the **quality grade (A–F)** result

**Key point:** Instant, no-install, browser-based measurement.

---

### Scene 2: Diagnosis — From Numbers to Answers (1.5 min)

**Narration:** *"A number tells you *what*. Diagnosis tells you *why* — and *what to do*."*

1. After the speed test, navigate to **Diagnosis**
2. Show the breakdown:
   - **Condition** (e.g., `high_latency`, `unstable`, `normal`)
   - **Severity** (low / medium / high / critical)
   - **Evidence** (the actual metrics that triggered it)
   - **Explanations** (likely causes)
   - **Recommendations** (actionable next steps)
3. Emphasize: **rules-based, transparent, no black-box AI**

**Key point:** Turns raw metrics into plain-English, actionable insight.

---

### Scene 3: Personal Analytics Dashboard (1.5 min)

**Narration:** *"One test is a snapshot. Trends tell the story."*

1. Log in (demo account or fresh registration)
2. Navigate to **Dashboard / Analytics**
3. Show:
   - **KPI cards** (avg download, latency, quality grade)
   - **30-day trend chart** (download/upload over time)
   - **Latency & jitter bars**
   - **Area comparison** (your ISP vs. others)
   - **Recent tests** list
4. Point out the **quality grade history** (A–F over time)

**Key point:** Track your network health over time, spot regressions.

---

### Scene 4: Community Map — Collective Intelligence (1.5 min)

**Narration:** *"One complaint is noise. Thousands of reports reveal the truth."*

1. Navigate to **Community Map**
2. Show the Leaflet map with issue markers/clusters
3. Zoom into a city (e.g., Mumbai, Delhi, Bangalore)
4. Show the **Area Panel** with aggregated issue counts
5. Highlight **privacy**: coarse coordinates, cluster suppression (< 3 reports)
6. Submit a quick **community report** (choose issue type, severity)

**Key point:** Crowdsourced fault detection at scale, privacy-preserving.

---

### Scene 5: One-Click Diagnostic Report (1 min)

**Narration:** *"When you call support, you need proof. JIOPULSE gives you evidence in one click."*

1. Navigate to **Reports**
2. Generate a report for a saved test
3. Show the report preview: test results, diagnosis, recommendations
4. **Download the PDF**
5. Open the PDF to show it's a complete, shareable document

**Key point:** Evidence-based support escalation, no more "it was fine yesterday."

---

### Scene 6: JioCare Assistant (1 min)

**Narration:** *"Getting help should be fast. JIOPULSE connects you to the right support, and tracks your case."*

1. Navigate to **JioCare**
2. Show official support links (Jio helpline, store locator, etc.)
3. Log a **private complaint case** in-app
4. Show case status tracking (submitted → in_progress → resolved)

**Key point:** Self-service support hub, organized history, no operator integration needed.

---

### Scene 7: Admin Panel & Moderation (1 min)

**Narration:** *"Behind the scenes, operators get ground-truth intelligence and manage community quality."*

1. Log in as **admin** (`admin@jiopulse.com`)
2. Navigate to **Admin**
3. Show:
   - **Platform stats** (users, tests, reports)
   - **Moderation queue** (approve/reject community reports)
   - **User list**
4. Approve or reject a pending report → show it updates the public map

**Key point:** Operator visibility + community quality control.

---

### Scene 8: Security & Privacy (0.5 min)

**Narration:** *"Trust is a feature. JIOPULSE is built privacy-first."*

1. Briefly mention:
   - JWT + bcrypt auth
   - User-controlled data retention (30–365 days)
   - Account deletion (`DELETE /api/v1/users/me`)
   - Coarse geolocation (~1km)
   - Demo vs. real data tagging

**Key point:** Privacy by design, not an afterthought.

---

## 🏁 Closing (0.5 min)

**Narration:** *"JIOPULSE turns every user into a network sensor — empowering users with insight, communities with signal, and operators with ground truth. This is the future of connectivity intelligence. Thank you."*

- Point to the repo: `github.com/<your-username>/JIOPULSE`
- Mention: open-source under MIT, by **Team PULSEFORGE**

---

## 🎤 Judge Q&A Prep

| Likely Question | Short Answer |
|-----------------|-------------|
| **How is this different from Ookla/Speedtest?** | We add diagnosis, community intelligence, reports, and operator insights — not just a number. |
| **Is the speed test accurate?** | It measures browser-to-server path. We're transparent it's not certified ISP line speed; host a capable remote server for internet-path measurements. |
| **How do you protect privacy?** | Coarse geolocation (~1km), cluster suppression, user retention controls, account deletion, demo/real tagging. |
| **Can this scale to millions?** | Architecture is production-ready: FastAPI async, PostgreSQL, Nginx reverse proxy, rate limiting. |
| **What about false community reports?** | Admin moderation queue; only approved/resolved reports are public. |
| **Is there ML/AI?** | Diagnosis is rules-based and transparent now; ML anomaly detection is on the roadmap. |
| **How does this help Jio specifically?** | Ground-truth network intelligence, reduced support load, proactive outage detection, data-driven capacity planning. |

---

## 📋 Demo Checklist

- [ ] Backend running on port 8000
- [ ] Frontend running on port 5173
- [ ] Demo data seeded (optional but recommended)
- [ ] Demo + admin accounts ready
- [ ] PDF download working
- [ ] Community map populated
- [ ] Swagger docs accessible (`/docs`)
- [ ] Screenshare ready (1080p, browser full-screen)
- [ ] Backup: screenshots/video if live demo fails

---

## 🆘 Backup Plan

If the live demo fails:

1. **Pre-record a 3-min screen capture** of the full flow
2. **Have screenshots** of each scene ready
3. **Keep Swagger `/docs`** open as fallback to show API structure
4. **Point to the code** — architecture, tests, security

---

**Good luck, PULSEFORGE! Go feel the pulse. 🚀**
