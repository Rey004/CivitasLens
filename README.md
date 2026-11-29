# Civitas Lens

> **Speak naturally. Be understood better.**

Civitas Lens is a voice-first, multilingual civic incident reporting assistant built for the **Scaler × Wispr Hackathon**. Citizens speak naturally in English, Hindi, Marathi, or Hinglish—and Civitas Lens turns their raw, emotional speech into a structured, authority-ready civic report **without erasing the citizen's original voice, emotion, or urgency**.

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

## Core Features

1. **Voice-First Multilingual Input (`/report`)**: Browser Web Speech API (`en-IN`, `hi-IN`, `mr-IN`) with continuous interim transcripts, auto-restart, and plain textarea compatibility for OS-level dictation (such as Wispr Flow).
2. **Two-Layer Tone Translation**:
   - **Layer 1 (Citizen Voice)**: Stored verbatim; profanity is masked in the UI by default with a "Show Original" toggle.
   - **Layer 2 (Authority Version)**: Calm, factual, structured English (plus optional Hindi/Marathi) with emotion tags, intensity, urgency reason, `abusiveLanguage`, and `escalationFlag` preserved as metadata.
3. **Interactive Follow-Up Engine**: Asks one short, voice-answerable question at a time in the citizen's language (prioritising location, issue details, safety risk, duration), stopping once satisfied or after 3 questions.
4. **GPS + Photo Evidence + Read-Back**: Browser geolocation with Nominatim reverse geocoding, photo uploads under `/public/uploads`, and `speechSynthesis` read-back before explicit confirmation.
5. **Geo-Temporal Clustering (`/lib/geo/cluster.ts`)**: Automatically groups incoming reports within **150 meters** (Haversine) and **14 days** for compatible categories, updating incident centroids and generating AI cluster summaries.
6. **Authority Dashboard (`/dashboard`)**: KPI strip, 30-day incident trend chart, Leaflet cluster map, sortable/filterable reports table, and an Incident Detail Drawer with Community Impact Score, "Why It Matters" side-by-side view, and status controls.
7. **Status Tracking & Chat (`/track`)**: Direct tracking ref lookup (`CL-YYYY-NGP-NNNNN`) with visual timeline + natural-language status chat in English, Hindi, or Marathi backed strictly by database records.

---

## Setup Instructions

### 1. Install Dependencies & Configure Environment
```bash
npm install
cp .env.example .env.local
```

Edit `.env.local` to configure your LLM provider:

#### Option A: Google Gemini (Recommended)
```env
LLM_PROVIDER=gemini
GEMINI_API_KEY=your-gemini-api-key-here
GEMINI_MODEL=gemini-2.0-flash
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
This seeds 36 realistic Nagpur-area reports across 32 clusters (Sitabuldi, Dharampeth, Manish Nagar, Sadar, Civil Lines, etc.) including multilingual, angry/profane, and escalation-flagged cases.

### 3. Run the App
```bash
npm run dev
```
Open `http://localhost:3000` in Chrome or Edge (microphone access requires `localhost` or HTTPS).

### Demo Credentials (Role-Based Access)
Visit `/login` (or click **Sign In** in the header) to use one of the two hardcoded demo accounts:

| Role | Email / Username | Password | Access |
| :--- | :--- | :--- | :--- |
| **Citizen User** | `citizen@civitas.in` | `citizen123` | Home (`/`), Report Issue (`/report`), Track Report (`/track`). Dashboard is hidden. |
| **Authority Admin** | `admin@civitas.in` | `admin123` | Authority Ops Console (`/dashboard`) only — no citizen nav links shown. |

### 4. Run Tests & Checks
```bash
npx tsc --noEmit
npm run lint
npx tsx tests/geo-cluster.test.ts
# Optional (requires live LLM key / Ollama):
npx tsx tests/ai-extract.test.ts
```

---

## Scripted Demo Path

1. Open `/report` and select **Hindi** (or **English**).
2. Speak or type an angry Hinglish pothole complaint:
   > *"Ye saala road ban chuka hai kabaad, Sitabuldi Square ke paas 3 hafte se bada gaddha hai, kisi ka accident ho jayega!"*
3. Answer any follow-up question from the assistant (or attach a photo / click **Use Current Location**).
4. Inspect the **Report Preview** on the right—notice the professional description, high-priority badge, and **Confirm →** button.
5. Click **Confirm →** to receive a tracking reference like `CL-2026-NGP-00037`.
6. Open `/dashboard` to see the updated Sitabuldi cluster count, Leaflet map marker, and click **View Details** to inspect the **"Why It Matters"** side-by-side original (profanity masked with reveal toggle) vs. professional version.
7. Open `/track` and ask in Hindi: *"Mere Sitabuldi wale pothole report ka kya hua?"* or paste the tracking ref.

---

## Known Limitations

- **Web Speech API**: Works best in Chrome or Edge and requires an active internet connection.
- **Marathi & Hinglish ASR**: Browser speech recognition accuracy varies for code-mixed Hinglish and regional Marathi accents; users can always edit the transcript or use OS dictation (Wispr Flow).
- **Small Local Ollama Models**: Smaller quantized models may struggle with strict JSON schema adherence and Marathi output compared to Gemini 2.0 Flash.
- **Nominatim Rate Limits**: Reverse geocoding uses public OpenStreetMap Nominatim with graceful coordinate fallback if rate-limited or offline.
