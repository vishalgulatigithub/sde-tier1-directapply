
import { getStore } from "@netlify/blobs";
import { jsonResponse } from "./helpers.mjs";

export default async function handler(req) {
  if (req.method === "OPTIONS") return jsonResponse({ ok: true });
  if (req.method !== "POST") return jsonResponse({ ok: false, error: "POST required" }, 405);

  const requiredSecret = process.env.INGEST_SECRET;
  if (requiredSecret && req.headers.get("x-ingest-secret") !== requiredSecret) {
    return jsonResponse({ ok: false, error: "Invalid ingest secret" }, 401);
  }

  try {
    const body = await req.json();
    const incoming = Array.isArray(body) ? body : body.jobs;
    if (!Array.isArray(incoming)) {
      return jsonResponse({ ok: false, error: "Expected an array or { jobs: [...] }" }, 400);
    }

    const jobs = incoming.map((job, index) => ({
      id: job.id || `${Date.now()}-${index}`,
      company: job.company || "Unknown Company",
      role: job.role || "Software Engineer",
      location: job.location || "India / Remote",
      posted: job.posted || "Fresh",
      bucket: job.bucket || "SDE/SWE",
      domain: job.domain || "Product Engineering",
      compConfidence: job.compConfidence || "Medium",
      fit: job.fit || "Review before applying.",
      priority: Number(job.priority || index + 1),
      apply: job.directApply || job.apply || job.url || "#",
      directApply: job.directApply || "",
      linkedinApply: job.linkedinApply || job.linkedin || job.apply || "",
      applyProvider: job.applyProvider || (job.directApply ? "Company careers" : "LinkedIn"),
      applyMode: job.directApply ? "direct" : "linkedin-fallback",
      source: job.source || "Manual hourly import",
      snapshot: job.snapshot || "Manual import"
    }));

    const store = getStore("tier1-sde-job-snapshots");
    const previousHistory = (await store.get("history.json", { type: "json" })) || [];

    const latest = {
      mode: "manual-import",
      updatedAt: new Date().toISOString(),
      source: "Manual import",
      jobs,
      history: [
        { updatedAt: new Date().toISOString(), count: jobs.length, mode: "manual-import" },
        ...previousHistory
      ].slice(0, 72)
    };

    await store.setJSON("latest.json", latest);
    await store.setJSON("history.json", latest.history);

    return jsonResponse(latest);
  } catch (error) {
    return jsonResponse({ ok: false, error: error.message }, 500);
  }
}
