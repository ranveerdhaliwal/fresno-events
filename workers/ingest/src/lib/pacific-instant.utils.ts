const PACIFIC = "America/Los_Angeles";

const pacificClock = new Intl.DateTimeFormat("en-CA", {
  timeZone: PACIFIC,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false
});

export function getPacificDateTimeParts(instant: Date): { date: string; hour: number; minute: number } {
  const parts = pacificClock.formatToParts(instant);

  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? "00";
  const year = get("year");
  const month = get("month");
  const day = get("day");

  return {
    date: `${year}-${month}-${day}`,
    hour: Number(get("hour")),
    minute: Number(get("minute"))
  };
}

/** Visit Fresno `eventDate` often ends with T06:59:59.000Z — end of that Pacific calendar day (11:59 PM PT). */
export function isVisitFresnoEndOfDayUtc(iso: string): boolean {
  const d = new Date(iso);
  return !Number.isNaN(d.getTime()) && d.getUTCHours() === 6 && d.getUTCMinutes() === 59;
}

/** Matches admin “empty start time = all-day” (`${date}T12:00:00Z`). */
/** Pacific calendar date with no known wall time — not a real noon start. */
export function dateOnlyStartTs(dateYmd: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateYmd)) {
    return null;
  }
  return new Date(`${dateYmd}T12:00:00.000Z`).toISOString();
}

export function instantFromPacificLocal(dateYmd: string, timeHHmm: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateYmd)) {
    return null;
  }

  const [hourRaw, minuteRaw] = timeHHmm.split(":").map(Number);
  const hour = hourRaw ?? 0;
  const minute = minuteRaw ?? 0;
  if (hour > 23 || minute > 59) {
    return null;
  }

  const [year, month, day] = dateYmd.split("-").map(Number);
  const wallTime = Date.UTC(year!, month! - 1, day!, hour, minute);

  // Try daylight time first to retain the earlier instant on a repeated fall hour.
  // Neither offset round-trips during the skipped spring hour.
  // Before standard time in 1883, Los Angeles used local mean time (UTC−07:52:58).
  // Our minute-resolution input rounds that offset up to the first matching UTC minute.
  const offsets = year! <= 1883 ? [420, 473, 480] : [420, 480];
  for (const offsetMinutes of offsets) {
    const probe = new Date(wallTime + offsetMinutes * 60_000);
    if (!Number.isFinite(probe.getTime())) return null;
    const pacific = getPacificDateTimeParts(probe);
    if (pacific.date === dateYmd && pacific.hour === hour && pacific.minute === minute) {
      return probe.toISOString();
    }
  }

  return null;
}
