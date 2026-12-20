import { PATH_CODES, parseCsv } from './roster.js';

/* The Toastmasters "Education Achievements" report: one award to a row, with Club, Award (PM1), Date and Member.
   It comes as .xlsx (or saved as .csv) and usually covers a whole district, so it is narrowed to one club number. */

const unxml = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&amp;/g, '&');
const textOf = (xml) => unxml([...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => m[1]).join(''));

/* an .xlsx is a zip of XML files: read its list of contents and unpack the ones asked for */
async function unzip(buf) {
  const v = new DataView(buf), u = new Uint8Array(buf), files = new Map();
  let end = u.length - 22;
  while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error('That file could not be read. Use the Education Achievements report as .xlsx or .csv.');
  let at = v.getUint32(end + 16, true);
  for (let i = 0; i < v.getUint16(end + 10, true); i++) {
    const method = v.getUint16(at + 10, true), size = v.getUint32(at + 20, true), nameLen = v.getUint16(at + 28, true);
    const local = v.getUint32(at + 42, true), name = new TextDecoder().decode(u.subarray(at + 46, at + 46 + nameLen));
    const from = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    files.set(name, { method, data: u.subarray(from, from + size) });
    at += 46 + nameLen + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
  }
  return async (name) => {
    const f = files.get(name);
    if (!f) return '';
    if (!f.method) return new TextDecoder().decode(f.data);
    return new Response(new Blob([f.data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
  };
}

/* the first sheet as rows of cells, by column */
async function sheetRows(buf) {
  const read = await unzip(buf);
  const shared = [...(await read('xl/sharedStrings.xml')).matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textOf(m[1]));
  return [...(await read('xl/worksheets/sheet1.xml')).matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)].map((row) => {
    const out = [];
    for (const c of row[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const col = /r="([A-Z]+)/.exec(c[1])?.[1] || '', type = /t="(\w+)"/.exec(c[1])?.[1], body = c[2] || '';
      const raw = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1] ?? '';
      const n = [...col].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
      if (n >= 0) out[n] = type === 's' ? shared[Number(raw)] || '' : type === 'inlineStr' ? textOf(body) : unxml(raw);
    }
    return out;
  });
}

/* month/day/year as written, or the day number Excel keeps a date as */
export function isoDate(v) {
  const s = String(v ?? '').trim();
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if (m) return `${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`;
  if (/^\d{5}(\.\d+)?$/.test(s)) return new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(s)) * 86400000).toISOString().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : '';
}

/* rows of cells to path level awards for one club; other awards (a DTM, say) are passed over */
export function awardsFrom(rows, clubNumber = '') {
  const head = rows.findIndex((r) => r.some((c) => /^award$/i.test(String(c || '').trim())));
  const cols = head < 0 ? [] : rows[head].map((c) => String(c || '').trim().toLowerCase());
  const at = (k) => cols.indexOf(k);
  if (head < 0 || at('member') < 0 || at('date') < 0) throw new Error('That report needs Award, Date and Member columns. Use the Education Achievements report.');
  const num = (v) => String(v || '').replace(/\D/g, '').replace(/^0+/, '');
  const out = [];
  for (const r of rows.slice(head + 1)) {
    if (num(clubNumber) && at('club') >= 0 && num(r[at('club')]) !== num(clubNumber)) continue;
    const m = /^([A-Z]{2})([1-5])$/.exec(String(r[at('award')] || '').trim().toUpperCase());
    const path = m && PATH_CODES[m[1]], date = isoDate(r[at('date')]), name = String(r[at('member')] || '').trim();
    // some rows give only a member number ("01234567 - Name unavailable"): that number is also on the roster
    const no = /^0*(\d{5,})\s*-/.exec(name)?.[1];
    if (path && date && name) out.push({ name, path, level: Number(m[2]), date, ...(no ? { member_no: no } : {}) });
  }
  return out;
}

export async function readAchievements(file, clubNumber) {
  if (/\.csv$/i.test(file.name)) {
    const list = parseCsv(await file.text());
    const cols = list.length ? Object.keys(list[0]) : [];
    return awardsFrom([cols, ...list.map((r) => cols.map((c) => r[c]))], clubNumber);
  }
  return awardsFrom(await sheetRows(await file.arrayBuffer()), clubNumber);
}

/* names as the two reports write them: titles after a comma and lone middle initials set aside */
export const nameKey = (n) => String(n || '').split(',')[0].toLowerCase().replace(/\./g, ' ').split(/\s+/).filter((w) => w.length > 1).join(' ');

/* the roster name an award belongs to: by member number, else the same name, else the only one with that surname and first initial */
export function matchMember(award, members) {
  const byNo = award.member_no && members.find((m) => m.member_no === award.member_no);
  return byNo ? byNo.name : matchName(award.name, members.map((m) => m.name));
}
export function matchName(name, names) {
  const key = nameKey(name), exact = names.find((n) => nameKey(n) === key);
  if (exact) return exact;
  const ends = (k) => [k.split(' ')[0]?.[0], k.split(' ').at(-1)].join(' ');
  const close = names.filter((n) => ends(nameKey(n)) === ends(key));
  return close.length === 1 ? close[0] : '';
}

/* put the awards on the member each was given to (`to`), latest first: the latest one says which path they are on */
export function withAwards(rows, items) {
  return rows.map((r) => ({ ...r, awards: items.filter((a) => a.to === r.name).sort((a, b) => b.date.localeCompare(a.date)).map(({ path, level, date }) => ({ path, level, date })) }));
}
