import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const port = Number(env.VITE_DEV_PORT || 5173);
  const apiUrl = env.VITE_PROXY_TARGET || env.VITE_API_URL || "https://p309r7gr-8080.inc1.devtunnels.ms";

  return {
    plugins: [react()],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    server: {
      port,
      allowedHosts: [".devtunnels.ms", "localhost", "127.0.0.1"],
      proxy: {
        [env.VITE_API_BASE || "/api"]: {
          target: apiUrl,
          changeOrigin: true,
          ws: true,
        },
      },
    },
  };
});
