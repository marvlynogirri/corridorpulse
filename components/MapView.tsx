"use client";
import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { COLOR, LABEL, type Stop } from "@/lib/shared";

export default function MapView({ stops }: { stops: Stop[] }) {
  const el = useRef<HTMLDivElement>(null);
  const key = JSON.stringify(stops.map((s) => [s.id, s.top]));
  useEffect(() => {
    if (!el.current || !stops.length) return;
    const map = L.map(el.current).setView([stops[0].lat, stops[0].lng], 12);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap contributors" }).addTo(map);
    const pts: L.LatLngTuple[] = [];
    stops.forEach((s) => {
      pts.push([s.lat, s.lng]);
      L.circleMarker([s.lat, s.lng], { radius: 11, color: "#fff", weight: 2, fillColor: s.top ? COLOR[s.top] : "#64748b", fillOpacity: 1 })
        .bindPopup(`<b>${s.name}</b><br/>${s.top ? LABEL[s.top] : "No recent reports"}`).addTo(map);
    });
    map.fitBounds(pts, { padding: [30, 30] });
    return () => { map.remove(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return <div ref={el} className="h-[60vh] w-full rounded-xl" />;
}
