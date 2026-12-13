import { stemWord } from "./owner-answers";
export type QuestionRow = {
  id: string;
  content: string;
  created_at: string;
};

/** Words of a question, one form per word ("wrapping" counts as "wrap"). */
export function questionTokens(text: string) {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, " ")
      .split(/\s+/)
      .filter((word) => word.length > 2)
      .map(stemWord),
  );
}

export function tokenSimilarity(a: string, b: string) {
  const left = questionTokens(a);
  const right = questionTokens(b);
  if (!left.size || !right.size) return a.trim() === b.trim() ? 1 : 0;
  let shared = 0;
  for (const word of left) if (right.has(word)) shared++;
  return shared / (left.size + right.size - shared);
}

/** Group missed questions that ask roughly the same thing. */
export function groupQuestions<T extends QuestionRow>(
  items: T[],
  threshold = 0.45,
) {
  const groups: {
    id: string;
    question: string;
    count: number;
    latest: string;
    items: T[];
  }[] = [];
  for (const item of items) {
    const match = groups.find(
      (group) => tokenSimilarity(group.question, item.content) >= threshold,
    );
    if (match) {
      match.items.push(item);
      match.count += 1;
      if (item.created_at > match.latest) match.latest = item.created_at;
    } else {
      groups.push({
        id: item.id,
        question: item.content,
        count: 1,
        latest: item.created_at,
        items: [item],
      });
    }
  }
  return groups.sort((a, b) => b.count - a.count || b.latest.localeCompare(a.latest));
}
