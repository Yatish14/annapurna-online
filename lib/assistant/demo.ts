import type { ToolMessage } from "@langchain/core/messages";
import { query } from "@/lib/db";
import { MONTHS_LONG } from "@/lib/dates";
import { cardFor } from "./cards";
import { stepFor } from "./steps";
import { DEMO_SUGGESTIONS } from "./suggestions";
import { TOOLS } from "./tools";
import type { StreamEvent } from "./types";

/**
 * Annapurna Assist for the demo login (docs/access-and-demo-plan.md, 2.7): fixed questions with fixed replies, like
 * the prototype before the real AI. No model and no Google: each question runs the same read-only tools the real
 * Assist would, on the sample database (lib/db.ts picks it for this login), so the chips and cards are the real ones
 * and always match the sample data; only the words are scripted. Nothing is saved (the demo login isn't a user in
 * the sample database).
 */

type Call = { name: string; args: Record<string, unknown> };
type Script = { text: string; calls: (month: string) => Call[]; reply: (month: string) => string };

/** "2026-11" → "November 2026" */
const fmtMonth = (m: string) => `${MONTHS_LONG[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`;

/** The month with the latest sample bookings: "last month" would empty as the sample data gets older */
async function latestMonth(): Promise<string> {
  const [row] = await query<{ m: string | null }>(`SELECT to_char(max(start_date), 'YYYY-MM') AS m FROM trips WHERE status <> 'cancelled'`);
  return row?.m ?? new Date().toISOString().slice(0, 7);
}

const SCRIPTS: Script[] = [
  {
    text: DEMO_SUGGESTIONS[0].text,
    calls: () => [{ name: "balances_due", args: {} }],
    reply: () => "Here's who still owes us money, with each booking and what's left to pay. The total is at the top of the table below.",
  },
  {
    text: DEMO_SUGGESTIONS[1].text,
    calls: () => [{ name: "list_bookings", args: { status: "all" } }],
    reply: () => "Here are the bookings, newest first: dates, vehicle, driver and what's left to pay. Open one for its full details.",
  },
  {
    text: DEMO_SUGGESTIONS[2].text,
    calls: () => [{ name: "list_bookings", args: { status: "completed" } }],
    reply: () => "These trips are finished. Any with a balance still have money to come in.",
  },
  {
    text: DEMO_SUGGESTIONS[3].text,
    calls: (month) => [{ name: "report", args: { which: "all", month } }],
    reply: (month) => `Here's the report for **${fmtMonth(month)}**: the headline numbers are below, with the PDF to view or download.`,
  },
];


const NOT_SCRIPTED =
  "This is a demo, so I only answer a few questions. Try one of these:\n" + SCRIPTS.map((s) => `- ${s.text}`).join("\n");

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));
const same = (a: string, b: string) => a.trim().toLowerCase().replace(/[?.!\s]+$/, "") === b.toLowerCase().replace(/[?.!\s]+$/, "");

type DemoTool = { invoke: (input: { type: "tool_call"; id: string; name: string; args: Record<string, unknown> }) => Promise<ToolMessage> };
const TOOL_BY_NAME = new Map<string, DemoTool>(TOOLS.map((t) => [t.name, t as unknown as DemoTool]));

/** The demo's answer to one question, as the same events the real Assist streams (lib/assistant/stream.ts) */
export async function* demoReply(question: string): AsyncGenerator<StreamEvent> {
  const script = SCRIPTS.find((s) => same(question, s.text));
  await pause(400); // a short "typing" pause, so it feels like the real one
  if (!script) {
    yield { type: "text", text: NOT_SCRIPTED };
    return;
  }
  const month = await latestMonth();
  const cards = [];
  for (const [i, call] of script.calls(month).entries()) {
    const tool = TOOL_BY_NAME.get(call.name);
    if (!tool) continue;
    const id = `demo-${i}`;
    const step = stepFor(call.name, call.args);
    yield { type: "step", state: "running", id, step };
    const message = await tool.invoke({ type: "tool_call", id, name: call.name, args: call.args });
    yield { type: "step", state: "done", id, step };
    const card = cardFor(call.name, call.args, message.artifact);
    if (card) cards.push(card);
  }
  // The words come out a few at a time, like a reply being written
  for (const word of script.reply(month).split(/(?<= )/)) {
    yield { type: "text", text: word };
    await pause(25);
  }
  for (const card of cards) yield { type: "card", card };
}
