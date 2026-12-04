"use client";

/** One-click saved replies above the owner's reply box. */
export function SavedReplies({ replies, onPick }: { replies?: string[]; onPick: (text: string) => void }) {
  if (!replies?.length) return null;
  return (
    <div className="catalog-chips saved-replies" aria-label="Saved replies">
      {replies.map((r) => (
        <button key={r} type="button" onClick={() => onPick(r)} title={r}>
          {r.length > 48 ? `${r.slice(0, 46)}…` : r}
        </button>
      ))}
    </div>
  );
}
