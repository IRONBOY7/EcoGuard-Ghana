import { useState } from "react";
import {
  ArrowUpRight,
  Building2,
  CalendarDays,
  MapPinned,
  ShieldCheck,
} from "lucide-react";
import SatelliteMap, { latestDailyDate } from "./SatelliteMap";
import { SENTINEL_MOSAIC_YEAR } from "./comparisonData";

const TECHNOLOGY = [
  ["Satellite imagery", "Observe land changes", "Covers large areas"],
  ["GIS", "Display locations", "Makes information easy to understand"],
  ["AI / change detection", "Identify significant changes", "Reduces manual inspection"],
  ["Website", "Present information", "Easy dashboard access"],
  ["Notification system", "Deliver alerts", "Supports faster response"],
  ["Cloud / database", "Store and process data", "Handles large amounts of information"],
  ["Mobile / PC", "Access the dashboard", "Allows authorised users to view alerts"],
];

export default function CoverageSection({ onAdminSignIn, alerts = [] }) {
  const [selectedId, setSelectedId] = useState(null);
  const [feedMode, setFeedMode] = useState("sentinel");
  const locations = alerts.filter((alert) => (
    !alert.demo
    && Number.isFinite(alert.lat)
    && Number.isFinite(alert.lng)
  ));
  const selected = locations.find((alert) => alert.id === selectedId) || locations[0] || null;
  const imagerySource = feedMode === "sentinel"
    ? `Sentinel-2 ${SENTINEL_MOSAIC_YEAR} annual mosaic`
    : feedMode === "daily"
      ? "NASA MODIS daily mosaic"
      : "Esri World Imagery";

  return (
    <>
      <section className="coverageSection" id="coverage" aria-labelledby="coverage-title">
        <div className="coverageHeading">
          <div className="eyebrow">REAL SATELLITE IMAGERY · GHANA</div>
          <h2 id="coverage-title">Monitoring Coverage</h2>
          <p>
            Explore real satellite imagery with location markers from live,
            non-demo observations. Sentinel imagery is an annual mosaic, not a live feed.
          </p>
        </div>

        <div className="coverageWorkspace">
          <div className="coverageMapCard">
            <div className="coverageMapTop">
              <div>
                <span className="coverageKicker"><span className="coveragePulse" /> SATELLITE BASEMAP</span>
                <h3>Live observation locations</h3>
              </div>
              <span className="coverageSourceBadge">{imagerySource} · not live</span>
            </div>

            <div className={`coverageMapStage${locations.length ? "" : " coverageMapStageEmpty"}`}>
              <SatelliteMap
                alerts={locations}
                onSelect={(alert) => setSelectedId(alert.id)}
                mode={feedMode}
                onModeChange={setFeedMode}
                date={latestDailyDate()}
                selectedObservation={selected}
                focusOnSelection={false}
              />
              {locations.length === 0 && (
                <div className="coverageEmpty" role="status">
                  <MapPinned size={20} />
                  <b>No live observation locations yet</b>
                  <span>Only non-demo observation records with coordinates are plotted here. Pilot captures appear in Drone Imagery.</span>
                </div>
              )}
            </div>

          </div>

          <aside className="coverageInfo" aria-live="polite" aria-label="Selected monitoring area details">
            <div className="coverageInfoTop">
              <span className="coverageKicker">SELECTED OBSERVATION</span>
              <span className={`coverageStatus ${selected ? selected.risk.toLowerCase() : "awaiting"}`}>
                <i />{selected ? `${selected.risk} risk` : "Awaiting live data"}
              </span>
            </div>
            <div className="coveragePlace">
              <span className="coverageLocationIcon"><MapPinned size={18} /></span>
              <div>
                <h3>{selected?.location || "No live location selected"}</h3>
                <p>{selected ? `${selected.lat.toFixed(4)}° ${selected.lat >= 0 ? "N" : "S"} · ${Math.abs(selected.lng).toFixed(4)}° ${selected.lng < 0 ? "W" : "E"}` : "Real satellite imagery is available across Ghana."}</p>
              </div>
            </div>
            <div className="coverageDetail">
              <span><CalendarDays size={15} /> Observation date</span>
              <b>{selected?.date || "No observation data"}</b>
            </div>
            <div className="coverageChange">
              <span>OBSERVATION NOTES</span>
              <p>{selected?.change || "A location marker will appear when a real, non-demo observation is available in Supabase."}</p>
            </div>
            <div className="coverageRisk">
              <span>ASSESSMENT</span>
              <b className={selected?.risk.toLowerCase() || "awaiting"}>{selected?.risk || "Pending"}</b>
            </div>
            <p className="coverageDisclaimer">
              Map tiles are real imagery. Markers use only non-demo observation records;
              imagery alone does not confirm galamsey or provide live video.
            </p>
          </aside>
        </div>
      </section>

      <section className="accessSection" aria-labelledby="access-title">
        <div className="accessHeading">
          <div className="eyebrow">ONE PLATFORM · THREE AUDIENCES</div>
          <h2 id="access-title">Built for public awareness and coordinated response.</h2>
        </div>
        <div className="accessGrid">
          <a className="accessCard" href="#alerts">
            <span className="accessIcon"><MapPinned size={20} /></span>
            <span className="accessLabel">PUBLIC</span>
            <h3>Explore public alerts</h3>
            <p>Review monitoring records backed by connected data sources.</p>
            <span className="accessLink">View alerts <ArrowUpRight size={15} /></span>
          </a>
          <a className="accessCard" href="#agencies">
            <span className="accessIcon"><Building2 size={20} /></span>
            <span className="accessLabel">AGENCIES</span>
            <h3>Coordinate with partners</h3>
            <p>See the agency network and the intended information-sharing context.</p>
            <span className="accessLink">Agency network <ArrowUpRight size={15} /></span>
          </a>
          <button className="accessCard" type="button" onClick={onAdminSignIn}>
            <span className="accessIcon"><ShieldCheck size={20} /></span>
            <span className="accessLabel">ADMIN</span>
            <h3>Authorized access</h3>
            <p>Sign in to continue to account-enabled tools and workflows.</p>
            <span className="accessLink">Sign in <ArrowUpRight size={15} /></span>
          </button>
        </div>
      </section>

      <section className="technologySection" aria-labelledby="technology-title">
        <div className="technologyHeading">
          <div className="eyebrow">HOW THE PLATFORM FITS TOGETHER</div>
          <h2 id="technology-title">A practical monitoring toolkit</h2>
          <p>Each component has a clear role—from observing change to helping people act on useful information.</p>
        </div>
        <div className="technologyTableWrap">
          <table className="technologyTable">
            <thead><tr><th>Component</th><th>Purpose</th><th>Why we chose it</th></tr></thead>
            <tbody>{TECHNOLOGY.map(([component, purpose, reason]) => (
              <tr key={component}><th scope="row">{component}</th><td>{purpose}</td><td>{reason}</td></tr>
            ))}</tbody>
          </table>
        </div>
      </section>
    </>
  );
}
