# LeadForge AI — Real-Time Autonomous AI Web Agency SaaS

Full-stack **100% live, real-time** autonomous web agency & client acquisition SaaS built with **Next.js 15 (App Router)**, **TypeScript**, **Tailwind CSS**, **Prisma (SQLite / PostgreSQL)**, **Server-Sent Events (SSE)**, and **Lucide Icons**.

## Real-Time 8-Stage Pipeline (Zero Mock / Zero Demo Data)

1. **Find Leads** (`/api/leads/scrape`) — Queries live businesses via **Google Places API**, **SerpApi Google Maps**, or live **OpenStreetMap Nominatim** directory, streaming each business to the dashboard over SSE (`/api/events`).
2. **Collect Data** (`/api/leads/scrape`) — Crawls live websites (`mailto:`, regex email parser, `/contact`, `<title>`, meta description) without fabricating missing emails or ratings.
3. **AI Analysis** (`/api/leads/analyze-and-build`) — Live conversion audit via **Gemini (`gemini-4-hydrogen`)** or **OpenAI (`gpt-4o-mini`)**.
4. **Build Website** (`/api/leads/analyze-and-build`) — Generates a responsive single-file HTML5 + Tailwind CDN landing page tailored to the business.
5. **Go Live** (`/api/deploy/vercel`) — Deploys generated HTML directly to Vercel via `POST https://api.vercel.com/v13/deployments`.
6. **Outreach Email** (`/api/outreach/send`) — Sends live personalized cold outreach via **Resend** or **SMTP (Nodemailer)** and sets `followUpDueAt = now + 24h`.
7. **AI Conversation** (`/api/webhooks/email-reply`) — Processes incoming prospect replies in real time, responds via AI Sales Agent with your `CALENDAR_BOOKING_LINK`, auto-marks `Meeting Booked`, and updates the dashboard live via SSE.
8. **Auto Follow-Up** (`/api/cron/follow-up`) — Hourly cron job (`vercel.json`) emailing unreplied leads past their 24-hour window.

## Setup

```bash
npm install
npx prisma generate
npx prisma db push
npm run dev
```

Open [http://localhost:3000/settings](http://localhost:3000/settings) to enter your live API keys (`GEMINI_API_KEY`/`OPENAI_API_KEY`, `VERCEL_TOKEN`, `RESEND_API_KEY`/SMTP, and optional `GOOGLE_PLACES_API_KEY`/`SERPAPI_KEY`).
