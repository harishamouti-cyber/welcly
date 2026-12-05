/**
 * Questions in other languages, answered from English pages.
 *
 * 1. `questionLanguage` works out what language the visitor wrote in, from the words themselves
 *    (a German question from an English browser is still German), so the reply matches.
 * 2. `englishSearchTerms` turns common shop words in that language ("Versand", "devolución",
 *    "geöffnet", "lunes", "talla") into English search words, instantly and for free, so the
 *    right page is found even on a large English-only site. The answer itself is still written
 *    only from the shop's own pages.
 */

import { memoByString } from "./memo";

/** Lowercase, accents removed ("Rückgabe" → "ruckgabe", "envío" → "envio"). */
export function fold(text: string) {
  return text
    .toLowerCase()
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

const STOP: Record<string, string[]> = {
  English: ["the", "do", "does", "you", "your", "is", "are", "can", "what", "when", "where", "how", "have", "i", "to", "for", "my", "it", "in", "on", "of", "and", "much", "open", "ship"],
  Spanish: ["el", "la", "los", "las", "de", "que", "y", "en", "un", "una", "para", "con", "por", "es", "tienen", "hacen", "puedo", "cuanto", "cuando", "donde", "como", "hay", "su", "sus", "mi", "al", "del", "estan", "esta"],
  French: ["le", "la", "les", "de", "des", "du", "et", "en", "un", "une", "pour", "avec", "est", "vous", "avez", "pouvez", "je", "puis", "combien", "quand", "ou", "comment", "votre", "vos", "au", "aux", "ce", "est-ce", "quels", "quelle"],
  German: ["der", "die", "das", "und", "ist", "sie", "ihr", "habt", "haben", "wir", "ich", "kann", "konnen", "nach", "mit", "fur", "auf", "wie", "wann", "wo", "was", "ein", "eine", "einen", "am", "zum", "zur", "es", "nicht", "gibt"],
  Italian: ["il", "lo", "la", "gli", "le", "di", "che", "e", "un", "una", "per", "con", "sono", "avete", "posso", "quanto", "quando", "dove", "come", "spedite", "fate", "vostro", "vostra", "del", "della", "al", "alla", "nel", "si"],
  Portuguese: ["o", "a", "os", "as", "de", "do", "da", "que", "e", "um", "uma", "para", "com", "voces", "voce", "tem", "posso", "quanto", "quando", "onde", "como", "no", "na", "nao", "sao", "vcs", "pra"],
  Dutch: ["de", "het", "een", "en", "van", "is", "jullie", "u", "ik", "kan", "naar", "met", "voor", "hoe", "wanneer", "waar", "wat", "hebben", "heeft", "niet", "ook", "zijn"],
  Turkish: ["bir", "ve", "mi", "mu", "musunuz", "misiniz", "var", "yok", "ne", "nasil", "nerede", "zaman", "icin", "ile", "bu", "kac", "ne kadar", "yapiyor", "yapiyormusunuz"],
  Polish: ["czy", "jest", "sa", "i", "w", "na", "do", "z", "jak", "kiedy", "gdzie", "ile", "macie", "moge", "nie", "sie", "to", "dla"],
};

const SCRIPTS: Array<[RegExp, string]> = [
  [/[ऀ-ॿ]/, "Hindi"],
  [/[؀-ۿ]/, "Arabic"], // refined to Urdu below
  [/[぀-ヿ]/, "Japanese"],
  [/[一-鿿]/, "Chinese"],
  [/[가-힯]/, "Korean"],
  [/[Ѐ-ӿ]/, "Russian"],
  [/[Ͱ-Ͽ]/, "Greek"],
  [/[֐-׿]/, "Hebrew"],
  [/[฀-๿]/, "Thai"],
];

/**
 * The language the question is written in. "English" when it clearly is, a language name when it
 * clearly is another one, and null when the words do not say (then the browser's language decides).
 */
export const questionLanguage = memoByString(readQuestionLanguage);

function readQuestionLanguage(question: string): string | null {
  for (const [re, name] of SCRIPTS) {
    if (!re.test(question)) continue;
    if (name === "Arabic")
      return /[ٹڈڑںےۓہھگچپژک]/.test(question) || /(کیا|ہے|ہیں|آپ|میں|نہیں)/.test(question)
        ? "Urdu"
        : "Arabic";
    return name;
  }
  const raw = question.toLowerCase();
  const words = fold(question).match(/[a-z]+(?:-[a-z]+)?/g) || [];
  if (!words.length) return null;
  const scores = Object.entries(STOP).map(([lang, list]) => {
    const set = new Set(list);
    let n = words.filter((w) => set.has(w)).length;
    // Letters only some languages use are strong evidence.
    if (lang === "Spanish" && /[ñ¿¡]/.test(raw)) n += 2;
    if (lang === "German" && /[ßäöü]/.test(raw)) n += 2;
    if (lang === "French" && /[çèêëàâîôûœ]|\b(qu'|l'|d'|j')/.test(raw)) n += 2;
    if (lang === "Portuguese" && /[ãõç]/.test(raw)) n += 2;
    if (lang === "Turkish" && /[ğışç]/.test(raw)) n += 2;
    if (lang === "Polish" && /[ąęłńśźż]/.test(raw)) n += 2;
    // Shop words in the glossary below point at their language too.
    n += words.filter((w) => GLOSSARY_LANG.get(w) === lang).length;
    return { lang, n };
  });
  scores.sort((a, b) => b.n - a.n);
  const [top, second] = scores;
  if (!top.n || top.n === second.n) return null;
  return top.lang;
}

/** [English search words, words in other languages]. Accents are folded before matching. */
const TERMS: Array<[string, Record<string, string[]>]> = [
  ["shipping delivery ship deliver", {
    Spanish: ["envio", "envios", "enviar", "envian", "enviais", "entrega", "entregas", "mandan"],
    French: ["livraison", "livrez", "livrer", "livrees", "expedition", "expediez", "envoi", "envoyez"],
    German: ["versand", "versenden", "versendet", "liefern", "lieferung", "liefert", "zustellung", "verschicken"],
    Italian: ["spedizione", "spedizioni", "spedite", "spedire", "consegna", "consegnate"],
    Portuguese: ["envio", "enviam", "enviar", "entrega", "entregam", "frete"],
    Dutch: ["verzending", "verzenden", "bezorging", "bezorgen", "leveren", "levering"],
    Turkish: ["kargo", "gonderim", "gonderiyor", "teslimat"],
    Polish: ["wysylka", "dostawa", "wysylacie"],
  }],
  ["return returns refund exchange", {
    Spanish: ["devolucion", "devoluciones", "devolver", "reembolso", "cambio", "cambiar"],
    French: ["retour", "retours", "retourner", "rembourser", "remboursement", "echange", "echanger"],
    German: ["ruckgabe", "rucksendung", "zuruckgeben", "zurucksenden", "erstattung", "umtausch", "umtauschen"],
    Italian: ["reso", "resi", "rimborso", "restituire", "cambio"],
    Portuguese: ["devolucao", "devolver", "reembolso", "troca", "trocar"],
    Dutch: ["retour", "retourneren", "terugsturen", "terugbetaling", "ruilen"],
    Turkish: ["iade", "degisim"],
    Polish: ["zwrot", "zwroty", "wymiana"],
  }],
  ["open opening hours", {
    Spanish: ["abierto", "abiertos", "abren", "horario", "horarios", "abre"],
    French: ["ouvert", "ouverts", "ouvrez", "horaires", "horaire", "ouverture"],
    German: ["geoffnet", "offnungszeiten", "offen", "offnet", "offnen"],
    Italian: ["aperto", "aperti", "orari", "orario", "apertura"],
    Portuguese: ["aberto", "abertos", "horario", "horarios", "abrem"],
    Dutch: ["open", "geopend", "openingstijden", "openingsuren"],
    Turkish: ["acik", "saat", "saatleri", "calisma"],
    Polish: ["otwarte", "godziny", "otwarcia"],
  }],
  ["closed", {
    Spanish: ["cerrado", "cerrados", "cierran"], French: ["ferme", "fermes", "fermez"], German: ["geschlossen"],
    Italian: ["chiuso", "chiusi"], Portuguese: ["fechado", "fechados"], Dutch: ["gesloten"], Turkish: ["kapali"], Polish: ["zamkniete"],
  }],
  ["monday", { Spanish: ["lunes"], French: ["lundi"], German: ["montag"], Italian: ["lunedi"], Portuguese: ["segunda"], Dutch: ["maandag"], Turkish: ["pazartesi"], Polish: ["poniedzialek"] }],
  ["tuesday", { Spanish: ["martes"], French: ["mardi"], German: ["dienstag"], Italian: ["martedi"], Portuguese: ["terca"], Dutch: ["dinsdag"], Turkish: ["sali"], Polish: ["wtorek"] }],
  ["wednesday", { Spanish: ["miercoles"], French: ["mercredi"], German: ["mittwoch"], Italian: ["mercoledi"], Portuguese: ["quarta"], Dutch: ["woensdag"], Turkish: ["carsamba"], Polish: ["sroda"] }],
  ["thursday", { Spanish: ["jueves"], French: ["jeudi"], German: ["donnerstag"], Italian: ["giovedi"], Portuguese: ["quinta"], Dutch: ["donderdag"], Turkish: ["persembe"], Polish: ["czwartek"] }],
  ["friday", { Spanish: ["viernes"], French: ["vendredi"], German: ["freitag"], Italian: ["venerdi"], Portuguese: ["sexta"], Dutch: ["vrijdag"], Turkish: ["cuma"], Polish: ["piatek"] }],
  ["saturday", { Spanish: ["sabado"], French: ["samedi"], German: ["samstag"], Italian: ["sabato"], Portuguese: ["sabado"], Dutch: ["zaterdag"], Turkish: ["cumartesi"], Polish: ["sobota"] }],
  ["sunday", { Spanish: ["domingo"], French: ["dimanche"], German: ["sonntag"], Italian: ["domenica"], Portuguese: ["domingo"], Dutch: ["zondag"], Turkish: ["pazar"], Polish: ["niedziela"] }],
  ["price cost", {
    Spanish: ["precio", "precios", "cuesta", "cuestan", "coste", "costo", "cuanto"],
    French: ["prix", "coute", "coutent", "cout", "combien", "tarif", "tarifs"],
    German: ["preis", "preise", "kosten", "kostet", "teuer"],
    Italian: ["prezzo", "prezzi", "costa", "costano", "costo", "quanto"],
    Portuguese: ["preco", "precos", "custa", "custam", "custo", "quanto"],
    Dutch: ["prijs", "prijzen", "kost", "kosten"],
    Turkish: ["fiyat", "fiyati", "ucret", "ucreti"],
    Polish: ["cena", "ceny", "koszt", "kosztuje"],
  }],
  ["size sizes sizing fit", {
    Spanish: ["talla", "tallas", "tamano"], French: ["taille", "tailles", "pointure"], German: ["grosse", "grossen", "passform"],
    Italian: ["taglia", "taglie", "misura"], Portuguese: ["tamanho", "tamanhos"], Dutch: ["maat", "maten"], Turkish: ["beden"], Polish: ["rozmiar", "rozmiary"],
  }],
  ["in stock available", {
    Spanish: ["disponible", "disponibles", "stock", "existencias", "quedan"], French: ["disponible", "disponibles", "stock"],
    German: ["verfugbar", "lager", "vorratig", "lieferbar"], Italian: ["disponibile", "disponibili", "magazzino"],
    Portuguese: ["disponivel", "estoque", "stock"], Dutch: ["beschikbaar", "voorraad"], Turkish: ["stok", "stokta", "mevcut"], Polish: ["dostepny", "dostepne"],
  }],
  ["payment pay card", {
    Spanish: ["pago", "pagos", "pagar", "tarjeta"], French: ["paiement", "payer", "carte"], German: ["zahlung", "bezahlen", "zahlen", "karte"],
    Italian: ["pagamento", "pagare", "carta"], Portuguese: ["pagamento", "pagar", "cartao"], Dutch: ["betaling", "betalen", "kaart"],
    Turkish: ["odeme", "kart"], Polish: ["platnosc", "zaplacic", "karta"],
  }],
  ["contact phone email", {
    Spanish: ["contacto", "contactar", "telefono", "correo"], French: ["contacter", "telephone", "courriel"], German: ["kontakt", "kontaktieren", "telefon", "anrufen"],
    Italian: ["contatto", "contattare", "telefono"], Portuguese: ["contato", "contatar", "telefone"], Dutch: ["contact", "telefoon", "bellen"],
    Turkish: ["iletisim", "telefon"], Polish: ["kontakt", "telefon"],
  }],
  ["address location where find", {
    Spanish: ["donde", "direccion", "ubicacion", "ubicados"], French: ["ou", "adresse", "situe", "trouver"], German: ["wo", "adresse", "standort", "finden"],
    Italian: ["dove", "indirizzo", "trovate"], Portuguese: ["onde", "endereco", "localizacao"], Dutch: ["waar", "adres", "locatie"],
    Turkish: ["nerede", "adres", "adresiniz"], Polish: ["gdzie", "adres"],
  }],
  ["free", { Spanish: ["gratis", "gratuito", "gratuita"], French: ["gratuit", "gratuite", "offert", "offerte"], German: ["kostenlos", "gratis", "versandkostenfrei"], Italian: ["gratis", "gratuito", "gratuita"], Portuguese: ["gratis", "gratuito", "gratuita"], Dutch: ["gratis"], Turkish: ["ucretsiz", "bedava"], Polish: ["darmowa", "darmowy", "bezplatna"] }],
  ["discount code coupon", { Spanish: ["descuento", "codigo", "cupon", "oferta"], French: ["reduction", "remise", "promo", "code"], German: ["rabatt", "gutschein", "rabattcode"], Italian: ["sconto", "codice", "coupon"], Portuguese: ["desconto", "cupom", "codigo"], Dutch: ["korting", "kortingscode"], Turkish: ["indirim", "kupon"], Polish: ["rabat", "kod", "znizka"] }],
  ["gift", { Spanish: ["regalo"], French: ["cadeau"], German: ["geschenk", "geschenkkarte"], Italian: ["regalo"], Portuguese: ["presente"], Dutch: ["cadeau"], Turkish: ["hediye"], Polish: ["prezent"] }],
  ["dog dogs pets", { Spanish: ["perro", "perros", "mascota", "mascotas"], French: ["chien", "chiens", "animaux"], German: ["hund", "hunde", "haustiere"], Italian: ["cane", "cani", "animali"], Portuguese: ["cachorro", "cao", "caes", "animais"], Dutch: ["hond", "honden", "huisdieren"], Turkish: ["kopek", "kopekler"], Polish: ["pies", "psy"] }],
  ["how long days time", { Spanish: ["tiempo", "tarda", "tardan", "dias"], French: ["temps", "delai", "jours"], German: ["lange", "dauert", "tage", "lieferzeit"], Italian: ["tempo", "tempi", "giorni"], Portuguese: ["tempo", "demora", "dias", "prazo"], Dutch: ["lang", "duurt", "dagen"], Turkish: ["sure", "gun"], Polish: ["dlugo", "dni"] }],
  ["order tracking", { Spanish: ["pedido", "pedidos", "seguimiento"], French: ["commande", "suivi"], German: ["bestellung", "sendungsverfolgung"], Italian: ["ordine", "tracciamento"], Portuguese: ["pedido", "encomenda", "rastreio"], Dutch: ["bestelling", "volgen"], Turkish: ["siparis", "takip"], Polish: ["zamowienie", "sledzenie"] }],
  ["canada", { Spanish: ["canada"], German: ["kanada"], Turkish: ["kanada"], Polish: ["kanady", "kanada"], Dutch: ["canada"] }],
  ["germany", { Spanish: ["alemania"], French: ["allemagne"], German: ["deutschland"], Italian: ["germania"], Portuguese: ["alemanha"], Dutch: ["duitsland"], Turkish: ["almanya"], Polish: ["niemiec", "niemcy"] }],
  ["united states usa us", { Spanish: ["unidos", "eeuu"], French: ["etats-unis", "unis"], German: ["usa", "vereinigte"], Italian: ["uniti"], Portuguese: ["unidos", "eua"], Dutch: ["verenigde"], Turkish: ["abd", "amerika"], Polish: ["usa"] }],
  ["united kingdom uk", { Spanish: ["reino"], French: ["royaume-uni", "royaume"], German: ["grossbritannien", "england"], Italian: ["regno"], Portuguese: ["reino"], Dutch: ["engeland"], Turkish: ["ingiltere"], Polish: ["wielka", "brytania"] }],
  ["france", { Spanish: ["francia"], German: ["frankreich"], Italian: ["francia"], Portuguese: ["franca"], Dutch: ["frankrijk"], Turkish: ["fransa"], Polish: ["francji", "francja"] }],
  ["spain", { Spanish: ["espana"], French: ["espagne"], German: ["spanien"], Italian: ["spagna"], Portuguese: ["espanha"], Dutch: ["spanje"], Turkish: ["ispanya"], Polish: ["hiszpanii", "hiszpania"] }],
  ["europe", { Spanish: ["europa"], French: ["europe"], German: ["europa"], Italian: ["europa"], Portuguese: ["europa"], Dutch: ["europa"], Turkish: ["avrupa"], Polish: ["europy", "europa"] }],
  ["australia", { French: ["australie"], German: ["australien"], Dutch: ["australie"], Turkish: ["avustralya"], Polish: ["australii"] }],
];

/** Shop words in scripts without spaces-and-accents matching: found anywhere in the question. */
const SCRIPT_TERMS: Array<[string, string[]]> = [
  ["shipping delivery ship", ["شپنگ", "ڈیلیوری", "بھیج", "شحن", "تشحن", "توصيل", "शिपिंग", "डिलीवरी", "भेज", "配送", "发货", "送料", "доставк", "배송"]],
  ["return refund", ["واپسی", "ریفنڈ", "إرجاع", "استرجاع", "استرداد", "वापसी", "रिफंड", "退货", "返品", "возврат", "반품"]],
  ["price cost", ["قیمت", "سعر", "أسعار", "كم", "कीमत", "दाम", "价格", "多少钱", "値段", "価格", "цена", "стоимость", "가격"]],
  ["size", ["سائز", "مقاس", "साइज़", "साइज", "尺码", "サイズ", "размер", "사이즈"]],
  ["open opening hours", ["اوقات", "کھل", "ساعات", "مفتوح", "समय", "खुल", "营业", "営業", "часы", "работ", "영업"]],
  ["canada", ["کینیڈا", "كندا", "कनाडा", "加拿大", "カナダ", "канад", "캐나다"]],
  ["contact phone", ["رابطہ", "فون", "اتصال", "هاتف", "संपर्क", "फ़ोन", "联系", "電話", "контакт", "телефон", "연락"]],
  ["address location", ["پتہ", "کہاں", "عنوان", "أين", "पता", "कहाँ", "地址", "住所", "адрес", "где", "주소"]],
  ["payment pay", ["ادائیگی", "دفع", "भुगतान", "付款", "支払", "оплат", "결제"]],
  ["free", ["مفت", "مجان", "मुफ़्त", "मुफ्त", "免费", "無料", "бесплатн", "무료"]],
  ["stock available", ["دستیاب", "متوفر", "उपलब्ध", "有货", "在庫", "наличи", "재고"]],
];

const GLOSSARY = new Map<string, string>();
const GLOSSARY_LANG = new Map<string, string>();
for (const [english, byLang] of TERMS) {
  for (const [lang, words] of Object.entries(byLang)) {
    for (const w of words) {
      GLOSSARY.set(w, english);
      // A word shared by several languages ("gratis", "envio") says nothing about which one.
      GLOSSARY_LANG.set(w, GLOSSARY_LANG.has(w) && GLOSSARY_LANG.get(w) !== lang ? "" : lang);
    }
  }
}

/** English search words for a question in another language; empty when nothing is recognised. */
export const englishSearchTerms = memoByString(readEnglishSearchTerms);

function readEnglishSearchTerms(question: string): string {
  const out = new Set<string>();
  for (const w of fold(question).match(/[a-z]+(?:-[a-z]+)?/g) || []) {
    // Plurals and other endings: "devolucoes" → "devolucao", "envios" → "envio".
    const hit =
      GLOSSARY.get(w) ||
      GLOSSARY.get(w.replace(/oes$/, "ao")) ||
      GLOSSARY.get(w.replace(/es$/, "")) ||
      GLOSSARY.get(w.replace(/s$/, "")) ||
      GLOSSARY.get(w.replace(/(en|n)$/, ""));
    if (hit) for (const e of hit.split(" ")) out.add(e);
  }
  for (const [english, needles] of SCRIPT_TERMS) {
    if (needles.some((n) => question.includes(n))) for (const e of english.split(" ")) out.add(e);
  }
  return [...out].join(" ");
}
