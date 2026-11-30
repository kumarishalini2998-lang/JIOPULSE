# Third-Party Notices — JIOPULSE

JIOPULSE integrates and adapts code from the following open-source projects. All licenses are preserved below.

---

## 1. speed-test-app

**Copyright (c) 2026 Yacin (Yac0z)**
**License: MIT**

Components integrated:
- Speed test engine logic (`packages/core/src/engine.ts`)
- Quality score algorithm (`src/lib/quality.ts`)
- Speed gauge UI (`src/components/speed-test/SpeedGauge.tsx`)
- Speed test React hook (`src/hooks/useSpeedTest.ts`)
- Database schema patterns (`src/models/Schema.ts`)

### MIT License Text

```
MIT License

Copyright (c) 2026 Yacin

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

## 2. UrbanMesh

**Copyright (c) 2026 Arpon Biswas**
**License: MIT**

Components integrated:
- Community map UI (`frontend/app/components/MapView.tsx`)
- Map click handler (`frontend/app/components/MapClickHandler.tsx`)
- Map controls (`frontend/app/components/MapControls.tsx`)
- Auth context pattern (`frontend/app/context/AuthContext.tsx`)
- Backend auth utilities (`backend/auth.py`)
- Issue model patterns (`backend/models.py`)
- Admin route patterns (`backend/main.py`)

### MIT License Text

```
MIT License

Copyright (c) 2026 Arpon Biswas

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

## 3. Internet Monitor

**Copyright (c) 2026 Mai Tan Duc**
**License: MIT**

Referenced for architectural patterns (not directly integrated):
- Burst probing methodology
- RFC 3550 jitter calculation
- Quality classification thresholds
- Stability scoring formulas

### MIT License Text

```
MIT License

Copyright (c) 2026 Mai Tan Duc

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

## 4. Open Safety Map

**Copyright (c) 2026 Chad Ohman**
**License: MIT**

Referenced for architectural patterns (not directly integrated):
- Anonymous reporting workflow
- Moderator review queue
- Severity-based marker coloring

### MIT License Text

```
MIT License

Copyright (c) 2026 Chad Ohman

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

## 5. Drone Map

**Copyright (c) 2026 ashwin-90**
**License: MIT (per README)**

Referenced for UI patterns (not directly integrated):
- Map layer switching
- Location search
- Zoom controls

---

## 6. FiberTest

**Copyright (c) 2026 henglyrepo**
**License: MIT (per README)**

**NOT INTEGRATED** — Rejected due to duplicate functionality with speed-test-app. No code reused.

---

## External Libraries Used

| Library | License | Purpose |
|---------|---------|---------|
| Next.js | MIT | Frontend framework |
| React | MIT | UI library |
| TypeScript | Apache 2.0 | Type system |
| Tailwind CSS | MIT | Styling |
| Leaflet | BSD-2-Clause | Maps |
| react-leaflet | BSD-2-Clause | React-Leaflet binding |
| react-leaflet-cluster | MIT | Marker clustering |
| Recharts | MIT | Charts |
| FastAPI | MIT | Backend framework |
| SQLAlchemy | MIT | ORM |
| Pydantic | MIT | Validation |
| PyJWT | MIT | JWT tokens |
| Bcrypt | Apache 2.0 | Password hashing |
| @cloudflare/speedtest | MIT | Speed test engine |
| Lucide React | ISC | Icons |

---

## Trademark Disclaimer

JIOPULSE is an independent prototype and is NOT affiliated with, endorsed by, or officially connected to Reliance Jio or any telecommunications provider. "Jio" is a trademark of Reliance Jio Infocomm Limited. This project uses the name "JIOPULSE" as a demo branding for hackathon purposes only and makes no claim of access to private Jio network infrastructure.
