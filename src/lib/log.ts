/** One JSON line per event. Never pass secrets or raw prompts. */
export function logEvent(
  event: string,
  fields: Record<string, string | number | boolean | null | undefined> = {},
) {
  const payload: Record<string, string | number | boolean | null> = {
    ts: new Date().toISOString(),
    event,
  };
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined) payload[key] = value;
  }
  console.log(JSON.stringify(payload));
}
