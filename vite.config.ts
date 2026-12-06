import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
import { handleApiRequest } from "./server/router";

function neonApiDevPlugin(): Plugin {
  return {
    name: "acessogym-neon-api",
    configureServer(server) {
      const env = loadEnv(server.config.mode, process.cwd(), "");
      for (const [key, val] of Object.entries(env)) {
        if (process.env[key] === undefined) {
          process.env[key] = val;
        }
      }

      server.middlewares.use((req, res, next) => {
        if (!req.url?.startsWith("/api/")) {
          next();
          return;
        }
        void handleApiRequest(req, res).catch(next);
      });
    },
  };
}

export default defineConfig({
  plugins: [
    neonApiDevPlugin(),
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icon.svg"],
      manifest: {
        name: "AcessoGym — Controlo de Portaria e Mensalidades",
        short_name: "AcessoGym",
        description: "Controlo de acessos por QR Code, mensalidades e caixa para ginásios em Angola.",
        theme_color: "#133625",
        background_color: "#F5F5F0",
        display: "standalone",
        orientation: "portrait",
        lang: "pt-AO",
        icons: [
          {
            src: "icon.svg",
            sizes: "any",
            type: "image/svg+xml",
            purpose: "any maskable",
          },
        ],
      },
    }),
  ],
  build: {
    target: "es2022",
  },
});
