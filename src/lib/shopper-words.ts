/**
 * Shopper words vs your words: words shoppers use in the chat that the shop's website never
 * uses ("jumper" on a site that only says "sweater", "nappies" on one that says "diapers"). If the
 * shop sells the thing under another name, adding the shopper's word to the product or page
 * helps the chatbot, the site's own search and Google find it.
 */
import { tokens } from "./answers";
import { questionLanguage } from "./search-terms";
import type { SourcePage } from "./types";

export type ShopperWord = { word: string; count: number };

/** Chat words that say nothing about what the shop sells or does. */
const CHAT_WORDS = new Set(
  tokens(
    "hi hello hey hiya thanks thank cheers yes yeah yep no nope ok okay sure great cool lol please sorry wondering wonder know want need like love get got buy order looking look find see help question questions just also still really very well good nice best one ones thing things stuff kind sort type way bit lot lots little more less other another same new old next last first today tomorrow week weekend month year time day days morning evening night now soon already maybe possible possibly able else ever every always never someone somebody anyone people person guys mate site website page chat bot answer reply hear said say tell asking ask asked send sent make made take took give go going come coming sell sells selling sold carry carrying offer offering provide stocking available anything something",
  ),
);

/** One stored form per word and the way shoppers wrote it ("jumpers" → jumper / "jumpers"). */
function words(text: string): Array<{ stem: string; word: string }> {
  const raw =
    text
      .toLowerCase()
      .normalize("NFD")
      .replace(/\p{M}+/gu, "")
      .match(/[a-z]+(?:'[a-z]+)?/g) || [];
  const out: Array<{ stem: string; word: string }> = [];
  for (const word of raw) {
    if (word.length < 3 || word.includes("'")) continue;
    const [stem] = tokens(word);
    if (stem && !CHAT_WORDS.has(stem)) out.push({ stem, word });
  }
  return out;
}

/**
 * Words shoppers used in at least `minChats` different chats that appear nowhere on the site,
 * most used first. Questions in other languages are left out: their words are never on an
 * English site and would crowd out the real finds.
 */
export function shopperWords(
  questions: Array<{ content: string; conversation_id?: string | null }>,
  pages: SourcePage[],
  catalogTitles: string[] = [],
  { minChats = 2, limit = 8 } = {},
): ShopperWord[] {
  const site = new Set<string>();
  for (const p of pages) for (const w of words(`${p.title} ${p.text}`)) site.add(w.stem);
  for (const t of catalogTitles) for (const w of words(t)) site.add(w.stem);
  if (!site.size) return [];

  const seen = new Map<string, { chats: Set<string>; forms: Map<string, number> }>();
  questions.forEach((q, i) => {
    const text = String(q.content || "").replace(/\s*\[photo:[^\]]*\]$/, "");
    if (!text.trim() || (questionLanguage(text) ?? "English") !== "English") return;
    const chat = q.conversation_id ? String(q.conversation_id) : `row-${i}`;
    for (const { stem, word } of words(text)) {
      if (site.has(stem)) continue;
      const entry = seen.get(stem) ?? { chats: new Set<string>(), forms: new Map<string, number>() };
      entry.chats.add(chat);
      entry.forms.set(word, (entry.forms.get(word) || 0) + 1);
      seen.set(stem, entry);
    }
  });
  return [...seen.values()]
    .filter((e) => e.chats.size >= minChats)
    .map((e) => ({
      word: [...e.forms.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0],
      count: e.chats.size,
    }))
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word))
    .slice(0, limit);
}
