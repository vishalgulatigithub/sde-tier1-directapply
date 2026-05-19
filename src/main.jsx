
import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { motion } from "framer-motion";
import {
  Bell,
  BriefcaseBusiness,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  CircleDollarSign,
  Clock3,
  Download,
  ExternalLink,
  Filter,
  Flame,
  Gauge,
  Link2,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  Zap
} from "lucide-react";
import "./styles.css";

const FALLBACK_JOBS = [];

const SAMPLE_IMPORT = `[
  {
    "company": "Uber",
    "role": "Software Engineer II, Backend",
    "location": "Bengaluru",
    "posted": "1 hour ago",
    "bucket": "SWE II",
    "domain": "Backend / Platform",
    "compConfidence": "High",
    "fit": "Strong SDE-II product role. Good for backend, API, distributed systems and Java/Spring preparation.",
    "apply": "https://linkedin.com/jobs/view/example",
    "directApply": "https://company-careers.example/jobs/example",
    "linkedinApply": "https://linkedin.com/jobs/view/example",
    "applyProvider": "Company careers",
    "applyMode": "direct"
  }
]`;

function pillClass(confidence = "") {
  if (confidence.startsWith("High")) return "pill pill-high";
  if (confidence.includes("Medium–High")) return "pill pill-mid-high";
  return "pill pill-mid";
}

function exportCSV(jobs) {
  const keys = ["priority", "company", "role", "location", "posted", "bucket", "domain", "compConfidence", "fit", "apply", "directApply", "linkedinApply", "applyProvider", "applyMode", "source"];
  const rows = [
    keys.join(","),
    ...jobs.map((job) =>
      keys.map((key) => `"${String(job[key] ?? "").replaceAll('"', '""')}"`).join(",")
    )
  ].join("\n");

  const blob = new Blob([rows], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `tier1-sde-snapshot-${new Date().toISOString().slice(0, 13)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function formatDate(value) {
  if (!value) return "Waiting for first refresh";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      dateStyle: "medium",
      timeStyle: "short"
    }).format(new Date(value));
  } catch {
    return value;
  }
}

function Metric({ icon: Icon, label, value, hint }) {
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="metric-card">
      <div className="metric-icon"><Icon size={21} /></div>
      <div>
        <p>{label}</p>
        <h3>{value}</h3>
        <span>{hint}</span>
      </div>
    </motion.div>
  );
}

function JobCard({ job }) {
  const primaryApply = job.directApply || job.apply;
  const isDirect = Boolean(job.directApply);

  return (
    <motion.article layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="job-card">
      <div className="job-top">
        <div>
          <div className="job-badges">
            <span className="rank">#{job.priority || "—"}</span>
            <span className="company-pill">{job.company}</span>
            <span className={pillClass(job.compConfidence)}>{job.compConfidence}</span>
            <span className={isDirect ? "direct-pill" : "fallback-pill"}>{isDirect ? `Direct apply · ${job.applyProvider || "Company"}` : "LinkedIn fallback"}</span>
          </div>
          <h3>{job.role}</h3>
        </div>
        <div className="apply-actions">
          <a className="apply-btn" href={primaryApply} target="_blank" rel="noreferrer">
            {isDirect ? "Direct Apply" : "Apply on LinkedIn"} <ExternalLink size={15} />
          </a>
          {isDirect && job.linkedinApply && (
            <a className="secondary-apply" href={job.linkedinApply} target="_blank" rel="noreferrer">
              LinkedIn JD
            </a>
          )}
        </div>
      </div>

      <div className="job-meta">
        <span><BriefcaseBusiness size={14} /> {job.bucket}</span>
        <span><Clock3 size={14} /> {job.posted}</span>
        <span><Link2 size={14} /> {job.location}</span>
      </div>

      <p className="fit">{job.fit}</p>

      <div className="job-footer">
        <span className="domain">{job.domain}</span>
        <span className="source">{job.source || "Public job result"}</span>
      </div>
    </motion.article>
  );
}

function Sidebar({ jobs, history }) {
  const top = jobs.slice(0, 7);
  return (
    <aside className="side-stack">
      <section className="panel">
        <div className="panel-title">
          <Sparkles size={18} />
          <h2>Apply First</h2>
        </div>
        <div className="apply-list">
          {top.map((job) => (
            <a key={job.id || `${job.company}-${job.role}`} href={job.directApply || job.apply} target="_blank" rel="noreferrer">
              <span>{job.priority}</span>
              <div>
                <b>{job.company}</b>
                <p>{job.role}</p>
              </div>
              <ChevronRight size={16} />
            </a>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="panel-title">
          <CalendarClock size={18} />
          <h2>Hourly History</h2>
        </div>
        <div className="history">
          {(history || []).slice(0, 8).map((item, index) => (
            <div key={`${item.updatedAt}-${index}`} className="history-item">
              <span className="dot" />
              <div>
                <b>{formatDate(item.updatedAt)}</b>
                <p>{item.count} roles · {item.mode}</p>
              </div>
            </div>
          ))}
          {(!history || history.length === 0) && <p className="empty">No hourly runs yet.</p>}
        </div>
      </section>

      <section className="panel soft">
        <div className="panel-title">
          <ShieldCheck size={18} />
          <h2>Focus Rule</h2>
        </div>
        <p className="note">
          Prioritize famous product companies where SDE-II/SDE-III/Senior/MTS offers can realistically cross ₹60 LPA.
          Use salary confidence as a probability signal, not a guaranteed CTC.
        </p>
      </section>
    </aside>
  );
}

function AdminPanel({ refreshData }) {
  const [secret, setSecret] = useState("");
  const [jsonText, setJsonText] = useState("");
  const [msg, setMsg] = useState("");

  async function importJobs() {
    setMsg("Importing...");
    try {
      const payload = JSON.parse(jsonText);
      const res = await fetch("/api/ingest", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(secret ? { "x-ingest-secret": secret } : {})
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok || data.ok === false) throw new Error(data.error || "Import failed");
      setMsg(`Imported ${data.jobs?.length || 0} jobs.`);
      setJsonText("");
      refreshData();
    } catch (error) {
      setMsg(error.message);
    }
  }

  async function triggerRefresh() {
    setMsg("Refreshing source...");
    try {
      const res = await fetch("/api/refresh", { method: "POST" });
      const data = await res.json();
      if (!res.ok || data.ok === false) throw new Error(data.error || "Refresh failed");
      setMsg(`Refresh complete: ${data.jobs?.length || 0} jobs.`);
      refreshData();
    } catch (error) {
      setMsg(error.message);
    }
  }

  return (
    <section className="admin-panel">
      <div className="admin-head">
        <div>
          <h2>Automation Control</h2>
          <p>Manual import + scheduled hourly refresh. Netlify cron runs every hour after deployment.</p>
        </div>
        <button className="ghost-btn" onClick={triggerRefresh}><RefreshCw size={16} /> Refresh now</button>
      </div>

      <div className="admin-grid">
        <input value={secret} onChange={(e) => setSecret(e.target.value)} placeholder="Optional INGEST_SECRET" />
        <textarea
          value={jsonText}
          onChange={(e) => setJsonText(e.target.value)}
          placeholder={SAMPLE_IMPORT}
        />
        <button onClick={importJobs}><UploadCloud size={16} /> Import hourly JSON</button>
      </div>
      {msg && <p className="admin-msg">{msg}</p>}
    </section>
  );
}

function App() {
  const [payload, setPayload] = useState({ jobs: FALLBACK_JOBS, history: [], updatedAt: "", mode: "loading" });
  const [onlyDirect, setOnlyDirect] = useState(false);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [company, setCompany] = useState("All");
  const [bucket, setBucket] = useState("All");
  const [confidence, setConfidence] = useState("All");
  const [domain, setDomain] = useState("All");

  async function loadJobs() {
    setLoading(true);
    try {
      const res = await fetch("/api/jobs", { cache: "no-store" });
      const data = await res.json();
      setPayload(data);
    } catch (error) {
      setPayload({ jobs: [], history: [], updatedAt: "", mode: "error", error: error.message });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadJobs();
    const interval = setInterval(loadJobs, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  const jobs = payload.jobs || [];

  const companies = useMemo(() => ["All", ...Array.from(new Set(jobs.map((j) => j.company))).sort()], [jobs]);
  const buckets = useMemo(() => ["All", ...Array.from(new Set(jobs.map((j) => j.bucket))).sort()], [jobs]);
  const confidences = useMemo(() => ["All", ...Array.from(new Set(jobs.map((j) => j.compConfidence))).sort()], [jobs]);
  const domains = useMemo(() => ["All", ...Array.from(new Set(jobs.map((j) => j.domain))).sort()], [jobs]);

  const filtered = useMemo(() => {
    const term = q.toLowerCase().trim();
    return jobs
      .filter((j) => company === "All" || j.company === company)
      .filter((j) => bucket === "All" || j.bucket === bucket)
      .filter((j) => confidence === "All" || j.compConfidence === confidence)
      .filter((j) => domain === "All" || j.domain === domain)
      .filter((j) => !onlyDirect || Boolean(j.directApply))
      .filter((j) => {
        if (!term) return true;
        return [j.company, j.role, j.location, j.bucket, j.domain, j.fit].join(" ").toLowerCase().includes(term);
      })
      .sort((a, b) => (a.priority || 999) - (b.priority || 999));
  }, [jobs, q, company, bucket, confidence, domain, onlyDirect]);

  const highCount = jobs.filter((j) => j.compConfidence?.startsWith("High")).length;
  const directCount = jobs.filter((j) => j.directApply).length;
  const topCompanyCount = new Set(jobs.map((j) => j.company)).size;

  return (
    <main className="page">
      <section className="hero">
        <nav className="topbar">
          <div className="brand">
            <span className="brand-mark"><Flame size={22} /></span>
            <div>
              <b>TierOne SDE Radar</b>
              <p>Hourly live product-company job stream</p>
            </div>
          </div>
          <div className="top-actions">
            <button onClick={loadJobs}><RefreshCw size={16} /> Reload</button>
            <button onClick={() => exportCSV(filtered)}><Download size={16} /> CSV</button>
          </div>
        </nav>

        <div className="hero-grid">
          <div>
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="hero-copy">
              <span className="eyebrow"><Zap size={15} /> Live 10–12h stream · ₹60 LPA+ potential</span>
              <h1>Top-tier product SDE dashboard, refreshed hourly.</h1>
              <p>
                Focused on SDE II, SDE III, SWE II/III, Senior SWE, MTS, backend, platform, AI, ML Ops, and data-platform jobs at famous product companies.
              </p>
              <div className="hero-cta">
                <a href="#jobs">View jobs</a>
                <button onClick={() => exportCSV(filtered)}>Export current view</button>
              </div>
            </motion.div>
          </div>

          <div className="hero-card">
            <div className="live-badge"><span /> {loading ? "Syncing..." : payload.mode || "live"}</div>
            <h2>{filtered.length}</h2>
            <p>matching roles visible</p>
            <div className="status-line">
              <Clock3 size={15} /> Last update: {formatDate(payload.updatedAt)}
            </div>
          </div>
        </div>
      </section>

      <section className="metrics">
        <Metric icon={BriefcaseBusiness} label="Tracked roles" value={jobs.length} hint="SDE/SWE/MTS focused" />
        <Metric icon={CircleDollarSign} label="High comp confidence" value={highCount} hint="₹60L+ potential signal" />
        <Metric icon={Gauge} label="Companies" value={topCompanyCount} hint="Tier-1 product focus" />
        <Metric icon={Bell} label="Direct apply links" value={directCount} hint="Bypasses LinkedIn when available" />
      </section>

      <section className="filters">
        <label className="search-box">
          <Search size={18} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search Java, backend, AI, Google, SDE II..." />
        </label>

        <select value={company} onChange={(e) => setCompany(e.target.value)}>
          {companies.map((x) => <option key={x}>{x}</option>)}
        </select>
        <select value={bucket} onChange={(e) => setBucket(e.target.value)}>
          {buckets.map((x) => <option key={x}>{x}</option>)}
        </select>
        <select value={confidence} onChange={(e) => setConfidence(e.target.value)}>
          {confidences.map((x) => <option key={x}>{x}</option>)}
        </select>
        <select value={domain} onChange={(e) => setDomain(e.target.value)}>
          {domains.map((x) => <option key={x}>{x}</option>)}
        </select>
        <button className={onlyDirect ? "toggle-chip active" : "toggle-chip"} onClick={() => setOnlyDirect((v) => !v)}>
          Direct apply only
        </button>
        <span className="filter-hint"><Filter size={14} /> {filtered.length} results</span>
      </section>

      <section className="content" id="jobs">
        <div className="job-list">
          {filtered.map((job) => <JobCard key={job.id || `${job.company}-${job.role}`} job={job} />)}
          {!filtered.length && <div className="empty-card">No matching jobs. Clear filters or run a refresh.</div>}
        </div>
        <Sidebar jobs={filtered} history={payload.history || []} />
      </section>

      <AdminPanel refreshData={loadJobs} />

      <footer>
        Built for Vishal’s tier-1 product-company search · Light-orange UI · Hourly Netlify refresh-ready
      </footer>
    </main>
  );
}

createRoot(document.getElementById("root")).render(<App />);
