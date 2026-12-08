import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import type { Lang } from "@/lib/site";
import { staticSystemPrompt, dynamicContext } from "@/lib/chat/prompt";
import { runTool, toolDefs, type Card } from "@/lib/chat/tools";
import { demoReply, type DemoState } from "@/lib/chat/demo";

export const maxDuration = 60;

/**
 * Wire format: newline-delimited JSON events
 *   {t:"mode", v:"ai"|"demo"}  {t:"text", v:"…delta"}  {t:"tool", v:"check_availability"}
 *   {t:"card", v:Card}  {t:"chips", v:string[]}  {t:"state", v:DemoState}  {t:"note", v:string}  {t:"done"}
 */
const Body = z.object({
  lang: z.enum(["ar", "en"]).default("ar"),
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(4000) }))
    .min(1)
    .max(60),
  demoState: z.any().optional(),
});

const MODEL = process.env.ANTHROPIC_MODEL || "claude-opus-5-5";
const hasCredentials = () => !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
// Server-side refusal fallback is available on these models (opt-in beta).
const FALLBACK_MODELS = new Set(["claude-opus-5-5", "claude-opus-5", "claude-fable-5-2", "claude-fable-5-1", "claude-sonnet-5-5"]);
const supportsEffort = (m: string) => /opus-(4-[5-9]|5)|sonnet-(4-6|5)|fable|mythos|haiku-5/.test(m);

const STATIC_PROMPT = staticSystemPrompt();
const TOOLS = toolDefs.map((t) => ({ ...t, strict: true, eager_input_streaming: true })) as unknown as Anthropic.Beta.BetaTool[];

export async function GET() {
  return Response.json({ mode: hasCredentials() ? "ai" : "demo", model: hasCredentials() ? MODEL : null });
}

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "invalid" }, { status: 400 });
  const { lang, messages, demoState } = parsed.data;
  // The API requires the conversation to start with a user turn.
  while (messages.length && messages[0].role !== "user") messages.shift();
  if (!messages.length || messages[messages.length - 1].role !== "user") return Response.json({ error: "invalid" }, { status: 400 });

  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (o: unknown) => controller.enqueue(enc.encode(JSON.stringify(o) + "\n"));
      try {
        if (!hasCredentials()) {
          await runDemo(send, messages[messages.length - 1].content, (demoState ?? null) as DemoState | null, lang);
        } else {
          const sentAny = await runClaude(send, messages, lang).catch(async (err) => {
            console.error("[chat] Claude API error, falling back to demo mode:", err instanceof Anthropic.APIError ? `${err.status} ${err.message}` : err);
            return err as Error;
          });
          if (sentAny instanceof Error) {
            await runDemo(send, messages[messages.length - 1].content, null, lang);
          }
        }
      } catch (e) {
        console.error("[chat]", e);
        send({ t: "error" });
      } finally {
        send({ t: "done" });
        controller.close();
      }
    },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" } });
}

type Send = (o: unknown) => void;

async function runDemo(send: Send, text: string, state: DemoState | null, lang: Lang) {
  send({ t: "mode", v: "demo" });
  const r = await demoReply(text, state, lang);
  await new Promise((res) => setTimeout(res, 350)); // a natural "typing" beat
  // Stream it word by word so it feels alive.
  const parts = r.text.split(/(\s+)/);
  for (let i = 0; i < parts.length; i += 3) {
    send({ t: "text", v: parts.slice(i, i + 3).join("") });
    await new Promise((res) => setTimeout(res, 18));
  }
  if (r.card) send({ t: "card", v: r.card });
  if (r.chips?.length) send({ t: "chips", v: r.chips });
  send({ t: "state", v: r.state });
}

/** Streams a Claude reply, running booking tools server-side. Throws if the API fails before any text was sent. */
async function runClaude(send: Send, history: { role: "user" | "assistant"; content: string }[], lang: Lang): Promise<true> {
  const client = new Anthropic();
  const messages: Anthropic.Beta.BetaMessageParam[] = history.map((m) => ({ role: m.role, content: m.content }));
  let sentText = false;
  let iterationHasText = false;
  let retries = 0;
  const notes: string[] = [];

  for (let turn = 0; turn < 8; turn++) {
    iterationHasText = false;
    const stream = client.beta.messages.stream({
      model: MODEL,
      max_tokens: 16000,
      system: [
        { type: "text", text: STATIC_PROMPT, cache_control: { type: "ephemeral" } },
        { type: "text", text: dynamicContext() },
      ],
      tools: TOOLS,
      messages,
      ...(supportsEffort(MODEL) ? { output_config: { effort: "low" as const } } : {}),
      ...(FALLBACK_MODELS.has(MODEL) ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
    });
    stream.on("text", (delta) => {
      if (!iterationHasText && sentText) send({ t: "text", v: "\n\n" });
      if (!sentText) send({ t: "mode", v: "ai" });
      iterationHasText = true;
      sentText = true;
      send({ t: "text", v: delta });
    });

    let message: Anthropic.Beta.BetaMessage;
    try {
      message = await stream.finalMessage();
      retries = 0;
    } catch (err) {
      // API errors: surface (or fall back to demo if nothing was shown yet).
      if (err instanceof Anthropic.APIError || retries++ >= 2) {
        if (!sentText) throw err;
        send({ t: "text", v: lang === "ar" ? "\n\nصار خلل بسيط 🙏 جرّب مرة ثانية." : "\n\nSomething went wrong. Please try again." });
        return true;
      }
      continue; // unparseable streamed tool input or dropped connection: re-issue the turn
    }

    if (message.stop_reason === "refusal") {
      const r = await runTool("handoff_to_human", { reason: history[history.length - 1].content.slice(0, 300) }, lang);
      if (!sentText) send({ t: "mode", v: "ai" });
      send({ t: "text", v: lang === "ar" ? "اعذرني، ما أقدر أساعد في هذا هنا. فريقنا يخدمك مباشرة واتساب 🙏" : "Sorry, I can't help with that here. Our team can help you directly on WhatsApp 🙏" });
      if (r.card) send({ t: "card", v: r.card });
      return true;
    }

    const toolUses = message.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use");
    if (message.stop_reason !== "tool_use" || toolUses.length === 0) break;

    messages.push({ role: "assistant", content: message.content as Anthropic.Beta.BetaContentBlockParam[] });
    const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
    for (const tu of toolUses) {
      send({ t: "tool", v: tu.name });
      const r = await runTool(tu.name, tu.input, lang);
      if (r.card) {
        send({ t: "card", v: r.card satisfies Card });
        if (r.card.kind === "reservation") notes.push(`[reservation created: ${r.card.data.code}]`);
        if (r.card.kind === "order") notes.push(`[box order created: ${r.card.data.code}]`);
        if (r.card.kind === "handoff") notes.push("[handed off to WhatsApp]");
      }
      results.push({ type: "tool_result", tool_use_id: tu.id, content: JSON.stringify(r.result), ...(r.isError ? { is_error: true } : {}) });
    }
    messages.push({ role: "user", content: results });
  }

  if (!sentText) send({ t: "mode", v: "ai" });
  // Hidden notes keep the next turn aware of what the tools did (we only keep text history client-side).
  if (notes.length) send({ t: "note", v: notes.join(" ") });
  if (history.length <= 2) send({ t: "chips", v: lang === "ar" ? ["احجز طاولة", "المنيو", "بوكسات جيبارد", "الموقع"] : ["Book a table", "Menu", "Gepard Boxes", "Location"] });
  return true;
}
