import "./globals.css";
import type { Metadata, Viewport } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import RouteAwakening from "@/components/RouteAwakening";

const inter = Inter({ subsets: ["latin"], variable: "--font-body", display: "swap" });
const grotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-heading", display: "swap" });

export const metadata: Metadata = { title: "CorridorPulse", description: "The heartbeat of the commute. Live commuter reports for Festac ↔ Mile 2 ↔ Yaba.", manifest: "/manifest.json", icons: { apple: "/icon-192.png" },  verification: {
  google: 'hXzlGvi2jcavQG-oH9gO7EqDIYEpGJAARl9CBDm2YZQ',
},};
export const viewport: Viewport = {
  width: "device-width", initialScale: 1, viewportFit: "cover",
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#F2F0E9" }, { media: "(prefers-color-scheme: dark)", color: "#171B20" }],
};

// Runs before the page paints, so there is no white flash: use the saved choice, otherwise the phone's setting.
const themeScript = `try{var t=localStorage.getItem("cp_theme");if(t!=="light"&&t!=="dark"){t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: the script above (and browser extensions) edit <html> before React loads
    <html lang="en" className={`${inter.variable} ${grotesk.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body><RouteAwakening />{children}</body>
    </html>
  );
}
