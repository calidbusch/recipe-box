// Helpers for cook mode: find cooking times in a step so they can become timers.

// "6 minutes", "25 to 35 minutes", "3 to 5 more minutes", "1 hour", "1 hr", "10 mins".
const TIME = /(\d+)(?:\s*(?:to|-|–)\s*(\d+))?\s+(?:more\s+)?(minutes?|mins?|hours?|hrs?)\b/gi;

// Returns [{ start, end, text, seconds, label }] for each time in the text.
// A range starts the timer at its low end, the time to start checking.
export function findTimes(text) {
  const out = [];
  for (const m of text.matchAll(TIME)) {
    const n = Number(m[1]);
    const hours = /^h/i.test(m[3]);
    const seconds = n * (hours ? 3600 : 60);
    if (!seconds) continue;
    out.push({ start: m.index, end: m.index + m[0].length, text: m[0], seconds, label: `${n} ${hours ? "hr" : "min"}` });
  }
  return out;
}

// 75 -> "1:15", 3725 -> "1:02:05"
export function formatClock(total) {
  const s = Math.max(0, Math.ceil(total));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const pad = (x) => String(x).padStart(2, "0");
  return h ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
}
