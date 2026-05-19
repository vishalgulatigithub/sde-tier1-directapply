import { getStore } from "@netlify/blobs";
import { seedJobs } from "./seed-jobs.mjs";
import {
  buildGoogleJobsQueries,
  buildLinkedInQuery,
  chooseBestApplyOption,
  dedupeJobs,
  getLinkedInApplyOption,
  inferBucket,
  inferCompConfidence,
  inferDomain,
  jsonResponse,
  normalizeCompany,
  parseGoogleJobsPosted,
  parsePosted
} from "./helpers.mjs";

async function fetchFromGoogleJobsApi() {
  const key = process.env.SERPAPI_KEY;
  if (!key) return [];

  const collected = [];

  for (const q of buildGoogleJobsQueries()) {
    const url = new URL("https://serpapi.com/search.json");
    url.searchParams.set("engine", "google_jobs");
    url.searchParams.set("q", q);
    url.searchParams.set("location", "India");
    url.searchParams.set("hl", "en");
    url.searchParams.set("gl", "in");
    url.searchParams.set("api_key", key);

    const res = await fetch(url);
    if (!res.ok) continue;
    const data = await res.json();
    const results = data.jobs_results || [];

    results.forEach((item, index) => {
      const title = item.title || "Software Engineer";
      const description = item.description || "";
      const company = normalizeCompany(`${title} ${item.company_name || ""}`, description);
      const roleText = `${title} ${description}`;
      const bucket = inferBucket(roleText);
      const domain = inferDomain(roleText);
      const bestApply = chooseBestApplyOption(item.apply_options || []);
      const linkedInApply = getLinkedInApplyOption(item.apply_options || []);
      const shareLink = item.share_link || "";
      const directApply = bestApply?.link && !bestApply.link.toLowerCase().includes("linkedin.com") ? bestApply.link : "";
      const apply = directApply || bestApply?.link || linkedInApply?.link || shareLink || "#";

      collected.push({
        id: `${company}-${title}-${index}-${Date.now()}`.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        company,
        role: title,
        location: item.location || "India / Remote",
        posted: parseGoogleJobsPosted(item),
        bucket,
        domain,
        compConfidence: inferCompConfidence(company, bucket, title),
        fit: "Review JD. Prioritize if the role mentions backend, platform, distributed systems, Java, APIs, cloud, data, AI/ML, or ML Ops.",
        priority: collected.length + 1,
        apply,
        directApply,
        linkedinApply: linkedInApply?.link || shareLink || "",
        applyProvider: directApply ? (bestApply?.title || "Company careers") : (bestApply?.title || linkedInApply?.title || "LinkedIn / Google Jobs"),
        applyMode: directApply ? "direct" : "linkedin-fallback",
        source: "SerpAPI Google Jobs apply_options",
        snapshot: "Hourly automated refresh"
      });
    });
  }

  return dedupeJobs(collected).slice(0, 50).map((job, i) => ({ ...job, priority: i + 1 }));
}

async function fetchFromLinkedInGoogleSearch() {
  const key = process.env.SERPAPI_KEY;
  if (!key) return [];

  const queries = [
    buildLinkedInQuery(),
    `site:linkedin.com/jobs/view India ("Software Engineer II" OR "SDE II" OR "Software Engineer III" OR "SDE III") (Google OR Amazon OR Microsoft OR Apple OR Adobe OR Databricks OR Uber OR Confluent OR Rippling)`,
    `site:linkedin.com/jobs/view India ("Senior Software Engineer" OR "MTS 3" OR "MTS 4" OR "Member of Technical Staff") (NVIDIA OR Salesforce OR Atlassian OR PhonePe OR Stripe OR Coinbase OR Walmart Global Tech)`
  ];

  const collected = [];

  for (const q of queries) {
    const url = new URL("https://serpapi.com/search.json");
    url.searchParams.set("engine", "google");
    url.searchParams.set("q", q);
    url.searchParams.set("num", "20");
    url.searchParams.set("tbs", "qdr:d");
    url.searchParams.set("api_key", key);

    const res = await fetch(url);
    if (!res.ok) continue;
    const data = await res.json();

    const organic = data.organic_results || [];
    organic.forEach((item, index) => {
      const link = item.link || "";
      if (!link.includes("linkedin.com/jobs")) return;

      const title = item.title || "Software Engineer";
      const snippet = item.snippet || "";
      const company = normalizeCompany(title, snippet);
      const bucket = inferBucket(`${title} ${snippet}`);
      const domain = inferDomain(`${title} ${snippet}`);
      const role = title
        .replace(/\s*\|\s*LinkedIn.*$/i, "")
        .replace(/\s*-\s*LinkedIn.*$/i, "")
        .trim();

      collected.push({
        id: `${company}-${role}-${index}-${Date.now()}`.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        company,
        role,
        location: snippet.match(/(Bengaluru|Bangalore|Hyderabad|Pune|Noida|Gurugram|Gurgaon|Mumbai|Chennai|India|Remote)/i)?.[0] || "India / Remote",
        posted: parsePosted(snippet),
        bucket,
        domain,
        compConfidence: inferCompConfidence(company, bucket, role),
        fit: "Review JD. Prioritize if the role mentions backend, platform, distributed systems, Java, APIs, cloud, data, AI/ML, or ML Ops.",
        priority: collected.length + 1,
        apply: link,
        directApply: "",
        linkedinApply: link,
        applyProvider: "LinkedIn",
        applyMode: "linkedin-fallback",
        source: "SerpAPI Google public LinkedIn result",
        snapshot: "Hourly automated refresh"
      });
    });
  }

  return dedupeJobs(collected).slice(0, 50).map((job, i) => ({ ...job, priority: i + 1 }));
}

async function fetchFromSerpApi() {
  const googleJobs = await fetchFromGoogleJobsApi();
  const linkedinFallback = await fetchFromLinkedInGoogleSearch();

  const merged = dedupeJobs([...googleJobs, ...linkedinFallback]);
  return merged.slice(0, 60).map((job, i) => ({ ...job, priority: i + 1 }));
}

export default async function handler(req) {
  if (req.method === "OPTIONS") return jsonResponse({ ok: true });

  try {
    const liveJobs = await fetchFromSerpApi();
    const jobs = liveJobs.length ? liveJobs : seedJobs.map((j) => ({
      ...j,
      directApply: j.directApply || "",
      linkedinApply: j.apply,
      applyProvider: j.directApply ? "Company careers" : "LinkedIn",
      applyMode: j.directApply ? "direct" : "linkedin-fallback",
      snapshot: "Seed mode: add SERPAPI_KEY in Netlify environment variables for live public-search refresh"
    }));

    const store = getStore("tier1-sde-job-snapshots");
    const previousHistory = (await store.get("history.json", { type: "json" })) || [];

    const latest = {
      mode: liveJobs.length ? "live-serpapi-direct-apply" : "seed",
      updatedAt: new Date().toISOString(),
      source: liveJobs.length ? "SerpAPI Google Jobs apply_options + LinkedIn fallback" : "Seed snapshot",
      jobs,
      history: [
        { updatedAt: new Date().toISOString(), count: jobs.length, mode: liveJobs.length ? "live-serpapi-direct-apply" : "seed" },
        ...previousHistory
      ].slice(0, 72)
    };

    await store.setJSON("latest.json", latest);
    await store.setJSON("history.json", latest.history);

    return jsonResponse(latest);
  } catch (error) {
    return jsonResponse({ ok: false, error: error.message, jobs: seedJobs }, 500);
  }
}

export const config = {
  schedule: "0 * * * *"
};
