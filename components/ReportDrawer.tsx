"use client";
import { useState } from "react";
import { INCIDENT_LABEL, LEVEL_COLOR, LEVEL_LABEL, getDeviceId, type Stop } from "@/lib/shared";

type Pos = { lat: number; lng: number; acc: number };

const TITLES = ["Traffic level", "Incident", "Details", "Location"];
const MAX_FARE = 100000; // same limit the server enforces
const hdr = () => ({ "content-type": "application/json", "x-device-id": getDeviceId() });

export default function ReportDrawer({ stops, dir, onClose, onDone }: { stops: Stop[]; dir: 1 | -1; onClose: () => void; onDone: () => void }) {
  const [step, setStep] = useState(1);
  const [stopId, setStopId] = useState(""); // no default: the person must choose, so a report is never sent for the wrong stop
  const [level, setLevel] = useState("");
  const [incident, setIncident] = useState(""); // "" means no incident
  const [fare, setFare] = useState("");
  const [text, setText] = useState("");
  const [pos, setPos] = useState<Pos | null>(null);
  const [geoMsg, setGeoMsg] = useState("");
  const [locating, setLocating] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const textMax = incident ? 140 : 100; // incident description allows 140, a plain note allows 100
  const fareOk = fare === "" || (/^\d+$/.test(fare) && Number(fare) <= MAX_FARE);
  const stopName = stops.find((s) => s.id === stopId)?.name ?? "";

  function go(n: number) { setMsg(""); setStep(n); }

  function askLocation() {
    if (!navigator.geolocation) { setGeoMsg("This browser can't share a location."); return; }
    setLocating(true); setGeoMsg("");
    navigator.geolocation.getCurrentPosition(
      (p) => { setPos({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy }); setLocating(false); },
      () => { setLocating(false); setGeoMsg("Couldn't get your location. You can still send the report without it."); },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }

  async function submit() {
    setBusy(true); setMsg("");
    const body: Record<string, unknown> = { stop_id: stopId, direction: dir, traffic_level: level };
    if (incident) body.incident_category = incident;
    const t = text.trim();
    if (t) { if (incident) body.incident_description = t; else body.note = t; } // one box, saved to the right field
    if (fare !== "") body.fare_ngn = Number(fare);
    if (pos) { body.lat = pos.lat; body.lng = pos.lng; body.accuracy_m = Math.round(pos.acc); }
    try {
      const r = await fetch("/api/reports", { method: "POST", headers: hdr(), body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (r.ok) { onDone(); return; }
      const details = Array.isArray(j.details) ? ` (${j.details.join("; ")})` : "";
      setMsg((j.error ?? "Could not send. Try again.") + details);
    } catch {
      setMsg("Could not reach the server. Check your connection and try again.");
    }
    setBusy(false);
  }

  const back = step > 1 ? (
    <button onClick={() => go(step - 1)} disabled={busy} className="rounded-xl bg-slate-800 px-4 py-3 text-sm font-semibold disabled:opacity-50">Back</button>
  ) : <span />;

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/60" onClick={onClose}>
      <div className="mx-auto w-full max-w-md rounded-t-3xl bg-slate-900 p-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <p className="text-sm text-slate-300">Step {step} of 4 · {TITLES[step - 1]}</p>
          <button onClick={onClose} className="rounded-lg px-2 py-1 text-sm text-slate-300 underline">Close</button>
        </div>

        {step === 1 && (
          <div className="mt-3">
            <label className="text-sm text-slate-300">Which stop?</label>
            <select value={stopId} onChange={(e) => setStopId(e.target.value)} className="mt-1 w-full rounded-xl bg-slate-800 p-3">
              <option value="">Choose a stop</option>
              {stops.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            {stops.length === 0 && <p className="mt-2 text-sm text-red-300">Stops haven&apos;t loaded yet. Close this and try again.</p>}
            <p className="mt-3 text-sm text-slate-300">How is traffic right now? Tap one:</p>
            <div className="mt-1 grid grid-cols-2 gap-2">
              {Object.keys(LEVEL_LABEL).map((k) => (
                <button key={k} disabled={!stopId} onClick={() => { setLevel(k); go(2); }} className="rounded-2xl p-4 text-base font-bold text-black disabled:opacity-40" style={{ background: LEVEL_COLOR[k] }}>{LEVEL_LABEL[k]}</button>
              ))}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="mt-3">
            <p className="text-sm text-slate-300">Is there an incident at {stopName}?</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button onClick={() => { setIncident(""); setText((t) => t.slice(0, 100)); go(3); }} className="col-span-2 rounded-2xl bg-slate-700 p-4 text-base font-bold">No incident</button>
              {Object.keys(INCIDENT_LABEL).map((k) => (
                <button key={k} onClick={() => { setIncident(k); setText((t) => t.slice(0, 140)); go(3); }} className="rounded-2xl bg-slate-800 p-4 text-base font-bold">{INCIDENT_LABEL[k]}</button>
              ))}
            </div>
            <div className="mt-3 flex justify-between">{back}</div>
          </div>
        )}

        {step === 3 && (
          <div className="mt-3">
            <p className="text-sm text-slate-300">Anything to add? Both boxes are optional.</p>
            <input type="text" inputMode="numeric" placeholder="Fare in ₦ (optional)" value={fare} onChange={(e) => setFare(e.target.value.trim())} className="mt-2 w-full rounded-xl bg-slate-800 p-3" />
            {!fareOk && <p className="mt-1 text-xs text-red-300">Enter whole naira only, up to {MAX_FARE}.</p>}
            <input maxLength={textMax} placeholder={incident ? "What happened? (optional)" : "Note (optional)"} value={text} onChange={(e) => setText(e.target.value)} className="mt-2 w-full rounded-xl bg-slate-800 p-3" />
            <p className="mt-1 text-right text-xs text-slate-400">{text.length}/{textMax}</p>
            <div className="mt-2 flex justify-between">
              {back}
              <button onClick={() => go(4)} disabled={!fareOk} className="rounded-xl bg-white px-6 py-3 text-sm font-bold text-slate-900 disabled:opacity-40">Next</button>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="mt-3">
            <p className="text-sm text-slate-300">Share your location? This is optional. It's only used once to check how close you are to the stop, and your exact position isn't saved.</p>
            {pos ? (
              <p className="mt-2 rounded-lg bg-slate-800 p-2 text-sm">Location captured (accurate to about {Math.round(pos.acc)} m).</p>
            ) : (
              <button onClick={askLocation} disabled={locating || busy} className="mt-2 w-full rounded-xl bg-slate-800 p-3 text-sm font-semibold disabled:opacity-50">{locating ? "Finding you…" : "Share my location"}</button>
            )}
            {geoMsg && <p className="mt-1 text-xs text-red-300">{geoMsg}</p>}
            <p className="mt-3 rounded-lg bg-slate-800 p-2 text-sm">
              {stopName}: {LEVEL_LABEL[level]}{incident ? ` · ${INCIDENT_LABEL[incident]}` : ""}{fare ? ` · ₦${fare}` : ""}
            </p>
            <div className="mt-3 flex items-center justify-between gap-2">
              {back}
              <button onClick={submit} disabled={busy || !stopId || !level} className="flex-1 rounded-2xl bg-yellow-400 p-4 text-base font-bold text-black disabled:opacity-50">{busy ? "Sending…" : pos ? "Send report" : "Send without location"}</button>
            </div>
          </div>
        )}

        {msg && <p className="mt-2 text-sm text-red-300">{msg}</p>}
      </div>
    </div>
  );
}
