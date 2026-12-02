import { useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Battery,
  CalendarClock,
  MapPin,
  Plane,
  RefreshCw,
  ShieldCheck,
  Signal,
  Wifi,
} from "lucide-react";
import { isSupabaseConfigured, supabase } from "./supabase";
import "./DroneMissionControl.css";

const TELEMETRY_INTERVAL_MS = 15_000;
const OFFLINE_AFTER_MS = 2 * 60 * 1000;

function latestByDevice(rows) {
  const latest = new Map();
  for (const row of rows ?? []) {
    if (!latest.has(row.device_id)) latest.set(row.device_id, row);
  }
  return [...latest.values()];
}

function getHealth(row, now) {
  const reportedAt = Date.parse(row.reported_at);
  if (!Number.isFinite(reportedAt) || now - reportedAt > OFFLINE_AFTER_MS) {
    return { label: "No recent signal", level: "offline" };
  }
  if (row.battery_percent !== null && row.battery_percent <= 20) {
    return { label: "Critical battery", level: "critical" };
  }
  if (row.battery_percent !== null && row.battery_percent <= 30) {
    return { label: "Low battery", level: "warning" };
  }
  if (!row.gps_fix) return { label: "GPS needs attention", level: "warning" };
  if (
    row.signal_strength_percent !== null
    && row.signal_strength_percent <= 20
  ) {
    return { label: "Weak signal", level: "warning" };
  }
  return { label: "Healthy", level: "healthy" };
}

function formatDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "—";
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return hours ? `${hours}h ${minutes}m` : `${minutes}m`;
}

function formatTimestamp(value) {
  const timestamp = new Date(value);
  return Number.isNaN(timestamp.getTime())
    ? "Unknown"
    : timestamp.toLocaleString();
}

export default function DroneMissionControl({ user, onSignIn }) {
  const [telemetry, setTelemetry] = useState([]);
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [connectionStatus, setConnectionStatus] = useState(
    isSupabaseConfigured ? "Sign in required" : "Not configured"
  );
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    const load = async (showLoading = true) => {
      if (!isSupabaseConfigured || !supabase) {
        setConnectionStatus("Not configured");
        setTelemetry([]);
        setReports([]);
        setLoading(false);
        return;
      }
      if (!user) {
        setConnectionStatus("Sign in required");
        setTelemetry([]);
        setReports([]);
        setLoading(false);
        return;
      }

      if (showLoading) setLoading(true);
      setError("");
      try {
        const [telemetryResult, reportsResult] = await Promise.all([
          supabase
            .from("drone_telemetry")
            .select("id, device_id, flight_mode, battery_percent, battery_voltage_volts, gps_fix, signal_strength_percent, latitude, longitude, flight_seconds, reported_at")
            .order("reported_at", { ascending: false })
            .limit(500),
          supabase
            .from("drone_reports")
            .select("id, device_id, category, severity, title, details, status, created_at")
            .order("created_at", { ascending: false })
            .limit(100),
        ]);
        if (telemetryResult.error) throw telemetryResult.error;
        if (reportsResult.error) throw reportsResult.error;
        if (!active) return;

        setTelemetry(latestByDevice(telemetryResult.data));
        setReports(reportsResult.data ?? []);
        setConnectionStatus("Connected");
      } catch (loadError) {
        if (!active) return;
        setConnectionStatus("Unavailable");
        setError(loadError.message || "Could not load drone operations data.");
      } finally {
        if (active && showLoading) setLoading(false);
      }
    };

    void load();
    const intervalId = setInterval(() => void load(false), TELEMETRY_INTERVAL_MS);
    return () => {
      active = false;
      clearInterval(intervalId);
    };
  }, [user, refreshKey]);

  const now = Date.now();
  const healthRows = telemetry.map((row) => ({
    ...row,
    health: getHealth(row, now),
  }));
  const onlineCount = healthRows.filter((row) => row.health.level !== "offline").length;
  const lowBatteryCount = healthRows.filter(
    (row) => row.battery_percent !== null && row.battery_percent <= 30
  ).length;
  const openReports = reports.filter((report) => report.status !== "RESOLVED");

  return (
    <section className="droneMission pageSection">
      <header className="droneMissionHeader">
        <div>
          <div className="eyebrow">FLIGHT OPERATIONS</div>
          <h1>Mission Control</h1>
          <p>Drone condition, pilot reports, and the latest received telemetry.</p>
        </div>
        <div className="droneMissionActions">
          <span className={`droneConnection ${connectionStatus === "Connected" ? "connected" : ""}`}>
            <i />
            {connectionStatus}
          </span>
          {user && (
            <button
              className="secondary droneMissionRefresh"
              type="button"
              onClick={() => setRefreshKey((current) => current + 1)}
              disabled={loading}
            >
              <RefreshCw size={16} className={loading ? "spinning" : ""} />
              Refresh
            </button>
          )}
        </div>
      </header>

      {!isSupabaseConfigured && (
        <div className="droneMissionState" role="status">
          <ShieldCheck size={26} />
          <h2>Supabase is not configured</h2>
          <p>
            Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in the local
            environment or Vercel, apply the drone telemetry migration, and use
            the same project in EcoGuard Pilot. No sample fleet status is displayed.
          </p>
        </div>
      )}

      {isSupabaseConfigured && !user && (
        <div className="droneMissionState" role="status">
          <ShieldCheck size={26} />
          <h2>Sign in to view drone operations</h2>
          <p>Telemetry and pilot reports are private operational data.</p>
          <button className="primary" type="button" onClick={onSignIn}>
            Sign in
          </button>
        </div>
      )}

      {isSupabaseConfigured && user && error && (
        <div className="droneMissionError" role="alert">
          <AlertTriangle size={18} />
          <span>{error}</span>
        </div>
      )}

      {isSupabaseConfigured && user && (
        <>
          <div className="droneMissionMetrics" aria-label="Drone fleet summary">
            <article><span>Registered devices</span><b>{healthRows.length}</b><Plane size={19} /></article>
            <article><span>Reporting in last 2 min</span><b>{onlineCount}</b><Wifi size={19} /></article>
            <article><span>Battery at or below 30%</span><b>{lowBatteryCount}</b><Battery size={19} /></article>
            <article><span>Open pilot reports</span><b>{openReports.length}</b><AlertTriangle size={19} /></article>
          </div>

          <div className="droneMissionSections">
            <section className="droneFleetPanel" aria-labelledby="drone-fleet-title">
              <div className="dronePanelHeading">
                <div>
                  <span className="eyebrow">CURRENT FLEET</span>
                  <h2 id="drone-fleet-title">Drone wellbeing</h2>
                </div>
                <span className="droneRefreshNote">
                  <Activity size={14} /> Auto-refreshes every 15 seconds
                </span>
              </div>

              {loading && healthRows.length === 0 && (
                <div className="droneMissionEmpty" role="status">Loading drone telemetry…</div>
              )}
              {!loading && healthRows.length === 0 && (
                <div className="droneMissionEmpty">
                  <Plane size={24} />
                  <b>No drone telemetry received</b>
                  <span>Connect an authorized EcoGuard Pilot device to report battery, GPS, signal, and flight mode.</span>
                </div>
              )}
              {healthRows.length > 0 && (
                <div className="droneFleetList">
                  {healthRows.map((row) => (
                    <article className="droneFleetCard" key={row.device_id}>
                      <div className="droneFleetCardTop">
                        <div className="droneFleetIdentity">
                          <span className="droneFleetIcon"><Plane size={19} /></span>
                          <div>
                            <h3>{row.device_id}</h3>
                            <span>Last report {formatTimestamp(row.reported_at)}</span>
                          </div>
                        </div>
                        <span className={`droneHealthBadge ${row.health.level}`}>
                          <i />
                          {row.health.label}
                        </span>
                      </div>

                      <div className="droneHealthGrid">
                        <div>
                          <span><Battery size={14} /> Battery</span>
                          <b className={row.battery_percent !== null && row.battery_percent <= 30 ? "attention" : ""}>
                            {row.battery_percent !== null
                              ? `${row.battery_percent}%`
                              : row.battery_voltage_volts !== null
                                && Number.isFinite(Number(row.battery_voltage_volts))
                                ? `${Number(row.battery_voltage_volts).toFixed(2)} V`
                                : "—"}
                          </b>
                        </div>
                        <div>
                          <span><MapPin size={14} /> GPS</span>
                          <b>{row.gps_fix ? "Fix acquired" : "No fix"}</b>
                        </div>
                        <div>
                          <span><Signal size={14} /> Signal</span>
                          <b>{row.signal_strength_percent ?? "—"}{row.signal_strength_percent === null ? "" : "%"}</b>
                        </div>
                        <div>
                          <span><Activity size={14} /> Flight mode</span>
                          <b>{row.flight_mode || "Unknown"}</b>
                        </div>
                        <div>
                          <span><CalendarClock size={14} /> Flight time</span>
                          <b>{formatDuration(row.flight_seconds)}</b>
                        </div>
                        <div>
                          <span><MapPin size={14} /> Position</span>
                          <b>
                            {Number.isFinite(row.latitude) && Number.isFinite(row.longitude)
                              ? `${row.latitude.toFixed(4)}, ${row.longitude.toFixed(4)}`
                              : "Unavailable"}
                          </b>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>

            <section className="droneReportsPanel" aria-labelledby="drone-reports-title">
              <div className="dronePanelHeading">
                <div>
                  <span className="eyebrow">PILOT-SUBMITTED</span>
                  <h2 id="drone-reports-title">Drone reports</h2>
                </div>
                <span className="droneReportCount">{reports.length} reports</span>
              </div>

              {reports.length === 0 ? (
                <div className="droneMissionEmpty compact">
                  <ShieldCheck size={22} />
                  <b>No pilot reports yet</b>
                  <span>Maintenance, flight, or safety reports will appear here when submitted from Pilot.</span>
                </div>
              ) : (
                <div className="droneReportList">
                  {reports.map((report) => (
                    <article className="droneReportCard" key={report.id}>
                      <div className="droneReportTop">
                        <span className={`droneReportSeverity ${String(report.severity).toLowerCase()}`}>
                          {report.severity}
                        </span>
                        <time dateTime={report.created_at}>{formatTimestamp(report.created_at)}</time>
                      </div>
                      <h3>{report.title}</h3>
                      <p>{report.details}</p>
                      <div className="droneReportMeta">
                        <span>{report.device_id} · {report.category}</span>
                        <b>{String(report.status).replaceAll("_", " ")}</b>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </section>
  );
}
