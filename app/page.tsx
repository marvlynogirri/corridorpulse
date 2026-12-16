"use client";
import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import AppHeader from "@/components/AppHeader";
import BottomNav from "@/components/BottomNav";
import CorridorCard from "@/components/CorridorCard";
import ReportDrawer from "@/components/ReportDrawer";
import StopCard from "@/components/StopCard";
import TrafficOverview from "@/components/TrafficOverview";
import { getDeviceId, type Stop } from "@/lib/shared";
const MapView = dynamic(() => import("@/components/MapView"), { ssr: false });
const SLUG = "festac-yaba";
const hdr = () => ({ "content-type": "application/json", "x-device-id": getDeviceId() });

type Feed = { dir: 1 | -1; stops: Stop[]; fetchedAt: string };

// "Festac 1st Gate → Yaba Terminal · 5 stops", built from the real stops the feed returned
function routeDetail(stops: Stop[], reversed: boolean): string {
  if (!stops.length) return "Loading route…";
  const seq = reversed ? [...stops].reverse() : stops;
  return `${seq[0].name} → ${seq[seq.length - 1].name} · ${seq.length} stops`;
}

export default function Home() {
  const [dir, setDir] = useState<1 | -1>(1);
  const [feed, setFeed] = useState<Feed | null>(null);
  const [view, setView] = useState<"list" | "map">("list");
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState("");
  const [voteMsg, setVoteMsg] = useState<Record<string, string>>({});
  const [now, setNow] = useState(0);

  const load = useCallback(async () => {
    try {
      const r = await fetch(`/api/corridors/${SLUG}/feed?dir=${dir}`);
      if (!r.ok) throw new Error();
      const j = await r.json();
      setFeed({ dir: j.dir, stops: j.stops, fetchedAt: j.fetched_at ?? "" }); setErr(""); setNow(Date.now());
    } catch { setErr("Can't reach the server. If you've opened the app before, the last saved data may be shown."); }
  }, [dir]);

  useEffect(() => { load(); const t = setInterval(() => { if (!document.hidden) load(); }, 15000); return () => clearInterval(t); }, [load]);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t); }, []);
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

  // Never show one direction's data under the other direction's heading (the old data stays until the new answer arrives)
  const ready = feed !== null && feed.dir === dir;
  const stops = ready ? feed.stops : [];
  const fetched = ready && feed.fetchedAt ? new Date(feed.fetchedAt) : null;
  const asOf = fetched ? fetched.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "";
  const outOfDate = !!fetched && now > 0 && now - fetched.getTime() > 120000; // the phone refreshes every 15 s, so 2 minutes means it can't
  const known = feed?.stops ?? [];

  return (
    <div className="min-h-screen">
      <AppHeader onReport={() => setOpen(true)} />
      <main className="mx-auto w-full max-w-md px-4 pb-36 pt-5 md:max-w-5xl md:px-6 md:pb-12">
        <div className="md:grid md:grid-cols-[22rem_minmax(0,1fr)] md:items-start md:gap-8">
          <aside className="md:sticky md:top-24">
            <section aria-labelledby="corridor-heading">
              <h2 id="corridor-heading" className="font-heading text-xl font-bold">Choose your corridor</h2>
              <div className="mt-3 space-y-3">
                <CorridorCard title="Festac → Yaba" detail={routeDetail(known, feed !== null && feed.dir !== 1)} selected={dir === 1} onSelect={() => setDir(1)} />
                <CorridorCard title="Yaba → Festac" detail={routeDetail(known, feed !== null && feed.dir !== -1)} selected={dir === -1} onSelect={() => setDir(-1)} />
              </div>
            </section>
            <TrafficOverview stops={stops} title={dir === 1 ? "Festac → Yaba" : "Yaba → Festac"} loading={!ready && !err} asOf={asOf} outOfDate={outOfDate} />
          </aside>

          <section className="mt-6 md:mt-0" aria-labelledby="stops-heading">
            <div className="flex items-center justify-between gap-3">
              <h2 id="stops-heading" className="font-heading text-xl font-bold">{view === "map" ? "Map" : "Stops"}</h2>
              <div role="group" aria-label="View" className="hidden gap-1 rounded-ctl bg-surface-2 p-1 md:grid md:grid-cols-2">
                <button type="button" aria-pressed={view === "list"} onClick={() => setView("list")} className={`btn !min-h-[40px] !px-4 !text-sm ${view === "list" ? "bg-surface shadow-card" : ""}`}>List</button>
                <button type="button" aria-pressed={view === "map"} onClick={() => setView("map")} className={`btn !min-h-[40px] !px-4 !text-sm ${view === "map" ? "bg-surface shadow-card" : ""}`}>Map</button>
              </div>
            </div>
            {err && <p role="alert" className="mt-3 rounded-ctl border-2 border-danger bg-surface p-3 text-sm font-medium text-danger">{err}</p>}
            {view === "map" ? (
              <div className="mt-3"><MapView stops={stops} /></div>
            ) : (
              <div className="mt-3 space-y-3">
                {!ready && !err && <p className="card p-4 text-sm text-muted">Loading stops…</p>}
                {stops.map((s) => <StopCard key={s.id} stop={s} voteMsg={voteMsg} onVote={vote} />)}
              </div>
            )}
          </section>
        </div>
      </main>

      <BottomNav view={view} onView={setView} onReport={() => setOpen(true)} />
      {open && <ReportDrawer stops={stops} dir={dir} onClose={() => setOpen(false)} onDone={() => { setOpen(false); load(); }} />}
    </div>
  );
}
