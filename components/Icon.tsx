import type { ReactNode } from "react";

// Small line icons (24x24). They always sit beside a text label, never alone.
const PATHS = {
  list: <><line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" /><line x1="8" y1="18" x2="21" y2="18" /><circle cx="3.5" cy="6" r="1" /><circle cx="3.5" cy="12" r="1" /><circle cx="3.5" cy="18" r="1" /></>,
  map: <><polygon points="3 6 9 4 15 6 21 4 21 18 15 20 9 18 3 20" /><line x1="9" y1="4" x2="9" y2="18" /><line x1="15" y1="6" x2="15" y2="20" /></>,
  plus: <><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
  moon: <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />,
  pulse: <polyline points="2 12 6 12 9 4 13 20 16 12 22 12" />,
  checkCircle: <><circle cx="12" cy="12" r="10" /><polyline points="8 12 11 15 16 9" /></>,
  circle: <circle cx="12" cy="12" r="10" />,
  alert: <><path d="M12 3 2 21h20z" /><line x1="12" y1="10" x2="12" y2="14" /><line x1="12" y1="17.5" x2="12" y2="17.6" /></>,
  clock: <><circle cx="12" cy="12" r="10" /><polyline points="12 7 12 12 15 14" /></>,
  spark: <path d="M12 3v5M12 16v5M3 12h5M16 12h5" />,
  burst: <polygon points="12 2 15 9 22 9 16.5 14 18.5 21 12 17 5.5 21 7.5 14 2 9 9 9" />,
  cone: <><path d="M12 3 6 20h12z" /><line x1="8" y1="14" x2="16" y2="14" /><line x1="4" y1="20" x2="20" y2="20" /></>,
  droplet: <path d="M12 2.7C12 2.7 5 10 5 15a7 7 0 0 0 14 0c0-5-7-12.3-7-12.3z" />,
  octagon: <><polygon points="8 2 16 2 22 8 22 16 16 22 8 22 2 16 2 8" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="15.5" x2="12" y2="15.6" /></>,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof PATHS;

export default function Icon({ name, size = 20, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      {PATHS[name]}
    </svg>
  );
}
