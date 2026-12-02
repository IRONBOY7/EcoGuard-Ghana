import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  EOX_TILE_ATTRIBUTION,
  SENTINEL_MOSAIC_YEAR,
  eoxTileUrl,
} from "./comparisonData";

/**
 * Interactive satellite imagery map with optional alert-location overlays.
 *
 * Sources: Esri World Imagery, EOX Sentinel-2 cloudless annual mosaic
 * (2025, not live), and NASA EOSDIS GIBS daily MODIS Terra true-color.
 * Alert pins open the existing detail modal.
 */

const ESRI_URL =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
const ESRI_ATTR = "Tiles © Esri — Source: Esri, Maxar, Earthstar Geographics";
const GIBS_ATTR =
  '<a href="https://earthdata.nasa.gov/eosdis/science-system-description/eosdis-components/gibs" target="_blank" rel="noreferrer">NASA EOSDIS GIBS</a> · MODIS Terra corrected reflectance';
const RISK_COLORS = { High: "#ff7070", Medium: "#f6bd57", Low: "#62e28b" };

// GIBS publishes with ~1 day latency, so request yesterday's mosaic.
export function latestDailyDate() {
  return new Date(Date.now() - 864e5).toISOString().slice(0, 10);
}

function gibsUrl(date) {
  return (
    "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/" +
    "MODIS_Terra_CorrectedReflectance_TrueColor/default/" +
    `${date}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg`
  );
}

export default function SatelliteMap({
  alerts,
  onSelect,
  mode,
  onModeChange,
  date,
  selectedObservation,
  showDesignChrome = false,
  focusOnSelection = true,
}) {
  const divRef = useRef(null);
  const mapRef = useRef(null);
  const esriRef = useRef(null);
  const gibsRef = useRef(null);
  const sentinelRef = useRef(null);
  const pinsRef = useRef(null);

  // Initialize once.
  useEffect(() => {
    if (!divRef.current || mapRef.current) return;
    const map = L.map(divRef.current, {
      center: [7.95, -1.05],
      zoom: 6,
      zoomControl: false,
      scrollWheelZoom: false,
      keyboard: true,
    });
    divRef.current.setAttribute("role", "region");
    divRef.current.setAttribute(
      "aria-label",
      "Environmental monitoring satellite map of Ghana"
    );
    divRef.current.setAttribute(
      "aria-description",
      "Use the arrow keys to pan and plus or minus to zoom"
    );
    L.control.zoom({ position: "topright" }).addTo(map);
    esriRef.current = L.tileLayer(ESRI_URL, {
      attribution: ESRI_ATTR,
      maxZoom: 18,
    });
    gibsRef.current = L.tileLayer(gibsUrl(date), {
      attribution: GIBS_ATTR,
      maxZoom: 18,
      maxNativeZoom: 9, // GIBS Level9 matrix; overzoom above it
    });
    sentinelRef.current = L.tileLayer(eoxTileUrl(SENTINEL_MOSAIC_YEAR), {
      attribution: EOX_TILE_ATTRIBUTION,
      maxZoom: 16,
    });
    esriRef.current.addTo(map);
    pinsRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Base-layer toggle.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !esriRef.current || !gibsRef.current || !sentinelRef.current) return;
    [esriRef.current, gibsRef.current, sentinelRef.current].forEach((layer) => {
      if (map.hasLayer(layer)) map.removeLayer(layer);
    });
    const activeLayer = mode === "daily"
      ? gibsRef.current
      : mode === "sentinel"
        ? sentinelRef.current
        : esriRef.current;
    activeLayer.addTo(map);
  }, [mode]);

  // Keep the daily mosaic aligned if the feed date changes.
  useEffect(() => {
    if (gibsRef.current && date) gibsRef.current.setUrl(gibsUrl(date));
  }, [date]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedObservation || !focusOnSelection) return;
    map.flyTo([selectedObservation.lat, selectedObservation.lng], 12, {
      duration: 0.65,
    });
  }, [selectedObservation?.id, selectedObservation?.lat, selectedObservation?.lng, focusOnSelection]);

  // Keep markers synchronized with the current observation records.
  useEffect(() => {
    const group = pinsRef.current;
    if (!group) return;
    group.clearLayers();
    (alerts ?? []).forEach((a) => {
      const selected = selectedObservation?.id === a.id;
      const marker = L.circleMarker([a.lat, a.lng], {
        radius: selected ? 12 : 9,
        color: "#fff",
        weight: selected ? 3 : 2,
        fillColor: RISK_COLORS[a.risk] || "#62e28b",
        fillOpacity: 0.9,
        riseOnHover: true,
        keyboard: true,
        title: `${a.location}: ${a.risk} risk`,
      });
      marker.bindTooltip(
        `${a.location} — ${a.risk} risk${a.demo ? ", demo alert" : ""}`,
        { direction: "top", offset: [0, -8] }
      );
      marker.on("click", () => onSelect(a));
      marker.on("keypress", () => onSelect(a));
      group.addLayer(marker);
    });
  }, [alerts, onSelect, selectedObservation]);

  return (
    <div className="satMapWrap">
      <div ref={divRef} className="satMap" />
      {showDesignChrome && (
        <div className="mapDesignChrome" aria-hidden="true">
          <div className="mapCompass"><span>N</span><i /></div>
          <div className="mapCoordinate">
            {selectedObservation
              ? `${Math.abs(selectedObservation.lat).toFixed(4)}° ${selectedObservation.lat >= 0 ? "N" : "S"} · ${Math.abs(selectedObservation.lng).toFixed(4)}° ${selectedObservation.lng < 0 ? "W" : "E"}`
              : "Ghana · select a mapped alert"}
          </div>
        </div>
      )}
      {!showDesignChrome && <div className="mapToggle" role="group" aria-label="Imagery source">
        <button
          type="button"
          className={mode === "esri" ? "on" : ""}
          aria-pressed={mode === "esri"}
          onClick={() => onModeChange("esri")}
        >
          Esri
        </button>
        <button
          type="button"
          className={mode === "sentinel" ? "on" : ""}
          aria-pressed={mode === "sentinel"}
          onClick={() => onModeChange("sentinel")}
          title={`Sentinel-2 ${SENTINEL_MOSAIC_YEAR} annual cloudless mosaic; not live`}
        >
          Sentinel {SENTINEL_MOSAIC_YEAR}
        </button>
        <button
          type="button"
          className={mode === "daily" ? "on" : ""}
          aria-pressed={mode === "daily"}
          onClick={() => onModeChange("daily")}
          title={`NASA daily true-color mosaic for ${date}`}
        >
          Daily · {date.slice(5)}
        </button>
      </div>}
      <div className="mapLegend">
        <b>Risk layer</b>
        <span><i className="high"></i>High</span>
        <span><i className="medium"></i>Medium</span>
        <span><i className="low"></i>Low</span>
      </div>
    </div>
  );
}
