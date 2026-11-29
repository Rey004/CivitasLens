# Civitas Lens

> **Speak naturally. Be understood better.**

![Civitas Lens Overview](./public/images/hero-civic.webp)

Civitas Lens is a voice-first, multilingual civic incident reporting assistant built for the **Scaler x Wispr Hackathon**. Citizens speak naturally in English, Hindi, Marathi, or Hinglish—and Civitas Lens transforms their raw, emotional speech into a structured, authority-ready civic report **without erasing the citizen's original voice, emotion, or urgency**.

**Core Principle:** The citizen wants to be heard; the authority needs to act. Every report stores **both** the verbatim citizen utterance (with emotion and urgency preserved as metadata) and the calm, factual authority version.

---

## Architecture

```mermaid
flowchart TD
    Citizen["Citizen (Voice / Text / GPS / Photo)"] -->|Web Speech API / Wispr Flow| UI["Next.js Citizen UI (/, /report, /track)"]
    UI -->|POST /api/extract| Extract["AI Extraction + Tone Translation (/lib/ai/extract.ts)"]
    UI -->|POST /api/followup| FollowUp["Follow-Up Engine (/lib/ai/followup.ts)"]
    UI -->|GET /api/geocode| Geo["Nominatim Reverse Geocode (/lib/geo/geocode.ts)"]
    UI -->|POST /api/upload| Upload["Local Photo Storage (/public/uploads)"]
    UI -->|POST /api/report| ReportAPI["Report Submission (/api/report)"]

    Extract & FollowUp --> LLM["Provider-Agnostic LLM Layer (/lib/ai/llm.ts)"]
    LLM -->|LLM_PROVIDER=gemini| Gemini["Google GenAI SDK (JSON Mode)"]
    LLM -->|LLM_PROVIDER=ollama| Ollama["Local Ollama REST API"]

    ReportAPI --> DB[(SQLite via Prisma)]
    ReportAPI --> Cluster["Geo-Temporal Clustering (/lib/geo/cluster.ts)\n150m Haversine · 14 Days"]
    Cluster --> LLM
    Cluster --> DB

    Authority["Authority Ops Console (/dashboard)"] -->|GET /api/clusters & /api/report| DB
    Authority -->|PATCH /api/incidents/:id| DB
    UI -->|POST /api/status| StatusAPI["Multilingual Status Chat (/lib/ai/status.ts)"]
    StatusAPI --> DB
```

---

## Project Structure

```text
civitas-2.0/
├── prisma/
│   ├── schema.prisma                # SQLite data models: Report, Incident, StatusUpdate
│   └── seed.ts                      # Seeds 36 Nagpur-area reports across 32 clusters
├── public/
│   ├── images/
│   │   └── hero-civic.webp          # Isometric voice-first civic illustration
│   └── uploads/                     # Uploaded citizen evidence photos
├── src/
│   ├── middleware.ts                # Server-side Edge Middleware for role-based route protection
│   ├── app/
│   │   ├── icon.svg                 # Civitas Lens app favicon
│   │   ├── layout.tsx               # Root layout, typography & GlobalPageLoader
│   │   ├── loading.tsx              # Route-level suspense fallback with VoiceLoader
│   │   ├── globals.css              # Design tokens, animations & 1-page @media print rules
│   │   ├── not-found.tsx            # 404 fallback page
│   │   ├── page.tsx                 # Landing page (Hero, auto-advancing How It Works, bento feed, footer)
│   │   ├── login/page.tsx           # Split-screen role-aware login page with 1-click demo access
│   │   ├── report/page.tsx          # Voice/text reporting chat, follow-ups, GPS, photo, preview, TTS & print
│   │   ├── track/page.tsx           # Report ID tracker, 5-stage timeline, status chat & print
│   │   ├── dashboard/page.tsx       # Authority Ops Console (KPIs, trend chart, Leaflet map, drawer & print)
│   │   └── api/
│   │       ├── extract/route.ts     # POST: AI extraction + two-layer tone translation
│   │       ├── followup/route.ts    # POST: Conversational follow-up question generator
│   │       ├── report/route.ts      # POST/GET: Submit & list reports + trigger geo-clustering
│   │       ├── status/route.ts      # POST: Natural-language / ref status lookup in citizen language
│   │       ├── clusters/route.ts    # GET: Fetch clustered Incidents with linked reports
│   │       ├── incidents/[id]/route.ts # GET/PATCH: Inspect & update incident/report status
│   │       ├── geocode/route.ts     # GET: Nominatim reverse geocoding with fallback
│   │       └── upload/route.ts      # POST: Validated image upload to /public/uploads
│   ├── components/
│   │   ├── layout/Header.tsx        # Role-aware top navigation & account menu
│   │   └── ui/
│   │       ├── CategoryIcon.tsx     # Vector category icons (lucide-react)
│   │       ├── CivicWatermark.tsx   # Distinct subtle SVG decors for /report and /track
│   │       ├── CivitasLogo.tsx      # Minimal Civitas Lens brand emblem & wordmark
│   │       ├── GlobalPageLoader.tsx # Smooth full-screen voice-wave transition loader
│   │       ├── PrintableReport.tsx  # Direct 1-page A4 print / PDF official report generator
│   │       └── VoiceLoader.tsx      # Animated 5-bar voice visualizer loader
│   └── lib/
│       ├── ai/
│       │   ├── llm.ts               # Provider-agnostic generateJson<T> (Gemini + Ollama, retry + fallback)
│       │   ├── schemas.ts           # Strict Zod schemas & category metadata
│       │   ├── extract.ts           # Extraction + tone translation prompts & manual-review fallback
│       │   ├── followup.ts          # 1-question-at-a-time follow-up engine (max 3 questions)
│       │   ├── status.ts            # Status query parser & DB-grounded response generator
│       │   └── cluster-summary.ts   # Multi-report incident summary generator
│       ├── auth/
│       │   └── auth.ts              # Demo credentials, localStorage + cookie session helpers
│       ├── db/
│       │   └── prisma.ts            # Singleton Prisma client
│       ├── geo/
│       │   ├── distance.ts          # Haversine distance calculation (meters)
│       │   ├── cluster.ts           # 150m / 14-day proximity clustering & centroid updates
│       │   └── geocode.ts           # OpenStreetMap Nominatim reverse geocoder
│       ├── utils/
│       │   ├── profanity.ts         # EN/HI/MR/Hinglish profanity detection & UI masking
│       │   ├── rateLimit.ts         # Sliding-window rate limiter for AI endpoints
│       │   └── tracking.ts          # CL-YYYY-<CITYCODE>-NNNNN reference generator
│       └── voice/
│           └── useSpeechRecognition.ts # Web Speech API hook (en-IN, hi-IN, mr-IN)
├── tests/
│   ├── geo-cluster.test.ts          # Unit tests for Haversine distance, 14-day window & profanity masking
│   └── ai-extract.test.ts           # Integration tests for 10 utterances, follow-ups & 6 tone cases
├── .env.example                     # Environment variable template
├── tailwind.config.ts               # Custom brand (#F97316) & cream (#FFFBF5) palette
└── package.json                     # Scripts & dependencies
```

---

## Core Features

1. **Voice-First Multilingual Input (`/report`)**
   - Uses browser Web Speech API (`en-IN`, `hi-IN`, `mr-IN`) with continuous interim transcripts, auto-restart, and a plain textarea compatible with OS-level dictation tools such as **Wispr Flow**.
2. **Two-Layer Tone Translation**
   - **Layer 1 (Citizen Voice):** Stored verbatim in the database; profanity is masked in the UI by default (e.g., `s****`) with a **Show original** toggle.
   - **Layer 2 (Authority Version):** Calm, factual, structured English (plus optional Hindi/Marathi translations) with `emotionTags`, `emotionIntensity`, `urgencyReason`, `abusiveLanguage`, and `escalationFlag` preserved as structured metadata.
3. **Interactive Follow-Up Engine**
   - Asks one short, voice-answerable question at a time in the citizen's language (prioritising location, issue details, safety risk, and duration), stopping once satisfied or after 3 questions.
4. **GPS, Photo Evidence & Audio Read-Back**
   - Browser geolocation with Nominatim reverse geocoding, image uploads under `/public/uploads`, and `speechSynthesis` read-back before explicit submission confirmation.
5. **Geo-Temporal Clustering (`/lib/geo/cluster.ts`)**
   - Automatically groups incoming reports within **150 meters** (Haversine) and **14 days** for compatible categories, updating cluster centroids and generating AI incident summaries.
6. **Authority Dashboard (`/dashboard`)**
   - KPI strip, 30-day incident trend chart, interactive Leaflet cluster map, sortable/filterable reports table, and an Incident Detail Drawer with Community Impact Score, **Why It Matters** side-by-side comparison, and status update controls.
7. **Status Tracking & Multilingual Chat (`/track`)**
   - Direct tracking reference lookup (`CL-YYYY-NGP-NNNNN`) with a 5-stage progress timeline plus natural-language status chat in English, Hindi, or Marathi backed strictly by database records.
8. **1-Page Official Print / PDF Report (`/report`, `/track`, `/dashboard`)**
   - Clicking **Print Report** on the submission confirmation screen, tracked report view, or admin incident drawer opens the browser print dialog directly with a single-page A4 formatted report (header, metadata grid, authority summary, citizen voice & urgency signal, timeline, and uploaded evidence photos).

---

## Setup Instructions

### 1. Install Dependencies & Configure Environment

```bash
npm install
cp .env.example .env
```

Edit `.env` to configure your LLM provider:

#### Option A: Google Gemini (Recommended)
```env
LLM_PROVIDER=gemini
GEMINI_API_KEY=your-gemini-api-key-here
GEMINI_MODEL=gemini-3.8-flash
```

#### Option B: Local Ollama
```env
LLM_PROVIDER=ollama
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=llama3.1
```
*(Optional: set `LLM_FALLBACK_PROVIDER=ollama` or `gemini` for automatic fallback.)*

### 2. Initialize & Seed Database

```bash
npx prisma db push
npm run db:seed
```

This seeds 36 realistic Nagpur-area reports across 32 clusters (Sitabuldi, Dharampeth, Manish Nagar, Sadar, Civil Lines, etc.), including Hindi, Marathi, Hinglish, English, angry/profane complaints, and an escalation-flagged report.

### 3. Run the App

```bash
npm run dev
```

Open `http://localhost:3000` in Chrome or Edge (microphone access requires `localhost` or HTTPS).

---

## Demo Credentials & Route Protection

Routes are protected both server-side (via `src/middleware.ts` cookies) and client-side. Visit `/login` (or click **Sign In** in the header) to sign in with the hardcoded demo accounts:

| Role | Email / Username | Password | Access |
| :--- | :--- | :--- | :--- |
| **User (Citizen)** | `citizen@civitas.in` | `citizen123` | Home (`/`), Report Issue (`/report`), Track Report (`/track`). Dashboard is hidden and blocked. |
| **Admin (Authority)** | `admin@civitas.in` | `admin123` | Authority Ops Console (`/dashboard`) only — no citizen nav links shown. |

---

## Verification & Tests

```bash
npx tsc --noEmit
npm run lint
npx tsx tests/geo-cluster.test.ts

# Optional integration test (requires live GEMINI_API_KEY or running Ollama):
npx tsx tests/ai-extract.test.ts
```

---

## Scripted Demo Path

1. Sign in on `/login` as **User** (`citizen@civitas.in` / `citizen123`).
2. Open `/report` and select **Hindi** (or **English**).
3. Speak or type an angry Hinglish pothole complaint:
   > *"Ye saala road ban chuka hai kabaad, Sitabuldi Square ke paas 3 hafte se bada gaddha hai, kisi ka accident ho jayega!"*
4. Answer any follow-up question, optionally attach a photo or click **Use Current Location**, and click **Confirm** to receive a tracking reference (e.g., `CL-2026-NGP-00037`).
5. Open `/track` and ask in Hindi: *"Mere Sitabuldi wale pothole report ka kya hua?"* or paste the tracking ref.
6. Sign out and sign in as **Admin** (`admin@civitas.in` / `admin123`) to open `/dashboard`, inspect the updated Sitabuldi cluster on the map, and click **View Details** to see the **Why It Matters** side-by-side original (masked with reveal toggle) vs. professional version.

---

## Known Limitations

- **Web Speech API:** Works best in Chrome or Edge and requires an active internet connection.
- **Marathi & Hinglish ASR:** Browser speech recognition accuracy varies for code-mixed Hinglish and regional Marathi accents; users can always edit the transcript or use OS dictation (Wispr Flow).
- **Small Local Ollama Models:** Smaller quantized models may struggle with strict JSON schema adherence and Marathi output compared to Gemini.
- **Nominatim Rate Limits:** Reverse geocoding uses public OpenStreetMap Nominatim with graceful coordinate fallback if rate-limited or offline.
