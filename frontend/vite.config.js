import { fileURLToPath, URL } from "node:url";
import { readFileSync } from "node:fs";
import react from "@vitejs/plugin-react";
import { TanStackRouterVite } from "@tanstack/router-plugin/vite";
import { defineConfig } from "vite";

// Every runtime dependency is bundled at startup.
const apiProxy = {
  "/api": {
    target: process.env.API_PROXY_TARGET || "http://127.0.0.1:8000",
    changeOrigin: true,
  },
};
const NOT_PREBUNDLED = new Set(["react", "react-dom", "@tanstack/react-router", "tailwindcss-animate"]);
const { dependencies } = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));
const PREBUNDLE = Object.keys(dependencies).filter((name) => !NOT_PREBUNDLED.has(name));

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  optimizeDeps: { include: PREBUNDLE },
  plugins: [TanStackRouterVite({ autoCodeSplitting: true }), react()],
  server: {
    port: 5173,
    host: "0.0.0.0",
    proxy: apiProxy,
  },
  preview: { host: "0.0.0.0", proxy: apiProxy },
  build: {
    outDir: "dist",
    sourcemap: true,
  },
});
