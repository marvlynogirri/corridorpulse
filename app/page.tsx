"use client";
import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { COLOR, LABEL, getDeviceId, type Stop } from "@/lib/shared";
const MapView = dynamic(() => import("@/components/MapView"), { ssr: false });
const SLUG = "festac-yaba";
const hdr = () => ({ "content-type": "application/json", "x-device-id": getDeviceId() });

export default function Home() {
  const [dir, setDir] = useState<1 | -1>(1);
  const [stops, setStops] = useState<Stop[]>([]);
  const [view, setView] = useState<"list" | "map">("list");
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    try {
      const r = await fetch(`/api/corridors/${SLUG}/feed?dir=${dir}`);
      if (!r.ok) throw new Error();
      setStops((await r.json()).stops); setErr("");
    } catch { setErr("Can't reach the server and nothing is saved yet."); }
  }, [dir]);

  useEffect(() => { load(); const t = setInterval(() => { if (!document.hidden) load(); }, 15000); return () => clearInterval(t); }, [load]);
  useEffect(() => { if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {}); }, []);

  async function vote(id: string, value: 1 | -1) {
    await fetch(`/api/reports/${id}/vote`, { method: "POST", headers: hdr(), body: JSON.stringify({ value }) });
    load();
  }

  return (
    <main className="mx-auto max-w-md p-4 pb-28">
      <h1 className="text-2xl font-bold">CorridorPulse</h1>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button onClick={() => setDir(1)} className={`rounded-xl p-3 text-sm font-semibold ${dir === 1 ? "bg-white text-slate-900" : "bg-slate-800"}`}>Festac → Yaba</button>
        <button onClick={() => setDir(-1)} className={`rounded-xl p-3 text-sm font-semibold ${dir === -1 ? "bg-white text-slate-900" : "bg-slate-800"}`}>Yaba → Festac</button>
      </div>
      <button onClick={() => setView(view === "list" ? "map" : "list")} className="mt-2 text-sm underline text-slate-300">{view === "list" ? "Show map" : "Show list"}</button>
      {err && <p className="mt-2 rounded bg-red-900 p-2 text-sm">{err}</p>}

      {view === "map" ? <div className="mt-3"><MapView stops={stops} /></div> : (
        <div className="mt-3 space-y-3">
          {stops.map((s) => (
            <section key={s.id} className="rounded-2xl bg-slate-900 p-4">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold">{s.name}</h2>
                <span className="rounded-full px-3 py-1 text-xs font-bold text-black" style={{ background: s.top ? COLOR[s.top] : "#94a3b8" }}>{s.top ? LABEL[s.top] : "No recent reports"}</span>
              </div>
              {s.reports.slice(0, 3).map((r) => (
                <div key={r.id} className="mt-3 border-t border-slate-800 pt-2 text-sm">
                  <div>{LABEL[r.status]}{r.fare_ngn != null && ` · ₦${r.fare_ngn}`} <span className="text-slate-400">· {r.age_min} min ago</span></div>
                  {r.note && <div className="text-slate-300">{r.note}</div>}
                  <div className="mt-1 flex gap-2">
                    <button onClick={() => vote(r.id, 1)} className="rounded-lg bg-slate-800 px-3 py-2">Still accurate ({r.confirms})</button>
                    <button onClick={() => vote(r.id, -1)} className="rounded-lg bg-slate-800 px-3 py-2">Outdated ({r.outdated})</button>
                  </div>
                </div>
              ))}
            </section>
          ))}
        </div>
      )}

      <button onClick={() => setOpen(true)} className="fixed bottom-5 left-1/2 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-2xl bg-yellow-400 p-4 text-lg font-bold text-black shadow-lg">Report now</button>
      {open && <Drawer stops={stops} dir={dir} onClose={() => setOpen(false)} onDone={() => { setOpen(false); load(); }} />}
    </main>
  );
}

function Drawer({ stops, dir, onClose, onDone }: { stops: Stop[]; dir: 1 | -1; onClose: () => void; onDone: () => void }) {
  const [stopId, setStopId] = useState(stops[0]?.id ?? "");
  const [fare, setFare] = useState(""); const [note, setNote] = useState("");
  const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    navigator.geolocation?.getCurrentPosition((p) => {
      const c = { lat: p.coords.latitude, lng: p.coords.longitude }; setPos(c);
      let best = Infinity, id = "";
      for (const s of stops) { const d = (s.lat - c.lat) ** 2 + (s.lng - c.lng) ** 2; if (d < best) { best = d; id = s.id; } }
      if (id) setStopId(id);
    }, () => {}, { timeout: 5000, maximumAge: 60000 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function submit(status: string) {
    setBusy(true); setMsg("");
    const r = await fetch("/api/reports", { method: "POST", headers: hdr(), body: JSON.stringify({ stop_id: stopId, direction: dir, status, fare_ngn: fare ? Number(fare) : undefined, note: note || undefined, lat: pos?.lat, lng: pos?.lng }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (r.ok) onDone(); else setMsg(j.error ?? "Could not send. Try again.");
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/60" onClick={onClose}>
      <div className="mx-auto w-full max-w-md rounded-t-3xl bg-slate-900 p-4" onClick={(e) => e.stopPropagation()}>
        <label className="text-sm text-slate-300">Stop {pos ? "(nearest to you)" : "(GPS off, pick manually)"}</label>
        <select value={stopId} onChange={(e) => setStopId(e.target.value)} className="mt-1 w-full rounded-xl bg-slate-800 p-3">
          {stops.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <div className="mt-2 flex gap-2">
          <input type="number" inputMode="numeric" placeholder="Fare ₦ (optional)" value={fare} onChange={(e) => setFare(e.target.value)} className="w-1/2 rounded-xl bg-slate-800 p-3" />
          <input maxLength={100} placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} className="w-1/2 rounded-xl bg-slate-800 p-3" />
        </div>
        <p className="mt-3 text-sm text-slate-300">Tap one to send:</p>
        <div className="mt-1 grid grid-cols-2 gap-2">
          {Object.keys(LABEL).map((k) => (
            <button key={k} disabled={busy || !stopId} onClick={() => submit(k)} className="rounded-2xl p-4 text-base font-bold text-black disabled:opacity-50" style={{ background: COLOR[k] }}>{LABEL[k]}</button>
          ))}
        </div>
        {msg && <p className="mt-2 text-sm text-red-300">{msg}</p>}
      </div>
    </div>
  );
}
