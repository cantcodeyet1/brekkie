// Credentials such as "IP2" say which path and the highest level finished on it
const CODES = {
  PM: 'Presentation Mastery', EH: 'Engaging Humor', DL: 'Dynamic Leadership', MS: 'Motivational Strategies',
  TC: 'Team Collaboration', LD: 'Leadership Development', SR: 'Strategic Relationships', PI: 'Persuasive Influence',
  VC: 'Visionary Communication', EC: 'Effective Coaching', IP: 'Innovative Planning',
};

/* the path someone is still working through: a code under level 5, the furthest along if there are several. A finished
   path (level 5) says nothing about what they are doing now. */
export function currentFromCredential(cred) {
  const found = String(cred || '').toUpperCase().split(/[\s,;/]+/).map((t) => /^([A-Z]{2})([1-4])$/.exec(t)).filter((m) => m && CODES[m[1]]);
  const best = found.sort((a, b) => Number(b[2]) - Number(a[2]))[0];
  return best ? { path: CODES[best[1]], done: Number(best[2]) } : null;
}

/* give members with no path the one their credential shows, once: a path the VPE later clears stays cleared */
export async function pathsFromCredentials(q, clubId) {
  for (const p of await q(`select id, credential from people where club_id=$1 and kind='member' and path_name is null and cred_read is not true`, [clubId])) {
    const c = currentFromCredential(p.credential);
    if (c && (await q('select 1 as x from path_projects where path=$1 limit 1', [c.path])).length) {
      for (let l = 1; l <= c.done; l++) await q('insert into member_levels(person_id, path, level, done_on) values ($1,$2,$3,null) on conflict do nothing', [p.id, c.path, l]);
      await q('update people set path_name=$1, path_level=$2 where id=$3', [c.path, c.done + 1, p.id]);
    }
    if (String(p.credential || '').trim()) await q('update people set cred_read=true where id=$1', [p.id]);
  }
}
