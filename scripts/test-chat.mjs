// Drives /api/chat through scripted conversations. Usage: node scripts/test-chat.mjs [baseUrl]
const base = process.argv[2] || "http://localhost:3000";
async function turn(conv, text) {
  conv.messages.push({ role: "user", content: text });
  const r = await fetch(`${base}/api/chat`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lang: conv.lang, messages: conv.messages, demoState: conv.state }) });
  let reply = "", card = null, chips = null, mode = null, tools = [], note = "";
  for (const line of (await r.text()).split("\n").filter(Boolean)) {
    const ev = JSON.parse(line);
    if (ev.t === "text") reply += ev.v; else if (ev.t === "card") card = ev.v; else if (ev.t === "chips") chips = ev.v;
    else if (ev.t === "state") conv.state = ev.v; else if (ev.t === "mode") mode = ev.v; else if (ev.t === "tool") tools.push(ev.v); else if (ev.t === "note") note = ev.v;
  }
  conv.messages.push({ role: "assistant", content: reply + (note ? "\n" + note : "") });
  console.log(`\n👤 ${text}\n🤖 [${mode}${tools.length ? " tools:" + tools.join(",") : ""}] ${reply}`);
  if (chips) console.log("   chips:", chips.join(" | "));
  if (card) console.log("   card:", card.kind, card.data?.code ?? "", card.url ? card.url.slice(0, 90) + "…" : "");
  return { reply, card, chips };
}
const run = async (title, lang, steps) => {
  console.log(`\n════════ ${title} (${lang}) ════════`);
  const conv = { lang, messages: [], state: null };
  const out = [];
  for (const s of steps) out.push(await turn(conv, typeof s === "function" ? s(out[out.length - 1]) : s));
  return out;
};
const firstChip = (o) => o.chips?.[0];
const secondChip = (o) => o.chips?.[1] ?? o.chips?.[0];
const pickTime = (o) => o.chips?.find((c) => /٩|9/.test(c)) ?? o.chips?.[0];

await run("Full booking", "ar", ["السلام عليكم", "احجز طاولة", secondChip, "٤ أشخاص", "بجانب النافذة", pickTime, "عيد ميلاد", "سارة", "0551234567", "نعم"]);
await run("Box order", "ar", ["بوكسات جيبارد", firstChip, "٢", "بكرة", firstChip, "مبروك التخرج 🎓", "خالد", "+966 55 222 3344", "أكيد"]);
await run("Menu questions", "ar", ["المنيو", "وش تنصحني آخذ مع القهوة؟", "كم سعر سبانيش لاتيه؟", "متى تفتحون؟"]);
await run("Complaint", "ar", ["عندي شكوى، الطلب تأخر مرة والقهوة كانت باردة"]);
await run("English booking", "en", ["Book a table", "tomorrow", "2", "window", pickTime, "business", "John", "0509998877", "yes"]);
await run("English misc", "en", ["what do you recommend?", "Where are you located?", "Do you have gluten free options?"]);
