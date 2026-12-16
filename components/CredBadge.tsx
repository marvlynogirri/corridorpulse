import { CRED_LABEL, type Credibility } from "@/lib/shared";
import Icon, { type IconName } from "./Icon";

const ICON: Record<Credibility, IconName> = { NEW: "spark", COMMUNITY_CONFIRMED: "checkCircle", CONFLICTING: "alert", OUTDATED: "clock" };

// Credibility is deliberately neutral (no traffic colours) and a different shape from the level badge.
export default function CredBadge({ cred }: { cred: Credibility }) {
  return <span className="badge-cred" data-cred={cred}><Icon name={ICON[cred]} size={14} />{CRED_LABEL[cred]}</span>;
}
