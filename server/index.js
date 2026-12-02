const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

// ---------------------------------------------------------------------------
// JSON-file persistence (MVP): demo data survives server restarts.
// NOTE: free-tier hosts (e.g. Render free) use ephemeral disks, so the file
// resets when the service itself restarts. Supabase is the production data
// store; this file remains a local demo fallback.
// ---------------------------------------------------------------------------
const DB_FILE = path.join(__dirname, "db.json");

function loadDb() {
  try {
    const raw = JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
    if (!Array.isArray(raw.alerts) || !Array.isArray(raw.agencies)) {
      throw new Error("bad shape");
    }
    return raw;
  } catch (err) {
    console.warn("DB file missing/invalid, starting empty:", err.message);
    return { alerts: [], agencies: [] };
  }
}

const db = loadDb();
const alerts = db.alerts;
const agencies = db.agencies;

function persist() {
  const tempFile = `${DB_FILE}.${process.pid}.tmp`;
  try {
    fs.writeFileSync(tempFile, JSON.stringify(db, null, 2));
    fs.renameSync(tempFile, DB_FILE);
  } catch (err) {
    try {
      fs.unlinkSync(tempFile);
    } catch (cleanupErr) {
      if (cleanupErr.code !== "ENOENT") {
        console.warn("DB temporary file cleanup failed:", cleanupErr.message);
      }
    }
    throw err;
  }
}

// ---------------------------------------------------------------------------
// Verify Supabase access tokens when configured. Only the public anon key is
// needed to validate a bearer token; service-role credentials never belong here.
// ---------------------------------------------------------------------------
const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").replace(/\/+$/, "");
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || "";
if (Boolean(supabaseUrl) !== Boolean(supabaseAnonKey)) {
  throw new Error("Set both SUPABASE_URL and SUPABASE_ANON_KEY to enable Supabase-backed API auth.");
}
const supabaseAuthEnabled = Boolean(supabaseUrl && supabaseAnonKey);

if (!supabaseAuthEnabled) {
  console.warn("MVP demo mode: Supabase credentials are not configured; /api writes are unauthenticated.");
}

async function maybeAuth(req, res, next) {
  req.supabaseUser = null;
  const header = req.headers.authorization || "";
  if (supabaseAuthEnabled && header.startsWith("Bearer ")) {
    let response;
    try {
      response = await fetch(`${supabaseUrl}/auth/v1/user`, {
        headers: {
          apikey: supabaseAnonKey,
          Authorization: header,
        },
      });
    } catch (error) {
      console.error("Supabase token verification failed:", error.message);
      return res.status(503).json({ message: "Unable to verify sign-in right now." });
    }
    if (response.ok) req.supabaseUser = await response.json();
  }
  next();
}

function requireAuthOrWarn(req, res, next) {
  if (supabaseAuthEnabled && !req.supabaseUser) {
    return res.status(401).json({ message: "Sign in required." });
  }
  if (!supabaseAuthEnabled) {
    console.warn("MVP demo mode: unauthenticated write to", req.path);
  }
  next();
}

// ---------------------------------------------------------------------------
// API routes (unchanged shapes)
// ---------------------------------------------------------------------------
app.get("/api/health", (_req, res) => res.json({ status: "online", service: "EcoGuard Ghana API" }));
app.get("/api/alerts", (_req, res) => res.json({
  demo: true,
  alerts: alerts.map((alert) => ({ ...alert, demo: true })),
}));
app.get("/api/agencies", (_req, res) => res.json({ agencies }));
app.get("/api/monitoring/summary", (_req, res) => res.json({
  demo: true,
  monitoredZones: 24,
  activeAlerts: alerts.length,
  highRisk: alerts.filter(a => a.risk === "High").length,
  verified: alerts.filter(a => /Resolved|Completed|Confirmed/.test(a.status || "")).length,
}));

app.post("/api/alerts/:id/verify", maybeAuth, requireAuthOrWarn, (req, res) => {
  const alert = alerts.find(a => a.id === req.params.id);
  if (!alert) return res.status(404).json({ message: "Alert not found" });
  const previousStatus = alert.status;
  alert.status = "Field verification requested";
  try {
    persist();
  } catch (err) {
    alert.status = previousStatus;
    console.error("DB write failed:", err.message);
    return res.status(500).json({ message: "Unable to persist verification update." });
  }
  res.json({ success: true, alert });
});

// ---------------------------------------------------------------------------
// Production: serve the built frontend (dist/) alongside the API.
// ---------------------------------------------------------------------------
if (process.env.NODE_ENV === "production") {
  const dist = path.join(__dirname, "..", "dist");
  app.use(express.static(dist));
  app.get("*", (req, res) => {
    if (req.path.startsWith("/api")) {
      return res.status(404).json({ message: "Not found" });
    }
    res.sendFile(path.join(dist, "index.html"));
  });
}

app.listen(PORT, () => console.log(`EcoGuard API running on http://localhost:${PORT}`));
