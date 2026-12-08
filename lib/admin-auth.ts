import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const ADMIN_COOKIE = "gepard_admin";

/** In development a default password is allowed; in production ADMIN_PASSWORD must be set or login is disabled. */
const password = () => process.env.ADMIN_PASSWORD || (process.env.NODE_ENV === "production" ? "" : "gepard-demo");
export const token = () => createHmac("sha256", password()).update("gepard-admin-v1").digest("hex");

export function checkPassword(input: string): boolean {
  if (!password()) return false;
  const a = Buffer.from(input), b = Buffer.from(password());
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function isAdmin(): Promise<boolean> {
  const c = (await cookies()).get(ADMIN_COOKIE)?.value;
  return !!password() && !!c && c === token();
}
