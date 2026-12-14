"use client";
import { Check } from "@phosphor-icons/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Shop } from "@/lib/types";
import { CHATBOT_TONES } from "@/lib/types";
import { publicShop } from "@/lib/types";
import { ChatPanel } from "./chat-panel";
import { contrastInk, contrastRatio } from "@/lib/contrast";
import { offerStatsSummary } from "@/lib/offer";

type Settings = Pick<
  Shop,
  | "slug"
  | "name"
  | "greeting"
  | "unknown_reply"
  | "notify_email"
  | "brand_color"
  | "visits_enabled"
  | "logo_url"
  | "brand_font"
  | "brand_locked"
  | "catalog_fetched_at"
  | "site_url"
  | "id"
  | "starter_questions"
  | "launcher_position"
  | "show_powered_by"
  | "auto_language"
  | "plan"
  | "allowed_domains"
  | "instructions"
  | "excluded_paths"
  | "webhook_url"
  | "api_key_prefix"
  | "bot_name"
  | "tone"
  | "leads_enabled"
  | "paused"
  | "booking_enabled"
  | "languages"
  | "setup"
>;

const SECTIONS = ["Name and voice", "Look", "For shoppers", "Where messages go", "Site and privacy"];

export function SettingsForm({ shop }: { shop: Settings }) {
  const [busy, setBusy] = useState(false),
    [refreshing, setRefreshing] = useState(false),
    [status, setStatus] = useState(""),
    [error, setError] = useState(""),
    // Something changed since the last save: the Save bar shows, and leaving asks first.
    [dirty, setDirty] = useState(false),
    [name, setName] = useState(shop.name),
    [botNameVal, setBotNameVal] = useState(shop.bot_name || "Mae"),
    [greeting, setGreeting] = useState(shop.greeting),
    [color, setColor] = useState(shop.brand_color),
    [widgetTheme, setWidgetTheme] = useState<"light" | "dark" | "auto">(
      shop.setup?.widget_theme || "light",
    ),
    [proactiveOn, setProactiveOn] = useState(shop.setup?.proactive_enabled === true),
    [cartOn, setCartOn] = useState(shop.setup?.cart_followup_enabled === true),
    [rememberOn, setRememberOn] = useState(shop.setup?.remember_visitors !== false),
    [publicQaOn, setPublicQaOn] = useState(shop.setup?.public_qa === true),
    [proactiveMsg, setProactiveMsg] = useState(
      shop.setup?.proactive_message ||
        "Questions about sizing or shipping for this item?",
    ),
    [starters, setStarters] = useState(shop.starter_questions?.join("\n") || ""),
    [font, setFont] = useState(shop.brand_font || ""),
    [logo, setLogo] = useState(shop.logo_url || ""),
    [locked, setLocked] = useState(Boolean(shop.brand_locked)),
    [visits, setVisits] = useState(shop.visits_enabled);
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [find, setFind] = useState("");
  // One section at a time, so the page stays short. While searching, every section is searched.
  const [section, setSection] = useState(1);
  const searching = find.trim().length > 0;
  // A link to one field (…/settings#webhook-url) opens the section that holds it.
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!id) return;
    const field = document.getElementById(id);
    const group = field?.closest<HTMLElement>("[id^='settings-section-']");
    const n = Number(group?.id.replace("settings-section-", ""));
    if (!n) return;
    const t = window.setTimeout(() => {
      setSection(n);
      window.setTimeout(() => field?.scrollIntoView({ block: "center" }), 50);
    }, 0);
    return () => window.clearTimeout(t);
  }, []);
  const groupClass = (n: number) =>
    `settings-group${!searching && section !== n ? " is-off" : ""}`;
  const [found, setFound] = useState<number | null>(null);
  // "Find a setting": show only the settings whose label or help mentions the words typed.
  useEffect(() => {
    const form = formRef.current;
    if (!form) return;
    const words = find.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    form.querySelectorAll<HTMLElement>(".settings-group").forEach((group) => {
      let any = false;
      group.querySelectorAll<HTMLElement>(":scope > .field").forEach((field) => {
        const text = (field.textContent || "").toLowerCase();
        const match = words.every((w) => text.includes(w));
        field.hidden = !match;
        if (match) any = true;
        if (match && words.length) shown++;
      });
      group.hidden = !any;
    });
    // Reported to screen readers through the status line below the box.
    const id = window.setTimeout(() => setFound(words.length ? shown : null), 0);
    return () => window.clearTimeout(id);
  }, [find]);

  const starterList = useMemo(
    () =>
      starters
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 6),
    [starters],
  );
  const brandInk = contrastInk(color || "#2438A8");
  const brandContrast = contrastRatio(color || "#2438A8", brandInk);

  const previewShop = useMemo(
    () =>
      publicShop({
        ...shop,
        name,
        bot_name: botNameVal || "Mae",
        greeting,
        brand_color: color,
        brand_font: font || null,
        logo_url: logo || null,
        visits_enabled: visits,
        starter_questions: starterList,
        setup: { ...(shop.setup || {}), widget_theme: widgetTheme },
        unknown_reply: shop.unknown_reply,
        notify_email: shop.notify_email,
        owner_id: null,
        claim_hash: null,
        created_at: shop.catalog_fetched_at || new Date().toISOString(),
        message_count: 0,
        message_period: "2026-11",
      } as Shop),
    [shop, name, botNameVal, greeting, color, font, logo, visits, starterList, widgetTheme],
  );

  // Leaving with unsaved changes asks first (the browser's own "Leave site?" prompt).
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  return (
    <div className="settings-layout">
      <form
        ref={formRef}
        className="form-stack settings-form"
        onInvalidCapture={(e) => {
          // A required field in another section is empty: open that section so the browser can show it.
          const group = (e.target as HTMLElement).closest<HTMLElement>("[id^='settings-section-']");
          const n = Number(group?.id.replace("settings-section-", ""));
          if (n && n !== section) {
            setSection(n);
            const field = e.target as HTMLInputElement;
            window.setTimeout(() => field.reportValidity?.(), 50);
          }
        }}
        onInput={(e) => {
          if ((e.target as HTMLElement).id === "settings-find") return;
          setDirty(true);
          setStatus("");
        }}
        onChange={(e) => {
          if ((e.target as HTMLElement).id !== "settings-find") setDirty(true);
        }}
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setStatus("");
          setError("");
          const form = new FormData(e.currentTarget);
          try {
            const response = await fetch(`/api/shops/${shop.slug}/settings`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                name: form.get("name"),
                bot_name: form.get("bot_name") || "Mae",
                tone: form.get("tone") || "friendly",
                leads_enabled: form.getAll("leads_enabled").includes("true")
                  ? "true"
                  : "false",
                paused: form.getAll("paused").includes("true") ? "true" : "false",
                booking_enabled: form.getAll("booking_enabled").includes("true")
                  ? "true"
                  : "false",
                languages: String(form.get("languages") || ""),
                greeting: form.get("greeting"),
                unknown_reply: form.get("unknown_reply"),
                brand_color: form.get("brand_color"),
                notify_email: form.get("notify_email") || "",
                visits_enabled: visits ? "true" : "false",
                brand_locked: locked ? "true" : "false",
                logo_url: logo,
                brand_font: font,
                starter_questions: String(form.get("starter_questions") || ""),
                allowed_domains: String(form.get("allowed_domains") || ""),
                instructions: String(form.get("instructions") || ""),
                excluded_paths: String(form.get("excluded_paths") || ""),
                webhook_url: String(form.get("webhook_url") || ""),
                handoff_email: String(form.get("handoff_email") || ""),
                handoff_phone: String(form.get("handoff_phone") || ""),
                handoff_whatsapp: String(form.get("handoff_whatsapp") || ""),
                proactive_enabled: proactiveOn ? "true" : "false",
                cart_followup_enabled: cartOn ? "true" : "false",
                remember_visitors: rememberOn ? "true" : "false",
                public_qa: publicQaOn ? "true" : "false",
                proactive_message: proactiveMsg,
                notice: String(form.get("notice") || ""),
                alert_url: String(form.get("alert_url") || "").trim(),
                saved_replies: String(form.get("saved_replies") || ""),
                leave_offer_code: String(form.get("leave_offer_code") || "").trim(),
                leave_offer_text: String(form.get("leave_offer_text") || ""),
                leave_offer_trigger: String(form.get("leave_offer_trigger") || "leaving"),
                leave_offer_pages: String(form.get("leave_offer_pages") || "all"),
                leave_offer_allow_checkout: form.getAll("leave_offer_allow_checkout").includes("true")
                  ? "true"
                  : "false",
                notice_until: String(form.get("notice_until") || ""),
                widget_theme: widgetTheme,
                retention_days: Number(form.get("retention_days") || 0),
                launcher_position: form.get("launcher_position") || "right",
                auto_language: form.getAll("auto_language").includes("true")
                  ? "true"
                  : "false",
                show_powered_by: form.getAll("show_powered_by").includes("true")
                  ? "true"
                  : "false",
              }),
            });
            const result = await response.json();
            if (!response.ok) throw new Error(result.error);
            setStatus(
              result.webhook_secret
                ? `Saved. Webhook secret (copy it now): ${result.webhook_secret}`
                : "Your changes are saved.",
            );
            setDirty(false);
            router.refresh();
          } catch (e) {
            setError(e instanceof Error ? e.message : "Please try again.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="settings-find">
          <label className="sr-only" htmlFor="settings-find">
            Find a setting
          </label>
          <input
            id="settings-find"
            type="search"
            placeholder="Find a setting, e.g. webhook or colour…"
            value={find}
            onChange={(e) => setFind(e.target.value)}
            autoComplete="off"
          />
          <p className="small muted" role="status">
            {found === null ? "" : found ? `${found} ${found === 1 ? "setting" : "settings"} match.` : "No setting matches that."}
          </p>
        </div>
        {searching ? null : (
          <nav className="settings-sections" aria-label="Settings sections">
            {SECTIONS.map((label, i) => (
              <button
                key={label}
                type="button"
                aria-pressed={section === i + 1}
                aria-controls={`settings-section-${i + 1}`}
                onClick={() => setSection(i + 1)}
              >
                {label}
              </button>
            ))}
          </nav>
        )}
        <section id="settings-section-1" className={groupClass(1)} aria-labelledby="settings-group-1">
          <div className="settings-group-head">
            <h2 id="settings-group-1">Name and voice</h2>
            <p className="small muted">How the chatbot introduces itself and talks.</p>
          </div>
          <div className="field">
            <label htmlFor="shop-name">Shop name</label>
            <input
              id="shop-name"
              name="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              maxLength={80}
            />
          </div>
          <div className="field">
            <label htmlFor="bot-name">Chatbot name</label>
            <input
              id="bot-name"
              name="bot_name"
              value={botNameVal}
              onChange={(e) => setBotNameVal(e.target.value)}
              required
              maxLength={40}
            />
          </div>
          <div className="field">
            <label htmlFor="tone">Tone</label>
            <select id="tone" name="tone" defaultValue={shop.tone || "friendly"}>
              {CHATBOT_TONES.map((tone) => (
                <option key={tone} value={tone}>
                  {tone[0].toUpperCase() + tone.slice(1)}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="greeting">Welcome message</label>
            <textarea
              id="greeting"
              name="greeting"
              value={greeting}
              onChange={(e) => setGreeting(e.target.value)}
              required
              maxLength={300}
            />
          </div>
          <div className="field">
            <label htmlFor="unknown">When the answer is not on your website</label>
            <textarea
              id="unknown"
              name="unknown_reply"
              defaultValue={shop.unknown_reply}
              required
              maxLength={300}
            />
          </div>
          <div className="field">
            <label htmlFor="instructions">Extra voice notes</label>
            <textarea
              id="instructions"
              name="instructions"
              defaultValue={shop.instructions || ""}
              placeholder="Short and warm. Offer a visit when the site does not say."
              maxLength={800}
              rows={3}
              aria-describedby="instructions-help"
            />
            <p id="instructions-help" className="small muted">
              Changes how {botNameVal || "Mae"} sounds, never what it says: facts still come only
              from your pages.
            </p>
          </div>
          <div className="field">
            <label htmlFor="languages">Languages</label>
            <input
              id="languages"
              name="languages"
              defaultValue={shop.languages?.join(", ") || ""}
              placeholder="Leave empty to follow the visitor. Or: English, French"
              maxLength={200}
            />
          </div>
          <div className="field">
            <label className="consent" htmlFor="auto-language">
              <input
                id="auto-language"
                name="auto_language"
                type="checkbox"
                value="true"
                defaultChecked={shop.auto_language !== false}
              />
              <span>Reply in the visitor’s language (still grounded in your pages)</span>
            </label>
          </div>
          <div className="field">
            <label htmlFor="starter-questions">Starter questions</label>
            <textarea
              id="starter-questions"
              name="starter_questions"
              value={starters}
              onChange={(e) => setStarters(e.target.value)}
              placeholder={"Do you ship to Canada?\nWhat are your opening hours?"}
              maxLength={800}
              rows={4}
            />
            <p className="small muted">One question per line. Shown under the chat.</p>
          </div>
          <div className="field">
            <label htmlFor="saved-replies">Saved replies (optional)</label>
            <textarea
              id="saved-replies"
              name="saved_replies"
              rows={4}
              defaultValue={(shop.setup?.saved_replies || []).join("\n")}
              placeholder={"Thanks for your message! We’ll get back to you within a day.\nYour order is on its way. You’ll get a tracking email shortly."}
              aria-describedby="saved-replies-help"
            />
            <p id="saved-replies-help" className="small muted">
              One per line, up to 20. They appear as buttons above the reply box in your inbox.
            </p>
          </div>
        </section>
        <section id="settings-section-2" className={groupClass(2)} aria-labelledby="settings-group-2">
          <div className="settings-group-head">
            <h2 id="settings-group-2">Look</h2>
            <p className="small muted">Colour, font and logo, as visitors see them.</p>
          </div>
          <div className="field">
            <label htmlFor="brand-color">Chatbot color</label>
            <div className="color-picker-row">
              <input
                className="color-input"
                id="brand-color"
                name="brand_color"
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
              />
              <span className="small muted">
                {color.toUpperCase()}, contrast {brandContrast.toFixed(1)}:1 (auto{" "}
                {brandInk === "#FFFFFF" ? "white" : "ink"} text)
              </span>
            </div>
          </div>
          <div className="field">
            <label htmlFor="widget-theme">Widget appearance</label>
            <select
              id="widget-theme"
              name="widget_theme"
              value={widgetTheme}
              onChange={(e) =>
                setWidgetTheme(e.target.value as "light" | "dark" | "auto")
              }
            >
              <option value="light">Light (porcelain and white)</option>
              <option value="dark">Dark (deep navy ink)</option>
              <option value="auto">Auto (follows visitor device)</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="brand-font">Display font</label>
            <input
              id="brand-font"
              name="brand_font"
              value={font}
              onChange={(e) => setFont(e.target.value)}
              placeholder="Optional. Taken from your site when available"
              maxLength={80}
            />
          </div>
          <div className="field">
            <label htmlFor="logo-url">Logo URL</label>
            <input
              id="logo-url"
              name="logo_url"
              value={logo}
              onChange={(e) => setLogo(e.target.value)}
              placeholder="https://…"
              maxLength={2000}
            />
          </div>
          <div className="field">
            <label className="consent" htmlFor="brand-locked">
              <input
                id="brand-locked"
                type="checkbox"
                checked={locked}
                onChange={(e) => setLocked(e.target.checked)}
              />
              <span>Keep my color, logo, and font (don’t overwrite on crawl)</span>
            </label>
          </div>
          <div className="field">
            <label htmlFor="launcher-position">Launcher position</label>
            <select
              id="launcher-position"
              name="launcher_position"
              defaultValue={shop.launcher_position || "right"}
            >
              <option value="right">Bottom right</option>
              <option value="left">Bottom left</option>
            </select>
          </div>
          <div className="field">
            <label className="consent" htmlFor="show-powered">
              <input
                id="show-powered"
                name="show_powered_by"
                type="checkbox"
                value="true"
                defaultChecked={shop.show_powered_by !== false}
              />
              <span>Show the Powered by Welcly link (you can hide it on the paid plan)</span>
            </label>
          </div>
        </section>
        <section id="settings-section-3" className={groupClass(3)} aria-labelledby="settings-group-3">
          <div className="settings-group-head">
            <h2 id="settings-group-3">What it does for shoppers</h2>
            <p className="small muted">Switch features on or off. Nothing here is turned on behind your back.</p>
          </div>
          <div className="field">
            <label className="consent" htmlFor="paused">
              <input
                id="paused"
                name="paused"
                type="checkbox"
                value="true"
                defaultChecked={shop.paused === true}
              />
              <span>Pause the chatbot: it stops answering and only takes visitors’ emails</span>
            </label>
          </div>
          <div className="field">
            <label className="consent" htmlFor="leads-enabled">
              <input
                id="leads-enabled"
                name="leads_enabled"
                type="checkbox"
                value="true"
                defaultChecked={shop.leads_enabled !== false}
              />
              <span>Lead capture: let the chatbot ask for an email</span>
            </label>
          </div>
          <div className="field">
            <label className="consent" htmlFor="booking-enabled">
              <input
                id="booking-enabled"
                name="booking_enabled"
                type="checkbox"
                value="true"
                defaultChecked={shop.booking_enabled !== false}
              />
              <span>Booking: let the chatbot offer open times and visits</span>
            </label>
          </div>
          <div className="field">
            <input type="hidden" name="visits_enabled" value="false" />
            <label className="consent" htmlFor="visits-enabled">
              <input
                id="visits-enabled"
                name="visits_enabled"
                type="checkbox"
                value="true"
                checked={visits}
                onChange={(e) => setVisits(e.target.checked)}
              />
              <span>Let visitors request a visit</span>
            </label>
            <p className="small muted">
              Welcly saves their email and a preferred time. It does not hold a
              calendar or confirm the booking.
            </p>
          </div>
          <div className="field">
            <label className="consent" htmlFor="proactive-enabled">
              <input
                id="proactive-enabled"
                name="proactive_enabled"
                type="checkbox"
                value="true"
                checked={proactiveOn}
                onChange={(e) => setProactiveOn(e.target.checked)}
              />
              <span>Offer help to visitors who may leave: one small, dismissible message per visit. It shows on product, cart, checkout and pricing pages; on a computer when the mouse heads for the tab bar; on a phone when the visitor swipes quickly back up the page; and when someone returns from another app or tab. Off by default.</span>
            </label>
            <input
              id="proactive-message"
              name="proactive_message"
              type="text"
              value={proactiveMsg}
              onChange={(e) => setProactiveMsg(e.target.value)}
              maxLength={160}
              aria-label="Message on product pages"
            />
          </div>
          <div className="field">
            <label htmlFor="leave-offer-code">Discount for shoppers about to leave (optional)</label>
            <input
              id="leave-offer-code"
              name="leave_offer_code"
              type="text"
              defaultValue={shop.setup?.leave_offer_code || ""}
              placeholder="STAY10"
              pattern="[A-Za-z0-9_\-]{2,30}"
              maxLength={30}
              aria-describedby="leave-offer-help"
            />
            <label htmlFor="leave-offer-text" className="small">What it gives</label>
            <input
              id="leave-offer-text"
              name="leave_offer_text"
              type="text"
              defaultValue={shop.setup?.leave_offer_text || ""}
              placeholder="10% off your first order"
              maxLength={80}
            />
            <label htmlFor="leave-offer-trigger" className="small">When to show it</label>
            <select
              id="leave-offer-trigger"
              name="leave_offer_trigger"
              defaultValue={shop.setup?.leave_offer_trigger || "leaving"}
            >
              <option value="leaving">When a shopper is about to leave</option>
              <option value="idle">After 30 seconds idle on the page</option>
              <option value="cart">On the cart page</option>
            </select>
            <label htmlFor="leave-offer-pages" className="small">Which pages</label>
            <select
              id="leave-offer-pages"
              name="leave_offer_pages"
              defaultValue={shop.setup?.leave_offer_pages || "all"}
            >
              <option value="all">All pages (except checkout and thank-you)</option>
              <option value="products">Product pages only</option>
            </select>
            <label className="consent" htmlFor="leave-offer-allow-checkout">
              <input
                id="leave-offer-allow-checkout"
                name="leave_offer_allow_checkout"
                type="checkbox"
                value="true"
                defaultChecked={shop.setup?.leave_offer_allow_checkout === true}
              />
              <span>Also allow on checkout and thank-you pages</span>
            </label>
            <p id="leave-offer-help" className="small muted">
              Use a code you created in your shop. Shown after at least 8 seconds on the page, at
              most once per session and once a day per shopper, with a Copy code button. Welcly
              can’t check your checkout, so it labels the code “Code from the shop”. Leave the code
              empty to turn it off.
            </p>
            {offerStatsSummary(shop.setup) ? (
              <p className="small">{offerStatsSummary(shop.setup)}</p>
            ) : null}
          </div>
          <div className="field">
            <label className="consent" htmlFor="cart-followup">
              <input
                id="cart-followup"
                type="checkbox"
                checked={cartOn}
                onChange={(e) => setCartOn(e.target.checked)}
              />
              <span>
                Abandoned-cart email (Shopify and WooCommerce): when a shopper who chatted and agreed to be contacted
                leaves items in their cart, send them one helpful email 3 hours later, with their items and a link back.
                Never after an order, never twice. Off by default.
              </span>
            </label>
          </div>
          <div className="field">
            <label htmlFor="shop-notice">Shop notice (optional)</label>
            <input
              id="shop-notice"
              name="notice"
              type="text"
              defaultValue={shop.setup?.notice || ""}
              placeholder="Closed 24 to 26 December. Orders placed then ship on 27 December."
              maxLength={200}
              aria-describedby="shop-notice-help"
            />
            <label htmlFor="shop-notice-until" className="small">Show until (optional)</label>
            <input
              id="shop-notice-until"
              name="notice_until"
              type="date"
              defaultValue={shop.setup?.notice_until || ""}
            />
            <p id="shop-notice-help" className="small muted">
              Shown at the top of the chat and added to answers about delivery, orders and opening
              times. It disappears by itself after the date. Leave it empty to remove it.
            </p>
          </div>
          <div className="field">
            <label className="consent" htmlFor="remember-visitors">
              <input
                id="remember-visitors"
                type="checkbox"
                checked={rememberOn}
                onChange={(e) => setRememberOn(e.target.checked)}
              />
              <span>
                Remember returning visitors who say yes: after they look at products, the chat asks whether to remember
                them on that device, and next time greets them with what they looked at. Stored only on their device.
              </span>
            </label>
          </div>
          <div className="field">
            <label className="consent" htmlFor="public-qa">
              <input
                id="public-qa"
                type="checkbox"
                checked={publicQaOn}
                onChange={(e) => setPublicQaOn(e.target.checked)}
              />
              <span>
                Publish a questions page: your answers to shoppers’ questions, and the product questions you approved,
                on one public page Google and AI assistants can read.{" "}
                <a className="text-link" href={`/a/${shop.slug}/questions`} target="_blank" rel="noopener noreferrer">
                  See the page
                </a>
              </span>
            </label>
          </div>
        </section>
        <section id="settings-section-4" className={groupClass(4)} aria-labelledby="settings-group-4">
          <div className="settings-group-head">
            <h2 id="settings-group-4">Where messages go</h2>
            <p className="small muted">Who hears about new emails, handoffs and problems.</p>
          </div>
          <div className="field">
            <label htmlFor="notify-email">Send visitor emails to</label>
            <input
              id="notify-email"
              name="notify_email"
              type="email"
              defaultValue={shop.notify_email || ""}
              placeholder="you@your-shop.com"
              maxLength={254}
            />
          </div>
          <div className="field">
            <label htmlFor="handoff-email">Human handoff email (optional)</label>
            <input
              id="handoff-email"
              name="handoff_email"
              type="email"
              defaultValue={shop.setup?.handoff_email || ""}
              placeholder="support@your-shop.com"
              maxLength={254}
            />
            <p className="small muted">
              Shared when a shopper asks to speak with a real person.
            </p>
          </div>
          <div className="field">
            <label htmlFor="handoff-phone">Human handoff phone (optional)</label>
            <input
              id="handoff-phone"
              name="handoff_phone"
              type="tel"
              defaultValue={shop.setup?.handoff_phone || ""}
              placeholder="+44 20 7946 0958"
              maxLength={40}
            />
          </div>
          <div className="field">
            <label htmlFor="handoff-whatsapp">Human handoff WhatsApp link (optional)</label>
            <input
              id="handoff-whatsapp"
              name="handoff_whatsapp"
              type="url"
              defaultValue={shop.setup?.handoff_whatsapp || ""}
              placeholder="https://wa.me/442079460958"
              maxLength={200}
            />
          </div>
          <div className="field">
            <label htmlFor="alert-url">Slack or Discord alerts (optional)</label>
            <input
              id="alert-url"
              name="alert_url"
              type="url"
              defaultValue={shop.setup?.alert_url || ""}
              placeholder="https://hooks.slack.com/services/…"
              maxLength={300}
              aria-describedby="alert-url-help"
            />
            <p id="alert-url-help" className="small muted">
              Paste an incoming-webhook link from Slack or Discord. You get a message for each new
              lead, booking and question the chatbot couldn’t answer.
            </p>
          </div>
          <div className="field">
            <label htmlFor="webhook-url">Webhook URL</label>
            <input
              id="webhook-url"
              name="webhook_url"
              type="url"
              defaultValue={shop.webhook_url || ""}
              placeholder="https://example.com/welcly"
              maxLength={500}
              aria-describedby="webhook-url-help"
            />
            <p id="webhook-url-help" className="small muted">
              We send this address a signed message for every new lead and booking, so your own
              tools (a CRM, a sheet, Zapier) get them too. Leave empty if you don&apos;t use one.
            </p>
            {shop.api_key_prefix ? (
              <p className="small muted">API key starts with {shop.api_key_prefix}</p>
            ) : null}
          </div>
        </section>
        <section id="settings-section-5" className={groupClass(5)} aria-labelledby="settings-group-5">
          <div className="settings-group-head">
            <h2 id="settings-group-5">Site and privacy</h2>
            <p className="small muted">Which pages and websites the chatbot uses, and how long chats are kept.</p>
          </div>
          <div className="field">
            <label htmlFor="excluded-paths">Pages the chatbot should skip</label>
            <textarea
              id="excluded-paths"
              name="excluded_paths"
              defaultValue={shop.excluded_paths?.join("\n") || ""}
              placeholder={"/blogs\n/account"}
              maxLength={1000}
              rows={3}
              aria-describedby="excluded-paths-help"
            />
            <p id="excluded-paths-help" className="small muted">
              One path per line. Pages that start with it are never read, so they can&apos;t be
              used in answers. Takes effect on the next refresh.
            </p>
          </div>
          <div className="field">
            <label htmlFor="allowed-domains">Allowed domains for the embed</label>
            <textarea
              id="allowed-domains"
              name="allowed_domains"
              defaultValue={shop.allowed_domains?.join("\n") || ""}
              placeholder={"shop.example\nwww.shop.example"}
              maxLength={1000}
              rows={3}
              aria-describedby="allowed-domains-help"
            />
            <p id="allowed-domains-help" className="small muted">
              Your own site always works. Add any other domain where you put the chatbot, one per
              line. On any other site it won&apos;t answer.
            </p>
          </div>
          <div className="field">
            <label htmlFor="retention-days">Conversation retention (GDPR)</label>
            <select
              id="retention-days"
              name="retention_days"
              defaultValue={String(shop.setup?.retention_days ?? 0)}
            >
              <option value="0">Keep until deleted manually</option>
              <option value="30">Auto-delete conversations older than 30 days</option>
              <option value="90">Auto-delete conversations older than 90 days</option>
              <option value="365">Auto-delete conversations older than 365 days</option>
            </select>
          </div>
          <div className="field catalog-refresh">
            <p className="small muted">
              Product prices come from the last crawl
              {shop.catalog_fetched_at
                ? ` (${new Date(shop.catalog_fetched_at).toLocaleDateString("en-GB", { timeZone: "UTC" })})`
                : ""}
              . They are never invented.
            </p>
            <button
              className="btn secondary"
              type="button"
              disabled={refreshing}
              onClick={async () => {
                setRefreshing(true);
                setError("");
                try {
                  const response = await fetch(
                    `/api/shops/${shop.slug}/catalog`,
                    {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: "{}",
                    },
                  );
                  const result = await response.json();
                  if (!response.ok) throw new Error(result.error);
                  setStatus(
                    `Products refreshed: ${result.count} from the site.`,
                  );
                  router.refresh();
                } catch (e) {
                  setError(
                    e instanceof Error ? e.message : "Catalog refresh failed.",
                  );
                } finally {
                  setRefreshing(false);
                }
              }}
            >
              {refreshing ? "Refreshing products…" : "Refresh products now"}
            </button>
          </div>
        </section>
        <div
          className={`settings-savebar${dirty || busy ? " is-dirty" : ""}${status ? " is-saved" : ""}`}
        >
          <p className="small" role="status">
            {busy ? "Saving your changes…" : dirty ? "You have unsaved changes." : status}
          </p>
          <button className="btn" disabled={busy || (!dirty && !status)}>
            {busy ? (
              "Saving…"
            ) : !dirty && status ? (
              <span className="saved">
                <Check size={16} weight="bold" aria-hidden="true" />
                Saved
              </span>
            ) : (
              "Save changes"
            )}
          </button>
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </form>
      <aside className="settings-preview" aria-label="Live widget preview">
        <div className="settings-preview-head">
          <p className="small muted">Live preview. Updates as you edit</p>
          <span className="small muted">
            {widgetTheme[0].toUpperCase() + widgetTheme.slice(1)} theme
          </span>
        </div>
        <ChatPanel
          key={`${botNameVal}-${greeting}-${widgetTheme}`}
          shop={previewShop}
          prompts={starterList.length ? starterList : ["Do you ship to Canada?"]}
        />
        <div className="launcher-preview-wrap" aria-label="Launcher button preview">
          {proactiveOn ? (
            <div className="launcher-nudge-preview">
              <span>{proactiveMsg || "Questions about sizing or shipping for this item?"}</span>
            </div>
          ) : null}
          <span
            className="launcher-pill-preview"
            style={{ background: color, color: brandInk }}
          >
            Ask {botNameVal || "Mae"}
          </span>
        </div>
      </aside>
    </div>
  );
}
