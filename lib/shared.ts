export type Rep = { id: string; status: string; fare_ngn: number | null; note: string | null; confirms: number; outdated: number; age_min: number; score: number };
export type Stop = { id: string; name: string; lat: number; lng: number; top: string | null; reports: Rep[] };
export const LABEL: Record<string, string> = { no_queue: "No Queue", long_queue: "Long Queue", heavy_gridlock: "Heavy Gridlock", moving_fast: "Moving Fast", fare_hike: "Fare Hike" };
export const COLOR: Record<string, string> = { no_queue: "#16a34a", moving_fast: "#16a34a", long_queue: "#eab308", heavy_gridlock: "#dc2626", fare_hike: "#dc2626" };
export function getDeviceId(): string {
  try {
    let d = localStorage.getItem("cp_device");
    if (!d) { d = crypto.randomUUID(); localStorage.setItem("cp_device", d); }
    return d;
  } catch { return crypto.randomUUID(); }
}
