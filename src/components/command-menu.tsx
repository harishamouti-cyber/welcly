"use client";
import { MagnifyingGlass } from "@phosphor-icons/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";

type Item = { label: string; href: string; hint?: string; external?: boolean };

/** ⌘K / Ctrl+K: jump anywhere in the Studio. A native dialog handles focus and Escape. */
export function CommandMenu({ slug, botName }: { slug: string; botName: string }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const base = `/dashboard/${slug}`;

  const items: Item[] = useMemo(
    () => [
      { label: "Home", href: base, hint: "Setup checklist" },
      { label: "Knowledge", href: `${base}/knowledge`, hint: "Pages, uploads, Q&A" },
      { label: "Answer tests", href: `${base}/tests` },
      { label: "Bookings", href: `${base}/booking` },
      { label: "Appearance and behaviour", href: `${base}/settings`, hint: "Settings" },
      { label: "Conversations", href: `${base}/conversations`, hint: "Fix answers" },
      { label: "Leads", href: `${base}/leads` },
      { label: "Activity", href: `${base}/security#activity-title`, hint: "Who changed what, and when" },
      { label: "Put it on your site", href: `${base}/embed`, hint: "Install, check it is live" },
      { label: "Team", href: `${base}/team` },
      { label: "Found by AI", href: `${base}/ai`, hint: "How ChatGPT sees your shop" },
      { label: "Security", href: `${base}/security` },
      { label: "Billing", href: `${base}/billing` },
      { label: `Open ${botName} as a visitor`, href: `/a/${slug}`, external: true },
      { label: "All my chatbots", href: "/dashboard" },
    ],
    [base, slug, botName],
  );
  const shown = items.filter((i) =>
    `${i.label} ${i.hint || ""}`.toLowerCase().includes(query.trim().toLowerCase()),
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (dialog.current?.open) dialog.current.close();
        else open();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function open() {
    setQuery("");
    setActive(0);
    dialog.current?.showModal();
  }

  function go(item: Item | undefined) {
    if (!item) return;
    dialog.current?.close();
    if (item.external) window.open(item.href, "_blank", "noopener,noreferrer");
    else router.push(item.href);
  }

  return (
    <>
      <button type="button" className="cmd-trigger" onClick={open} aria-keyshortcuts="Meta+K Control+K">
        <MagnifyingGlass size={16} aria-hidden="true" />
        Jump to
        <kbd>⌘K</kbd>
      </button>
      <dialog
        ref={dialog}
        className="cmd"
        aria-label="Jump to"
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current?.close();
        }}
      >
        <input
          className="cmd-input"
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls="cmd-list"
          aria-activedescendant={shown[active] ? `cmd-${active}` : undefined}
          placeholder="Where to?"
          value={query}
          autoFocus
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => Math.min(a + 1, shown.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(a - 1, 0));
            } else if (e.key === "Enter") {
              e.preventDefault();
              go(shown[active]);
            }
          }}
        />
        <ul id="cmd-list" role="listbox" className="cmd-list">
          {shown.map((item, i) => (
            <li
              key={item.href}
              id={`cmd-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseMove={() => setActive(i)}
              onClick={() => go(item)}
            >
              <span>{item.label}</span>
              {item.hint ? <span className="small muted">{item.hint}</span> : null}
            </li>
          ))}
          {!shown.length && <li className="cmd-empty small muted">Nothing matches.</li>}
        </ul>
      </dialog>
    </>
  );
}
