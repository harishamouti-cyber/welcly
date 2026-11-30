"use client";

import { useState } from "react";

const RAW_SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  process.env.NEXT_PUBLIC_APP_URL ||
  "https://welcly.vercel.app"
).replace(/\/$/, "");
const SITE_URL = /^https?:\/\/(localhost|127\.0\.0\.1)/i.test(RAW_SITE_URL)
  ? "https://welcly.vercel.app"
  : RAW_SITE_URL;

const TABS = {
  api: {
    label: "REST API",
    code: `curl ${SITE_URL}/api/v1/chat \\
  -H "Authorization: Bearer $WELCLY_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"message": "Do you ship to Canada?"}'`,
    note: "Chat, leads and usage endpoints. Create a key for each chatbot in the Studio.",
  },
  hooks: {
    label: "Webhooks",
    code: `POST https://your-server.example/welcly
X-Welcly-Signature: <HMAC of the body>

{ "event": "lead.created", "shop_slug": "maple-and-moss",
  "created_at": "...", "data": { ... } }

# also: answer.created, answer.missed, booking.created`,
    note: "Signed with your secret, so you can check every call came from Welcly.",
  },
  csv: {
    label: "CSV export",
    code: `created_at,email,phone,kind,note,notification_status
2026-11-17T10:12Z,sam@inbox.test,,email,Have it in blue?,sent
2026-11-18T15:30Z,priya@inbox.test,,visit,Fitting Thursday,sent`,
    note: "Every lead in one file, ready for your mailing list or CRM. Sample rows.",
  },
} as const;

type Tab = keyof typeof TABS;

export function DevTabs() {
  const [tab, setTab] = useState<Tab>("api");
  return (
    <div className="dev">
      <div className="seg" role="tablist" aria-label="Integration">
        {(Object.keys(TABS) as Tab[]).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            id={`dev-tab-${t}`}
            aria-selected={tab === t}
            aria-controls="dev-panel"
            onClick={() => setTab(t)}
          >
            {tab === t && <span className="seg-pill" />}
            <span className="seg-label">{TABS[t].label}</span>
          </button>
        ))}
      </div>
      <div id="dev-panel" role="tabpanel" aria-labelledby={`dev-tab-${tab}`} tabIndex={0}>
        <pre>
          <code>{TABS[tab].code}</code>
        </pre>
        <p className="band-note">{TABS[tab].note}</p>
      </div>
    </div>
  );
}
