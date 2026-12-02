import type { Metadata, Viewport } from "next";
import "./globals.css";
import "@fontsource-variable/manrope";
import "@fontsource-variable/unbounded";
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
  themeColor: "#faf6ef",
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
