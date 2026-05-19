import { getStore } from "@netlify/blobs";
import { seedJobs } from "./seed-jobs.mjs";
import { jsonResponse } from "./helpers.mjs";

function withApplyMetadata(job) {
  return {
    ...job,
    directApply: job.directApply || "",
    linkedinApply: job.linkedinApply || job.apply || "",
    applyProvider: job.applyProvider || (job.directApply ? "Company careers" : "LinkedIn"),
    applyMode: job.directApply ? "direct" : "linkedin-fallback"
  };
}

export default async function handler(req) {
  if (req.method === "OPTIONS") return jsonResponse({ ok: true });
  try {
    const store = getStore("tier1-sde-job-snapshots");
    const latest = await store.get("latest.json", { type: "json" });

    if (!latest) {
      return jsonResponse({
        mode: "seed",
        message: "No live snapshot exists yet. Deploy scheduled function or click Refresh after adding API credentials.",
        updatedAt: new Date().toISOString(),
        jobs: seedJobs.map(withApplyMetadata),
        history: []
      });
    }

    return jsonResponse({
      ...latest,
      jobs: (latest.jobs || []).map(withApplyMetadata)
    });
  } catch (error) {
    return jsonResponse({
      mode: "fallback",
      error: error.message,
      updatedAt: new Date().toISOString(),
      jobs: seedJobs.map(withApplyMetadata),
      history: []
    });
  }
}
