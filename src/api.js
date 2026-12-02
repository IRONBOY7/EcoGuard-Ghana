/**
 * EcoGuard data access. Supabase is the configured source of truth; the local
 * Express API and bundled records remain available for an unconfigured demo.
 */
import { getAccessToken, isSupabaseConfigured, supabase } from "./supabase";

const LEGACY_STATUS = {
  NEW: "Requires verification",
  REVIEWED: "Under review",
  ASSIGNED: "Assigned",
  FIELD_VERIFICATION: "Field verification requested",
  CONFIRMED: "Confirmed",
  RESOLVED: "Resolved",
};

export const MONITORED_ZONES = 24;

const DEMO_ALERTS = [
  { id: "EG-001", location: "Amansie South, Ashanti Region", risk: "High", change: "Vegetation loss / exposed soil", date: "2026-09-21", status: "Requires verification", lat: 6.321, lng: -1.736 },
  { id: "EG-002", location: "Prestea-Huni Valley, Western Region", risk: "Medium", change: "Land-cover change", date: "2026-09-19", status: "Under review", lat: 5.535, lng: -2.105 },
  { id: "EG-003", location: "Atiwa, Eastern Region", risk: "Low", change: "Possible vegetation disturbance", date: "2026-09-17", status: "Monitoring", lat: 6.221, lng: -0.566 },
];

const DEMO_AGENCIES = [
  { name: "Forestry Commission / Forest Services Division", role: "Forest-reserve protection and monitoring" },
  { name: "Minerals Commission", role: "Mining regulation and compliance" },
  { name: "Environmental Protection Agency (EPA)", role: "Environmental regulation and compliance" },
  { name: "Lands Commission", role: "Land information, surveying and mapping" },
  { name: "NAIMOS", role: "Coordination of operations against illegal mining" },
];

function markDemoAlerts(alerts) {
  return alerts.map((alert) => ({
    ...alert,
    demo: true,
    location: alert.location?.includes(" · demo")
      ? alert.location
      : `${alert.location || "Unknown location"} · demo`,
  }));
}

async function demoApi(path) {
  try {
    const response = await fetch(path);
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}

function toLegacyAlert(alert) {
  const detection = alert.detection || {};
  const area = detection.monitoring_area || {};
  const location = area.name || detection.location_name || "Unknown location";
  const lat = Number(detection.latitude ?? detection.location?.lat ?? 0);
  const lng = Number(detection.longitude ?? detection.location?.lng ?? 0);
  return {
    supabaseId: alert.id,
    supabaseStatus: alert.status || "NEW",
    id: alert.legacy_id || detection.legacy_id || alert.id,
    location: `${location}${alert.demo ? " · demo" : ""}`,
    risk: detection.risk_level || "Low",
    change: detection.disturbance_type || "Under assessment",
    date: String(detection.observation_date || alert.created_at || "").slice(0, 10),
    status: LEGACY_STATUS[alert.status] || alert.status || "Requires verification",
    lat: Number.isFinite(lat) ? lat : 0,
    lng: Number.isFinite(lng) ? lng : 0,
    demo: Boolean(alert.demo),
  };
}

export async function fetchAlerts() {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase
      .from("alerts")
      .select(`
        id, legacy_id, status, demo, created_at,
        detection:detected_changes(
          legacy_id, disturbance_type, risk_level, observation_date,
          latitude, longitude, location_name,
          monitoring_area:monitoring_areas(name)
        )
      `)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw error;
    return (data || []).map(toLegacyAlert);
  }

  const response = await demoApi("/api/alerts");
  if (Array.isArray(response?.alerts)) return markDemoAlerts(response.alerts);
  console.info("Demo API unreachable — showing bundled demo alerts.");
  return markDemoAlerts(DEMO_ALERTS);
}

export async function fetchAgencies() {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase
      .from("authorities")
      .select("name, mandate")
      .order("name");
    if (error) throw error;
    return (data || []).map((agency) => ({ name: agency.name, role: agency.mandate }));
  }

  const response = await demoApi("/api/agencies");
  if (Array.isArray(response?.agencies)) return response.agencies;
  console.info("Demo API unreachable — showing bundled demo agencies.");
  return DEMO_AGENCIES;
}

export function buildSummary(alerts) {
  return {
    monitoredZones: MONITORED_ZONES,
    activeAlerts: alerts.length,
    highRisk: alerts.filter((alert) => alert.risk === "High").length,
    verified: alerts.filter((alert) => /Resolved|Completed|Confirmed/.test(alert.status || "")).length,
  };
}

export async function requestVerification(alertId, notes) {
  if (!isSupabaseConfigured) {
    throw new Error("Supabase is not configured.");
  }
  const { data, error } = await supabase.rpc("request_field_verification", {
    p_alert_id: String(alertId),
    p_notes: notes || "",
  });
  if (error) throw error;
  return data;
}

export async function legacyVerify(id) {
  const token = await getAccessToken();
  const response = await fetch(`/api/alerts/${encodeURIComponent(id)}/verify`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error(
      response.ok
        ? "The server returned an invalid response."
        : `Verification request failed (${response.status}).`
    );
  }
  if (!response.ok) {
    if (response.status === 401) throw new Error("Sign in required by the server.");
    throw new Error(result?.message || `Verification request failed (${response.status}).`);
  }
  return result;
}

export async function uploadEvidence(alertId, file) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error("Supabase is not configured.");
  }
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  const user = sessionData.session?.user;
  if (!user) throw new Error("Sign in to upload verification evidence.");

  const safeName = file.name.replace(/[^A-Za-z0-9._-]/g, "_");
  const path = `${user.id}/${alertId}/${crypto.randomUUID()}_${safeName}`;
  const { data, error } = await supabase.storage
    .from("verification-evidence")
    .upload(path, file, { contentType: file.type || "application/octet-stream", upsert: false });
  if (error) throw error;
  return data.path;
}

export async function submitVerificationEvidence({
  verificationId,
  photoPath,
  notes,
}) {
  if (!isSupabaseConfigured) {
    throw new Error("Supabase is not configured.");
  }
  const { data, error } = await supabase.rpc("submit_field_verification", {
    p_verification_id: String(verificationId),
    p_photo_path: photoPath || null,
    p_notes: notes || null,
  });
  if (error) throw error;
  return data;
}
