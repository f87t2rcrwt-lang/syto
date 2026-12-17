import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // NEXT_DIST_DIR позволяет проверить прод-сборку в изолированной папке,
  // не затирая .next работающего dev-сервера (проверка деплоя).
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // typescript.ignoreBuildErrors удалён (P0): проверка типов снова обязательна
  // при сборке — проект проходит `tsc --noEmit` без ошибок, скрывать нечего.
  reactStrictMode: false,
  async headers() {
    return [
      {
        // HTML оболочки всегда свежий: иначе CDN/браузер кэшируют старую версию
        // (по умолчанию Next ставит s-maxage=31536000 — новый таб показывает старое).
        source: "/",
        headers: [
          { key: "Cache-Control", value: "no-store, must-revalidate" },
        ],
      },
      {
        // Service worker и манифест тоже должны обновляться мгновенно.
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-store, must-revalidate" },
        ],
      },
      {
        source: "/manifest.webmanifest",
        headers: [
          { key: "Cache-Control", value: "no-cache, must-revalidate" },
        ],
      },
    ];
  },
};

export default nextConfig;
