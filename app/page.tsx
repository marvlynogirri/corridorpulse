"use client";
import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { LEVEL_COLOR, LEVEL_LABEL, CRED_LABEL, INCIDENT_LABEL, ageText, getDeviceId, type Stop } from "@/lib/shared";
import ReportDrawer from "@/components/ReportDrawer";
const MapView = dynamic(() => import("@/components/MapView"), { ssr: false });
const SLUG = "festac-yaba";
const hdr = () => ({ "content-type": "application/json", "x-device-id": getDeviceId() });

export default function Home() {
  const [dir, setDir] = useState<1 | -1>(1);
  const [stops, setStops] = useState<Stop[]>([]);
  const [fetchedAt, setFetchedAt] = useState("");
  const [view, setView] = useState<"list" | "map">("list");
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState("");
  const [voteMsg, setVoteMsg] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    try {
      const r = await fetch(`/api/corridors/${SLUG}/feed?dir=${dir}`);
      if (!r.ok) throw new Error();
      const j = await r.json();
      setStops(j.stops); setFetchedAt(j.fetched_at ?? ""); setErr("");
    } catch { setErr("Can't reach the server and nothing is saved yet."); }
  }, [dir]);

  useEffect(() => { load(); const t = setInterval(() => { if (!document.hidden) load(); }, 15000); return () => clearInterval(t); }, [load]);
  useEffect(() => { if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {}); }, []);

  // Shows the server's reason when a vote is refused (own report, expired, voting too fast)
  async function vote(id: string, value: 1 | -1) {
    setVoteMsg((m) => ({ ...m, [id]: "" }));
    try {
      const r = await fetch(`/api/reports/${id}/vote`, { method: "POST", headers: hdr(), body: JSON.stringify({ value }) });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        setVoteMsg((m) => ({ ...m, [id]: j.error ?? "Could not record your vote." }));
        return;
      }
    } catch {
      setVoteMsg((m) => ({ ...m, [id]: "Could not reach the server. Try again." }));
      return;
    }
    load();
  }

  const asOf = fetchedAt ? new Date(fetchedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "";

  return (
    <main className="mx-auto max-w-md p-4 pb-28">
      <h1 className="text-2xl font-bold">CorridorPulse</h1>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button onClick={() => setDir(1)} className={`rounded-xl p-3 text-sm font-semibold ${dir === 1 ? "bg-white text-slate-900" : "bg-slate-800"}`}>Festac → Yaba</button>
        <button onClick={() => setDir(-1)} className={`rounded-xl p-3 text-sm font-semibold ${dir === -1 ? "bg-white text-slate-900" : "bg-slate-800"}`}>Yaba → Festac</button>
      </div>
      <div className="mt-2 flex items-center justify-between">
        <button onClick={() => setView(view === "list" ? "map" : "list")} className="text-sm underline text-slate-300">{view === "list" ? "Show map" : "Show list"}</button>
        {asOf && <span className="text-xs text-slate-400">Data as of {asOf}</span>}
      </div>
      {err && <p className="mt-2 rounded bg-red-900 p-2 text-sm">{err}</p>}

      {view === "map" ? <div className="mt-3"><MapView stops={stops} /></div> : (
        <div className="mt-3 space-y-3">
          {stops.map((s) => {
            const sum = s.summary;
            const badgeText = sum ? (sum.level ? LEVEL_LABEL[sum.level] ?? sum.level : "No traffic level") : "No recent reports";
            const badgeColor = sum?.level ? LEVEL_COLOR[sum.level] ?? "#94a3b8" : "#94a3b8";
            return (
              <section key={s.id} className="rounded-2xl bg-slate-900 p-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-semibold">{s.name}</h2>
                  <span className="rounded-full px-3 py-1 text-xs font-bold text-black" style={{ background: badgeColor }}>{badgeText}</span>
                </div>

                {sum && (
                  <p className="mt-1 text-xs text-slate-400">
                    {sum.credibility ? `${CRED_LABEL[sum.credibility]} · ` : ""}
                    {sum.report_count} current {sum.report_count === 1 ? "report" : "reports"} · Updated {ageText(sum.last_updated_age_min)}
                  </p>
                )}

                {sum?.incident && (
                  <div className="mt-2 rounded-lg bg-slate-800 p-2 text-sm">
                    <span className="font-semibold">Incident: {INCIDENT_LABEL[sum.incident.category] ?? sum.incident.category}</span>
                    <span className="text-slate-400"> · {ageText(sum.incident.age_min)} · {CRED_LABEL[sum.incident.credibility]}</span>
                    {sum.incident.description && <div className="text-slate-300">{sum.incident.description}</div>}
                  </div>
                )}

                {s.reports.slice(0, 3).map((r) => (
                  <div key={r.id} className="mt-3 border-t border-slate-800 pt-2 text-sm">
                    <div>
                      {r.traffic_level ? LEVEL_LABEL[r.traffic_level] ?? r.traffic_level : r.fare_ngn != null ? "Fare report" : "Report"}
                      {r.fare_ngn != null && ` · ₦${r.fare_ngn}`}
                      <span className="text-slate-400"> · {ageText(r.age_min)}</span>
                    </div>
                    <div className="text-xs text-slate-400">{CRED_LABEL[r.credibility]}{r.location_status === "verified_nearby" ? " · Reporter was nearby" : ""}</div>
                    {r.note && <div className="text-slate-300">{r.note}</div>}
                    <div className="mt-1 flex gap-2">
                      <button onClick={() => vote(r.id, 1)} className="rounded-lg bg-slate-800 px-3 py-2">Still accurate ({r.confirms})</button>
                      <button onClick={() => vote(r.id, -1)} className="rounded-lg bg-slate-800 px-3 py-2">Outdated ({r.outdated})</button>
                    </div>
                    {voteMsg[r.id] && <p className="mt-1 text-xs text-red-300">{voteMsg[r.id]}</p>}
                  </div>
                ))}
              </section>
            );
          })}
        </div>
      )}

      <button onClick={() => setOpen(true)} className="fixed bottom-5 left-1/2 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-2xl bg-yellow-400 p-4 text-lg font-bold text-black shadow-lg">Report now</button>
      {open && <ReportDrawer stops={stops} dir={dir} onClose={() => setOpen(false)} onDone={() => { setOpen(false); load(); }} />}
    </main>
  );
}
