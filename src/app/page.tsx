"use client";

import dynamic from "next/dynamic";

// СЫТО — чистый SPA на localStorage/Canvas, поэтому рендерим только на клиенте,
// чтобы избежать SSR-различий с localStorage и canvas-шейдером.
const SytoApp = dynamic(() => import("@/syto/App"), { ssr: false });

export default function Page() {
  return <SytoApp />;
}
