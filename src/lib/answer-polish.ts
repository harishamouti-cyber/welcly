import { questionLanguage } from "./search-terms";
/** Small, testable steps applied to every answer after it is made. */

/** Removes all emojis, flags, and pictographic symbols from a reply. */
export function stripEmojis(text: string): string {
  return text
    .replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\uFE0E\uFE0F\u200D]/gu, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/ +([.,!?;:])/g, "$1")
    .trim();
}

let smallTalkTurn = 0;
function pickVariant(options: string[]): string {
  const chosen = options[smallTalkTurn % options.length];
  smallTalkTurn = (smallTalkTurn + 1) % 10000;
  return chosen;
}

/**
 * Handles pure small talk warmly and naturally while steering back to the shop.
 * Returns null if the message contains an actual shop question or request.
 */
export function smallTalkReply(
  question: string,
  shopName: string,
  botName: string,
): string | null {
  const cleaned = question
    .trim()
    .toLowerCase()
    .replace(/[!.,?¡¿]+$/g, "")
    .replace(/\s+/g, " ");
  if (!cleaned || cleaned.length > 64) return null;

  // Spanish / French / Urdu greetings
  if (/^(hola|buenos d[ií]as|buenas tardes|buenas noches)(\s+\w{1,12})?$/i.test(cleaned)) {
    return pickVariant([
      `Hola, bienvenido a ${shopName}. En que puedo ayudarte hoy?`,
      `Hola, gracias por visitar ${shopName}. Buscas algun producto o tienes alguna pregunta sobre envios o devoluciones?`,
    ]);
  }
  if (/^(bonjour|salut|bonsoir|coucou)(\s+\w{1,12})?$/i.test(cleaned)) {
    return pickVariant([
      `Bonjour et bienvenue chez ${shopName}. Comment puis-je vous aider aujourd'hui?`,
      `Bonjour, merci de visiter ${shopName}. Cherchez-vous un article en particulier ou avez-vous une question sur la livraison ou les retours?`,
    ]);
  }
  if (/^(salam|salaam|assalam ?o ?alaikum|as-salamu alaykum)$/i.test(cleaned)) {
    return pickVariant([
      `Wa alaikum assalam, welcome to ${shopName}. How can I help you today?`,
      `Salam, welcome to ${shopName}. Are you looking for anything in particular, or do you have a question about products or shipping?`,
    ]);
  }

  // English greetings (must be pure greeting, not "hi do you ship to Canada")
  if (
    /^(hi|hello|hey|hiya|yo|howdy|good morning|good afternoon|good evening)( there| mae| everyone| team)?$/i.test(
      cleaned,
    )
  ) {
    return pickVariant([
      `Hi there, welcome to ${shopName}. What can I help you find today?`,
      `Hello, and welcome to ${shopName}. Looking for anything in particular, or do you have a question about shipping or returns?`,
      `Hey, thanks for stopping by ${shopName}. I can help with products, sizing, shipping, or store policies — what are you looking for?`,
    ]);
  }

  // "How are you?"
  if (
    /^(how are you( doing| today)?|how'?s it going|how are things|how do you do|how r u|what'?s up|sup)( today)?$/i.test(
      cleaned,
    )
  ) {
    return pickVariant([
      `I'm doing well, thanks for asking. Are you looking for anything in particular today? I can help with products, sizes, shipping or returns.`,
      `Doing great, thank you. What brings you to ${shopName} today? Happy to help with products or any store questions.`,
      `All good on my end, thanks for asking. Is there anything I can help you find at ${shopName} today?`,
    ]);
  }

  // "Thanks!"
  if (
    /^(thanks( a lot| so much| very much)?|thank you( so much| very much)?|thx|ty|cheers|appreciate it|much appreciated)$/i.test(
      cleaned,
    )
  ) {
    return pickVariant([
      `You're welcome. Is there anything else I can help you find?`,
      `Happy to help. Let me know if any other questions come up.`,
      `Anytime. Just ask if there is anything else you need from ${shopName}.`,
    ]);
  }
  if (/^(gracias|muchas gracias)$/i.test(cleaned)) {
    return `De nada. Hay algo mas en lo que pueda ayudarte en ${shopName}?`;
  }
  if (/^(merci|merci beaucoup)$/i.test(cleaned)) {
    return `Avec plaisir. Puis-je vous aider avec autre chose chez ${shopName}?`;
  }

  // Goodbyes
  if (/^(bye|goodbye|see you|see ya|take care|have a (good|great|nice) day)$/i.test(cleaned)) {
    return pickVariant([
      `Thanks for visiting ${shopName}. Come back anytime if you have more questions.`,
      `Have a great day, and feel free to stop back by ${shopName} whenever you need a hand.`,
    ]);
  }

  // "Are you a bot / AI / real person?"
  if (
    /^(are you (a )?(bot|robot|ai|an ai|chatbot|human|real person|real)|who are you|what are you|am i talking to (a )?(bot|ai|human))$/i.test(
      cleaned,
    )
  ) {
    return pickVariant([
      `I'm ${botName}, ${shopName}'s AI assistant. I answer using the shop's own pages, and if you ever want a real person, I can pass your message to the team.`,
      `Yes, I'm ${shopName}'s AI assistant, ${botName}. Everything I share comes straight from the store's website, and I can hand your question over to the team anytime.`,
      `I'm an AI assistant for ${shopName} (${botName}). I can help with products, shipping, and returns right away, or connect you with the team if you'd prefer.`,
    ]);
  }

  return null;
}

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

export type VisitorLanguage =
  | "Urdu"
  | "Arabic"
  | "Hindi"
  | "Spanish"
  | "French"
  | "German"
  | "Portuguese"
  | "Italian"
  | "Turkish"
  | "Dutch";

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
  Spanish: {
    decline: "Esa información no está en nuestra web. Déjanos tu correo y la tienda te responderá.",
    prefix: "Esto es lo que dice nuestra web (en inglés):",
    unsure: "Si esto no responde a tu pregunta, déjanos tu correo.",
  },
  French: {
    decline: "Cette information ne figure pas sur notre site. Laissez votre e-mail et la boutique vous répondra.",
    prefix: "Voici ce qu’indique notre site (en anglais) :",
    unsure: "Si cela ne répond pas à votre question, laissez votre e-mail.",
  },
  German: {
    decline: "Diese Information steht nicht auf unserer Website. Hinterlassen Sie Ihre E-Mail-Adresse, dann antwortet Ihnen der Shop.",
    prefix: "Das steht auf unserer Website (auf Englisch):",
    unsure: "Falls das Ihre Frage nicht beantwortet, hinterlassen Sie Ihre E-Mail-Adresse.",
  },
  Portuguese: {
    decline: "Essa informação não está no nosso site. Deixe seu e-mail e a loja vai responder.",
    prefix: "Isto é o que diz o nosso site (em inglês):",
    unsure: "Se isso não responder à sua pergunta, deixe seu e-mail.",
  },
  Italian: {
    decline: "Questa informazione non è sul nostro sito. Lascia la tua email e il negozio ti risponderà.",
    prefix: "Ecco cosa dice il nostro sito (in inglese):",
    unsure: "Se questo non risponde alla tua domanda, lascia la tua email.",
  },
  Turkish: {
    decline: "Bu bilgi web sitemizde yok. E-posta adresinizi bırakın, mağaza size yanıt versin.",
    prefix: "Web sitemizde şöyle yazıyor (İngilizce):",
    unsure: "Bu sorunuzu yanıtlamadıysa e-posta adresinizi bırakın.",
  },
  Dutch: {
    decline: "Die informatie staat niet op onze website. Laat je e-mailadres achter, dan antwoordt de winkel je.",
    prefix: "Dit staat op onze website (in het Engels):",
    unsure: "Beantwoordt dit je vraag niet? Laat dan je e-mailadres achter.",
  },
};

export function visitorLanguage(text: string): VisitorLanguage | null {
  const lang = questionLanguage(text);
  return lang && lang in STRINGS ? (lang as VisitorLanguage) : null;
}

const LATIN: ReadonlySet<VisitorLanguage> = new Set(["Spanish", "French", "German", "Portuguese", "Italian", "Turkish", "Dutch"]);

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
  if (!lang) return answer.content;
  // Only English page text gets the note; a reply already in the visitor's language is left alone.
  const english = LATIN.has(lang)
    ? answer.unknown || questionLanguage(answer.content) === "English"
    : looksEnglish(answer.content);
  if (!english) return answer.content;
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
