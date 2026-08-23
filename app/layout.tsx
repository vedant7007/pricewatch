// Root layout: the three type personalities, dark ground, and the toast host.

import type { Metadata } from "next";
import { IBM_Plex_Mono, Instrument_Serif, Inter_Tight } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

/** Editorial display. Used for hero statements and major editorial moments only. */
const editorial = Instrument_Serif({
  variable: "--font-editorial",
  weight: ["400"],
  style: ["normal", "italic"],
  subsets: ["latin"],
  display: "swap",
});

/** Interface grotesk. Navigation, body, labels. */
const ui = Inter_Tight({
  variable: "--font-ui",
  subsets: ["latin"],
  display: "swap",
});

/** System monospace. Timestamps, ids, health values, technical metadata. */
const system = IBM_Plex_Mono({
  variable: "--font-system",
  weight: ["400", "500"],
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "NewsPulse",
  description:
    "Live news intelligence. NewsPulse watches a topic, reports what appeared, what dropped and what shifted, and shows the health of the extraction underneath.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="dark">
      <body className={`${editorial.variable} ${ui.variable} ${system.variable} antialiased`}>
        {children}
        <Toaster theme="dark" position="bottom-right" richColors closeButton />
      </body>
    </html>
  );
}
