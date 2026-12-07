/**
 * Readable, tested nudge and about-to-leave offer logic, compiled directly into /embed.js
 * with zero extra runtime dependencies.
 *
 * Rules enforced:
 * - Never in the first 8 seconds on the page.
 * - At most once per session (sessionStorage) and once per 24 hours per shop (localStorage),
 *   both wrapped in try/catch so restricted browsers never throw.
 * - Never when the chat is open or the shop is paused.
 * - Never on checkout or thank-you pages unless the owner explicitly allows it.
 * - Respects prefers-reduced-motion, never steals focus, and dismisses on Escape.
 * - Offers a "Copy code" button with "Copied" feedback when an owner discount code is set.
 */

export const MIN_PAGE_AGE_MS = 8_000;
export const DAY_MS = 24 * 60 * 60 * 1000;
export const IDLE_MS = 30_000;

export function isCheckoutOrThankYouPath(pathname: string): boolean {
  return /\/(checkout|checkouts|thank[-_]?you|order[-_]?received|order[-_]?confirmation|orders?\/\d)/i.test(
    pathname || "",
  );
}

export function isProductPath(pathname: string): boolean {
  return /\/(products?|items?)\//i.test(pathname || "");
}

export function isCartPath(pathname: string): boolean {
  return /\/(cart|basket)(\/|$)/i.test(pathname || "");
}

export type NudgeEligibilityInput = {
  now: number;
  loadedAt: number;
  paused: boolean;
  chatOpen: boolean;
  nudgeOpen: boolean;
  seenSession: boolean;
  lastShownAt: number | null;
  pathname: string;
  pages: "all" | "products";
  trigger: "leaving" | "idle" | "cart";
  allowCheckout: boolean;
};

/** Pure eligibility check mirroring the browser runtime rules for unit tests. */
export function canShowNudge(s: NudgeEligibilityInput): boolean {
  if (s.paused || s.chatOpen || s.nudgeOpen) return false;
  if (s.now - s.loadedAt < MIN_PAGE_AGE_MS) return false;
  if (s.seenSession) return false;
  if (s.lastShownAt !== null && s.now - s.lastShownAt < DAY_MS) return false;
  if (!s.allowCheckout && isCheckoutOrThankYouPath(s.pathname)) return false;
  if (s.trigger === "cart") return isCartPath(s.pathname);
  if (s.pages === "products" && !isProductPath(s.pathname)) return false;
  return true;
}

/**
 * Readable browser nudge runtime (compiled to compact JS by compileNudgeScript()).
 * Kept as a clean standalone function so bundlers (tsx/esbuild/webpack) never inject
 * helper calls like __name() into the served /embed.js script.
 *
 * Signature: initNudge(shop, base, config, frame, sec, btn, openChat) -> dismiss()
 */
const NUDGE_SOURCE = `
function initNudge(S, d, fr, sec, btn, oc) {
  var n, sk = 'welcly-nudge-' + S, dk = sk + '-d', N = Date.now, t0 = N(),
    { proactive_enabled: E, leave_offer: O, leave_offer_code: C, leave_offer_trigger: T, leave_offer_allow_checkout: A } = d,
    co = p => /\\/(checkouts?|thank[-_]?you|order[-_]?(received|confirmation)|orders?\\/\\d)/i.test(p),
    pr = p => /\\/(products?|items?)\\//i.test(p),
    ct = p => /\\/(cart|basket)(\\/|$)/i.test(p),
    pg = k => post(api + '/events', { kind: k }, hd),
    mk = () => { try { SS.setItem(sk, '1'); } catch {} try { LS.setItem(dk, '' + N()); } catch {} },
    sn = () => { try { if (SS.getItem(sk)) return 1; } catch {} try { var v = +LS.getItem(dk); if (v && N() - v < 864e5) return 1; } catch {} },
    off = () => { if (n) { n.remove(); n = 0; } mk(); },
    cp = (v, b) => { try { navigator.clipboard?.writeText(v).then(() => b.textContent = 'Copied', () => {}); } catch {} pg('offer_copied'); },
    sh = (t, o) => {
      if (!t || d.paused || !fr.hidden || n || N() - t0 < 8e3) return;
      var p = L.pathname;
      if (!A && co(p)) return;
      if (o && (T === 'cart' ? !ct(p) : d.leave_offer_pages === 'products' && !pr(p))) return;
      if (sn()) return;
      mk();
      var w = el('div', 'n'), bd = el('div', 'nb'), m = el('button', 'nt', t), x = el('button', 'nx', '×');
      sa(w, 'role', 'status');
      m.onclick = () => { if (o) pg('offer_clicked'); oc(); };
      bd.append(m);
      if (o && C) {
        var act = el('div', 'na'), c = el('button', 'nc', 'Copy code');
        c.onclick = e => { e.stopPropagation(); cp(C, c); };
        act.append(c);
        var au = d.leave_offer_apply_url || (W.Shopify ? 'https://' + L.host + '/discount/' + ec(C) + '?redirect=/cart' : 0);
        if (au && /^https:\\/\\//i.test(au)) { var ap = el('a', 'nc np', 'Apply to cart'); ap.href = au; ap.onclick = () => pg('offer_clicked'); act.append(ap); }
        bd.append(act);
      }
      sa(x, 'aria-label', 'Dismiss');
      x.onclick = off;
      w.append(bd, x);
      n = w;
      sec.insertBefore(w, btn);
      if (o) pg('offer_shown');
    };
  on(D, 'keydown', e => { if (e.key === 'Escape' && n) off(); });
  if (d.paused || (!E && !O)) return off;
  var p = L.pathname, st = setTimeout;
  if (E && (A || !co(p))) {
    var q = /\\/(checkout|cart)\\b/i.test(p) ? 'Questions about delivery or returns?' : /\\/(pricing|plans?)\\b/i.test(p) ? 'Questions about prices or plans?' : pr(p) ? (d.proactive_message || 'Questions about sizing or delivery?') : '';
    if (q) st(() => sh(q, 0), 12e3);
    var aw = 0;
    on(D, 'visibilitychange', () => { if (D.hidden) aw = N(); else if (aw && N() - aw > 3e3) sh('Welcome back. Any questions?', 0); });
  }
  var of = O || (E ? 'Before you go: any questions?' : ''), hc = !!O;
  if (of) {
    if (hc && T === 'cart') { if (ct(p)) st(() => sh(of, 1), 8e3); }
    else if (hc && T === 'idle') {
      var ti = 0, rs = () => { clearTimeout(ti); ti = st(() => sh(of, 1), 3e4); };
      rs();
      'pointermove keydown scroll touchstart'.split(' ').map(ev => on(W, ev, rs, ps));
    } else {
      on(D, 'mouseout', e => { if (!e.relatedTarget && e.clientY <= 0) sh(of, hc); });
      var ly = scrollY, lt = N(), dp = 0;
      addEventListener('scroll', () => {
        var y = scrollY, t = N();
        if (y > (D.documentElement.scrollHeight - innerHeight) * .3) dp = 1;
        if (dp && ly - y > innerHeight * .5 && t - lt < 700) sh(of, hc);
        if (t - lt > 700 || y > ly) { ly = y; lt = t; }
      }, ps);
    }
  }
  return off;
}
`;

let cachedCompiled: string | null = null;

/** Compiles NUDGE_SOURCE into compact standalone JS for /embed.js (zero extra deps). */
export function compileNudgeScript(): string {
  if (cachedCompiled) return cachedCompiled;
  // Preserve single-quoted string literals while collapsing whitespace outside them.
  const out: string[] = [];
  let i = 0;
  while (i < NUDGE_SOURCE.length) {
    const ch = NUDGE_SOURCE[i];
    if (ch === "'") {
      let j = i + 1;
      while (j < NUDGE_SOURCE.length && NUDGE_SOURCE[j] !== "'") {
        if (NUDGE_SOURCE[j] === "\\") j++;
        j++;
      }
      out.push(NUDGE_SOURCE.slice(i, j + 1));
      i = j + 1;
      continue;
    }
    let j = i;
    while (j < NUDGE_SOURCE.length && NUDGE_SOURCE[j] !== "'") j++;
    const chunk = NUDGE_SOURCE.slice(i, j)
      .replace(/\s+/g, " ")
      .replace(/\s*([{}();,:=<>!&|?+\-*])\s*/g, "$1");
    out.push(chunk);
    i = j;
  }
  cachedCompiled = out.join("").trim();
  return cachedCompiled;
}
