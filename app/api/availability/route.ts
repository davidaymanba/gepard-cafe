import { availability } from "@/lib/booking";

export async function GET(req: Request) {
  const date = new URL(req.url).searchParams.get("date") ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return Response.json({ error: "invalid_date" }, { status: 400 });
  return Response.json({ date, slots: await availability(date) }, { headers: { "Cache-Control": "no-store" } });
}
