# JalSuno — Real-Time Voice-First Water Complaint Platform for India

Live demo link : https://jalsuno.vercel.app/

JalSuno is an AI-powered, real-time, mobile-friendly voice platform that enables citizens across Indian villages, towns, and cities to report water supply problems, pipeline leaks, low pressure, and contaminated water simply by speaking in **English**, **Hindi (हिन्दी)**, or **Kannada (ಕನ್ನಡ)**.

## Key Features

- **Real-Time Live Voice Conversations (`gemini-3.8-live`)**: Full-duplex WebSocket audio streaming (16kHz PCM mic capture / 24kHz PCM native audio response) lets citizens speak naturally with sub-second voice responses, instant draft updates, and rapid complaint registration within seconds.
- **Quick-Tap Speech & Editable Text Fallback**: Supports browser Web Speech API (`en-IN`, `hi-IN`, `kn-IN`) with fast-path voice confirmation and an always-visible editable text fallback.
- **Mistaken Complaint Deletion**: Citizens can immediately delete a complaint registered by mistake right from the confirmation card, in **My Complaints**, or by voice in the active Live Voice session (secured via per-complaint delete tokens). Water Authorities can also remove erroneous entries from the Authority Portal.
- **Real-Time Live Sync (WebSockets)**: New complaints, status updates, geocoded map pins, and deletions broadcast instantly over `/ws/realtime` to all connected citizen and authority screens without page reloads.
- **Interactive Google Maps Platform**: Displays live status-colored `AdvancedMarker` pins (`Submitted`, `In Progress`, `Resolved`) in the Authority Dashboard and complaint detail views via `@vis.gl/react-google-maps`, plus server-side Google Geocoding REST API address resolution and opt-in GPS reverse geocoding.
- **Google Maps Grounding (`gemini-4-hydrogen` + `googleMaps`)**: Citizens can discover nearby municipal water supply offices and Jal Board help centers with clickable Google Maps links.
- **Community Complaint Detection**: Automatically highlights clusters of similar open reports in nearby localities while keeping every individual complaint record separate.
- **Optional Supabase + Local Persistent Mode**: Connects to Supabase when configured via environment variables, and runs out of the box in persistent local demonstration mode (`data/complaints.json` + browser `localStorage` cache).

---

## Installation & Local Development

### Prerequisites
- Node.js 20+
- npm 10+

### Steps

```bash
# 1. Install dependencies
npm install

# 2. Create your local environment file (never commit .env to GitHub)
cp .env.example .env

# 3. Add GEMINI_API_KEY and VITE_GOOGLE_MAPS_API_KEY / GOOGLE_MAPS_API_KEY in .env

# 4. Start the full-stack real-time server on http://localhost:3000
npm run dev
```

---

## Environment Variables

Configure these in `.env` locally (or in your hosting platform's secret manager):

| Variable | Required | Description |
| --- | --- | --- |
| `GEMINI_API_KEY` | Yes | Server-side Google Gemini API key for `gemini-3.8-live` voice conversations, multilingual NLU, and Maps Grounding. Never exposed to the browser. |
| `VITE_GOOGLE_MAPS_API_KEY` | Yes | Browser-scoped Google Maps Platform API key for `@vis.gl/react-google-maps`. Restrict to HTTP referrers and Maps JavaScript API in Google Cloud Console. |
| `GOOGLE_MAPS_API_KEY` | Optional | Server-side Google Maps Platform API key for Geocoding REST API proxy calls (falls back to `VITE_GOOGLE_MAPS_API_KEY` if unset). |
| `APP_URL` | Optional | Public URL of the deployed application. |
| `SUPABASE_URL` | Optional | Supabase project URL. Leave blank to use persistent local storage. |
| `SUPABASE_SERVICE_ROLE_KEY` | Optional | Server-side Supabase service role key. Keep strictly server-side. |
| `AUTHORITY_PASSCODE` | Optional | Passcode for the Authority Dashboard. If unset, the dashboard offers a one-time first-run passcode setup screen. |

### Optional Supabase Table Schema

```sql
create table if not exists public.complaints (
  id text primary key,
  category text not null,
  location text not null,
  formatted_address text,
  lat double precision,
  lng double precision,
  duration text not null default 'Not specified',
  description text not null,
  raw_transcript text not null,
  language text not null default 'en',
  status text not null default 'Submitted',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
```

---

## GitHub & Production Deployment

1. Confirm `.env`, `data/`, and `.gmp_cache/` remain in `.gitignore` (never commit API keys).
2. Push to GitHub and deploy to any Node.js host supporting HTTP + WebSockets (Cloud Run, Render, Railway, Fly.io):
   - **Build command**: `npm run build`
   - **Start command**: `NODE_ENV=production npx tsx server.ts`
   - Configure all secrets in the host's environment panel.

---

## Known Limitations

- **Browser Audio & Speech Support**: Live Voice (`gemini-3.8-live`) requires microphone permission (`getUserMedia`) and Web Audio API support; Quick-Tap SpeechRecognition works best in Chrome/Edge/Android Chrome. Users on restricted browsers can always use the built-in text fallback.
- **Google Maps Platform Billing & Quotas**: Usage of Google Maps Platform APIs (Maps JavaScript API, Geocoding API) may incur costs against your Google Cloud billing account in production.
- **Local Demo Storage**: Without Supabase configured, complaints persist in `data/complaints.json` on the server filesystem. Configure Supabase for durable multi-instance production storage.
