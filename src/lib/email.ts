export type EmailProvider = "brevo" | "mailersend" | "resend";
export type EmailKind = "monday_report" | "transactional";

export type OutgoingEmail = {
  to: string | string[];
  subject: string;
  text: string;
  html?: string;
  replyTo?: string | null;
  from?: string | null;
  idempotencyKey?: string;
};

export type EmailResult = {
  ok: boolean;
  provider: EmailProvider | null;
  status?: number;
};

export function parseEmailAddress(raw: string): { email: string; name?: string } {
  const trimmed = raw.trim();
  const match = trimmed.match(/^(.*?)\s*<([^>]+)>$/);
  if (match) {
    const name = match[1].replace(/^["']|["']$/g, "").trim();
    const email = match[2].trim();
    return name ? { email, name } : { email };
  }
  return { email: trimmed };
}

/** Lists configured email providers in env (never reveals keys). */
export function configuredEmailProviders(): EmailProvider[] {
  const out: EmailProvider[] = [];
  if (process.env.BREVO_API_KEY?.trim()) out.push("brevo");
  if (process.env.MAILERSEND_API_KEY?.trim()) out.push("mailersend");
  if (process.env.RESEND_API_KEY?.trim()) out.push("resend");
  return out;
}

/** True when EMAIL_FROM and at least one provider key (Brevo, MailerSend, or Resend) are configured. */
export function emailConfigured(): boolean {
  return Boolean(
    process.env.EMAIL_FROM?.trim() && configuredEmailProviders().length > 0,
  );
}

/**
 * Smart free-tier routing:
 *  - "monday_report" (bursts): MailerSend first (3,000/mo, zero daily cap) -> Brevo -> Resend
 *  - "transactional" (steady daily): Brevo first (300/day ~9,000/mo free) -> MailerSend -> Resend
 */
export function emailProviderOrder(kind: EmailKind = "transactional"): EmailProvider[] {
  const preferred: EmailProvider[] =
    kind === "monday_report"
      ? ["mailersend", "brevo", "resend"]
      : ["brevo", "mailersend", "resend"];
  const available = new Set(configuredEmailProviders());
  return preferred.filter((p) => available.has(p));
}

async function dispatchToProvider(
  provider: EmailProvider,
  msg: OutgoingEmail,
  fromRaw: string,
  recipients: string[],
  fetchImpl: typeof fetch,
): Promise<{ ok: boolean; status?: number }> {
  const signal = AbortSignal.timeout(10000);
  const from = parseEmailAddress(fromRaw);
  const replyTo = msg.replyTo?.trim() ? parseEmailAddress(msg.replyTo) : null;

  if (provider === "brevo") {
    const key = process.env.BREVO_API_KEY!.trim();
    const res = await fetchImpl("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": key,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        sender: from,
        to: recipients.map((email) => ({ email })),
        ...(replyTo ? { replyTo } : {}),
        subject: msg.subject,
        textContent: msg.text,
        ...(msg.html ? { htmlContent: msg.html } : {}),
      }),
      signal,
    });
    return { ok: res.ok, status: res.status };
  }

  if (provider === "mailersend") {
    const key = process.env.MAILERSEND_API_KEY!.trim();
    const res = await fetchImpl("https://api.mailersend.com/v1/email", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        from,
        to: recipients.map((email) => ({ email })),
        ...(replyTo ? { reply_to: replyTo } : {}),
        subject: msg.subject,
        text: msg.text,
        ...(msg.html ? { html: msg.html } : {}),
      }),
      signal,
    });
    return { ok: res.ok, status: res.status };
  }

  const key = process.env.RESEND_API_KEY!.trim();
  const res = await fetchImpl("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      ...(msg.idempotencyKey ? { "Idempotency-Key": msg.idempotencyKey } : {}),
    },
    body: JSON.stringify({
      from: fromRaw,
      to: recipients,
      ...(msg.replyTo?.trim() ? { reply_to: msg.replyTo.trim() } : {}),
      subject: msg.subject,
      text: msg.text,
      ...(msg.html ? { html: msg.html } : {}),
    }),
    signal,
  });
  return { ok: res.ok, status: res.status };
}

/**
 * Sends a transactional or Monday-report email with automatic failover across
 * configured providers (Brevo, MailerSend, Resend). Never throws.
 */
export async function sendEmail(
  msg: OutgoingEmail,
  opts?: { kind?: EmailKind; fetchImpl?: typeof fetch },
): Promise<EmailResult> {
  const fromRaw = (msg.from || process.env.EMAIL_FROM || "").trim();
  const recipients = (Array.isArray(msg.to) ? msg.to : [msg.to])
    .map((x) => x.trim())
    .filter(Boolean);
  if (!fromRaw || !recipients.length) return { ok: false, provider: null };

  const providers = emailProviderOrder(opts?.kind ?? "transactional");
  if (!providers.length) return { ok: false, provider: null };

  const fetchImpl = opts?.fetchImpl ?? fetch;
  let lastStatus: number | undefined;
  for (const provider of providers) {
    try {
      const res = await dispatchToProvider(
        provider,
        msg,
        fromRaw,
        recipients,
        fetchImpl,
      );
      lastStatus = res.status;
      if (res.ok) return { ok: true, provider, status: res.status };
    } catch {
      /* try next configured provider */
    }
  }
  return { ok: false, provider: providers[providers.length - 1], status: lastStatus };
}
