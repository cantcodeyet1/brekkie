import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, setToken, useApi } from '../api.js';
import { THEMES, themeGradient } from '../themes.js';
import { Avatar, Btn, ErrorMsg, I, SkPage, SkRows, Modal, Page, PathPick, Select, copyText, useToast } from '../ui.jsx';
import { PwPair, pwGood } from './Landing.jsx';
import { BulkInvite } from './Vpe.jsx';
import { PatternFields, datesFor, fmtDate, newPattern } from './Wizard.jsx';
import OnlineDetails from './OnlineDetails.jsx';
import AgendaTemplate from './AgendaTemplate.jsx';

/* ───────── the VPE's club page: at a glance, invite, meeting pattern, visitor access ───────── */
export default function Club() {
  const toast = useToast();
  const { data, error, loading, reload } = useApi('/account');
  const sum = useApi('/vpe/club/summary');
  const [pat, setPat] = useState(null);
  const [name, setName] = useState('');
  const [tm, setTm] = useState('');
  const [gd, setGd] = useState(30);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [num, setNum] = useState(1);
  const ppl = useApi('/vpe/people');
  const look = useApi('/vpe/agenda-link');
  const sess = useApi('/session');
  const [bulk, setBulk] = useState(false);
  const [agenda, setAgenda] = useState(undefined);
  useEffect(() => { if (data) { setPat(data.club.pattern || newPattern()); setName(data.club.name); setTm(data.club.number || ''); setGd(data.club.guest_days || 30); setAgenda((a) => (a === undefined ? { profile: data.club.agenda_profile || { region: '', mission: '', officers: [] }, blocks: [], start: '' } : a)); } }, [data]);
  if (loading || !pat) return <Page title="Club" root wide full><SkPage stats={3} rows={4} pill={false} /></Page>;
  if (error) return <Page title="Club" root wide full><ErrorMsg error={error} /></Page>;

  const body = () => ({ name, number: tm, pattern: pat, guest_days: gd });
  const save = async () => {
    setBusy('save'); setErr('');
    try { await api('/vpe/club', { method: 'PUT', body: body() }); toast('Saved'); reload(); } catch (e) { setErr(e.message); } finally { setBusy(''); }
  };
  const saveAgenda = async () => {
    setBusy('agenda'); setErr('');
    try {
      if (agenda) await api('/vpe/club/agenda-template', { method: 'POST', body: agenda });
      else await api('/vpe/club', { method: 'PUT', body: { ...body(), agenda_profile: null } });
      toast(agenda ? 'Agenda details saved' : 'Back to the standard agenda page'); reload();
    } catch (e) { setErr(e.message); } finally { setBusy(''); }
  };
  const removeTemplate = async () => {
    setBusy('agenda'); setErr('');
    try { await api('/vpe/club/agenda-template', { method: 'POST', body: { remove_template: true } }); toast('Back to the standard agenda'); reload(); } catch (e) { setErr(e.message); } finally { setBusy(''); }
  };
  const make = async () => {
    setBusy('make'); setErr('');
    try { await api('/vpe/club', { method: 'PUT', body: body() }); const r = await api('/vpe/club/meetings', { method: 'POST', body: { firstNumber: num } }); toast(r.made ? `Created ${r.made} meetings` : 'You already have meetings for the next year'); reload(); sum.reload && sum.reload(); }
    catch (e) { setErr(e.message); } finally { setBusy(''); }
  };
  const sm = sum.data;
  const stat = (n, l, sub) => <div className="cl-st"><small>{l}</small><b>{n ?? '-'}</b><span>{sub}</span></div>;
  return (
    <Page title="Club" root wide full>
      <div className="rpage">
        <div className="rhead">
          <div>
            <p className="reyebrow">Your club</p>
            <h1 className="rtitle">{data.club.name}</h1>
            <p className="rsub">{data.club.pattern_text ? `${data.club.pattern_text}. ` : ''}Invite members, set your meeting pattern and choose how long visitors keep access.</p>
          </div>
        </div>

        <div className="cl-card">
          <div className="cl-stats">
            {stat(sm?.members, 'Members', 'In the club')}
            {stat(sm?.guests, 'Visitors', 'With access now')}
            {stat(sm?.ahead, 'Meetings', 'Still to come')}
            {stat(sm?.speeches, 'Speeches', 'Evaluated so far')}
          </div>

          <section className="cl-sec">
            <div className="cl-l"><h2>Invite members</h2><p>Members join by invite, sent on WhatsApp. Each invite lets one person choose a password and sign in. You can also invite one person from their profile.</p></div>
            <div className="cl-r">
              {(() => {
                const todo = (ppl.data || []).filter((p) => p.kind === 'member' && p.status !== 'inactive' && p.acct !== 'active' && p.id !== sess.data?.person?.id);
                const active = (ppl.data || []).filter((p) => p.kind === 'member' && p.acct === 'active').length;
                return (
                  <>
                    <p className="fine" style={{ margin: '0 0 12px' }}>{ppl.data ? `${active} signed in, ${todo.filter((p) => p.acct === 'invited').length} invited, ${todo.filter((p) => p.acct !== 'invited').length} not invited yet.` : 'Loading…'}</p>
                    <div className="cl-btns"><Btn onClick={() => setBulk(true)} disabled={!todo.length}>{todo.length ? `Send invites (${todo.length})` : 'Everyone is invited'}</Btn></div>
                    {bulk && <BulkInvite people={todo} club={data.club.name} onClose={() => setBulk(false)} onDone={ppl.reload} />}
                  </>
                );
              })()}
            </div>
          </section>

          <section className="cl-sec">
            <div className="cl-l"><h2>Visitors</h2><p>Visitors get a personal link when they are put in a role. They keep access for this long, and you can extend it from the Members page.</p></div>
            <div className="cl-r">
              <label className="fl" htmlFor="c-gd">Visitor access</label>
              <div className="cl-gd"><Select value={gd} onChange={(v) => setGd(Number(v))} options={[[7, '1 week'], [14, '2 weeks'], [30, '30 days'], [60, '60 days'], [90, '90 days']].map(([value, label]) => ({ value, label }))} /></div>
              <div className="cl-btns"><Btn onClick={save} disabled={busy === 'save'}>{busy === 'save' ? 'Saving…' : 'Save settings'}</Btn></div>
            </div>
          </section>

          <section className="cl-sec">
            <div className="cl-l"><h2>Club colour</h2><p>Colours the side bar, so you can tell your clubs apart at a glance when you run more than one.</p></div>
            <div className="cl-r">
              <div className="theme-pick" role="radiogroup" aria-label="Club colour">
                {THEMES.map((t) => <button type="button" key={t.key} role="radio" aria-checked={(sess.data?.theme || 'blue') === t.key} className={(sess.data?.theme || 'blue') === t.key ? 'on' : ''} title={t.name}
                  onClick={async () => { try { await api('/vpe/club/theme', { method: 'PUT', body: { theme: t.key } }); sess.reload(); window.dispatchEvent(new Event('brekkie-session')); toast(`${t.name} it is`); } catch (e) { toast(e.message); } }}>
                  <i style={{ background: themeGradient(t.key) }} />{t.name}</button>)}
              </div>
            </div>
          </section>

          <section className="cl-sec">
            <div className="cl-l"><h2>Your agenda</h2><p>Your club's area line and executive committee, drawn down the side of every agenda. The area comes from your club number.</p></div>
            <div className="cl-r">
              {data.club.agenda_template && !agenda?.file && (
                <div className="at-tpl">
                  <p className="fl" style={{ marginBottom: 6 }}>Using your Word file: {data.club.agenda_template.name}</p>
                  <div className="at-ro">{data.club.agenda_template.parts.map((x) => <span key={x.key} className={x.found ? 'ok' : 'miss'}>{x.found ? I.check : null}{x.label}</span>)}</div>
                  <button type="button" className="lnk" onClick={removeTemplate}>Stop using this file</button>
                </div>
              )}
              <div className="seg ss-seg" role="radiogroup" aria-label="Agenda design">
                {[['brekkie', 'Brekkie design'], ['speechaholic', 'Speechaholic design']].map(([v, l]) => <button type="button" key={v} role="radio" aria-checked={look.data?.design === v} className={look.data?.design === v ? 'on' : ''}
                  onClick={async () => { try { await api('/vpe/club/agenda-design', { method: 'PUT', body: { design: v } }); look.reload(); toast(l); } catch (e) { toast(e.message); } }}>{l}</button>)}
              </div>
              {look.data?.design === 'speechaholic' && <OnlineDetails value={look.data.online} onSaved={look.reload} />}
              <AgendaTemplate value={agenda || null} onChange={setAgenda} number={tm} members={ppl.data || []} />
              <label className="exco-sw">
                <input type="checkbox" role="switch" checked={!!data.club.exco_access}
                  onChange={async (e) => { const on = e.target.checked; try { await api('/vpe/club/exco-access', { method: 'PUT', body: { on } }); reload(); ppl.reload(); toast(on ? 'The exco can now manage the club' : 'Exco access switched off'); } catch (x) { toast(x.message); } }} />
                <i aria-hidden="true" />
                <span><b>Give the exco VPE access</b><small>Everyone on the saved list who is a member can manage the club, tagged with their office. Invite them from Members so they can sign in.</small></span>
              </label>
              {(agenda || data.club.agenda_profile) && <div className="cl-btns"><Btn onClick={saveAgenda} disabled={busy === 'agenda'}>{busy === 'agenda' ? 'Saving…' : agenda ? 'Save agenda details' : 'Use the standard page'}</Btn></div>}
            </div>
          </section>

          <section className="cl-sec">
            <div className="cl-l"><h2>When you meet</h2><p>Your pattern decides which meeting dates Brekkie creates. Existing meetings are never changed.</p></div>
            <div className="cl-r">
              <label className="fl" htmlFor="c-name">Club name</label>
              <input id="c-name" className="inp" value={name} onChange={(e) => setName(e.target.value)} />
              <label className="fl" htmlFor="c-tm">Club number <i>(shown on the agenda)</i></label>
              <input id="c-tm" className="inp cl-num" inputMode="numeric" maxLength={10} placeholder="e.g. 04647453" value={tm} onChange={(e) => setTm(e.target.value.replace(/\D/g, ''))} />
              <PatternFields value={pat} onChange={setPat} />
              <div className="cl-prev"><small>Next meetings</small><div>{datesFor(pat, new Date().toISOString().slice(0, 10) > pat.start ? new Date().toISOString().slice(0, 10) : pat.start, 6).map((d) => <span key={d}>{fmtDate(d)}</span>)}</div></div>
              {sm?.next && <p className="fine">Next up: meeting {sm.next.number}, {fmtDate(sm.next.date)}.</p>}
              <label className="fl" htmlFor="c-num">Number of your first meeting <i>(only used if you have none yet)</i></label>
              <input id="c-num" className="inp cl-num" type="number" min="1" value={num} onChange={(e) => setNum(Math.max(1, parseInt(e.target.value, 10) || 1))} />
              {err && <p className="err">{err}</p>}
              <div className="cl-btns">
                <Btn kind="ghost" onClick={save} disabled={busy === 'save'}>{busy === 'save' ? 'Saving…' : 'Save pattern'}</Btn>
                <Btn onClick={make} disabled={busy === 'make'}>{busy === 'make' ? 'Creating…' : 'Create the next 12 months of meetings'}</Btn>
              </div>
            </div>
          </section>
        </div>
      </div>
    </Page>
  );
}

/* the clubs this person can manage or belong to with one login: choosing one signs in to it */
export const switchClub = (c) => { setToken(c.token); window.location.assign(c.type === 'vpe' ? '/v' : '/m'); };
export function ClubSwitch({ clubs }) {
  const [open, setOpen] = useState(false);
  useEffect(() => { if (!open) return undefined; const f = () => setOpen(false); window.addEventListener('click', f); return () => window.removeEventListener('click', f); }, [open]);
  const cur = clubs.find((c) => c.current) || clubs[0];
  return (
    <div className="clubsw" onClick={(e) => e.stopPropagation()}>
      <button type="button" className="clubhead" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)} title="Switch club"><b>{cur.club}</b><span className="ch-c">{I.chev}</span></button>
      {open && <div className="rmenu clubsw-m" role="menu">{clubs.map((c) => <button type="button" role="menuitem" key={c.token} className={c.current ? 'on' : ''} onClick={() => (c.current ? setOpen(false) : switchClub(c))}><i className="swatch" style={{ background: themeGradient(c.theme) }} /><b>{c.club}</b><small>{c.type === 'vpe' ? 'VPE' : 'Member'}{c.current ? ' · here now' : ''}</small></button>)}<Link role="menuitem" className="clubsw-new" to="/start/club?another=1">{I.plus}<span>Start another club</span></Link></div>}
    </div>
  );
}

/* ───────── your account: email and password ───────── */
export function AccountModal({ account: data, onClose, onSignOut, showPath = false, admin = false, portal = false, vpe = false }) {
  const toast = useToast();
  const mine = useApi('/me/clubs');
  const cat = useApi('/pathways');
  const [f, setF] = useState({ email: '', current: '', password: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);
  useEffect(() => { if (data) setF((x) => ({ ...x, email: data.email, path_name: data.path_name, path_level: data.path_level })); }, [data]);
  const save = async () => {
    setBusy(true); setErr('');
    try { await api('/account', { method: 'PUT', body: f }); toast(data.has_password || f.password ? 'Account saved' : 'Saved'); onClose(); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal title="Your account" onClose={onClose}>
      {!data ? <div className="ac-sk"><SkRows n={4} pill={false} /></div> : (
        <div className="ac ac-in">
          <div className="ac-me">
            <Avatar name={data.name || ''} size={52} />
            <div><b>{data.name}</b><span>{data.club?.name}</span></div>
          </div>

          {mine.data?.clubs?.length > 1 && <section className="ac-sec">
            <h3>Your clubs</h3>
            <div className="ac-clubs">{mine.data.clubs.map((c) => <button type="button" key={c.token} className={c.current ? 'on' : ''} onClick={() => (c.current ? onClose() : switchClub(c))}><i className="swatch" style={{ background: themeGradient(c.theme) }} /><b>{c.club}</b><small>{c.type === 'vpe' ? 'VPE' : 'Member'}{c.current ? ' · here now' : ''}</small></button>)}</div>
          </section>}

          <section className="ac-sec">
            <h3>Sign in</h3>
            <label className="fl" htmlFor="a-email">Email</label>
            <input id="a-email" className="inp" type="email" value={f.email} onChange={(e) => setF((s) => ({ ...s, email: e.target.value }))} autoComplete="email" />
            {data.has_password && !pwOpen && (
              <div className="ac-pw">
                <span className="ac-pwl"><small>Password</small><b>••••••••</b></span>
                <button type="button" className="ac-chg" onClick={() => setPwOpen(true)}>Change password</button>
              </div>
            )}
            {(!data.has_password || pwOpen) && (
              <div className="ac-pwbox">
                {data.has_password && <div className="ac-pwh"><small>Change password</small><button type="button" className="lnk" onClick={() => { setPwOpen(false); setF((x) => ({ ...x, current: '', password: '', again: '' })); }}>Cancel</button></div>}
                {data.has_password && <><label className="fl" htmlFor="a-cur">Current password</label><input id="a-cur" className="inp" type="password" value={f.current} onChange={(e) => setF((s) => ({ ...s, current: e.target.value }))} autoComplete="current-password" /></>}
                {data.has_password && <p className="fl" style={{ marginBottom: 0 }}>New password</p>}
                <PwPair id="a-pw" value={f.password} again={f.again || ''} onChange={(e) => setF((s) => ({ ...s, password: e.target.value }))} onAgain={(e) => setF((s) => ({ ...s, again: e.target.value }))} />
                {!data.has_password && <p className="ac-note">Add a password so you can sign in with your email.</p>}
              </div>
            )}
          </section>

          {showPath && <section className="ac-sec">
            <h3>Your Pathways path</h3>
            <PathPick catalog={cat.data?.paths || []} pathName={f.path_name} level={f.path_level} onChange={(v) => setF((x) => ({ ...x, ...v }))} />
            <p className="ac-note">Fills in your path and level when you are down to speak. You can still change it for any speech.</p>
          </section>}

          {(portal || vpe || admin) && (
            <div className="ac-links">
              {portal && <Link to="/m" onClick={onClose}>{I.home} My member page</Link>}
              {(portal || vpe) && <Link to="/start/club?another=1" onClick={onClose}>{I.plus} Start another club</Link>}
              {vpe && <Link to="/v" onClick={onClose}>{I.back} Back to the VPE view</Link>}
              {admin && <Link to="/admin" onClick={onClose}>{I.chart} Super admin</Link>}
            </div>
          )}

          {err && <p className="err">{err}</p>}
          <div className="ac-foot">
            {onSignOut && <button type="button" className="ac-out2" onClick={onSignOut}>{I.out}<span>Sign out</span></button>}
            <span className="ac-fg" />
            <Btn kind="ghost" onClick={onClose}>Cancel</Btn>
            <Btn onClick={save} disabled={busy || !f.email.trim() || (!data.has_password && !pwGood(f.password, f.again || '')) || (data.has_password && !!f.password && !pwGood(f.password, f.again || ''))}>{busy ? 'Saving…' : 'Save'}</Btn>
          </div>
        </div>
      )}
    </Modal>
  );
}
