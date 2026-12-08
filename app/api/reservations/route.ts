import { createReservation } from "@/lib/booking";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const res = await createReservation(body, "web");
  return Response.json(res, { status: res.ok ? 201 : 422 });
}
