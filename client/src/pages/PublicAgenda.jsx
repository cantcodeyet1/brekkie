import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useApi } from '../api.js';
import { fmtDate } from '../data.js';
import { themeGradient } from '../themes.js';
import { Loading, Select } from '../ui.jsx';
import { shown } from './agendaTimes.js';
import SpeechSheet from './SpeechSheet.jsx';
import { ZONES, shiftBetween } from '../zones.js';

const keep = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { /* storage blocked */ } return null; };
const mine = () => { const z = Intl.DateTimeFormat().resolvedOptions().timeZone; return ZONES.some(([v]) => v === z) ? z : ''; };

/* the timing lights of a speech, from its length such as "5 - 7 min": green at the shortest, red at the longest */
function Lights({ length }) {
  const n = (String(length || '').match(/\d+/g) || []).map(Number);
  if (n.length < 2) return null;
  const lo = Math.min(...n), hi = Math.max(...n);
  return <span className="pa-lights" aria-label={`Green ${lo}, yellow ${(lo + hi) / 2}, red ${hi} minutes`}><i className="g">{lo}</i><i className="y">{(lo + hi) / 2}</i><i className="r">{hi}</i></span>;
}

function Row({ b, reports }) {
  return (
    <li>
      <time>{shown(b.time)}</time>
      <div>
        <b>{b.title}</b>
        {b.topic && <small>{b.topic}</small>}
        {b.type === 'reports' && <small>{reports.items.map((r) => `${r.role} ${r.min}`).join(' · ')}</small>}
      </div>
      <span><em>{b.owner}</em><small>{b.min}</small></span>
    </li>
  );
}

const ROLES = [['tmod', 'Toastmaster'], ['ge', 'General Evaluator'], ['ttm', 'Table Topics Master'], ['grammarian', 'Grammarian'], ['ah', 'Ah Counter'], ['timer', 'Timer']];

/* the one link a club shares: pick a meeting date, see its agenda. No sign-in. */
export default function PublicAgenda() {
  const { code } = useParams();
  const [query] = useSearchParams();
  const [picked, setPicked] = useState(query.get('meeting') || '');
  const { data: fresh, error } = useApi(`/public/agenda/${code}${picked ? `?meeting=${picked}` : ''}`);
  // while another date is on its way the last agenda stays on screen, dimmed, so the page does not blink
  const [kept, setKept] = useState(null);
  useEffect(() => { if (fresh) setKept(fresh); }, [fresh]);
  const data = fresh || kept, busy = !fresh && !!kept && !error;
  const [dark, setDark] = useState(() => { const v = keep('brekkie_agenda_dark'); return v ? v === '1' : !!window.matchMedia?.('(prefers-color-scheme: dark)').matches; });
  const [zone, setZone] = useState(() => keep('brekkie_agenda_zone') || mine());
  // ?print=1: the VPE asked for a PDF, so open the print window once the page is drawn
  useEffect(() => { if (data && query.get('print')) { const t = setTimeout(() => window.print(), 600); return () => clearTimeout(t); } }, [!!data]); // eslint-disable-line react-hooks/exhaustive-deps
  if (error) return <p className="pa-note">This agenda link is not working. Ask your club for the current one.</p>;
  if (!data) return <Loading />;
  const { club, meetings, agenda: a } = data;
  const going = busy && meetings.find((m) => String(m.id) === String(picked));
  const swap = (children) => (
    <div className={'pa-swap' + (busy ? ' busy' : '')} aria-busy={busy}>
      {busy && <p className="pa-wait" role="status"><i aria-hidden="true" />Loading {going ? fmtDate(going.date) : 'the agenda'}</p>}
      <div className="pa-swap-in">{children}</div>
    </div>
  );
  if (club.design === 'speechaholic') {
    const home = club.online?.zone || 'Asia/Shanghai', shown_ = zone || home, meet = meetings.find((m) => String(m.id) === String(data.meeting));
    const zonePicker = (
      <div className="ss-zone">
        <small>Display timezone</small>
        <Select label="Display timezone" searchable value={shown_} options={ZONES.map(([v, l]) => ({ value: v, label: l }))} onChange={(v) => { setZone(v); keep('brekkie_agenda_zone', v); }} />
      </div>
    );
    return (
      <div className={'pa pa-ss' + (dark ? ' dark' : '')}>
        {a && (
          <nav className="pa-bar">
            <Select className="pa-pick" label="Meeting date" value={picked || String(data.meeting)} onChange={setPicked} options={meetings.map((m) => ({ value: String(m.id), label: fmtDate(m.date) }))} />
            <span className="pa-bar-r">
            <button type="button" className="ss-mode" aria-pressed={dark} onClick={() => { setDark(!dark); keep('brekkie_agenda_dark', dark ? '0' : '1'); }}>{dark ? '☀ Light' : '☾ Dark'}</button>
            <button type="button" className="ss-print" onClick={() => window.print()}>Print / PDF</button>
            </span>
          </nav>
        )}
        {a ? swap(<SpeechSheet club={club} agenda={a} number={meet?.number} dark={dark} zonePicker={zonePicker} shift={shiftBetween(home, shown_, meet?.date)} />) : <p className="pa-note">No meetings yet.</p>}
      </div>
    );
  }
  return (
    <div className="pa">
      <header className="pa-head" style={{ background: themeGradient(club.theme) }} data-theme={club.theme}>
        <div className="pa-in">
          <div><h1>{club.name}</h1><p>{[club.number && `Club ${club.number}`, a?.region].filter(Boolean).join(' · ')}</p></div>
          {a && <Select className="pa-pick" label="Meeting date" value={picked || String(data.meeting)} onChange={setPicked} options={meetings.map((m) => ({ value: String(m.id), label: fmtDate(m.date) }))} />}
        </div>
      </header>
      {!a ? <p className="pa-note">No meetings yet.</p> : swap(
        <main className="pa-in pa-body">
          <section className="pa-card pa-top">
            <p className="pa-date">{a.date} · {shown(a.start)} to {shown(a.ends)}</p>
            {a.theme && <h2>{a.theme}</h2>}
            {a.quote && <p className="pa-quote">{a.quote}</p>}
            <dl>{ROLES.map(([k, l]) => <div key={k}><dt>{l}</dt><dd>{a.roles[k] || 'Open'}</dd></div>)}</dl>
          </section>

          <section className="pa-card">
            <ol className="pa-list">
              {a.before.map((b) => <Row key={b.id} b={b} reports={a.reports} />)}
              {a.speeches?.map((s) => (
                <li key={s.role_id} className="sp">
                  <time>{shown(s.time)}</time>
                  <div>
                    <b>{s.title || s.project_name || 'Prepared speech'}</b>
                    <small>{[s.project_line, s.project_name].filter(Boolean).join(' · ')}</small>
                    {s.evaluator && <small>Evaluator: {s.evaluator}</small>}
                  </div>
                  <span><em>{s.name}</em><small>{s.length}</small><Lights length={s.length} /></span>
                </li>
              ))}
              {a.after.map((b) => <Row key={b.id} b={b} reports={a.reports} />)}
            </ol>
          </section>

          {a.word && (
            <section className="pa-card">
              <p className="pa-date">Word of the day</p>
              <h2>{a.word.word} <i>{a.word.pos}</i></h2>
              <p>{a.word.meaning}</p>
              {a.word.example && <p className="pa-quote">{a.word.example}</p>}
            </section>
          )}
          {a.officers.length > 0 && (
            <section className="pa-card">
              <p className="pa-date">Executive committee</p>
              <dl>{a.officers.map((o) => <div key={o.role}><dt>{o.role}</dt><dd>{o.name}</dd></div>)}</dl>
            </section>
          )}
          <p className="pa-next">Next meeting: {a.next.day} {a.next.month} {a.next.year}</p>
        </main>
      )}
    </div>
  );
}
