/**
 * S04 — the response deadline suggested for a new session: 24 h before it, or, when the session starts sooner, halfway
 * between now and its start (never in the past), on a 5-minute mark. The API still checks it is before the session.
 */
export function suggestedDeadline(session: Date, now = new Date()): Date {
  const dayBefore = session.getTime() - 24 * 60 * 60 * 1000;
  const halfway = now.getTime() + (session.getTime() - now.getTime()) / 2;
  const at = new Date(Math.max(dayBefore, halfway));
  at.setMinutes(Math.ceil(at.getMinutes() / 5) * 5, 0, 0);
  return at.getTime() >= session.getTime() ? new Date(session.getTime() - 5 * 60 * 1000) : at;
}
