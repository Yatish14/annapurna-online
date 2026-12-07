import { SkPage, SkPanel, SkTable, SkTiles } from "@/components/admin/Skeleton";
import { DAYS } from "@/lib/assistant/usageReport";

/** While Assistant usage loads (its own, so it doesn't borrow the chat's): four tiles and the tables */
export default function Loading() {
  return (
    <SkPage
      className="as-usage"
      head={{
        title: "Assistant usage",
        subtitle: `Annapurna Assist over the last ${DAYS} days: questions, tokens, answer times, and what it would cost on Gemini's paid tier.`,
      }}
    >
      <SkTiles n={4} sub />
      <div className="ap-grid-2">
        <SkPanel title={170} side="link">
          <SkTable cols={5} rows={4} />
        </SkPanel>
        <SkPanel title={100} side="link">
          <SkTable cols={5} rows={3} />
        </SkPanel>
      </div>
      <SkPanel title={80} side="link">
        <SkTable cols={8} rows={5} />
      </SkPanel>
      <SkPanel title={140} side="link">
        <SkTable cols={9} rows={4} />
      </SkPanel>
    </SkPage>
  );
}
