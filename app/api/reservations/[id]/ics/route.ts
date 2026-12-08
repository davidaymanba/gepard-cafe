import { read } from "@/lib/db";
import { reservationIcs } from "@/lib/ics";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const r = (await read()).reservations.find((x) => x.id === id);
  if (!r) return new Response("Not found", { status: 404 });
  return new Response(reservationIcs(r), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="gepard-${r.code}.ics"`,
    },
  });
}
