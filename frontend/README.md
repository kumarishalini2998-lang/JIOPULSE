# JIOPULSE frontend

React 19 + Vite SPA. The backend is FastAPI; there is no Base44 runtime or TanStack Start server in this unified version. See the root `README.md` for backend setup, deployment, security requirements and known limitations.

## Local development

Start the backend on port 8000 as described in the root guide. Then:

```bash
npm ci
npm run dev -- --host 0.0.0.0
```

Open `http://localhost:5173`. Vite proxies `/api` to `http://127.0.0.1:8000`. Set `API_PROXY_TARGET` if the backend runs elsewhere. For remote browsers use the frontend's server address, not `localhost`.

## Checks and build

```bash
node --test src/api/restClient.test.js src/lib/networkTest.test.js
npx eslint src --quiet
npm run build
```

The static build is written to `dist/`. In production serve it and proxy `/api/v1` and `/api/net` to FastAPI over a single HTTPS origin. Never expose a development server or ship secrets in `VITE_*` settings.

Network readings are browser-submitted measurements of the browser-to-API path, not certified ISP line-speed measurements. Demo records are simulated and opt-in. Password-reset email and operator/JioCare complaint submission are not configured.
