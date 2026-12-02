import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  EOX_TILE_ATTRIBUTION,
  SENTINEL_MOSAIC_YEAR,
  eoxTileUrl,
} from "./comparisonData";

const RISK_COLORS = { High: "#ff7070", Medium: "#f6bd57", Low: "#62e28b" };

export default function SentinelPreviewMap({ observation }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: [6.321, -1.736],
      zoom: 12,
      zoomControl: false,
      attributionControl: true,
      dragging: false,
      scrollWheelZoom: false,
      doubleClickZoom: false,
      boxZoom: false,
      keyboard: false,
      touchZoom: false,
    });
    containerRef.current.setAttribute("role", "img");
    containerRef.current.setAttribute(
      "aria-label",
      "Sentinel-2 cloudless annual mosaic preview; imagery is from 2025, not live"
    );
    L.tileLayer(eoxTileUrl(SENTINEL_MOSAIC_YEAR), {
      attribution: EOX_TILE_ATTRIBUTION,
      maxZoom: 16,
    }).addTo(map);
    const resizeObserver = new ResizeObserver(() => map.invalidateSize({ pan: false }));
    resizeObserver.observe(containerRef.current);
    mapRef.current = map;

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !observation || !Number.isFinite(observation.lat) || !Number.isFinite(observation.lng)) return;

    const coordinates = [observation.lat, observation.lng];
    map.setView(coordinates, 12, { animate: false });
    markerRef.current?.remove();
    markerRef.current = L.circleMarker(coordinates, {
      radius: 7,
      color: "#fff",
      weight: 2,
      fillColor: RISK_COLORS[observation.risk] || "#62e28b",
      fillOpacity: 0.95,
    }).addTo(map);
  }, [observation?.id, observation?.lat, observation?.lng, observation?.risk]);

  return <div ref={containerRef} className="sentinelPreviewMap" />;
}
