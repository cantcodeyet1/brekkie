// the places a visitor can read the agenda's times in, and the shift between two of them on a given day
export const ZONES = [
  ['Pacific/Honolulu', 'US (Hawaii)'], ['America/Los_Angeles', 'US (Los Angeles)'], ['America/Denver', 'US (Denver)'], ['America/Chicago', 'US (Chicago)'], ['America/New_York', 'US (New York)'],
  ['America/Sao_Paulo', 'Brazil (São Paulo)'], ['Europe/London', 'UK (London)'], ['Europe/Paris', 'Central Europe (Paris)'], ['Africa/Johannesburg', 'South Africa (Johannesburg)'], ['Africa/Harare', 'Zimbabwe (Harare)'],
  ['Europe/Moscow', 'Russia (Moscow)'], ['Asia/Dubai', 'UAE (Dubai)'], ['Asia/Kolkata', 'India (Kolkata)'], ['Asia/Bangkok', 'Thailand (Bangkok)'], ['Asia/Jakarta', 'Indonesia (Jakarta)'], ['Asia/Makassar', 'Indonesia (Makassar / Bali)'],
  ['Asia/Kuala_Lumpur', 'Malaysia (Kuala Lumpur)'], ['Asia/Singapore', 'Singapore'], ['Asia/Shanghai', 'China (Beijing)'], ['Asia/Tokyo', 'Japan (Tokyo)'], ['Asia/Seoul', 'South Korea (Seoul)'], ['Australia/Sydney', 'Australia (Sydney)'], ['Pacific/Auckland', 'New Zealand (Auckland)'],
];

/* minutes ahead of UTC that a zone is on that day (noon, so a clock change in the night does not matter) */
function offset(zone, date) {
  const at = new Date(`${date}T12:00:00Z`);
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(at).map((x) => [x.type, Number(x.value)]));
  return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - at.getTime()) / 60000);
}
export const shiftBetween = (from, to, date) => (from && to && date ? offset(to, date) - offset(from, date) : 0);

/* "1930" moved by some minutes, round the clock */
export const moved = (hhmm, by) => {
  const t = String(hhmm || '');
  if (!by || !/^\d{4}$/.test(t)) return t;
  const m = (((+t.slice(0, 2)) * 60 + (+t.slice(2)) + by) % 1440 + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}${String(m % 60).padStart(2, '0')}`;
};
