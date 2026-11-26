/** Small, testable steps applied to every answer after it is made. */

/**
 * A link that opens the source page scrolled to the quoted sentence (a URL text fragment).
 * Browsers that don't support it simply open the page.
 */
export function withTextFragment(url: string, quote: string) {
  if (!/^(https?:\/\/|\/(?!\/))/i.test(url) || url.includes("#")) return url;
  const words = quote
    .replace(/^Product:\s*/i, "")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean)
    .slice(0, 8);
  if (words.length < 3) return url;
  // "-", "," and "&" have meaning inside a text directive, so they are percent-encoded too.
  const text = encodeURIComponent(words.join(" ")).replace(/-/g, "%2D").replace(/,/g, "%2C");
  return `${url}#:~:text=${text}`;
}

export type VisitorLanguage = "Urdu" | "Arabic" | "Hindi";

const STRINGS: Record<VisitorLanguage, { decline: string; prefix: string; unsure: string }> = {
  Urdu: {
    decline: "یہ بات ہماری ویب سائٹ پر نہیں لکھی۔ اپنا ای میل چھوڑ دیں، دکان آپ کو جواب دے گی۔",
    prefix: "ہماری ویب سائٹ پر یہ لکھا ہے (انگریزی میں):",
    unsure: "اگر اس سے جواب نہیں ملا تو اپنا ای میل چھوڑ دیں۔",
  },
  Arabic: {
    decline: "هذه المعلومة غير موجودة على موقعنا. اترك بريدك الإلكتروني وسيرد عليك المتجر.",
    prefix: "هذا ما يقوله موقعنا (بالإنجليزية):",
    unsure: "إذا لم يجب هذا عن سؤالك، اترك بريدك الإلكتروني.",
  },
  Hindi: {
    decline: "यह जानकारी हमारी वेबसाइट पर नहीं है। अपना ईमेल छोड़ दें, दुकान आपको जवाब देगी।",
    prefix: "हमारी वेबसाइट पर यह लिखा है (अंग्रेज़ी में):",
    unsure: "अगर इससे जवाब नहीं मिला, तो अपना ईमेल छोड़ दें।",
  },
};

export function visitorLanguage(text: string): VisitorLanguage | null {
  if (/[ऀ-ॿ]/.test(text)) return "Hindi";
  if (/[؀-ۿ]/.test(text))
    return /[ٹڈڑںےۓہھگچپژک]/.test(text) || /(کیا|ہے|ہیں|آپ|میں|نہیں)/.test(text) ? "Urdu" : "Arabic";
  return null;
}

/** Mostly Latin letters: an English answer taken straight from the page text. */
export function looksEnglish(text: string) {
  const letters = text.match(/\p{L}/gu) || [];
  if (!letters.length) return true;
  return letters.filter((c) => /[A-Za-z]/.test(c)).length / letters.length > 0.7;
}

/**
 * Without the model, answers are the page's own English text. For a visitor writing in Urdu,
 * Arabic or Hindi, say so in their language, and decline in their language.
 */
export function localizeFallback(
  answer: { content: string; unknown?: boolean },
  lang: VisitorLanguage | null,
  unsure = false,
) {
  if (!lang || !looksEnglish(answer.content)) return answer.content;
  const s = STRINGS[lang];
  if (answer.unknown) return s.decline;
  return `${s.prefix}\n${answer.content}${unsure ? `\n\n${s.unsure}` : ""}`;
}

export function unsureNote(lang: VisitorLanguage | null) {
  return lang ? STRINGS[lang].unsure : "If that doesn’t answer it, leave your email and the shop will reply.";
}

/**
 * Re-rank passages by what the question asks for: a price question prefers passages with
 * prices, a "when" question prefers times and days, a "where" question prefers an address.
 */
export function rerankByIntent<T extends { content: string; score: number }>(question: string, items: T[]): T[] {
  const q = question.toLowerCase();
  const wants = {
    price: /\b(how much|price|cost|fee|cheap|expensive)\b|[£$€]/.test(q),
    time: /\b(when|what time|hours?|open|close|today|tomorrow|weekend|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/.test(q),
    place: /\b(where|address|located|location|directions|find you)\b/.test(q),
  };
  if (!wants.price && !wants.time && !wants.place) return items;
  const boost = (text: string) =>
    (wants.price && /[£$€]\s?\d|\d+(\.\d+)?\s?(usd|gbp|eur|pkr|rs)\b/i.test(text) ? 0.1 : 0) +
    (wants.time && /\b\d{1,2}(:\d{2})?\s?(am|pm)\b|\b\d{1,2}:\d{2}\b|\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i.test(text) ? 0.1 : 0) +
    (wants.place && /\b\d+\s+[A-Z][a-z]+\s+(road|street|st|avenue|ave|lane|way|square)\b/i.test(text) ? 0.1 : 0);
  return items
    .map((item, i) => ({ item, i, s: item.score + boost(item.content) }))
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((x) => x.item);
}
