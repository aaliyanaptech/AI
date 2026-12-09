import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "LeadForge AI — Autonomous AI Agency & Client Acquisition OS",
  description:
    "Find local business leads, audit and generate bespoke websites, ERPs & AI automations, publish unlimited live demos, run primary-inbox outreach, and manage your agency deal pipeline.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`dark ${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen bg-[#0B0B0F] font-sans text-zinc-100 antialiased selection:bg-[#F97316]/30 selection:text-orange-100">
        {children}
      </body>
    </html>
  );
}
