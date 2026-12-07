/**
 * Small things the chat shows that both the browser and the server use (no server-only code here).
 */

/**
 * Questions shown on an empty chat, one tap to ask. `needs`: the access it takes (lib/access.ts), so nobody is offered
 * a question about a module they can't open, or a booking draft they couldn't confirm (suggestionsFor).
 */
export const SUGGESTIONS = [
  { icon: "bookings", text: "Which bookings are on the road this week?", needs: "expense" },
  { icon: "rupee", text: "Who owes us money?", needs: "expense" },
  { icon: "chart", text: "Give me last month's report", needs: "expense" },
  { icon: "plus", text: "Book the Innova for Ravi Kumar, Vijayawada to Tirupati, a week from today, 3 days", needs: "expense-write" },
  { icon: "printer", text: "Which print orders are waiting?", needs: "print" },
] as const;

/** The suggestions for someone with this access: at most four, the Expense Tracker's first */
/** The demo login's chips: exactly the questions it has scripted replies for (lib/assistant/demo.ts, 2.7) */
export const DEMO_SUGGESTIONS = [
  { icon: "rupee", text: "Who owes us money?" },
  { icon: "bookings", text: "Show me all the bookings" },
  { icon: "check", text: "Which trips are finished?" },
  { icon: "chart", text: "Give me the latest month's report" },
] as const;

export function suggestionsFor(access: { print: string; expense: string }) {
  const ok = { print: access.print !== "none", expense: access.expense !== "none", "expense-write": access.expense === "write" };
  return SUGGESTIONS.filter((s) => ok[s.needs]).slice(0, 4);
}

/** A chat's first title: its first question, cut short (Flash-Lite writes a better one, 5.5) */
export const titleFrom = (question: string) => {
  const q = question.replace(/\s+/g, " ").trim();
  return q.length > 48 ? `${q.slice(0, 45).trimEnd()}…` : q;
};
