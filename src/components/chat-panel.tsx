"use client";
import { FixAnswer } from "./fix-answer";
import { ArrowUpRight, SealCheck, X } from "@phosphor-icons/react";
import { useEffect, useId, useRef, useState } from "react";
import type {
  Answer,
  CatalogItem,
  Citation,
  OpenSlot,
  PublicShop,
} from "@/lib/types";
import { Mark, Arrow } from "./brand";
import { CatalogCards } from "./catalog-cards";
import { contrastInk } from "@/lib/contrast";
type Message = {
  role: "user" | "assistant";
  content: string;
  sources?: Citation[];
  unknown?: boolean;
  cards?: CatalogItem[];
  chips?: string[];
  prompt?: "email" | "visit" | "handoff" | "booking" | "order" | "return";
  slots?: OpenSlot[];
  ask_contact?: boolean;
  restock?: { url: string; title: string; option?: string };
  related?: CatalogItem[];
  assistant_message_id?: string;
  conversation_id?: string;
  /** A reply typed by the shop team in Studio, delivered live. */
  from_owner?: boolean;
  /** The id of that reply, so it is shown once. */
  owner_message_id?: string;
  /** The team is in this chat; the chatbot passed the message on. */
  live?: boolean;
  /** The visitor's own photo, shown in their bubble (never saved). */
  photo?: string;
  /** "Welcome back" greeting from this device's memory (with a Forget me link). */
  welcome_back?: boolean;
  /** Deterministic free-shipping Cart Rescue upsell card. */
  cart_rescue?: boolean;
};

/** Returning visitors: kept only in this browser, only after the visitor said yes. */
const MEMORY_MIN_MS = 30 * 60 * 1000;
const MEMORY_MAX_MS = 30 * 24 * 3600 * 1000;
type Remembered = { items: CatalogItem[]; at: number };
const memoryKeys = (slug: string) => ({ choice: `welcly-remember-${slug}`, data: `welcly-memory-${slug}` });
function readStore(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function writeStore(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* storage blocked: nothing is remembered */
  }
}

/** A photo the visitor attached: read on the server while they type. */
type Attached = {
  dataUrl: string;
  state: "reading" | "ready" | "error";
  id?: string;
  error?: string;
  done: Promise<string | null>;
};

/** Shrinks a photo in the browser to at most 768 px, as JPEG, so it uploads and reads fast. */
async function shrinkPhoto(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("That file is not a photo we can read."));
      el.src = url;
    });
    for (const [max, quality] of [[768, 0.8], [640, 0.7], [512, 0.6]] as const) {
      const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL("image/jpeg", quality);
      if (data.length <= 390_000) return data;
    }
    throw new Error("That photo is too large. Try another one.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Still on the page the suggestions were made for (the shop may change page without reloading). */
function samePage(current: string | undefined, madeFor: string) {
  if (!current) return true;
  try {
    const a = new URL(current), b = new URL(madeFor);
    return a.origin === b.origin && a.pathname.replace(/\/+$/, "") === b.pathname.replace(/\/+$/, "");
  } catch {
    return false;
  }
}

/** The seasonal question first, then the rest, without repeating it; four at most. */
function withSeasonal(list: string[], seasonal?: string) {
  if (!seasonal) return list;
  return [seasonal, ...list.filter((q) => q !== seasonal)].slice(0, 4);
}

/** How long the chat keeps checking for a reply from the shop team after a handoff. */
const TEAM_WAIT_MS = 30 * 60 * 1000;
export function ChatPanel({
  shop,
  example = false,
  initialAnswer,
  initialQuestion = "Do you ship to Canada?",
  prompts,
  pagePrompts,
  seasonalPrompt,
  autoAsk,
  onSources,
  ownerSlug,
}: {
  shop: PublicShop;
  example?: boolean;
  initialAnswer?: Answer;
  initialQuestion?: string;
  prompts?: string[];
  /** Questions about the product page the chat was opened on; shown first while still on it. */
  pagePrompts?: { url: string; questions: string[] };
  /** A question the shop's own site answers that matters right now (its Christmas last order date). */
  seasonalPrompt?: string;
  autoAsk?: string;
  onSources?: (sources: Citation[]) => void;
  /** Set only in the owner's Studio preview: each answer gets "Fix this answer". */
  ownerSlug?: string;
}) {
  const initial: Message[] = initialAnswer
    ? [
        { role: "assistant", content: shop.greeting },
        { role: "user", content: initialQuestion },
        { role: "assistant", ...initialAnswer },
      ]
    : [{ role: "assistant", content: shop.greeting }];
  const [logoFailed, setLogoFailed] = useState(false);
  const [messages, setMessages] = useState<Message[]>(initial),
    [question, setQuestion] = useState(""),
    [busy, setBusy] = useState(false),
    [streaming, setStreaming] = useState(false),
    [error, setError] = useState(""),
    [leadMode, setLeadMode] = useState<
      null | "email" | "visit" | "handoff" | "booking" | "return"
    >(null),
    [slotId, setSlotId] = useState<string | null>(null),
    [leadSent, setLeadSent] = useState(false),
    [leadBusy, setLeadBusy] = useState(false),
    [conversationId, setConversationId] = useState<string | null>(null),
    // When the visitor handed over to a person: the chat checks for the team's reply until then + 30 min.
    [teamWaitFrom, setTeamWaitFrom] = useState<number | null>(null),
    [attached, setAttached] = useState<Attached | null>(null),
    // Ask once per visit whether to remember what they looked at (returning visitors).
    [rememberAsk, setRememberAsk] = useState(false),
    [pageUrl, setPageUrl] = useState<string | undefined>(undefined),
    [liveCart, setLiveCart] = useState<{
      total: number;
      currency?: string | null;
      items?: string[];
    } | null>(null),
    [orderOpen, setOrderOpen] = useState(false),
    [orderBusy, setOrderBusy] = useState(false),
    [feedbackGiven, setFeedbackGiven] = useState<Record<string, "up" | "down">>(
      {},
    );
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onMsg = (ev: MessageEvent) => {
      if (!ev.data || typeof ev.data !== "object") return;
      if (ev.data.welclyPageUrl) {
        setPageUrl(String(ev.data.welclyPageUrl));
      }
      if (
        ev.data.welclyCart &&
        typeof ev.data.welclyCart === "object" &&
        typeof ev.data.welclyCart.total === "number" &&
        Number.isFinite(ev.data.welclyCart.total)
      ) {
        setLiveCart({
          total: ev.data.welclyCart.total,
          currency:
            typeof ev.data.welclyCart.currency === "string"
              ? ev.data.welclyCart.currency
              : null,
          items: Array.isArray(ev.data.welclyCart.items)
            ? ev.data.welclyCart.items.slice(0, 50).map((x: unknown) => String(x).slice(0, 160))
            : [],
        });
      }
    };
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape" && window.parent && window.parent !== window) {
        window.parent.postMessage({ welclyClose: true }, "*");
      }
    };
    window.addEventListener("message", onMsg);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("message", onMsg);
      window.removeEventListener("keydown", onKey);
    };
  }, []);
  const storageKey = `welcly-chat-${shop.slug}`;
  const rescueKeyRef = useRef<string | null>(null);
  // Deterministic Free-Shipping Cart Rescue: checks live cart against crawled shipping threshold.
  useEffect(() => {
    if (example || !liveCart || liveCart.total <= 0) return;
    const key = `${liveCart.total}|${liveCart.currency || ""}|${(liveCart.items || []).join(",")}`;
    if (rescueKeyRef.current === key) return;
    rescueKeyRef.current = key;
    let cancelled = false;
    void fetch(`/api/shops/${shop.slug}/cart-rescue`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(liveCart),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          data: {
            upsell?: {
              message: string;
              items: CatalogItem[];
              source: Citation;
            } | null;
          } | null,
        ) => {
          if (cancelled || !data) return;
          const upsell = data.upsell;
          setMessages((prev) => {
            const withoutOld = prev.filter((m) => !m.cart_rescue);
            if (!upsell || !upsell.items?.length) return withoutOld;
            return [
              ...withoutOld,
              {
                role: "assistant",
                content: upsell.message,
                cards: upsell.items,
                sources: [upsell.source],
                cart_rescue: true,
              },
            ];
          });
        },
      )
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [example, liveCart, shop.slug]);
  // Wake the chat server as soon as the panel is on screen, so the first question is not slowed
  // by a cold start. Uses no message and saves nothing.
  useEffect(() => {
    void fetch(`/api/shops/${shop.slug}/chat`, { method: "GET", cache: "no-store" }).catch(
      () => {},
    );
  }, [shop.slug]);
  useEffect(() => {
    if (typeof window === "undefined" || example || initialAnswer || autoAsk)
      return;
    try {
      const raw = sessionStorage.getItem(storageKey);
      if (!raw) return;
      const saved = JSON.parse(raw) as {
        messages?: Message[];
        conversationId?: string | null;
        savedAt?: number;
        teamWaitFrom?: number | null;
      };
      if (
        saved.savedAt &&
        Date.now() - saved.savedAt < 12 * 60 * 60 * 1000 &&
        Array.isArray(saved.messages) &&
        saved.messages.length > 1
      ) {
        queueMicrotask(() => {
          setMessages(saved.messages!);
          if (saved.conversationId) setConversationId(saved.conversationId);
          if (saved.teamWaitFrom && Date.now() - saved.teamWaitFrom < TEAM_WAIT_MS)
            setTeamWaitFrom(saved.teamWaitFrom);
        });
      }
    } catch {
      /* sessionStorage unavailable */
    }
  }, [storageKey, example, initialAnswer, autoAsk]);
  useEffect(() => {
    if (typeof window === "undefined" || example || messages.length <= 1)
      return;
    try {
      sessionStorage.setItem(
        storageKey,
        JSON.stringify({
          // Photos stay out of storage: they are large and private.
          messages: messages.slice(-24).map((m) => (m.photo ? { ...m, photo: undefined } : m)),
          conversationId,
          savedAt: Date.now(),
          teamWaitFrom,
        }),
      );
    } catch {
      /* storage quota or private mode */
    }
  }, [storageKey, example, messages, conversationId, teamWaitFrom]);

  // Returning visitor who said yes last time: open with what they looked at, from this device.
  useEffect(() => {
    if (example || initialAnswer || autoAsk || shop.remember_visitors === false) return;
    const keys = memoryKeys(shop.slug);
    if (readStore(keys.choice) !== "yes") return;
    try {
      const restored = sessionStorage.getItem(storageKey);
      if (restored) return; // the same visit: the chat is already restored
    } catch {
      /* no session storage */
    }
    let memory: Remembered | null = null;
    try {
      memory = JSON.parse(readStore(keys.data) || "null");
    } catch {
      memory = null;
    }
    const age = memory ? Date.now() - memory.at : 0;
    if (!memory?.items?.length || age < MEMORY_MIN_MS || age > MEMORY_MAX_MS) return;
    const first = memory.items[0];
    queueMicrotask(() =>
      setMessages((m) =>
        m.length <= 1
          ? [
              {
                role: "assistant",
                content: `Welcome back to ${shop.name}. Still thinking about the ${first.title}?`,
                cards: memory!.items.slice(0, 2),
                welcome_back: true,
              },
            ]
          : m,
      ),
    );
  }, [example, initialAnswer, autoAsk, shop.remember_visitors, shop.slug, shop.name, storageKey]);

  // After the visitor sees products: remember them if they said yes, or ask once per visit.
  useEffect(() => {
    if (example || shop.remember_visitors === false) return;
    const last = [...messages].reverse().find((m) => m.role === "assistant" && m.cards?.some((c) => c.kind === "product"));
    if (!last || last.welcome_back) return;
    const keys = memoryKeys(shop.slug);
    const choice = readStore(keys.choice);
    if (choice === "yes") {
      const items = (last.cards || []).filter((c) => c.kind === "product").slice(0, 2);
      writeStore(keys.data, JSON.stringify({ items, at: Date.now() } satisfies Remembered));
    } else if (choice !== "no") {
      queueMicrotask(() => setRememberAsk(true));
    }
  }, [messages, example, shop.remember_visitors, shop.slug]);

  function decideRemember(yes: boolean) {
    const keys = memoryKeys(shop.slug);
    writeStore(keys.choice, yes ? "yes" : "no");
    if (yes) {
      const last = [...messages].reverse().find((m) => m.role === "assistant" && m.cards?.some((c) => c.kind === "product"));
      const items = (last?.cards || []).filter((c) => c.kind === "product").slice(0, 2);
      if (items.length) writeStore(keys.data, JSON.stringify({ items, at: Date.now() } satisfies Remembered));
    }
    setRememberAsk(false);
  }

  function forgetMe() {
    const keys = memoryKeys(shop.slug);
    writeStore(keys.data, null);
    writeStore(keys.choice, "no");
    setMessages((m) =>
      m.map((x) =>
        x.welcome_back
          ? { role: "assistant", content: "Done. Nothing is remembered on this device any more. What can I help you with?" }
          : x,
      ),
    );
  }

  // On a Shopify store, tell the page this shopper chatted, so it can tag their cart. Orders from
  // tagged carts are counted as sales after chatting (and nothing else is).
  useEffect(() => {
    if (example || !conversationId || typeof window === "undefined" || window.parent === window) return;
    try {
      window.parent.postMessage({ welclyChatted: conversationId }, "*");
    } catch {
      /* not embedded on a store page */
    }
  }, [example, conversationId]);

  // Live handoff: while waiting for a person, check every few seconds (only while this chat is on
  // screen) for replies the shop team wrote in Studio, and show each one once.
  useEffect(() => {
    if (example || !conversationId || !teamWaitFrom) return;
    let stopped = false;
    const tick = async () => {
      if (stopped || document.visibilityState !== "visible") return;
      if (Date.now() - teamWaitFrom > TEAM_WAIT_MS) {
        setTeamWaitFrom(null);
        return;
      }
      try {
        const res = await fetch(`/api/shops/${shop.slug}/conversations/${conversationId}/live`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          replies?: { id: string; content: string; created_at: string }[];
        };
        const replies = data.replies || [];
        if (!replies.length) return;
        setMessages((m) => {
          const seen = new Set(m.map((x) => x.owner_message_id).filter(Boolean));
          const fresh = replies.filter((r) => !seen.has(r.id));
          if (!fresh.length) return m;
          return [
            ...m,
            ...fresh.map((r) => ({
              role: "assistant" as const,
              content: r.content,
              from_owner: true,
              owner_message_id: r.id,
            })),
          ];
        });
        // A reply came in: keep the line open a while longer for the next one.
        setTeamWaitFrom(Date.now());
      } catch {
        /* the next tick tries again */
      }
    };
    void tick();
    const timer = window.setInterval(() => void tick(), 5000);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [example, conversationId, teamWaitFrom, shop.slug]);
  const log = useRef<HTMLDivElement>(null),
    input = useRef<HTMLInputElement>(null);
  const id = useId();
  const started = useRef(false);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [messages, busy, leadMode]);
  useEffect(() => {
    if (!autoAsk) return;
    const frame = requestAnimationFrame(() => {
      if (started.current) return;
      started.current = true;
      void ask(autoAsk);
    });
    return () => cancelAnimationFrame(frame);
    // One automatic question. Listing `ask` here would reschedule the frame every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoAsk]);
  /** Attach a photo: shrink it and start reading it at once, while the visitor types. */
  async function attachPhoto(file: File | undefined) {
    if (!file) return;
    setError("");
    let dataUrl: string;
    try {
      dataUrl = await shrinkPhoto(file);
    } catch (e) {
      setError(e instanceof Error ? e.message : "That photo could not be used.");
      return;
    }
    let settle: (id: string | null) => void = () => {};
    const done = new Promise<string | null>((r) => (settle = r));
    setAttached({ dataUrl, state: "reading", done });
    try {
      const res = await fetch(`/api/shops/${shop.slug}/photo`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: dataUrl }),
      });
      const json = (await res.json()) as { photo_id?: string; error?: string };
      if (!res.ok || !json.photo_id) throw new Error(json.error || "I couldn’t look at that photo.");
      setAttached((a) => (a && a.dataUrl === dataUrl ? { ...a, state: "ready", id: json.photo_id } : a));
      settle(json.photo_id);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "I couldn’t look at that photo.";
      setAttached((a) => (a && a.dataUrl === dataUrl ? { ...a, state: "error", error: msg } : a));
      settle(null);
    }
  }

  async function ask(raw: string) {
    const photo = attached && attached.state !== "error" ? attached : null;
    const text = raw.trim() || (photo ? "Do you have this?" : "");
    if (!text || busy) return;
    setQuestion("");
    setError("");
    setBusy(true);
    setStreaming(false);
    setAttached(null);
    setMessages((m) => [...m, { role: "user", content: text, ...(photo ? { photo: photo.dataUrl } : {}) }]);
    // The photo is usually read already; if not, wait for it here.
    const photoId = photo ? (photo.id ?? (await photo.done)) : null;
    if (photo && !photoId) {
      setBusy(false);
      setError("I couldn’t look at that photo. Please describe the item in words.");
      return;
    }
    const applyFinal = (result: Omit<Message, "role"> & { error?: string }) => {
      if (result.conversation_id) setConversationId(result.conversation_id);
      if (result.live) setTeamWaitFrom(Date.now());
      setMessages((m) => {
        const last = m[m.length - 1];
        if (
          last?.role === "assistant" &&
          !last.assistant_message_id &&
          streaming
        ) {
          return [...m.slice(0, -1), { ...result, role: "assistant" }];
        }
        return [...m, { ...result, role: "assistant" }];
      });
      if (result.sources) onSources?.(result.sources);
      if (result.prompt === "order") setOrderOpen(true);
      if (result.unknown || result.ask_contact || result.prompt === "booking")
        setLeadMode(
          (mode) =>
            mode ??
            (result.prompt === "booking"
              ? "booking"
              : result.prompt === "visit"
                ? "visit"
                : result.prompt === "return"
                  ? "return"
                  : result.prompt === "handoff"
                    ? "handoff"
                    : "email"),
        );
    };
    try {
      const response = await fetch(`/api/shops/${shop.slug}/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream, application/json",
        },
        body: JSON.stringify({
          message: text,
          ...(photoId ? { photo_id: photoId } : {}),
          ...(liveCart && liveCart.total > 0 ? { cart: liveCart } : {}),
          conversation_id: conversationId || undefined,
          page_url:
            pageUrl ||
            (typeof window !== "undefined"
              ? new URLSearchParams(window.location.search).get("page") ||
                undefined
              : undefined),
          lang:
            typeof navigator !== "undefined"
              ? navigator.language?.slice(0, 2)
              : undefined,
        }),
      });
      const contentType = response.headers.get("content-type") || "";
      if (contentType.includes("text/event-stream") && response.body) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let startedStream = false;
        let streamedText = "";
        let finalPayload: (Omit<Message, "role"> & { error?: string }) | null =
          null;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split("\n\n");
          buffer = frames.pop() || "";
          for (const frame of frames) {
            const eventLine =
              frame.match(/^event:\s*(.+)$/m)?.[1]?.trim() || "message";
            const dataLine = frame.match(/^data:\s*(.+)$/m)?.[1];
            if (!dataLine) continue;
            const parsed = JSON.parse(dataLine) as Record<string, unknown>;
            if (
              eventLine === "status" &&
              typeof parsed.conversation_id === "string"
            ) {
              setConversationId(parsed.conversation_id);
            } else if (
              eventLine === "delta" &&
              typeof parsed.text === "string"
            ) {
              streamedText += parsed.text;
              if (!startedStream) {
                startedStream = true;
                setStreaming(true);
                setMessages((m) => [
                  ...m,
                  { role: "assistant", content: streamedText },
                ]);
              } else {
                const snapshot = streamedText;
                setMessages((m) => [
                  ...m.slice(0, -1),
                  { role: "assistant", content: snapshot },
                ]);
              }
            } else if (eventLine === "done") {
              finalPayload = parsed as Message;
            } else if (eventLine === "error") {
              throw new Error(
                String(parsed.error || "Your message could not be sent."),
              );
            }
          }
        }
        if (finalPayload) {
          if (finalPayload.conversation_id)
            setConversationId(finalPayload.conversation_id);
          if (finalPayload.live) setTeamWaitFrom(Date.now());
          setMessages((m) =>
            startedStream
              ? [...m.slice(0, -1), { ...finalPayload!, role: "assistant" }]
              : [...m, { ...finalPayload!, role: "assistant" }],
          );
          if (finalPayload.sources) onSources?.(finalPayload.sources);
          if (finalPayload.prompt === "order") setOrderOpen(true);
          if (
            finalPayload.unknown ||
            finalPayload.ask_contact ||
            finalPayload.prompt === "booking"
          ) {
            setLeadMode(
              (mode) =>
                mode ??
                (finalPayload!.prompt === "booking"
                  ? "booking"
                  : finalPayload!.prompt === "visit"
                    ? "visit"
                    : finalPayload!.prompt === "return"
                      ? "return"
                      : finalPayload!.prompt === "handoff"
                        ? "handoff"
                        : "email"),
            );
          }
        }
      } else {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error);
        applyFinal(result);
      }
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Your message could not be sent.",
      );
      setQuestion(text);
    } finally {
      setBusy(false);
      setStreaming(false);
      input.current?.focus();
    }
  }
  async function checkOrder(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const order = String(form.get("order") || "");
    setOrderBusy(true);
    setError("");
    setMessages((m) => [...m, { role: "user", content: `Order ${order}` }]);
    try {
      const response = await fetch(`/api/shops/${shop.slug}/order-status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order, email: String(form.get("email") || "") }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setMessages((m) => [
        ...m,
        { role: "assistant", content: result.content, unknown: !result.found },
      ]);
      setOrderOpen(false);
      if (!result.found) setLeadMode((mode) => mode ?? "email");
    } catch {
      // Never strand the visitor on an error: hand over to the shop instead.
      setMessages((m) => [
        ...m,
        {
          role: "assistant",
          content:
            "I can’t check orders right now. Leave your email and the shop will reply.",
          unknown: true,
        },
      ]);
      setOrderOpen(false);
      setLeadMode((mode) => mode ?? "email");
    } finally {
      setOrderBusy(false);
    }
  }
  async function leaveEmail(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLeadBusy(true);
    setError("");
    const form = new FormData(e.currentTarget);
    try {
      const endpoint =
        leadMode === "booking" && slotId
          ? `/api/shops/${shop.slug}/bookings`
          : `/api/shops/${shop.slug}/leads`;
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          leadMode === "booking" && slotId
            ? {
                slot_id: slotId,
                email: form.get("email"),
                phone: form.get("phone") || undefined,
                name: form.get("name") || undefined,
                note: form.get("note") || "",
                consent: form.get("consent") === "on",
              }
            : {
                email: form.get("email"),
                phone: form.get("phone") || undefined,
                note:
                  leadMode === "return"
                    ? [
                        "Return / exchange request",
                        form.get("order_ref")
                          ? `Order: ${String(form.get("order_ref")).trim()}`
                          : "",
                        String(form.get("note") || "").trim(),
                      ]
                        .filter(Boolean)
                        .join("\n")
                    : form.get("note") ||
                      messages.filter((m) => m.role === "user").at(-1)
                        ?.content ||
                      "",
                when: form.get("when") || "",
                restock:
                  leadMode === "email"
                    ? messages.filter((m) => m.role === "assistant").at(-1)?.restock
                    : undefined,
                kind:
                  leadMode === "visit"
                    ? "visit"
                    : leadMode === "handoff" || leadMode === "return"
                      ? "handoff"
                      : "email",
                consent: form.get("consent") === "on",
                conversation_id: conversationId || undefined,
                page_url:
                  pageUrl ||
                  (typeof window !== "undefined"
                    ? new URLSearchParams(window.location.search).get("page") ||
                      undefined
                    : undefined),
                transcript: messages
                  .slice(-6)
                  .map(
                    (m) =>
                      `${m.role === "user" ? "Shopper" : shop.bot_name || "Mae"}: ${m.content.slice(0, 260)}`,
                  )
                  .join("\n"),
              },
        ),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setLeadSent(true);
      // Someone at the shop may now reply right here in this chat.
      if (conversationId && leadMode !== "booking") setTeamWaitFrom(Date.now());
      // The shopper agreed to be contacted: the shop's page may now report their cart, so the
      // shop can send one helpful email if they leave items behind (only if the owner turned it on).
      if (conversationId && !example && window.parent !== window) {
        try {
          window.parent.postMessage({ welclyConsent: conversationId }, "*");
        } catch {
          /* not on a shop page */
        }
      }
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Your email could not be saved.",
      );
    } finally {
      setLeadBusy(false);
    }
  }
  const shopInk = contrastInk(shop.brand_color || "#2438A8");
  const themeClass =
    shop.widget_theme === "dark"
      ? " theme-dark"
      : shop.widget_theme === "auto"
        ? " theme-auto"
        : "";
  const shopStyle = {
    "--shop-color": shop.brand_color,
    "--shop-ink": shopInk,
    ...(shop.brand_font
      ? { "--shop-font": `"${shop.brand_font}", var(--display)` }
      : {}),
  } as React.CSSProperties;
  return (
    <section
      className={`chat-panel${themeClass}`}
      style={shopStyle}
      aria-label={`${shop.name} · ${shop.bot_name || "Mae"}`}
    >
      <div className="chat-header">
        <div className="mae-avatar">
          {shop.logo_url && !logoFailed ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={shop.logo_url}
              alt=""
              width={40}
              height={40}
              onError={() => setLogoFailed(true)}
              ref={(img) => {
                // A logo that failed before hydration never fires onError.
                if (img?.complete && img.naturalWidth === 0)
                  queueMicrotask(() => setLogoFailed(true));
              }}
            />
          ) : (
            <Mark inverse={shopInk === "#FFFFFF"} />
          )}
        </div>
        <div>
          <h2>{shop.name}</h2>
          <p>
            <span className="status-dot" /> {shop.bot_name || "Mae"} answers
            from this site’s pages{example ? ". Sample shop" : ""}
          </p>
          {shop.checked ? (
            <a
              className="checked-badge"
              href={`/a/${shop.slug}/checked`}
              target="_blank"
              rel="noopener"
              title="Welcly tests this chatbot with real questions after every website read"
            >
              <SealCheck size={14} weight="fill" aria-hidden="true" />
              Checked: {shop.checked.passed}/{shop.checked.total} right, 0 made up
            </a>
          ) : null}
        </div>
        <button
          className="reset-chat"
          type="button"
          aria-label="Start a new conversation"
          title="Start a new conversation"
          onClick={() => {
            setMessages([{ role: "assistant", content: shop.greeting }]);
            setConversationId(null);
            setLeadMode(null);
            setOrderOpen(false);
            setLeadSent(false);
            setError("");
            try {
              sessionStorage.removeItem(storageKey);
            } catch {
              /* ignore */
            }
            input.current?.focus();
          }}
          disabled={busy}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M4 10a8 8 0 1 1 1 7M4 4v6h6"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </div>
      {shop.notice ? (
        <p className="chat-notice">
          <strong>Note from the shop:</strong> {shop.notice}
        </p>
      ) : null}
      <div
        className="chat-log"
        role="log"
        aria-live="polite"
        aria-relevant="additions"
        ref={log}
        data-lenis-prevent
      >
        {messages.map((message, index) => (
          <div
            className={`message ${message.role}${message.from_owner ? " from-owner" : ""}`}
            key={message.owner_message_id || index}
          >
            {message.from_owner ? (
              <span className="message-who">{shop.name} team</span>
            ) : null}
            <span className="sr-only">
              {message.role === "user" ? "You" : message.from_owner ? `${shop.name} team` : shop.bot_name || "Mae"}:{" "}
            </span>
            {message.photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="message-photo" src={message.photo} alt="Photo you sent" />
            ) : null}
            <p>{message.content}</p>
            {message.welcome_back ? (
              <button type="button" className="text-button forget-me" onClick={forgetMe}>
                Forget me on this device
              </button>
            ) : null}
            {message.slots?.length ? (
              <div className="slot-picks">
                {message.slots.map((slot) => (
                  <button
                    key={slot.id}
                    type="button"
                    className="btn secondary"
                    onClick={() => {
                      setSlotId(slot.id);
                      setLeadMode("booking");
                      setLeadSent(false);
                    }}
                  >
                    {slot.service_name} ·{" "}
                    {new Date(slot.starts_at).toLocaleString("en-CA", {
                      month: "short",
                      day: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </button>
                ))}
              </div>
            ) : null}
            {message.cards?.length ? (
              <CatalogCards
                cards={message.cards}
                chips={message.chips}
                visitsEnabled={shop.visits_enabled}
                shopSlug={example ? undefined : shop.slug}
                onChip={(text) => void ask(text)}
                onRequestVisit={() => setLeadMode("visit")}
              />
            ) : null}
            {message.related?.length ? (
              <div className="chat-related">
                <p className="small muted">You might also like</p>
                <CatalogCards
                  cards={message.related}
                  visitsEnabled={shop.visits_enabled}
                  shopSlug={example ? undefined : shop.slug}
                  onChip={(text) => void ask(text)}
                  onRequestVisit={() => setLeadMode("visit")}
                />
              </div>
            ) : null}
            {message.role === "assistant" &&
            message.chips?.length &&
            !message.cards?.length ? (
              <div className="catalog-chips" aria-label="Follow-up questions">
                {message.chips.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => void ask(chip)}
                  >
                    {chip}
                  </button>
                ))}
              </div>
            ) : null}
            {message.role === "assistant" &&
            message.assistant_message_id &&
            !example ? (
              <div
                className="catalog-chips feedback-row"
                aria-label="Was this helpful"
              >
                {feedbackGiven[message.assistant_message_id] ? (
                  <span className="feedback-thanks">
                    {feedbackGiven[message.assistant_message_id] === "up"
                      ? "Thanks for the feedback."
                      : "Noted. The shop team will see it."}
                  </span>
                ) : (
                  <>
                    <button
                      type="button"
                      aria-label="Helpful"
                      title="Helpful"
                      onClick={() => {
                        const mid = message.assistant_message_id!;
                        setFeedbackGiven((prev) => ({ ...prev, [mid]: "up" }));
                        void fetch(`/api/shops/${shop.slug}/feedback`, {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            helpful: true,
                            message_id: mid,
                            conversation_id: conversationId,
                          }),
                        });
                      }}
                    >
                      <ThumbIcon />
                    </button>
                    <button
                      type="button"
                      aria-label="Not helpful"
                      title="Not helpful"
                      onClick={() => {
                        const mid = message.assistant_message_id!;
                        setFeedbackGiven((prev) => ({
                          ...prev,
                          [mid]: "down",
                        }));
                        void fetch(`/api/shops/${shop.slug}/feedback`, {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            helpful: false,
                            message_id: mid,
                            conversation_id: conversationId,
                          }),
                        });
                      }}
                    >
                      <ThumbIcon down />
                    </button>
                  </>
                )}
              </div>
            ) : null}
            {message.sources?.length ? (
              <div className="citations">
                {uniqueSources(message.sources).map((source, i) =>
                  source.url.startsWith("welcly://") ? (
                    // Added by the shop in the Studio (a PDF, a note, a Q&A): there is no page to open.
                    <span key={i} className="citation-internal">
                      {source.title === "From the shop team"
                        ? source.title
                        : `From the shop: ${source.title}`}
                    </span>
                  ) : source.quote ? (
                    <details
                      key={i}
                      className="citation-detail"
                      // In the owner's preview the sentence used is shown at once: the owner checks
                      // exactly what the answer came from, then fixes it below if it's wrong.
                      open={ownerSlug ? true : undefined}
                      onToggle={(e) => {
                        const el = e.currentTarget as HTMLDetailsElement;
                        if (el.open) {
                          onSources?.([source]);
                          // Opened on its own in the owner preview: don't move the Studio page.
                          if (ownerSlug) return;
                          requestAnimationFrame(() => {
                            el.scrollIntoView({
                              block: "nearest",
                              behavior: "smooth",
                            });
                          });
                        }
                      }}
                    >
                      <summary>{ownerSlug ? `Answered from this sentence on ${source.title}` : `Source: ${source.title}`}</summary>
                      <blockquote className="citation-quote">
                        <mark>{source.quote}</mark>
                      </blockquote>
                      <a
                        href={source.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => onSources?.([source])}
                      >
                        Open page
                        <ArrowUpRight size={14} aria-hidden="true" />
                      </a>
                    </details>
                  ) : (
                    <a
                      key={i}
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => onSources?.([source])}
                    >
                      {source.title}
                      <span aria-hidden="true">↗</span>
                    </a>
                  ),
                )}
              </div>
            ) : null}
            {ownerSlug && message.role === "assistant" && index > 0 && messages[index - 1]?.role === "user" ? (
              <FixAnswer
                slug={ownerSlug}
                question={String(messages[index - 1].content)}
                current={message.unknown ? "" : String(message.content)}
              />
            ) : null}
          </div>
        ))}
        {messages.filter((item) => item.role === "user").length < 1 &&
          !leadMode && (
            <div className="suggestions">
              {withSeasonal(
                (pagePrompts?.questions.length && samePage(pageUrl, pagePrompts.url)
                  ? pagePrompts.questions
                  : shop.starter_questions?.length
                  ? shop.starter_questions
                  : prompts?.length
                    ? prompts
                    : [
                        "Do you ship to Canada?",
                        "What are your opening hours?",
                      ]) as string[],
                seasonalPrompt,
              ).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void ask(q)}
                  disabled={busy}
                >
                  {q}
                </button>
              ))}
            </div>
          )}
        {busy && !streaming && (
          <div
            className="chat-thinking"
            role="status"
            aria-label={`${shop.bot_name || "Mae"} is typing`}
          >
            <span className="typing-dots" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            <span>{shop.bot_name || "Mae"} is checking the shop…</span>
          </div>
        )}
        {orderOpen && (
          <form className="lead-form order-form" onSubmit={checkOrder}>
            <h3>Check an order</h3>
            <p>
              Both must match your order confirmation. Nothing else about the
              order is shared.
            </p>
            <label className="sr-only" htmlFor={`${id}-order`}>
              Order number
            </label>
            <input
              id={`${id}-order`}
              name="order"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              placeholder="Order number, e.g. 1001"
              required
              maxLength={40}
            />
            <label className="sr-only" htmlFor={`${id}-order-email`}>
              Email used for the order
            </label>
            <input
              id={`${id}-order-email`}
              name="email"
              type="email"
              autoComplete="email"
              placeholder="Email used for the order"
              required
              maxLength={254}
            />
            <button className="btn" disabled={orderBusy}>
              {orderBusy ? "Checking…" : "Check order"}
            </button>
          </form>
        )}
        {leadMode && !leadSent && (
          <form className="lead-form" key={leadMode} onSubmit={leaveEmail}>
            <h3>
              {leadMode === "booking"
                ? "Hold this time"
                : leadMode === "visit"
                  ? "Ask the shop for a time"
                  : leadMode === "return"
                    ? "Start a return or exchange"
                    : leadMode === "handoff"
                      ? "Talk to a person"
                      : example
                        ? "Try leaving an email"
                        : "Let the shop get back to you"}
            </h3>
            <p>
              {leadMode === "booking"
                ? "Leave an email so the shop can confirm this time."
                : leadMode === "visit"
                  ? example
                    ? "This is a sample request. It does not book a real visit."
                    : "Share a preferred day. The shop confirms the time. Nothing is booked yet."
                  : leadMode === "return"
                    ? example
                      ? "This is a sample return request. No email is sent."
                      : "Share your order number, email, and item reason. The shop team will send your return instructions."
                    : leadMode === "handoff"
                      ? example
                        ? "This is a sample handoff. No email is sent."
                        : "Leave your email and question. The shop gets a message marked as needing a reply."
                      : example
                        ? "This is a sample. Your email will not be sent to a real shop."
                        : "Leave your email for a reply from a person at the shop."}
            </p>
            {leadMode === "return" && (
              <>
                <label className="sr-only" htmlFor={`${id}-return-order`}>
                  Order number
                </label>
                <input
                  id={`${id}-return-order`}
                  name="order_ref"
                  type="text"
                  placeholder="Order number (e.g. #1042)"
                  required
                  maxLength={40}
                />
              </>
            )}
            <label className="sr-only" htmlFor={`${id}-email`}>
              Your email
            </label>
            <input
              id={`${id}-email`}
              name="email"
              type="email"
              placeholder="you@example.com"
              required
              maxLength={254}
            />
            <label className="sr-only" htmlFor={`${id}-phone`}>
              Phone (optional)
            </label>
            <input
              id={`${id}-phone`}
              name="phone"
              type="tel"
              placeholder="Phone (optional)"
              maxLength={40}
            />
            {leadMode === "booking" && (
              <>
                <label className="sr-only" htmlFor={`${id}-name`}>
                  Your name
                </label>
                <input
                  id={`${id}-name`}
                  name="name"
                  type="text"
                  placeholder="Your name (optional)"
                  maxLength={80}
                />
              </>
            )}
            {leadMode === "visit" && (
              <>
                <label className="sr-only" htmlFor={`${id}-when`}>
                  Preferred day or time
                </label>
                <input
                  id={`${id}-when`}
                  name="when"
                  type="text"
                  placeholder="Preferred day or time"
                  required
                  maxLength={120}
                />
              </>
            )}
            <label className="sr-only" htmlFor={`${id}-note`}>
              Your question (optional)
            </label>
            <textarea
              id={`${id}-note`}
              name="note"
              placeholder="Your question (optional)"
              maxLength={1000}
            />
            <label className="consent">
              <input name="consent" type="checkbox" required />
              <span>I agree to be contacted about my question.</span>
            </label>
            <button className="btn" disabled={leadBusy}>
              {leadBusy
                ? "Saving…"
                : leadMode === "booking"
                  ? "Request this time"
                  : leadMode === "visit"
                    ? "Request a visit"
                    : leadMode === "return"
                      ? "Send return request"
                      : leadMode === "handoff"
                        ? "Ask for a person"
                        : "Leave my email"}
              <Arrow />
            </button>
          </form>
        )}
        {leadSent && (
          <p className="lead-confirmation" role="status">
            {example
              ? leadMode === "visit"
                ? "Your sample request is saved. No visit is booked."
                : leadMode === "handoff"
                  ? "Your sample handoff is saved. No email is sent."
                  : "Your sample email is saved. No email will be sent."
              : leadMode === "booking"
                ? "Your time request is saved. The shop can confirm it."
                : leadMode === "visit"
                  ? "Your request is saved. The shop can confirm a time with you."
                  : leadMode === "handoff"
                    ? "A person at the shop can reply to you by email."
                    : "Your email is saved. The shop can follow up with you."}
          </p>
        )}
      </div>
      {error && (
        <p className="error chat-error" role="alert">
          {error}
        </p>
      )}
      {rememberAsk ? (
        <div className="remember-ask" role="group" aria-label="Remember this device">
          <span>Remember what you looked at on this device, so I can pick up next time?</span>
          <button type="button" className="btn secondary" onClick={() => decideRemember(true)}>
            Yes
          </button>
          <button type="button" className="text-button" onClick={() => decideRemember(false)}>
            No thanks
          </button>
        </div>
      ) : null}
      {attached ? (
        <div className={`photo-chip is-${attached.state}`} role="status" aria-live="polite">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={attached.dataUrl} alt="Your photo" />
          <span>
            {attached.state === "reading"
              ? "Looking at your photo… type your question meanwhile."
              : attached.state === "ready"
                ? "Photo ready. Ask about it, or just send."
                : attached.error}
          </span>
          <button type="button" aria-label="Remove photo" onClick={() => setAttached(null)}>
            <X size={14} weight="bold" aria-hidden="true" />
          </button>
        </div>
      ) : null}
      <form
        className="chat-composer"
        onSubmit={(e) => {
          e.preventDefault();
          void ask(question);
        }}
      >
        <label className="photo-btn" title="Add a photo">
          <span className="sr-only">Add a photo of what you’re looking for</span>
          <input
            type="file"
            accept="image/*"
            hidden
            disabled={busy}
            onChange={(e) => {
              void attachPhoto(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.6l1.2-1.6A1.5 1.5 0 0 1 10.5 4h3a1.5 1.5 0 0 1 1.2.6L15.9 6h1.6A2.5 2.5 0 0 1 20 8.5v8a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5z"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <circle cx="12" cy="12.5" r="3.2" stroke="currentColor" strokeWidth="1.6" />
          </svg>
        </label>
        <label className="sr-only" htmlFor={`${id}-question`}>
          Ask the shop a question
        </label>
        <input
          id={`${id}-question`}
          ref={input}
          placeholder="Ask a question…"
          value={question}
          maxLength={1000}
          onChange={(e) => setQuestion(e.target.value)}
          disabled={busy}
        />
        <button
          aria-label="Send message"
          type="submit"
          disabled={busy || (!question.trim() && !(attached && attached.state !== "error"))}
        >
          <Arrow />
        </button>
      </form>
      <div className="chat-bottom">
        <div className="chat-actions">
          <button
            onClick={() =>
              setLeadMode((mode) => (mode === "email" ? null : "email"))
            }
            type="button"
          >
            {leadMode === "email" ? "Back to chat" : "Leave an email"}
          </button>
          {shop.visits_enabled && (
            <button
              onClick={() =>
                setLeadMode((mode) => (mode === "visit" ? null : "visit"))
              }
              type="button"
            >
              {leadMode === "visit" ? "Back to chat" : "Request a visit"}
            </button>
          )}
          <button
            onClick={() =>
              setLeadMode((mode) => (mode === "handoff" ? null : "handoff"))
            }
            type="button"
          >
            {leadMode === "handoff" ? "Back to chat" : "Talk to a person"}
          </button>
        </div>
        {shop.show_powered_by !== false ||
        (shop.plan !== "pro" &&
          shop.plan !== "growth" &&
          shop.plan !== "scale") ? (
          <a
            href={
              example
                ? "/grader"
                : `/grader?ref=${encodeURIComponent(shop.slug)}`
            }
            target="_blank"
            rel="noopener noreferrer"
          >
            Powered by&nbsp;<strong>Welcly</strong>
          </a>
        ) : (
          <span />
        )}
      </div>
    </section>
  );
}

/** One source per page: two quotes from the same page would show "Source: Shipping" twice. */
function uniqueSources<T extends { title: string; url: string }>(sources: T[]) {
  const seen = new Set<string>();
  return sources.filter((s) => {
    const key = `${s.title}\u0000${s.url.split("#")[0]}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Thumbs for the "was this helpful" row (no emoji in product UI). */
function ThumbIcon({ down = false }: { down?: boolean }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={down ? { transform: "rotate(180deg)" } : undefined}
    >
      <path d="M7 10v11H4a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1h3Zm0 0 4-8a3 3 0 0 1 3 3v4h5.5a2 2 0 0 1 2 2.3l-1.4 8A2 2 0 0 1 18.1 21H7" />
    </svg>
  );
}
