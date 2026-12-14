import { createHash } from "crypto";
export const HALF_LIFE_MIN = 15;
export const ipHash = (req: Request) => {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
  return createHash("sha256").update(ip + (process.env.IP_SALT ?? "dev")).digest("hex");
};
export const deviceId = (req: Request) => {
  const d = req.headers.get("x-device-id") ?? "";
  return /^[0-9a-f-]{36}$/i.test(d) ? d : null;
};
