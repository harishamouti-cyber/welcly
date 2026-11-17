import type { Shop } from "./types";

function part(now: Date, timeZone: string, type: Intl.DateTimeFormatPartTypes) {
  return (
    new Intl.DateTimeFormat("en-GB", {
      timeZone,
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .find((item) => item.type === type)?.value || ""
  );
}

/** True when the shop published hours and the clock is outside them (Mon–Fri). */
export function shopIsClosed(shop: Pick<Shop, "hours_open" | "hours_close" | "hours_tz">, now = new Date()) {
  const open = shop.hours_open;
  const close = shop.hours_close;
  if (!open || !close || !/^\d{2}:\d{2}$/.test(open) || !/^\d{2}:\d{2}$/.test(close))
    return false;
  const zone = shop.hours_tz || "America/Toronto";
  const weekday = part(now, zone, "weekday");
  if (["Sat", "Sun"].includes(weekday)) return true;
  const clock = `${part(now, zone, "hour")}:${part(now, zone, "minute")}`;
  if (open <= close) return clock < open || clock >= close;
  return clock < open && clock >= close;
}
