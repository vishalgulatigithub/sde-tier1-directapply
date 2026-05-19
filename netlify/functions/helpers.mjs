export const TARGET_COMPANIES = [
  "Google", "Amazon", "Microsoft", "Apple", "Meta", "Adobe", "Databricks",
  "Confluent", "Rippling", "Uber", "Salesforce", "NVIDIA", "Atlassian",
  "PhonePe", "Stripe", "Coinbase", "Walmart Global Tech", "Walmart"
];

export const ROLE_KEYWORDS = [
  "SDE II", "SDE III", "Software Engineer II", "Software Engineer III",
  "Senior Software Engineer", "Senior SDE", "MTS II", "MTS 2", "MTS 3",
  "MTS 4", "Backend Engineer", "Platform Engineer", "ML Ops", "AI Platform",
  "Data Platform", "Java Backend", "Distributed Systems"
];

export function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "access-control-allow-origin": "*",
      "access-control-allow-methods": "GET,POST,OPTIONS",
      "access-control-allow-headers": "content-type,x-ingest-secret"
    }
  });
}

export function normalizeCompany(title = "", snippet = "") {
  const text = `${title} ${snippet}`.toLowerCase();
  const map = [
    ["Walmart Global Tech", ["walmart global tech", "walmart"]],
    ["Google", ["google"]],
    ["Amazon", ["amazon", "aws"]],
    ["Microsoft", ["microsoft"]],
    ["Apple", ["apple"]],
    ["Meta", ["meta"]],
    ["Adobe", ["adobe"]],
    ["Databricks", ["databricks"]],
    ["Confluent", ["confluent"]],
    ["Rippling", ["rippling"]],
    ["Uber", ["uber"]],
    ["Salesforce", ["salesforce", "tableau"]],
    ["NVIDIA", ["nvidia"]],
    ["Atlassian", ["atlassian"]],
    ["PhonePe", ["phonepe"]],
    ["Stripe", ["stripe"]],
    ["Coinbase", ["coinbase"]]
  ];
  for (const [company, aliases] of map) {
    if (aliases.some((a) => text.includes(a))) return company;
  }
  return "Tier-1 Product Company";
}

export function inferBucket(text = "") {
  const t = text.toLowerCase();
  if (t.includes("sde iii") || t.includes("sde 3") || t.includes("software development engineer iii")) return "SDE III";
  if (t.includes("sde ii") || t.includes("sde 2") || t.includes("software development engineer ii")) return "SDE II";
  if (t.includes("software engineer iii") || t.includes("swe iii")) return "SWE III";
  if (t.includes("software engineer ii") || t.includes("swe ii")) return "SWE II";
  if (t.includes("mts 4")) return "MTS 4";
  if (t.includes("mts 3")) return "MTS 3";
  if (t.includes("member of technical staff")) return "MTS";
  if (t.includes("senior")) return "Senior SWE";
  if (t.includes("platform")) return "Platform Engineer";
  if (t.includes("backend")) return "Backend Engineer";
  return "SDE/SWE";
}

export function inferDomain(text = "") {
  const t = text.toLowerCase();
  if (t.includes("ai") || t.includes("ml") || t.includes("genai") || t.includes("machine learning")) return "AI / ML";
  if (t.includes("cloud")) return "Cloud / Platform";
  if (t.includes("data") || t.includes("bigtable") || t.includes("lake") || t.includes("stream")) return "Data / Distributed Systems";
  if (t.includes("backend") || t.includes("api")) return "Backend / API";
  if (t.includes("frontend") || t.includes("full stack") || t.includes("fullstack")) return "Full Stack";
  if (t.includes("payments")) return "Payments / Fintech";
  return "Product Engineering";
}

export function inferCompConfidence(company, bucket, role) {
  const highCompanies = new Set(["Google", "Databricks", "Confluent", "Rippling", "Amazon", "Apple", "Uber", "NVIDIA", "Stripe", "Coinbase"]);
  const mediumHigh = new Set(["Adobe", "Salesforce", "Atlassian", "PhonePe"]);
  const seniorish = `${bucket} ${role}`.toLowerCase();
  if (highCompanies.has(company)) return company === "Apple" ? "High if ICT3/ICT4" : "High";
  if (mediumHigh.has(company)) return "Medium–High";
  if (company === "Microsoft" && (seniorish.includes("senior") || seniorish.includes("iii"))) return "Medium–High";
  return "Medium";
}

export function parsePosted(snippet = "") {
  const match = snippet.match(/(\d+\s*(?:minute|minutes|hour|hours|day|days)\s*ago)/i);
  return match ? match[1] : "Fresh public search result";
}

export function parseGoogleJobsPosted(item = {}) {
  const detected = item.detected_extensions?.posted_at;
  if (detected) return detected;
  const ext = Array.isArray(item.extensions) ? item.extensions.find((x) => /ago|today|yesterday/i.test(String(x))) : null;
  return ext || "Fresh Google Jobs result";
}

export function dedupeJobs(jobs) {
  const seen = new Set();
  return jobs.filter((job) => {
    const key = (job.directApply || job.apply || job.id || `${job.company}-${job.role}`).toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function buildLinkedInQuery() {
  return `site:linkedin.com/jobs/view India (${ROLE_KEYWORDS.join(" OR ")}) (${TARGET_COMPANIES.join(" OR ")})`;
}

export function buildGoogleJobsQueries() {
  return [
    `(${ROLE_KEYWORDS.join(" OR ")}) (${TARGET_COMPANIES.join(" OR ")}) India`,
    `("SDE II" OR "Software Engineer II" OR "SDE III" OR "Software Engineer III") (Google OR Amazon OR Microsoft OR Apple OR Adobe OR Databricks OR Uber OR Confluent OR Rippling) India`,
    `("Senior Software Engineer" OR "Senior SDE" OR "MTS 3" OR "MTS 4" OR "Member of Technical Staff") (NVIDIA OR Salesforce OR Atlassian OR PhonePe OR Stripe OR Coinbase OR Walmart Global Tech) India`,
    `("Backend Engineer" OR "Platform Engineer" OR "Data Platform" OR "AI Platform" OR "ML Ops") (Databricks OR Confluent OR Rippling OR Stripe OR Coinbase OR Atlassian OR Apple OR Google OR Amazon) India remote`
  ];
}

export function isLinkedInUrl(url = "") {
  return /(^|\.)linkedin\.com/i.test(new URL(url, "https://example.com").hostname || "");
}

function safeUrl(url = "") {
  try {
    return new URL(url).href;
  } catch {
    return "";
  }
}

export function chooseBestApplyOption(applyOptions = []) {
  const options = applyOptions
    .map((opt) => ({
      title: opt.title || opt.name || opt.source || "Apply",
      link: safeUrl(opt.link || opt.url || "")
    }))
    .filter((opt) => opt.link);

  if (!options.length) return null;

  const score = (opt) => {
    const text = `${opt.title} ${opt.link}`.toLowerCase();
    if (text.includes("linkedin.com")) return 90;
    if (text.includes("careers.") || text.includes("/careers") || text.includes("jobs.")) return 1;
    if (text.includes("greenhouse.io") || text.includes("lever.co") || text.includes("ashbyhq.com")) return 2;
    if (text.includes("workdayjobs.com") || text.includes("myworkdayjobs.com") || text.includes("smartrecruiters.com")) return 3;
    if (text.includes("company") || text.includes("career")) return 4;
    return 20;
  };

  return options.sort((a, b) => score(a) - score(b))[0];
}

export function getLinkedInApplyOption(applyOptions = []) {
  return applyOptions
    .map((opt) => ({ title: opt.title || opt.name || "LinkedIn", link: safeUrl(opt.link || opt.url || "") }))
    .find((opt) => opt.link && opt.link.toLowerCase().includes("linkedin.com"));
}
