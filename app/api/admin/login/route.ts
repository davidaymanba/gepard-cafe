import { cookies } from "next/headers";
import { ADMIN_COOKIE, checkPassword, token } from "@/lib/admin-auth";

export async function POST(req: Request) {
  const { password } = (await req.json().catch(() => ({}))) as { password?: string };
  if (!password || !checkPassword(password)) return Response.json({ ok: false }, { status: 401 });
  (await cookies()).set(ADMIN_COOKIE, token(), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 12 });
  return Response.json({ ok: true });
}
