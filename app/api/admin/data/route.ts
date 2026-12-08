import { isAdmin } from "@/lib/admin-auth";
import { read } from "@/lib/db";

export async function GET() {
  if (!(await isAdmin())) return Response.json({ error: "unauthorized" }, { status: 401 });
  return Response.json(await read(), { headers: { "Cache-Control": "no-store" } });
}
