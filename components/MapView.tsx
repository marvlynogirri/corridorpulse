"use client";
import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { CRED_LABEL, INCIDENT_LABEL, LEVEL_COLOR, LEVEL_LABEL, ageText, type Stop } from "@/lib/shared";

const NO_DATA = "#64748b";

// Builds the popup from DOM nodes with textContent, never an HTML string,
// so nothing a commuter types can ever be run as HTML.
function popupEl(s: Stop): HTMLElement {
  const box = document.createElement("div");
  const add = (text: string, bold = false) => {
    const d = document.createElement("div");
    d.textContent = text;
    if (bold) d.style.fontWeight = "bold";
    box.appendChild(d);
  };
  add(s.name, true);
  const sum = s.summary;
  if (!sum) { add("No recent reports"); return box; }
  add(sum.level ? LEVEL_LABEL[sum.level] ?? sum.level : "No traffic level");
  if (sum.credibility) add(CRED_LABEL[sum.credibility]);
  add(`${sum.report_count} current ${sum.report_count === 1 ? "report" : "reports"}`);
  // Age is worked out when the popup opens, so it is never stale
  const age = Math.max(0, Math.round((Date.now() - new Date(sum.last_updated_at).getTime()) / 60000));
  add(`Updated ${ageText(age)}`);
  if (sum.incident) add(`Incident: ${INCIDENT_LABEL[sum.incident.category] ?? sum.incident.category}`);
  return box;
}

export default function MapView({ stops }: { stops: Stop[] }) {
  const el = useRef<HTMLDivElement>(null);
  // The map is only rebuilt when something a marker or popup shows actually changes,
  // so the 15-second refresh doesn't reset the person's zoom and position.
  const key = JSON.stringify(
    stops.map((s) => [s.id, s.summary?.level ?? null, s.summary?.credibility ?? null, s.summary?.report_count ?? 0, s.summary?.last_updated_at ?? null, s.summary?.incident?.category ?? null])
  );
  useEffect(() => {
    if (!el.current || !stops.length) return;
    const map = L.map(el.current).setView([stops[0].lat, stops[0].lng], 12);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap contributors" }).addTo(map);
    const pts: L.LatLngTuple[] = [];
    stops.forEach((s) => {
      pts.push([s.lat, s.lng]);
      const level = s.summary?.level;
      L.circleMarker([s.lat, s.lng], { radius: 11, color: "#fff", weight: 2, fillColor: level ? LEVEL_COLOR[level] ?? NO_DATA : NO_DATA, fillOpacity: 1 })
        .bindPopup(() => popupEl(s)).addTo(map);
    });
    map.fitBounds(pts, { padding: [30, 30] });
    return () => { map.remove(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return (
    <div>
      <div ref={el} className="h-[60vh] w-full rounded-xl" />
      {/* Colour is never the only signal: every colour has its name beside it */}
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-300">
        {Object.keys(LEVEL_LABEL).map((k) => (
          <li key={k} className="flex items-center gap-1">
            <span className="inline-block h-3 w-3 rounded-full" style={{ background: LEVEL_COLOR[k] }} />{LEVEL_LABEL[k]}
          </li>
        ))}
        <li className="flex items-center gap-1">
          <span className="inline-block h-3 w-3 rounded-full" style={{ background: NO_DATA }} />No recent reports
        </li>
      </ul>
    </div>
  );
}
