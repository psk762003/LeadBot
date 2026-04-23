# ⚡ LeadBot — AI Lead Generation Bot

A full-stack keyword-driven lead generation system that scrapes Google, Instagram, LinkedIn, and Twitter/X, scores leads by quality, and displays them in a live dashboard.

---

## 📁 Project Structure

```
leadbot/
├── backend/
│   ├── server.js               ← Express + Socket.io server
│   ├── db/
│   │   └── database.js         ← SQLite schema + helpers
│   ├── queue/
│   │   └── jobQueue.js         ← Bull (Redis) job queue + fallback
│   ├── scrapers/
│   │   ├── googleScraper.js    ← Google search + contact extraction
│   │   ├── instagramScraper.js ← Hashtag + post + profile scraper
│   │   ├── linkedinScraper.js  ← LinkedIn people search
│   │   ├── twitterScraper.js   ← Twitter via Nitter
│   │   └── leadScorer.js       ← Quality scoring algorithm (0–100)
│   ├── routes/
│   │   ├── search.js           ← POST /api/search, GET /api/search/:id
│   │   ├── leads.js            ← GET /api/leads, export CSV
│   │   └── stats.js            ← GET /api/stats (dashboard data)
│   ├── utils/
│   │   └── logger.js           ← Winston logger
│   ├── Dockerfile
│   └── .env.example
│
├── frontend/
│   ├── src/
│   │   ├── App.js              ← Root app + sidebar nav
│   │   ├── App.css             ← Dark industrial design system
│   │   ├── pages/
│   │   │   ├── SearchPage.js   ← Keyword input + live scan feed
│   │   │   ├── LeadsPage.js    ← Filterable leads grid + modal
│   │   │   └── DashboardPage.js← Charts: source, score, daily trend
│   │   └── index.js
│   ├── public/index.html
│   ├── Dockerfile
│   └── nginx.conf
│
├── docker-compose.yml
└── README.md
```

---

## 🚀 Quick Start

### Option A — Docker (Recommended)

```bash
# 1. Clone / copy the project
cd leadbot

# 2. Copy env file
cp backend/.env.example backend/.env

# 3. Launch everything
docker-compose up --build

# Frontend: http://localhost:3000
# Backend:  http://localhost:5000
```

---

### Option B — Local Dev

**Prerequisites:** Node 18+, Redis (optional but recommended)

```bash
# ── Terminal 1: Backend ──
cd leadbot/backend
npm install
npx playwright install chromium   # Install browser for scraping
cp .env.example .env
node server.js
# → Listening on http://localhost:5000

# ── Terminal 2: Frontend ──
cd leadbot/frontend
npm install
npm start
# → Opens http://localhost:3000
```

> **No Redis?** The queue falls back to an in-memory queue automatically.

---

## 🔄 How It Works

```
User enters keyword
        ↓
POST /api/search  (keyword, sources[], dateFilter)
        ↓
Job inserted to SQLite + Bull queue
        ↓
Queue worker picks up job → runs scrapers in parallel
        ↓
  ┌─────────────────────────────────────┐
  │  GoogleScraper    → top 10 results + contact extraction
  │  InstagramScraper → hashtag grid → posts → profile info
  │  LinkedInScraper  → people search (or Google fallback)
  │  TwitterScraper   → Nitter hashtag/keyword search
  └─────────────────────────────────────┘
        ↓
leadScorer.js → scores each lead 0–100
        ↓
Deduplication → save to SQLite
        ↓
Socket.io emits real-time progress to frontend
        ↓
Dashboard + Leads page update live
```

---

## 🧠 Lead Quality Scoring

| Criteria              | Points |
|-----------------------|--------|
| Has email             | +25    |
| Has phone             | +15    |
| Has website           | +10    |
| Keyword in caption    | +5–10  |
| Followers 10k+        | +10    |
| Verified account      | +8     |
| Keyword in bio        | +3–5   |
| Has post image        | +5     |
| LinkedIn source bonus | +5     |

**Score labels:**
- 🔴 **Hot** (70+) — contact-ready, high relevance
- 🟠 **Warm** (50–69) — good signal, worth outreach
- 🔵 **Cool** (30–49) — partial match
- ⚫ **Cold** (<30) — low signal

---

## 📡 API Reference

| Method | Endpoint              | Description                        |
|--------|-----------------------|------------------------------------|
| POST   | `/api/search`         | Start a new scrape job             |
| GET    | `/api/search`         | List all jobs                      |
| GET    | `/api/search/:jobId`  | Get job status + lead count        |
| GET    | `/api/leads`          | Query leads (filters + pagination) |
| GET    | `/api/leads/:id`      | Single lead detail                 |
| DELETE | `/api/leads/:id`      | Delete a lead                      |
| GET    | `/api/leads/export/csv` | Download leads as CSV            |
| GET    | `/api/stats`          | Dashboard statistics               |

### POST /api/search body
```json
{
  "keyword": "digital marketing agency",
  "sources": ["google", "instagram", "linkedin", "twitter"],
  "dateFilter": "2024"
}
```

### Socket.io Events (real-time)
| Event              | Payload                              |
|--------------------|--------------------------------------|
| `job:start`        | `{ jobId, keyword, sources }`        |
| `job:progress`     | `{ jobId, message, progress }`       |
| `job:source_done`  | `{ jobId, source, count }`           |
| `job:source_error` | `{ jobId, source, error }`           |
| `job:done`         | `{ jobId, totalFound, leads[] }`     |
| `job:failed`       | `{ jobId, error }`                   |

---

## 🛡️ Important Notes

1. **Rate Limiting:** Scrapers add random delays (1–3s) between requests. For heavy usage, increase delays in scraper files.

2. **Instagram Login Wall:** Instagram increasingly blocks unauthenticated scraping. Add credentials to `.env`:
   ```
   INSTAGRAM_USERNAME=your_username
   INSTAGRAM_PASSWORD=your_password
   ```

3. **LinkedIn:** Requires Google fallback for unauthenticated access. For full scraping, add credentials.

4. **Date Filtering:** When you enter a year (e.g., `2024`) or select a date filter, scrapers filter posts by that year. Instagram posts also include images if the caption/hashtag mentions the year.

5. **Stealth:** All scrapers use randomized user agents and delays to minimize bot detection.

---

## 🧩 Extending LeadBot

### Add a new platform scraper:

1. Create `backend/scrapers/facebookScraper.js`
2. Export a class with a `scrape()` method returning lead objects
3. Register it in `backend/queue/jobQueue.js` under `const scrapers = {}`
4. Add the source option to `frontend/src/pages/SearchPage.js`

### Lead object shape:
```js
{
  id: uuid,
  source: 'facebook',
  type: 'post' | 'profile' | 'website' | 'tweet',
  username, displayName, profileUrl, profileImage, bio,
  followers, following, postCount, isVerified,
  email, phone, website, location,
  postUrl, postCaption, postImage, postDate,
  postLikes, postComments,
  hashtags: []
}
```

---

## 📦 Tech Stack

| Layer     | Tech                              |
|-----------|-----------------------------------|
| Backend   | Node.js, Express, Socket.io       |
| Scraping  | Playwright (Chromium stealth)     |
| Queue     | Bull + Redis (in-memory fallback) |
| Database  | SQLite (better-sqlite3)           |
| Frontend  | React 18, Recharts                |
| DevOps    | Docker, Docker Compose, Nginx     |
