# AeroPulse — Urban Air Quality Assistant (Full-Stack Web Specification)

## 1. Product Overview
**AeroPulse** is a real-time urban air quality monitoring and AI health-advisory web application. It aggregates hyper-local pollutant readings, visualizes neighborhood hotspots on an interactive map, forecasts 24-hour air trends, and provides personalized outdoor activity recommendations via an integrated AI assistant.

---

## 2. Tech Stack (Antigravity / Full-Stack Web)
- **Frontend:** Next.js 15 (App Router), TypeScript, Tailwind CSS, Shadcn/UI, Lucide Icons
- **Maps & Charts:** Leaflet (`react-leaflet`) with OpenStreetMap tiles + Recharts for 24h pollutant trendlines
- **Backend / API Routes:** Next.js Route Handlers (`/api/*`) + Node.js
- **Database & Auth:** PostgreSQL with Prisma ORM (or Supabase) for saved locations, user health profiles, and alert thresholds
- **External Data APIs:**
  - **Open-Meteo Air Quality API** (Free, no API key required for rapid prototyping — provides PM2.5, PM10, O3, NO2, SO2, CO, and European/US AQI)
  - **OpenAQ API / WAQI API** (Optional station-level ground truth)
  - **LLM Integration (Gemini API):** Powers the conversational Air Quality Health Assistant

---

## 3. Core Features & User Flows

### A. Live Urban AQI Dashboard (`/`)
- **Location Search & Auto-Detect:** Geolocation button + city/neighborhood autocomplete search bar.
- **Hero AQI Gauge:** Color-coded AQI score (0–500 scale) with dynamic status badge (*Good, Moderate, Unhealthy for Sensitive Groups, Unhealthy, Very Unhealthy, Hazardous*).
- **Pollutant Breakdown Grid:** Real-time cards with microgram ($\mu\text{g/m}^3$) concentrations and safe-limit progress bars for:
  - **PM2.5** & **PM10** (Particulate Matter)
  - **O₃** (Ground-level Ozone)
  - **NO₂** (Nitrogen Dioxide)
  - **SO₂** (Sulfur Dioxide) & **CO** (Carbon Monoxide)
- **24-Hour Forecast Chart:** Interactive area chart showing hourly AQI & PM2.5 predictions to identify the "cleanest window" for outdoor exercise.

### B. Interactive Urban Pollution Map (`/map`)
- Interactive city map displaying monitoring stations and color-coded AQI heatmap overlays.
- Clickable station pins showing live sensor telemetry and wind direction/speed vectors.
- Neighborhood comparison drawer (compare up to 3 districts side-by-side).

### C. AI Air Quality Assistant (Slide-over Drawer / Widget)
- Context-aware chat assistant injected with the user's **current live location AQI, weather, and health profile** (e.g., asthma, runner, elderly, parent).
- **Quick Action Prompts:**
  - *"Is it safe to go for a 5km run right now?"*
  - *"When is the cleanest hour today to open my windows?"*
  - *"What mask type do I need for today's PM2.5 level?"*

### D. Health Profile & Smart Alerts (`/settings`)
- User toggles sensitivity tags: `Asthma / Respiratory`, `Outdoor Athlete`, `Children / Elderly`, `Heart Condition`.
- Custom AQI threshold slider (e.g., trigger alert when local AQI > 120) saved to user profile.

---

## 4. Directory Structure
```text
aeropulse/
├── prisma/
│   └── schema.prisma          # User, SavedLocation, AlertPreference models
├── src/
│   ├── app/
│   │   ├── page.tsx           # Main Live AQI Dashboard
│   │   ├── map/page.tsx       # Interactive Urban Map & Station Explorer
│   │   ├── api/
│   │   │   ├── aqi/route.ts   # Proxy & cache for Open-Meteo / OpenAQ data
│   │   │   ├── chat/route.ts  # Streaming AI Assistant with live AQI context
│   │   │   └── locations/route.ts # CRUD for saved cities
│   ├── components/
│   │   ├── AqiGauge.tsx       # Radial AQI score display
│   │   ├── PollutantGrid.tsx  # 6-pollutant detail cards
│   │   ├── ForecastChart.tsx  # Recharts 24h hourly trend
│   │   ├── UrbanMap.tsx       # Dynamic Leaflet map (SSR disabled)
│   │   └── AiAssistant.tsx    # Floating chat drawer
│   └── lib/
│       ├── aqi-utils.ts       # AQI color scales, health advice rules, unit converters
│       └── weather-client.ts  # External API fetchers with 15-min caching
├── .env.example
└── package.json