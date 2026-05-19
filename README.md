# TierOne SDE Radar — Netlify Live Dashboard

Light-orange dashboard for hourly tracking of tier-1 product company SDE/SWE/MTS jobs with realistic ₹60 LPA+ compensation potential.

## What it includes

- Beautiful orange/cream interactive dashboard
- Search, filters, top-apply ranking, CSV export
- Netlify Functions API
- Netlify Scheduled Function that runs hourly
- Netlify Blobs storage for `latest.json` and hourly history
- Manual JSON import endpoint for curated hourly snapshots
- Optional SerpAPI-based public search over LinkedIn job pages

## Important security note

Do not paste account passwords into chat or code. Use your own Netlify login locally and rotate any password that was shared in a public or semi-public place.

## Quick local run

```bash
npm install
npm run dev
```

## Local Netlify functions

```bash
npm install -g netlify-cli
netlify login
netlify dev
```

Open the local URL shown by Netlify CLI.

## Deploy to Netlify

```bash
npm install -g netlify-cli
netlify login
netlify init
netlify deploy --prod
```

Netlify will give a public URL after deployment.

## Required/optional environment variables

In Netlify dashboard: Site configuration → Environment variables

### Optional live search

```text
SERPAPI_KEY=your_serpapi_key
```

Without this, the app runs in seed mode and manual-import mode.

### Optional manual import protection

```text
INGEST_SECRET=choose_a_private_secret
```

If set, enter the same secret inside the dashboard before importing JSON.

## API routes

```text
GET  /api/jobs
POST /api/refresh
POST /api/ingest
```

## Hourly automation

`netlify/functions/refresh-jobs.mjs` includes:

```js
export const config = {
  schedule: "0 * * * *"
};
```

This runs once every hour on Netlify.

## Manual hourly import JSON format

```json
[
  {
    "company": "Uber",
    "role": "Software Engineer II, Backend",
    "location": "Bengaluru",
    "posted": "1 hour ago",
    "bucket": "SWE II",
    "domain": "Backend / Platform",
    "compConfidence": "High",
    "fit": "Strong SDE-II product role.",
    "apply": "https://linkedin.com/jobs/view/..."
  }
]
```

## Notes on LinkedIn data

LinkedIn often blocks scraping and hides compensation. This dashboard is designed to use public search/API sources or curated hourly JSON snapshots. For reliable production-grade data, use an approved job-search API or a compliant data provider.

## Direct Apply / LinkedIn bypass behavior

The dashboard now supports a `directApply` field. When the hourly refresh finds a company careers, Greenhouse, Lever, Workday, Ashby, SmartRecruiters, or other external apply URL from Google Jobs `apply_options`, the main Apply button opens that direct application URL instead of the LinkedIn job page.

Behavior:

- If `directApply` exists: the button says **Direct Apply** and opens the direct company/applicant-tracking-system link.
- If only LinkedIn is available: the button says **Apply on LinkedIn** and falls back to the LinkedIn job page.
- When direct apply exists and a LinkedIn job URL also exists, a smaller **LinkedIn JD** link is also shown for reference.
- A **Direct apply only** filter is available in the dashboard.

Manual JSON import now supports:

```json
{
  "company": "Uber",
  "role": "Software Engineer II, Backend",
  "location": "Bengaluru",
  "posted": "1 hour ago",
  "bucket": "SWE II",
  "domain": "Backend / Platform",
  "compConfidence": "High",
  "fit": "Strong SDE-II product role.",
  "apply": "https://linkedin.com/jobs/view/example",
  "directApply": "https://company-careers.example/jobs/example",
  "linkedinApply": "https://linkedin.com/jobs/view/example",
  "applyProvider": "Company careers"
}
```

Note: LinkedIn Easy Apply itself cannot be reliably bypassed from a public dashboard because the final button may require login/session state and JavaScript. This project avoids unsafe automation and uses public apply links when they are exposed by job aggregators.
