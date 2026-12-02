"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { AnswerTest } from "@/lib/answer-tests";

/**
 * The first minute: right after a site is read, show the owner what their chatbot already does
 * with their own pages. It uses the automatic answer tests, which create no visitor chats and use
 * no messages. If they have not run yet, it runs them once, shows progress, then the answers:
 * one real answer and one honest "I don't know", then the next step.
 */
export function FirstAnswers({
  tests: initial,
  host,
  bot,
  slug,
}: {
  tests: AnswerTest[];
  host: string;
  bot: string;
  slug: string;
}) {
  const router = useRouter();
  const [tests, setTests] = useState(initial);
  const [state, setState] = useState<"idle" | "running" | "done" | "failed">(
    initial.some((t) => t.last_answer) ? "done" : "idle",
  );
  const started = useRef(false);

  useEffect(() => {
    if (state !== "idle" || started.current || !initial.length) return;
    started.current = true;
    setState("running");
    (async () => {
      try {
        const res = await fetch(`/api/shops/${slug}/tests/run`, {
          method: "POST",
        });
        const data = await res.json();
        if (!res.ok || !Array.isArray(data.tests))
          throw new Error("run failed");
        setTests(data.tests);
        setState("done");
        router.refresh(); // the setup checklist moves on to the next step
      } catch {
        setState("failed");
      }
    })();
  }, [state, initial.length, slug, router]);

  const ran = tests.filter((t) => t.last_answer && t.last_status === "pass");
  const known = ran.find((t) => !t.expect_unknown);
  const unknown = ran.find((t) => t.expect_unknown);
  const shown = [known, unknown].filter(Boolean) as AnswerTest[];

  if (
    !initial.length ||
    state === "failed" ||
    (state === "done" && !shown.length)
  )
    return null;

  return (
    <section
      className="first-answers"
      aria-labelledby="first-answers-title"
      aria-busy={state === "running"}
    >
      <div className="fa-head">
        <h2 id="first-answers-title">
          {state === "running"
            ? `${bot} is answering its first questions about ${host}.`
            : `${bot} already answers from ${host}.`}
        </h2>
        <p className="small muted">
          {state === "running"
            ? "A few questions your visitors are likely to ask, checked against the pages it just read. This takes a few seconds."
            : "Checked automatically against the pages it just read. These are not visitor chats and used no messages."}
        </p>
      </div>
      <div className="fa-chats" aria-live="polite">
        {state === "running"
          ? initial.slice(0, 2).map((t) => (
              <div className="fa-chat" key={t.id}>
                <p className="fa-q">{t.question}</p>
                <p className="fa-a fa-typing" aria-label="Answering">
                  <i />
                  <i />
                  <i />
                </p>
              </div>
            ))
          : shown.map((t, i) => (
              <div
                className="fa-chat"
                key={t.id}
                style={{ animationDelay: `${0.1 + i * 0.3}s` }}
              >
                <p className="fa-q">{t.question}</p>
                <p className={`fa-a${t.expect_unknown ? " is-unknown" : ""}`}>
                  {t.last_answer}
                </p>
                <p className="fa-tag">
                  {t.expect_unknown
                    ? "Not on your pages, so it said so"
                    : "Answered from your pages"}
                </p>
              </div>
            ))}
      </div>
      {state === "done" ? (
        <div className="fa-next">
          <p>
            Ask it anything in the panel on the right, then put it on your site.
          </p>
          <Link className="btn" href={`/dashboard/${slug}/embed`}>
            Put it on my site
          </Link>
        </div>
      ) : null}
    </section>
  );
}
