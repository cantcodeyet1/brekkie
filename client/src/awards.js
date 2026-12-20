import { PATH_CODES } from './roster.js';

/* awards pasted one to a line: "Ann Lee, PM1, 09/28/2026". Commas or tabs; the date is month/day/year, as Toastmasters writes it. */
export function parseAwards(text) {
  return String(text || '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean).map((line) => {
    const m = /^(.+?)[\t,;]\s*([A-Za-z]{2})\s?([1-5])[\t,; ]+(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(line);
    const path = m && PATH_CODES[m[2].toUpperCase()];
    if (!path) return { line, ok: false };
    return { line, ok: true, name: m[1].trim(), path, level: Number(m[3]), date: `${m[6]}-${m[4].padStart(2, '0')}-${m[5].padStart(2, '0')}` };
  });
}
