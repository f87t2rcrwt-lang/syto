import type { Metadata, Viewport } from "next";
import "./globals.css";
/* Mulish — ближайший открытый аналог Museo Sans Cyrl (шрифт Food.ru) */
import "@fontsource-variable/mulish";
import "@/syto/styles.css";

export const metadata: Metadata = {
  title: "СЫТО — что приготовить семье",
  description:
    "СЫТО — что приготовить семье: рацион, калории, рецепты, корзина и доставка из любимых магазинов.",
  keywords: ["СЫТО", "меню", "рецепты", "семья", "калории", "доставка продуктов"],
  authors: [{ name: "СЫТО" }],
  manifest: "/manifest.webmanifest",
  applicationName: "СЫТО",
  appleWebApp: { capable: true, title: "СЫТО", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#F8F8F8",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
