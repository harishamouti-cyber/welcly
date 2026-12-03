import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import sites from "../../../evals/results/sites.json";
import holdout from "../../../evals/results/holdout.json";

export const metadata: Metadata = {
  title: "Accuracy",
  description: "How often Welcly answers correctly, says it doesn't know, or makes something up: 90 shop questions, published in full.",
  alternates: { canonical: "/accuracy" },
};

type Row = { site: string; q: string; verdict: string; answer: string };
type Set = { summary: { ran_at: string; total: number; right: number; honest: number; missed: number; wrong: number; made_up: number }; rows: Row[] };

const LABEL: Record<string, string> = {
  right: "Right answer",
  honest: "Honest “I don’t know” (not on the pages)",
  missed: "Missed (said it didn’t know, but the page says)",
  wrong: "Wrong (answered without the fact)",
  made_up: "Made up",
};

function Table({ title, note, set }: { title: string; note: string; set: Set }) {
  const s = set.summary;
  const shops = new Set(set.rows.map((r) => r.site)).size;
  return (
    <section className="band is-tight accuracy-set" aria-label={title}>
      <h2>{title}</h2>
      <p className="small muted">
        {note} {s.total} questions across {shops} businesses, run{" "}
        {new Date(s.ran_at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}.
      </p>
      <table className="ptable">
        <tbody>
          {(["right", "honest", "missed", "wrong", "made_up"] as const).map((k) => (
            <tr key={k}>
              <th scope="row">{LABEL[k]}</th>
              <td>{s[k]}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {set.rows.some((r) => r.verdict === "missed" || r.verdict === "wrong") ? (
        <>
          <h3>Every question it didn’t get right</h3>
          <ul className="accuracy-misses">
            {set.rows
              .filter((r) => r.verdict === "missed" || r.verdict === "wrong")
              .map((r) => (
                <li key={r.site + r.q}>
                  <strong>{r.q}</strong> <span className="small muted">({r.site}, {r.verdict})</span>
                  <br />
                  <span className="small">{r.answer}</span>
                </li>
              ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}

export default function AccuracyPage() {
  const all = [sites, holdout] as Set[];
  const total = all.reduce((n, s) => n + s.summary.total, 0);
  const madeUp = all.reduce((n, s) => n + s.summary.made_up, 0);
  return (
    <div className="h2">
      <SiteHeader />
      <main id="main">
        <section className="page-hero">
          <h1 data-hero>{madeUp === 0 ? `0 made-up answers in ${total} questions.` : `${madeUp} made-up answers in ${total} questions.`}</h1>
          <p>
            We ask Welcly realistic customer questions about sample shops, then publish every result, including the ones it gets
            wrong. A chatbot that guesses costs you customers; one that says “I don’t know” keeps their trust.
          </p>
        </section>
        <Table
          title="Main test"
          note="Questions we used while building Welcly, with the answers it should give or decline."
          set={sites as Set}
        />
        <Table
          title="Unseen test"
          note="Questions kept aside and never used to tune Welcly: the fairer score."
          set={holdout as Set}
        />
        <section className="band is-tight">
          <h2>How it is scored</h2>
          <p className="small">
            Each question has the facts a right answer must contain, or is marked as not on the shop’s pages. An answer
            is <em>right</em> when it contains those facts, <em>honest</em> when it declines a question the pages don’t
            answer, <em>missed</em> when it declines although the page answers, <em>wrong</em> when it answers without
            the facts, and <em>made up</em> when it states something the pages don’t say. The sample shops are
            fictional. These results use the AI model; a version without the model runs on every change to Welcly,
            and any made-up answer stops the release.
          </p>
          <p>
            <Link href="/#start">Try it on your own website</Link>
          </p>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
