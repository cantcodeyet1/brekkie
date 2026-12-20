// the executive committee from the club's settings: who holds which office, and (when the VPE switches it on) VPE access for them

/* a name as two lists might write it: credentials after a comma and lone middle initials set aside */
export const nameKey = (n) => String(n || '').split(',')[0].toLowerCase().replace(/\./g, ' ').split(/\s+/).filter((w) => w.length > 1).join(' ');

const officersOf = (profile) => {
  let p = profile;
  if (typeof p === 'string') { try { p = JSON.parse(p); } catch { p = null; } }
  return (p?.officers || []).filter((o) => o.role && o.name);
};
export const officerList = (profile) => JSON.stringify(officersOf(profile).map((o) => [o.role, nameKey(o.name)]));

/* Each member's office tag follows the list. With access switched on, everyone on it manages the club as committee;
   access given this way is taken back when they leave the list or it is switched off. The VPE's own access is never touched. */
export async function syncExco(q, clubId) {
  const [club] = await q('select agenda_profile, exco_access from clubs where id=$1', [clubId]);
  const officers = officersOf(club?.agenda_profile);
  for (const p of await q(`select id, name, is_vpe, committee, exco_access, exco_role from people where club_id=$1 and kind='member' and status<>'inactive'`, [clubId])) {
    const role = officers.find((o) => nameKey(o.name) === nameKey(p.name))?.role || null;
    if (role !== p.exco_role) await q('update people set exco_role=$1 where id=$2', [role, p.id]);
    const wanted = !!club.exco_access && !!role;
    if (wanted && !p.is_vpe) await q('update people set is_vpe=true, committee=true, exco_access=true where id=$1', [p.id]);
    else if (!wanted && p.exco_access) await q('update people set is_vpe=false, committee=false, exco_access=false where id=$1 and committee', [p.id]);
  }
}
