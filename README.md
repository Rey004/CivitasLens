<p align="center">
  <img src="./public/images/civitas-icon.svg" alt="Civitas Lens Icon" width="48" />
</p>

# Civitas Lens

> **Speak naturally. Be understood better.**

![Civitas Lens Overview](./public/images/hero-civic.webp)

Civitas Lens is a voice-first, multilingual civic incident reporting assistant built for the **Scaler x Wispr Hackathon**. Citizens speak or type naturally in **any Indian language** (Hindi, Marathi, Tamil, Telugu, Kannada, Malayalam, Bengali, Gujarati, Punjabi, Odia, Urdu, Hinglish/code-mixed speech, or English)—and Civitas Lens **automatically detects the language** and transforms raw, emotional speech into a structured, authority-ready civic report **without erasing the citizen's original voice, emotion, or urgency**.

**Core Principle:** The citizen wants to be heard; the authority needs to act. Every report stores **both** the verbatim citizen utterance (with emotion and urgency preserved as metadata) and the calm, factual authority version.

---

## Screenshots

Save your captured screenshots inside `docs/screenshots/` using the filenames below to showcase every workflow:

### 1. Landing Page & Civic Intelligence Overview
![Landing Page](docs/screenshots/01-home-landing.webp)

### 2. 6-Step Conversational Reporting Journey (`/report`)
| Step 1 — Voice Capture & Auto Language Detection | Step 5 — Final Review (Original vs. Authority Brief) |
| :---: | :---: |
| ![Report Step 1](docs/screenshots/02-report-voice-autodetect.webp) | ![Report Step 5](docs/screenshots/03-report-review.webp) |

### 3. Citizen Portals (`/my-reports`, `/track`, `/profile`)
| My Reports Portal | Live Tracking & Status Chat | Profile & Settings |
| :---: | :---: | :---: |
| ![My Reports](docs/screenshots/04-citizen-my-reports.webp) | ![Track Report](docs/screenshots/05-track-report.webp) | ![Citizen Profile](docs/screenshots/06-citizen-profile.webp) |

### 4. Authority Command Dashboard (`/dashboard`)
| Overview, Needs Attention & Compact Map | Multi-Filter Reports Registry | Incident Detail Drawer |
| :---: | :---: | :---: |
| ![Admin Overview](docs/screenshots/07-admin-dashboard-overview.webp) | ![Admin Filters](docs/screenshots/08-admin-reports-filters.webp) | ![Incident Drawer](docs/screenshots/09-admin-incident-drawer.webp) |

---

## Architecture

```mermaid
flowchart TD
    Citizen["Citizen (Voice / Text / GPS / Photo)"] -->|Web Speech API / Wispr Flow| UI["Next.js Citizen UI (/, /report, /my-reports, /track, /profile)"]
    UI -->|Auto-Detect| Lang["Indian Language Detector (/lib/ai/detectLanguage.ts)"]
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

## Core Features

### Citizen Experience
1. **6-Step Conversational Reporting Journey (`/report`)**
   - **Step 1 – Start Reporting:** Voice microphone orb + natural text input with live **Auto-Detect** across all Indian languages (`Detected: Hindi (हिन्दी)`, `Tamil (தமிழ்)`, etc.).
   - **Step 2 – Understanding the Issue:** Live transcript view while AI extracts category, subcategory, severity, emotion tags, and urgency.
   - **Step 3 – Complete Missing Details:** Conversational, one-question-at-a-time follow-ups supporting voice or text replies.
   - **Step 4 – Location & Evidence:** One-click GPS detection with Nominatim reverse geocoding and optional photo evidence upload.
   - **Step 5 – Review Report:** Side-by-side comparison of original citizen statement and authority-ready brief, inline editing, and audio read-back (`speechSynthesis`).
   - **Step 6 – Submission Success:** Instant tracking ID (`CL-YYYY-NGP-NNNNN`), summary, 1-page printable report, and quick links to track or view in My Reports.
2. **Automatic Indian Language Detection (`/lib/ai/detectLanguage.ts`)**
   - Automatically detects Hindi, Marathi, Tamil, Telugu, Kannada, Malayalam, Bengali, Gujarati, Punjabi, Odia, Urdu, Hinglish/code-mixed speech, and English without requiring manual language selection.
3. **Two-Layer Tone Translation**
   - **Layer 1 (Citizen Voice):** Preserved verbatim in the database; profanity is masked in the UI by default with a **Show original** toggle.
   - **Layer 2 (Authority Brief):** Calm, factual English summary with `emotionTags`, `emotionIntensity`, `urgencyReason`, `safetyRisk`, `abusiveLanguage`, and `escalationFlag` stored as structured metadata.
4. **Citizen My Reports Portal (`/my-reports`)**
   - Minimal editorial view of submitted reports with **My Reports** vs. **Community** toggle, status summary cards, search, status/date filters, Grid/List toggle, inline 4-stage progress bars, and a slide-over detail drawer.
5. **Live Tracking & Natural-Language Status Chat (`/track`)**
   - Direct tracking reference lookup (`CL-YYYY-NGP-NNNNN`) with a 5-stage timeline plus natural-language status chat in any Indian language backed strictly by database records.
6. **Citizen Profile & Settings (`/profile`)**
   - Grouped settings for personal info, automatic Indian language detection status, GPS & voice read-back defaults, password update, and sign-out confirmation.

### Authority Operations & Intelligence
7. **Geo-Temporal Clustering (`/lib/geo/cluster.ts`)**
   - Automatically groups incoming reports within **150 meters** (Haversine) and **14 days** for compatible categories, updating cluster centroids and generating AI incident summaries.
8. **Authority Command Dashboard (`/dashboard`)**
   - **Overview:** 5 KPI cards (Total, Pending, In Progress, Resolved, High Priority), **Needs Immediate Attention** section (high-priority, unassigned, and ageing reports), 7d/30d/90d incident trend chart, Priority Incidents, and a **Compact Incident Map** preview.
   - **Multi-Filter Reports Registry:** Combined filtering by Status, Priority, Category & Subcategory, Department, Date Range (Today, 7d, 30d, Custom), Area/Location, Assignment (Assigned/Unassigned), and Incident Type (Individual/Clustered), plus sorting and active filter chips.
   - **Organized Incident Detail Drawer:** Community Impact Score, AI Cluster Summary, **Why It Matters** side-by-side comparison, collapsible secondary sections (**Location & Evidence**, **Linked Citizen Reports**, **Activity Timeline**), and live status update controls.
9. **1-Page Official Print / PDF Report (`/report`, `/track`, `/my-reports`, `/dashboard`)**
   - Generates a single-page A4 formatted official report with metadata, authority brief, citizen voice & urgency signal, timeline, and evidence photos.

---

## Project Structure

```text
civitas-2.0/
├── docs/
│   └── screenshots/                 # Showcase screenshots referenced in README
├── prisma/
│   ├── schema.prisma                # SQLite models: Report, Incident, StatusUpdate
│   └── seed.ts                      # Seeds 36 Nagpur-area reports across 32 clusters
├── public/
│   ├── images/
│   │   └── hero-civic.webp          # Isometric voice-first civic illustration
│   └── uploads/                     # Uploaded citizen evidence photos
├── src/
│   ├── middleware.ts                # Edge Middleware for role-based route protection
│   ├── app/
│   │   ├── page.tsx                 # Landing page (Hero, interactive stages, comparison, impact)
│   │   ├── login/page.tsx           # Role-aware login page with 1-click demo access
│   │   ├── report/page.tsx          # 6-step conversational reporting journey
│   │   ├── my-reports/page.tsx      # Citizen submitted reports portal
│   │   ├── track/page.tsx           # Report ID tracker, timeline & status chat
│   │   ├── profile/page.tsx         # Citizen profile, voice & location preferences
│   │   ├── dashboard/page.tsx       # Authority Command Dashboard & multi-filter registry
│   │   └── api/
│   │       ├── extract/route.ts     # POST: AI extraction + two-layer tone translation
│   │       ├── followup/route.ts    # POST: Conversational follow-up engine
│   │       ├── report/route.ts      # POST/GET: Submit & list reports + geo-clustering
│   │       ├── status/route.ts      # POST: Natural-language / ref status lookup
│   │       ├── clusters/route.ts    # GET: Fetch clustered Incidents with linked reports
│   │       ├── incidents/[id]/route.ts # GET/PATCH: Inspect & update status
│   │       ├── geocode/route.ts     # GET: Nominatim reverse geocoding with fallback
│   │       └── upload/route.ts      # POST: Validated image upload to /public/uploads
│   ├── components/
│   │   ├── layout/Header.tsx        # Role-aware top navigation, scroll pill & account menu
│   │   └── ui/
│   │       ├── CategoryIcon.tsx     # Vector category icons (lucide-react)
│   │       ├── CivicWatermark.tsx   # Subtle SVG background decors
│   │       ├── CivitasLogo.tsx      # Civitas Lens brand emblem & wordmark
│   │       ├── GlobalPageLoader.tsx # Full-screen voice-wave transition loader
│   │       ├── PrintableReport.tsx  # Direct 1-page A4 print / PDF report modal
│   │       ├── SignOutConfirmModal.tsx # Confirmation dialog before signing out
│   │       └── VoiceLoader.tsx      # Animated voice visualizer loader
│   └── lib/
│       ├── ai/
│       │   ├── detectLanguage.ts    # Auto-detection for all Indian languages & scripts
│       │   ├── llm.ts               # Provider-agnostic generateJson<T> (Gemini + Ollama)
│       │   ├── schemas.ts           # Zod schemas, category labels & department mappings
│       │   ├── extract.ts           # Extraction + tone translation prompts
│       │   ├── followup.ts          # 1-question-at-a-time follow-up engine
│       │   ├── status.ts            # Status query parser & DB-grounded response generator
│       │   └── cluster-summary.ts   # Multi-report incident summary generator
│       ├── auth/auth.ts             # Demo credentials, preferences & session helpers
│       ├── db/prisma.ts             # Singleton Prisma client
│       ├── geo/                     # Haversine distance, 150m clustering & geocoding
│       ├── utils/                   # Profanity masking, rate limiter & tracking IDs
│       └── voice/useSpeechRecognition.ts # Web Speech API hook with auto-detect
├── tests/
│   ├── geo-cluster.test.ts          # Unit tests for clustering & profanity masking
│   └── ai-extract.test.ts           # Integration tests for extraction & follow-ups
├── .env.example                     # Environment variable template
├── tailwind.config.ts               # Brand (#F97316) & cream (#FFFBF5) palette
└── package.json                     # Scripts & dependencies
```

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

Routes are protected both server-side (via `src/middleware.ts` cookies) and client-side. Visit `/login` (or click **Sign In** in the header) to sign in with the demo accounts:

| Role | Email / Username | Password | Access |
| :--- | :--- | :--- | :--- |
| **User (Citizen)** | `citizen@civitas.in` | `citizen123` | Home (`/`), Report Issue (`/report`), My Reports (`/my-reports`), Track Report (`/track`), Profile (`/profile`). Dashboard is hidden and blocked. |
| **Admin (Authority)** | `admin@civitas.in` | `admin123` | Authority Command Dashboard (`/dashboard`) only. |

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
2. Open `/report` and speak or type in any Indian language (auto-detected live), e.g.:
   > *"Ye saala road ban chuka hai kabaad, Sitabuldi Square ke paas 3 hafte se bada gaddha hai, kisi ka accident ho jayega!"*
3. Answer any follow-up question, optionally attach a photo or click **Use Current Location**, review the side-by-side summary, and click **Confirm** to receive a tracking reference (e.g., `CL-2026-NGP-00037`).
4. Check `/my-reports` to inspect your submitted report, or open `/track` and ask naturally: *"Mere Sitabuldi wale pothole report ka kya hua?"*
5. Sign out and sign in as **Admin** (`admin@civitas.in` / `admin123`) to open `/dashboard`, check **Needs Immediate Attention** and the **Compact Incident Map**, filter reports in the Registry, and click any incident to inspect its collapsible drawer sections.

---

## Known Limitations

- **Web Speech API:** Works best in Chrome or Edge and requires an active internet connection.
- **Regional & Code-Mixed ASR:** Browser speech recognition accuracy varies for code-mixed Hinglish and regional Indian accents; users can always edit the transcript or use OS dictation (Wispr Flow).
- **Small Local Ollama Models:** Smaller quantized models may struggle with strict JSON schema adherence compared to Gemini.
- **Nominatim Rate Limits:** Reverse geocoding uses public OpenStreetMap Nominatim with graceful coordinate fallback if rate-limited or offline.
