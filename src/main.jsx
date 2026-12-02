import React, { useCallback, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Activity, AlertTriangle, ArrowRight, Bell, Camera, CheckCircle2, ChevronRight,
  Building2, Globe2, History, Info, LayoutDashboard, Leaf, MapPinned,
  Menu, Satellite, Settings, ShieldCheck, TreePine, X, Zap
} from "lucide-react";
import "./styles.css";
import MonitoringCoverage from "./MonitoringCoverage";
import CoverageSection from "./CoverageSection";
import SatelliteMap, { latestDailyDate } from "./SatelliteMap";
import SentinelPreviewMap from "./SentinelPreviewMap";
import { SENTINEL_MOSAIC_YEAR } from "./comparisonData";
import BeforeAfterComparison from "./BeforeAfterComparison";
import EarthEngineModal from "./EarthEngineModal";
import AuthModal from "./AuthModal";
import DroneGallery from "./DroneGallery";
import DroneMissionControl from "./DroneMissionControl";
import {
  isSupabaseConfigured,
  signOutUser,
  watchAuth,
} from "./supabase";
import {
  buildSummary,
  fetchAgencies,
  fetchAlerts,
  legacyVerify,
  requestVerification,
  submitVerificationEvidence,
  uploadEvidence,
} from "./api";

// Public Earth Engine App URL (optional). Empty until the app is published.
const EE_APP_URL = import.meta.env.VITE_EE_APP_URL || "#";

const api = async (path) => (await fetch(path)).json();
const ROUTE_TITLES = {
  home: "Environmental Overview",
  monitoring: "Environmental Map",
  "mission-control": "Mission Control",
  "satellite-imagery": "Satellite Imagery",
  "drone-imagery": "Drone Imagery",
  alerts: "Environmental Alerts",
  agencies: "Agency Network",
  comparison: "Before / After",
  about: "About Eco-Guard",
};
const NAV_ITEMS = [
  { route: "home", label: "Dashboard", icon: LayoutDashboard },
  { route: "monitoring", label: "Environmental Map", icon: MapPinned },
  { route: "mission-control", label: "Mission Control", icon: Activity },
  { route: "alerts", label: "Alerts", icon: Bell },
  { route: "satellite-imagery", label: "Satellite", icon: Satellite },
  { route: "drone-imagery", label: "Drone Imagery", icon: Camera },
  { route: "comparison", label: "Before / After", icon: History },
  { route: "agencies", label: "Agencies", icon: Building2 },
  { route: "about", label: "About", icon: Info },
];
const pageFromHash = () => {
  const route = window.location.hash.slice(1);
  return Object.prototype.hasOwnProperty.call(ROUTE_TITLES, route) ? route : "home";
};

// Installable mobile web app: service worker only in production builds,
// never in dev (so local iteration is never served stale).
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}

function App() {
  const [menu, setMenu] = useState(false);
  const [page, setPage] = useState(pageFromHash);
  const [summary, setSummary] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [agencies, setAgencies] = useState([]);
  const [selected, setSelected] = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [apiStatus, setApiStatus] = useState("Connecting");
  const [authUser, setAuthUser] = useState(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [authNotice, setAuthNotice] = useState("");
  const [actionError, setActionError] = useState("");
  const [evFile, setEvFile] = useState(null);
  const [evNotes, setEvNotes] = useState("");
  const [feedMode, setFeedMode] = useState("sentinel");
  const [feedFilter, setFeedFilter] = useState("all");
  const [feedDate] = useState(latestDailyDate());
  const [eeOpen, setEeOpen] = useState(false);
  const [ee, setEe] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("eg_ee_config")) ?? { connected: false, clientId: "", projectId: "" };
    } catch {
      return { connected: false, clientId: "", projectId: "" };
    }
  });
  const eeConnect = ({ clientId, projectId }) => {
    const cfg = { connected: true, clientId, projectId, ts: Date.now() };
    try { localStorage.setItem("eg_ee_config", JSON.stringify(cfg)); } catch {}
    setEe(cfg);
    setEeOpen(false);
  };
  const eeDisconnect = () => {
    try { localStorage.removeItem("eg_ee_config"); } catch {}
    setEe({ connected: false, clientId: "", projectId: "" });
  };

  useEffect(() => watchAuth(setAuthUser), []);
  useEffect(() => {
    const onHashChange = () => {
      setPage(pageFromHash());
      setMenu(false);
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);
  useEffect(() => {
    document.title = `${ROUTE_TITLES[page]} | EcoGuard Ghana`;
  }, [page]);
  useEffect(() => { setEvFile(null); setEvNotes(""); }, [selected?.id]);
  useEffect(() => {
    if (isSupabaseConfigured) {
      Promise.all([fetchAlerts(), fetchAgencies()])
        .then(([nextAlerts, nextAgencies]) => {
          setAlerts(nextAlerts);
          setSummary(buildSummary(nextAlerts));
          setAgencies(nextAgencies);
          setApiStatus("Online");
        })
        .catch((error) => {
          setApiStatus("Offline");
          setActionError(`Could not load EcoGuard data from Supabase: ${error.message}`);
        });
      return;
    }

    fetchAlerts()
      .then((nextAlerts) => {
        setAlerts(nextAlerts);
        setSummary(buildSummary(nextAlerts));
      })
      .catch((error) => setActionError(error.message || "Could not load demo alerts."));
    fetchAgencies()
      .then(setAgencies)
      .catch((error) => setActionError(error.message || "Could not load demo agencies."));
    api("/api/health")
      .then((health) => setApiStatus(health?.status === "online" ? "Online" : "Offline"))
      .catch(() => setApiStatus("Offline"));
  }, []);

  const applyVerified = (id) => {
    setAlerts((prev) => prev.map((a) => a.id === id ? { ...a, status: "Field verification requested" } : a));
  };
  const verify = async (id) => {
    const target = alerts.find((a) => a.id === id);
    if (isSupabaseConfigured) {
      if (!authUser) {
        setAuthNotice("Sign in to request field verification.");
        setAuthOpen(true);
        return;
      }
      if (!target?.supabaseId) {
        try {
          const fallback = await legacyVerify(id);
          if (fallback.alert) applyVerified(id);
        } catch (err) {
          setActionError(err.message || "Verification request failed.");
        }
        return;
      }
      try {
        await requestVerification(target.supabaseId, "");
        applyVerified(id);
      } catch (err) {
        setActionError(err.message || "Verification request failed.");
      }
      return;
    }
    try {
      const result = await legacyVerify(id);
      if (result.alert) applyVerified(id);
    } catch (err) {
      setActionError(
        err.message || "Verification needs the demo API — run the Express server or deploy the backend."
      );
    }
  };

  const submitEvidence = async () => {
    if (!selected?.supabaseId) {
      setActionError("Verification evidence is available after the Supabase project is configured.");
      return;
    }
    setActionError("");
    try {
      const req = await requestVerification(selected.supabaseId, evNotes);
      let photoPath;
      if (evFile) photoPath = await uploadEvidence(selected.supabaseId, evFile);
      await submitVerificationEvidence({ verificationId: req.verificationId, photoPath, notes: evNotes });
      applyVerified(selected.id);
      setSelected(null);
      setDetailOpen(false);
    } catch (err) {
      setActionError(err.message || "Evidence submission failed.");
    }
  };

  const handleLogout = async () => {
    try {
      await signOutUser();
      setAuthUser(null);
    } catch (error) {
      setActionError(error.message || "Could not sign out.");
    }
  };

  const openAlertDetails = useCallback((alert) => {
    setSelected(alert);
    setDetailOpen(true);
  }, []);
  const closeAlertDetails = () => {
    setDetailOpen(false);
    setSelected(null);
  };
  const monitoringNavItems = page === "monitoring"
    ? NAV_ITEMS.filter(({ route }) => !["drone-imagery", "agencies", "about"].includes(route))
    : NAV_ITEMS;
  const mappedAlerts = alerts.filter((alert) => Number.isFinite(alert.lat) && Number.isFinite(alert.lng));
  const visibleAlerts = page !== "monitoring" ? alerts : alerts.filter((alert) => {
    if (feedFilter === "high") return alert.risk === "High";
    if (feedFilter === "zones") return mappedAlerts.some((mappedAlert) => mappedAlert.id === alert.id);
    return true;
  });
  const observation = selected || alerts[0] || null;
  const timelineAlerts = [...alerts].sort((a, b) => a.date.localeCompare(b.date));
  const timelineIndex = Math.max(0, timelineAlerts.findIndex((alert) => alert.id === observation?.id));

  return <>
    <div className={`appShell${page === "monitoring" ? " monitoringAppShell" : ""}`}>
      <header className={`appNavigation${page === "monitoring" ? " monitoringNav" : ""}`}>
        <a className="brand" href="#home" onClick={() => setMenu(false)}>
          <span className="brandMark"><Globe2 size={22}/><Satellite size={14}/></span>
          <span className="brandText"><span>EcoGuard <b>Ghana</b></span><small>Environmental Intelligence</small></span>
        </a>
        <button className="menuBtn" type="button" onClick={() => setMenu(!menu)} aria-label={menu ? "Close navigation" : "Open navigation"} aria-expanded={menu} aria-controls="primary-navigation"><Menu/></button>
        <nav id="primary-navigation" className={menu ? "topNav open" : "topNav"} aria-label="Primary navigation">
          {monitoringNavItems.map(({ route, label, icon: Icon }) => (
            <div className="navGroup" key={route}>
              <a className={page === route ? "active" : ""} href={`#${route}`} aria-current={page === route ? "page" : undefined} onClick={() => setMenu(false)}>
                <Icon size={16}/>{label}
              </a>
            </div>
          ))}
        </nav>
        <div className="navActions">
          <span className="systemStatus"><i></i>{apiStatus === "Online" ? "System nominal" : "Demo mode"}</span>
          <span className="topbarDate">{new Intl.DateTimeFormat("en-GH",{day:"2-digit",month:"short",year:"numeric"}).format(new Date())}</span>
          <button className="iconButton" type="button" aria-label="Notifications"><Bell size={18}/></button>
          {authUser ? (
            <button type="button" className="profileButton" onClick={handleLogout}><i>{(authUser.user_metadata?.full_name || authUser.email || "?").charAt(0).toUpperCase()}</i><span>{authUser.user_metadata?.full_name || authUser.email || "Signed in"}</span></button>
          ) : (
            <button type="button" className="profileButton signIn" onClick={() => { setAuthNotice(""); setAuthOpen(true); }}><i>?</i><span>Sign in</span></button>
          )}
        </div>
      </header>

      <main className={`pageViewport${page === "monitoring" ? " monitoringViewport" : ""}`}>
      {page === "home" && <>
        <section className="hero">
          <div className="heroText">
            <div className="eyebrow"><span></span> Environmental intelligence platform</div>
            <h1>Protecting Ghana&apos;s Environment Through <b>Intelligent Technology.</b></h1>
            <p>Combining environmental monitoring, satellite imagery and intelligent reporting to help identify, document and review suspected illegal mining activity at selected locations in Ghana.</p>
            <div className="actions"><a className="primary" href="#monitoring">Explore Monitoring Dashboard <ArrowRight size={18}/></a><a className="secondary" href="#satellite-imagery">Environmental Monitoring</a></div>
            <div className="status"><span className={apiStatus==="Online"?"dot live":"dot"}></span> Eco-Guard system <b>{apiStatus === "Online" ? "Connected" : "Demo mode"}</b></div>
          </div>
          <div className="heroVisual"><MonitoringCoverage /></div>
        </section>
        <section className="stats">
          <Stat icon={<MapPinned/>} value={summary?.monitoredZones ?? "—"} label="Listed demo zones"/>
          <Stat icon={<AlertTriangle/>} value={summary?.activeAlerts ?? "—"} label="Active demo alerts"/>
          <Stat icon={<Zap/>} value={summary?.highRisk ?? "—"} label="High-risk alerts"/>
          <Stat icon={<CheckCircle2/>} value={summary?.verified ?? "—"} label="Cases verified"/>
        </section>
        <section className="section mission">
          <div className="missionCopy"><div className="eyebrow">OUR MISSION</div><h2>Protecting the natural systems that sustain Ghana.</h2><p>Eco-Guard brings environmental information into one clear operational picture—supporting attention, documentation and responsible field verification.</p></div>
          <div className="missionGrid">
            <article><span>01</span><Leaf/><h3>Rivers & forests</h3><p>Identify pressure near Ghana&apos;s most sensitive landscapes.</p></article>
            <article><span>02</span><MapPinned/><h3>Communities & land</h3><p>Improve awareness around vulnerable agricultural areas.</p></article>
            <article><span>03</span><ShieldCheck/><h3>Accountability</h3><p>Support organized reporting and authorized response.</p></article>
          </div>
        </section>
        <CoverageSection
          alerts={alerts}
          onAdminSignIn={() => { setAuthNotice(""); setAuthOpen(true); }}
        />
      </>}

      {(page === "monitoring" || page === "satellite-imagery") && <section className={`operationsPage${page === "monitoring" ? " monitoringDesign" : ""}`}>
        {page !== "monitoring" && <div className="missionHeading">
          <div>
            <div className="missionEyebrow"><Satellite size={14}/> SATELLITE MONITORING</div>
            <h1>{ROUTE_TITLES[page]}</h1>
            <p>Review satellite imagery and daily mosaics alongside reported observations.</p>
          </div>
        </div>}
        {page === "monitoring" ? <div className="designMetrics" aria-label="Monitoring summary">
          <div className="designMetric"><small>Coverage</small><b>Ghana</b><span><Globe2 size={17}/></span></div>
          <div className="designMetric"><small>Monitoring zones</small><b>{summary?.monitoredZones ?? "24"}</b><span><MapPinned size={17}/></span></div>
          <div className="designMetric alertMetric"><small>Active demo alerts</small><b>{alerts.length}</b><span><AlertTriangle size={17}/></span></div>
          <div className="designMetric"><small>High-risk alerts</small><b>{summary?.highRisk ?? alerts.filter((alert) => alert.risk === "High").length}</b><span><Activity size={17}/></span></div>
          <div className="designMetric"><small>Imagery source</small><b>{feedMode === "daily" ? "NASA GIBS" : feedMode === "sentinel" ? `Sentinel-2 · ${SENTINEL_MOSAIC_YEAR}` : "Esri"}</b><span><Satellite size={17}/></span></div>
          <div className="designMetric"><small>System state</small><b className={apiStatus === "Online" ? "metricOnline" : "metricDemo"}><i/> {apiStatus === "Online" ? "Connected" : "Demo mode"}</b><span><CheckCircle2 size={17}/></span></div>
        </div> : <div className="operationsStatus">
          <div><span>Coverage</span><b>Selected areas</b></div>
          <div><span>Monitoring zones</span><b>{summary?.monitoredZones ?? "24"}</b></div>
          <div><span>Active demo alerts</span><b>{alerts.length}</b></div>
          <div><span>Imagery source</span><b>{feedMode === "daily" ? "NASA MODIS" : feedMode === "sentinel" ? `Sentinel-2 ${SENTINEL_MOSAIC_YEAR}` : "Esri"}</b></div>
          <div><span>System state</span><b className="nominal"><i></i> Demo online</b></div>
        </div>}
        <div className="operationsGrid">
          <aside className="detectionRail">
            <div className="railHeader"><div><span>Detection feed</span><b>{visibleAlerts.length} of {alerts.length} demo alerts</b></div></div>
            {page === "monitoring" && <div className="feedFilters" role="group" aria-label="Filter detection feed">
              {[
                ["all", "All"],
                ["high", "High"],
                ["zones", "Zones"],
              ].map(([filter, label]) => (
                <button key={filter} type="button" className={feedFilter === filter ? "active" : ""} aria-pressed={feedFilter === filter} onClick={() => setFeedFilter(filter)}>{label}</button>
              ))}
            </div>}
            <div className="detectionList">
              {visibleAlerts.map((alert) => {
                const index = alerts.findIndex((item) => item.id === alert.id);
                return <button type="button" className={`detectionItem ${page === "monitoring" ? "designDetectionItem" : ""} ${selected?.id === alert.id ? "selected" : ""}`} key={alert.id} onClick={() => setSelected(alert)}>
                  <span className={`detectionNumber risk-${alert.risk.toLowerCase()}`}>{String(index + 1).padStart(2,"0")}</span>
                  <span className="detectionMain"><b>{alert.location.replace(/ · demo$/i, "")}</b><small>{alert.lat.toFixed(3)}, {alert.lng.toFixed(3)} · {alert.risk} risk</small>
                    {page === "monitoring" && <><span className="feedChange">{alert.change}</span><span className="feedStatus">{alert.status}</span></>}
                  </span>
                  <ChevronRight size={16}/>
                </button>
              })}
              {page === "monitoring" && visibleAlerts.length === 0 && <p className="feedEmpty">No alerts match this filter.</p>}
            </div>
          </aside>

          <div className="operationsMap">
            <div className="operationsMapHeader">
              <div className="mapIdentity">
                <div><Satellite size={15}/><span>{page === "satellite-imagery" ? "Satellite imagery" : "Environmental map"}</span></div>
                <small className="mapSourceNote">
                  {feedMode === "sentinel"
                    ? `Sentinel-2 ${SENTINEL_MOSAIC_YEAR} annual mosaic · not live`
                    : feedMode === "daily"
                      ? "NASA MODIS daily mosaic · about one-day latency"
                      : "Esri World Imagery"}
                </small>
              </div>
              <div className="mapViewTabs" role="group" aria-label="Satellite imagery source">
                {[
                  ["esri", "Esri"],
                  ["sentinel", `Sentinel ${SENTINEL_MOSAIC_YEAR}`],
                  ["daily", "NASA daily"],
                ].map(([mode, label]) => (
                  <button key={mode} type="button" className={feedMode === mode ? "active" : ""} aria-pressed={feedMode === mode} onClick={() => setFeedMode(mode)}>{label}</button>
                ))}
              </div>
            </div>
            <SatelliteMap alerts={alerts} onSelect={openAlertDetails} mode={feedMode} onModeChange={setFeedMode} date={feedDate} selectedObservation={observation} showDesignChrome={page === "monitoring"} />
          </div>

          <aside className="imageryPanel">
            <div className="imageryHeader"><div><span>Selected observation</span><b>{observation?.id || "—"}</b></div>{page !== "monitoring" && <button type="button" aria-label="Expand imagery">↗</button>}</div>
            <div className="imageryPreview">
              <div className="imageryScene sentinelScene">
                <SentinelPreviewMap observation={observation} />
                <span>Sentinel-2 {SENTINEL_MOSAIC_YEAR} annual mosaic · not live</span>
              </div>
              <div className="imageryMeta"><span>{observation?.risk || "—"} risk</span><b>{observation?.date || "No date"}</b></div>
            </div>
            <div className="observationInfo">
              <b>{observation?.location.replace(/ · demo$/i, "") || "No observation selected"}</b>
              <span>{observation ? `${Math.abs(observation.lat).toFixed(3)}° ${observation.lat >= 0 ? "N" : "S"} · ${Math.abs(observation.lng).toFixed(3)}° ${observation.lng < 0 ? "W" : "E"}` : "Choose an alert from the detection feed."}</span>
              {observation && <small>{observation.change} · {observation.status}</small>}
            </div>
            <div className="observationTimeline">
              <div className="timelineHeading"><b>Observation timeline</b><span>{timelineAlerts.length} available</span></div>
              <div className="timelineDates"><span>{timelineAlerts[0]?.date || "—"}</span><b>{observation?.date || "—"}</b><span>{timelineAlerts[timelineAlerts.length - 1]?.date || "—"}</span></div>
              <input aria-label="Select an observation date" type="range" min="0" max={Math.max(0, timelineAlerts.length - 1)} value={timelineAlerts.length ? timelineIndex : 0} disabled={timelineAlerts.length < 2} onChange={(event) => setSelected(timelineAlerts[Number(event.target.value)])}/>
              <div className="timelineControls">
                <button type="button" aria-label="Previous observation" disabled={timelineIndex <= 0} onClick={() => setSelected(timelineAlerts[timelineIndex - 1])}><ArrowRight size={15} className="previousIcon"/></button>
                <span>Browse available observations</span>
                <button type="button" aria-label="Next observation" disabled={timelineIndex >= timelineAlerts.length - 1} onClick={() => setSelected(timelineAlerts[timelineIndex + 1])}><ArrowRight size={15}/></button>
              </div>
            </div>
            <button type="button" className="primary full" disabled={!observation} onClick={() => observation && verify(observation.id)}>Request field verification <ArrowRight size={16}/></button>
          </aside>
        </div>
      </section>}

      {page === "comparison" && <BeforeAfterComparison />}
      {page === "drone-imagery" && <DroneGallery user={authUser} onSignIn={() => { setAuthNotice(""); setAuthOpen(true); }} />}
      {page === "mission-control" && (
        <DroneMissionControl
          user={authUser}
          onSignIn={() => { setAuthNotice(""); setAuthOpen(true); }}
        />
      )}

      {page === "alerts" && <section className="section pageSection">
        <SectionTitle kicker="ALERT CENTRE" title="Potential disturbances, organized for response." text="These are demonstration alerts. A production system would connect verified satellite datasets, detection models, GIS services and authorized response workflows."/>
        <div className="alertGrid">{alerts.map(a=><article className="alertCard" key={a.id}>
          <div className="alertTop"><span className={`risk ${a.risk.toLowerCase()}`}>{a.risk} risk</span><small>{a.id}</small></div>
          <h3>{a.location}</h3><p>{a.change}</p><div className="alertMeta"><span><Activity size={15}/> {a.date}</span><span><MapPinned size={15}/> {a.lat.toFixed(3)}, {a.lng.toFixed(3)}</span></div>
          <div className="alertBottom"><span className="statusText"><Bell size={15}/> {a.status}</span><button onClick={()=>verify(a.id)}>Request verification</button></div>
        </article>)}</div>
      </section>}

      {page === "agencies" && <section className="section agencySection pageSection">
        <SectionTitle kicker="COLLABORATION" title="Designed around Ghana's environmental response ecosystem." text="EcoGuard Ghana is intended as a supporting information layer—not a replacement for official authority, investigation or enforcement."/>
        <div className="agencyGrid">{agencies.map((a,i)=><div className="agency" key={a.name}><span>0{i+1}</span><ShieldCheck/><h3>{a.name}</h3><p>{a.role}</p></div>)}</div>
        <section className="section earth earthPage">
          <div><div className="eyebrow">EARTH ENGINE CONNECTION</div><h2>Explore the monitoring data.</h2><p>The Sentinel-2 map uses an annual 2025 mosaic. A live Earth Engine app is not connected to this prototype yet.</p>{ee.connected ? <p className="eeStatus"><CheckCircle2 size={15}/> Setup details saved locally — not connected · <button type="button" className="linkBtn" onClick={eeDisconnect}>Clear</button></p> : <p className="eeStatus dim"><Satellite size={15}/> Current imagery is provided by public Esri, EOX Sentinel-2 and NASA GIBS layers.</p>}</div>
          <div className="earthActions">{ee.connected && EE_APP_URL !== "#" ? <a className="primary" href={EE_APP_URL} target="_blank" rel="noreferrer">Open published Earth Engine app <ArrowRight size={17}/></a> : <button type="button" className="primary" onClick={() => setEeOpen(true)}>View Earth Engine setup <ArrowRight size={17}/></button>}<a className="secondary" href="https://earth.google.com/web/search/Ghana" target="_blank" rel="noreferrer">Explore Historical Images <ArrowRight size={17}/></a></div>
        </section>
      </section>}

      {page === "about" && <section className="section about pageSection">
        <div className="aboutIcon"><Leaf size={40}/></div>
        <div><div className="eyebrow">ABOUT THE PROJECT</div><h1 style={{ margin: "0 0 14px", font: '600 clamp(32px, 3.5vw, 48px)/1.08 "Space Grotesk", sans-serif', letterSpacing: "-2px", color: "var(--text)" }}>Technology that supports people protecting the environment.</h1><p>EcoGuard Ghana is a student innovation prototype combining satellite data, AI-assisted change detection, GIS location and human verification to address illegal mining and environmental degradation.</p><div className="pillRow"><span>Satellite Data</span><span>AI</span><span>GIS</span><span>Human Verification</span></div></div>
      </section>}

      {eeOpen && <EarthEngineModal initial={ee} onClose={() => setEeOpen(false)} onConnect={eeConnect} />}
      {authOpen && <AuthModal notice={authNotice} onClose={() => setAuthOpen(false)} onAuthed={(u) => { setAuthUser(u); setAuthOpen(false); }} />}
      {actionError && <div className="actionToast" onClick={() => setActionError("")}>{actionError} · dismiss</div>}
      </main>
    </div>

    <footer className={page === "monitoring" ? "monitoringFooter" : undefined}><div className="brand"><span className="brandMark"><Globe2 size={20}/><Satellite size={13}/></span><span>EcoGuard <b>Ghana</b></span></div><span>Detect. Alert. Protect and Restore.</span><small>Prototype • Demo data only</small></footer>

    {detailOpen && selected && <div className="modal" onClick={closeAlertDetails}><div className="modalBox" onClick={e=>e.stopPropagation()}><button className="close" onClick={closeAlertDetails}><X/></button><div className="eyebrow">DETECTION {selected.id}</div><h2>{selected.location}</h2><p>{selected.change}</p><div className="modalStats"><b>{selected.risk}<small>Risk level</small></b><b>{selected.date}<small>Detection date</small></b><b>{selected.lat.toFixed(3)}<small>Latitude</small></b></div><button className="primary full" onClick={()=>{verify(selected.id);closeAlertDetails()}}>Request field verification</button>{authUser && selected.supabaseId && (<div className="evBlock"><label className="evLabel">Verification photo (optional)<input type="file" accept="image/*" onChange={(e)=>setEvFile(e.target.files ? e.target.files[0] : null)} /></label><input className="evNotes" value={evNotes} onChange={(e)=>setEvNotes(e.target.value)} placeholder="Field notes (optional)" /><button className="primary full" onClick={submitEvidence}>Submit verification evidence</button></div>)}</div></div>}
  </>;
}

function Stat({icon,value,label}){return <div className="stat"><span>{icon}</span><div><strong>{value}</strong><small>{label}</small></div></div>}
function SectionTitle({kicker,title,text}){return <div className="sectionTitle"><div className="eyebrow">{kicker}</div><h1 style={{ margin: "0 0 14px", font: '600 clamp(32px, 3.5vw, 48px)/1.08 "Space Grotesk", sans-serif', letterSpacing: "-2px", color: "var(--text)" }}>{title}</h1><p>{text}</p></div>}

createRoot(document.getElementById("root")).render(<App />);