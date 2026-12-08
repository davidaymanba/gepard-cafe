import { z } from "zod";
import { isAdmin } from "@/lib/admin-auth";
import { write } from "@/lib/db";

const Body = z.object({ kind: z.enum(["reservation", "order"]), id: z.string(), status: z.enum(["new", "confirmed", "cancelled"]) });

export async function PATCH(req: Request) {
  if (!(await isAdmin())) return Response.json({ error: "unauthorized" }, { status: 401 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "invalid" }, { status: 400 });
  const { kind, id, status } = parsed.data;
  const found = await write((db) => {
    const list = kind === "reservation" ? db.reservations : db.orders;
    const row = list.find((x) => x.id === id);
    if (row) row.status = status;
    return !!row;
  });
  return Response.json({ ok: found }, { status: found ? 200 : 404 });
}
