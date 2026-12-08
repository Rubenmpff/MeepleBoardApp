/** Local calendar fields, never a UTC string slice or the session's clock time. */
export function withLocalDay(current: Date, day: Date): Date {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(),
    current.getHours(), current.getMinutes(), current.getSeconds(), current.getMilliseconds());
}

export function withLocalTime(current: Date, time: Date): Date {
  return new Date(current.getFullYear(), current.getMonth(), current.getDate(),
    time.getHours(), time.getMinutes(), time.getSeconds(), time.getMilliseconds());
}

export function initialSessionMatchDate(session: { scheduledStartDate?: string | null; startDate?: string | null; endDate?: string | null }, current: Date): Date {
  // startDate is historically creation time; prefer the scheduled session day.
  let result = current;
  for (const raw of [session.scheduledStartDate, session.startDate]) {
    if (!raw) continue;
    const day = new Date(raw);
    if (Number.isFinite(day.getTime())) { result = withLocalDay(current, day); break; }
  }
  // A forgotten match in an ended session (SESS-ESQ01) is dated within it: never after its end.
  const end = session.endDate ? new Date(session.endDate) : null;
  return end && Number.isFinite(end.getTime()) && result > end ? new Date(end.getTime() - 60000) : result;
}
