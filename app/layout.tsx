import "./globals.css";
import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
export const metadata: Metadata = { title: "CorridorPulse", description: "Live crowdsourced traffic and fares: Festac ↔ Mile 2 ↔ Yaba", manifest: "/manifest.json", icons: { apple: "/icon-192.png" } };
export const viewport: Viewport = { themeColor: "#0f172a", width: "device-width", initialScale: 1 };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="en"><body className="bg-slate-950 text-white">{children}<Analytics /></body></html>);
}
