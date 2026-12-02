import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LeadForge AI — Autonomous AI Web Agency & Client Acquisition OS",
  description:
    "Find local business leads, audit and generate bespoke websites with AI, auto-deploy live previews to Vercel, run personalized cold outreach, and book meetings autonomously.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-[#0B0B0F] text-zinc-100 antialiased selection:bg-[#F97316]/30 selection:text-orange-100">
        {children}
      </body>
    </html>
  );
}
