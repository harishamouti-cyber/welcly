/**
 * Health checks behind /api/health (for the uptime monitor) and /status (for people).
 * Cheap and safe to call often: no model call, no writes.
 */
import { hasDatabase } from "./config";
import { hasChatModel } from "./models";
import { modelKilled } from "./spend";

export type Check = { name: string; ok: boolean; detail: string; ms: number };

async function timed(name: string, run: () => Promise<string>): Promise<Check> {
  const t = Date.now();
  try {
    const detail = await Promise.race([
      run(),
      new Promise<string>((_, reject) => setTimeout(() => reject(new Error("timed out after 5 s")), 5000)),
    ]);
    return { name, ok: true, detail, ms: Date.now() - t };
  } catch (error) {
    return { name, ok: false, detail: error instanceof Error ? error.message.slice(0, 120) : "failed", ms: Date.now() - t };
  }
}

export async function runHealthChecks(): Promise<{ ok: boolean; checks: Check[]; at: string }> {
  const checks = await Promise.all([
    timed("Database", async () => {
      if (!hasDatabase) return "local storage (development)";
      const { adminDb } = await import("./supabase");
      const { error } = await adminDb().from("shops").select("id", { head: true, count: "exact" }).limit(1);
      if (error) throw new Error("not reachable");
      return "reachable";
    }),
    timed("New chatbots", async () => {
      // Saves a test chatbot in the database and undoes it at once (create_chatbot_selftest).
      if (!hasDatabase) return "local storage (development)";
      const { adminDb } = await import("./supabase");
      const { data, error } = await adminDb().rpc("create_chatbot_selftest");
      if (error) throw new Error("self-test unavailable");
      if (data !== "ok") throw new Error("creating a chatbot fails");
      return "can be created";
    }),
    timed("Answers from pages", async () => {
      // The full answer path without the model: find passages on the sample shop and reply.
      const [{ answerQuestion }, { demoShop, demoPages }] = await Promise.all([import("./answers"), import("./demo")]);
      const a = await answerQuestion(demoShop, demoPages, "Do you ship to Canada?", { searchOnly: true });
      if (a.unknown || !/canada/i.test(a.content)) throw new Error("did not find a known answer");
      return "working";
    }),
    timed("AI model", async () => {
      if (modelKilled()) throw new Error("switched off (answers come from page text)");
      if (!hasChatModel()) throw new Error("no provider configured");
      return "configured";
    }),
  ]);
  // The AI model being off is degraded, not down: answers still come from page text.
  const ok = checks.filter((c) => c.name !== "AI model").every((c) => c.ok);
  return { ok, checks, at: new Date().toISOString() };
}
