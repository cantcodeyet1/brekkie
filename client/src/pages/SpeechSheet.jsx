// The agenda in the Speechaholic design (speechaholic.online, by BRICS+ Advanced Online Toastmasters, used with its author's
// permission), drawn from Brekkie's own data: the roster and the running order.
import { useLayoutEffect, useRef, useState } from 'react';
import { maxMinutes, shown, toHhmm } from './agendaTimes.js';
import { moved } from '../zones.js';

const MISSION = 'We provide a supportive and positive learning experience in which members are empowered to develop communication and leadership skills, resulting in greater self-confidence and personal growth.';
const HOLDER = { TMOD: 'tmod', 'General Evaluator': 'ge', Grammarian: 'grammarian', 'Ah Counter': 'ah', Timer: 'timer', 'Table Topics Master': 'ttm' };

const plus = (t, min) => { const m = (+String(t).slice(0, 2)) * 60 + (+String(t).slice(2)) + min; return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}${String(m % 60).padStart(2, '0')}`; };
const range = (t, min) => (min ? `${shown(t)} – ${shown(plus(t, min))}` : shown(t));
/* "Pat Lee, DTM" is a name and a title */
const split = (v) => { const [name, ...rest] = String(v || '').split(', '); return [name, rest.join(', ')]; };
const lights = (max) => (!max ? null : max <= 2 ? [1, 1.5, 2] : max === 3 ? [1, 2.5, 3] : [max - 2, max - 1, max]);
const speechLights = (length) => { const n = (String(length || '').match(/\d+/g) || []).map(Number); if (!n.length) return [5, 6, 7]; const lo = Math.min(...n), hi = Math.max(...n); return [lo, (lo + hi) / 2, hi]; };

/* the running order as the table's rows, under the headings the design uses */
function rowsOf(a, shift = 0) {
  const span = (t, min) => range(moved(t, shift), min);
  const out = [];
  let section = '';
  const head = (label, note) => { if (label !== section) { section = label; if (label) out.push({ head: label, note, key: `h-${label}-${out.length}` }); } };
  const who = (owner) => split(a.roles[HOLDER[owner]] || owner);
  const item = (b) => {
    if (b.type === 'reports') {
      head('Evaluations', 'Hosted by the General Evaluator');
      let t = b.time;
      a.reports.items.forEach((r) => {
        const min = parseInt(r.min, 10) || 0, holder = r.role === 'General Evaluator' ? r.role : r.role;
        const [name, title] = who(holder);
        out.push({ key: `${b.id}-${r.role}`, time: span(t, min), session: r.role === 'General Evaluator' ? 'General Evaluation' : `${r.role}’s Report`, role: name, title, lights: lights(min) });
        t = plus(t, min);
      });
      return;
    }
    const min = parseInt(b.min, 10) || 0;
    head(/table topics/i.test(b.title) ? 'Table Topics' : /evaluat/i.test(b.title) ? 'Evaluations' : /break/i.test(b.title) ? 'Break and Networking' : /(final remarks|closing|awards|business|adjourn)/i.test(b.title) ? 'Closing' : '', /evaluat/i.test(b.title) ? 'Hosted by the General Evaluator' : '');
    const [name, title] = who(b.owner);
    out.push({ key: b.id, time: span(b.time, min), session: b.title, note: b.topic, role: name, title, lights: /break/i.test(b.title) ? null : lights(min), only: /break/i.test(b.title) ? min : 0 });
  };
  a.before.forEach(item);
  (a.speeches || []).forEach((s, i) => {
    head('Prepared Speeches');
    const [name, title] = split(s.name);
    const max = s.length ? maxMinutes(s.length) : 7;
    out.push({ key: `s-${s.role_id}`, time: span(s.time, max), session: `Prepared Speech ${i + 1}`, note: [s.project_line, s.project_name].filter(Boolean).join(' · '), extra: s.evaluator && `Evaluator: ${s.evaluator}`, role: name, title: s.title || title, lights: speechLights(s.length) });
  });
  a.after.forEach(item);
  return out;
}

const Dot = ({ c, children }) => <span><i className={c} />{children}</span>;

export default function SpeechSheet({ club, agenda: a, number, shift = 0, dark = false, zonePicker = null }) {
  const on = club.online || {};
  const box = useRef();
  const [w, setW] = useState(960);
  useLayoutEffect(() => {
    const el = box.current, see = () => setW(el.clientWidth || 960);
    see();
    const ro = new ResizeObserver(see); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const narrow = w < 430, zoom = !narrow && w < 960 ? w / 960 : 1;
  const rows = rowsOf(a, shift);
  const total = toHhmm(a.start) && toHhmm(a.ends) ? ((+a.ends.slice(0, 2)) * 60 + (+a.ends.slice(2))) - ((+a.start.slice(0, 2)) * 60 + (+a.start.slice(2))) : 0;
  return (
    <div ref={box} className="ss-box">
      <article className={'ss' + (narrow ? ' narrow' : '') + (dark ? ' dark' : '')} style={narrow ? undefined : { width: 960, zoom }}>
        <header className="ss-head">
          <img src="/toastmasters-logo.svg" alt="Toastmasters International logo" />
          <div>
            <h1>{club.name}</h1>
            {on.slogan && <p className="ss-slogan">{on.slogan}</p>}
            <p>{[a.region, club.number && `Club No. ${club.number}`].filter(Boolean).join(', ')}</p>
          </div>
        </header>
        <div className="ss-info">
          <div className="ss-info-l">
          <small>Meeting information</small>
          {number && <div><b>Meeting No.:</b> {number}</div>}
          {on.meeting_id && <><div><b>Platform:</b> {on.platform || 'Zoom'}</div><div><b>Meeting ID:</b> {on.meeting_id}</div>{on.passcode && <div><b>Passcode:</b> {on.passcode}</div>}</>}
          {club.venue && <div><b>Venue:</b> {club.venue}</div>}
          {a.quote && <div><i>{a.quote}</i></div>}
          <div><b>Next meeting:</b> {a.next.day} {a.next.month} {a.next.year}</div>
          </div>
          <div className="ss-info-r">
            {zonePicker}
            {(on.wechat || on.whatsapp) && (
              <div className="ss-qr">
                {[['wechat', 'WeChat'], ['whatsapp', 'WhatsApp']].filter(([k]) => on[k]).map(([k, l]) => <figure key={k}><img src={on[k]} alt={`${l} QR code`} /><figcaption>{l}</figcaption></figure>)}
              </div>
            )}
            {on.note && (on.wechat || on.whatsapp) && <p className="ss-qrnote">{on.note}</p>}
          </div>
        </div>
        <div className="ss-bar">
          <p><b>{a.theme || 'Regular Meeting'}</b><span>{a.date}</span></p>
          <span>{shown(moved(a.start, shift))} – {shown(moved(a.ends, shift))}</span>
        </div>
        <div className="ss-body">
          <div className="ss-main">
            <table>
              <thead><tr><th>Time</th><th>Session</th><th>Role</th><th>Title</th><th>Duration<div className="ss-dots"><Dot c="g">G</Dot><Dot c="y">Y</Dot><Dot c="r">R</Dot></div></th></tr></thead>
              <tbody>
                {rows.map((r) => (r.head ? (
                  <tr key={r.key} className="ss-section"><td colSpan={5}>{r.head}{r.note && <span>{r.note}</span>}</td></tr>
                ) : (
                  <tr key={r.key}>
                    <td className="ss-time">{r.time}</td>
                    <td className="ss-session">{r.session}{r.note && <small>{r.note}</small>}{r.extra && <small>{r.extra}</small>}</td>
                    <td className="ss-role">{r.role}</td>
                    <td className="ss-title">{r.title ? (/^(DTM|TM|[A-Z]{2}[1-5])$/.test(r.title) ? <em>{r.title}</em> : r.title) : '—'}</td>
                    <td className="ss-dur"><div className="ss-dots">{r.lights ? <><Dot c="g">{r.lights[0]}′</Dot><Dot c="y">{r.lights[1]}′</Dot><Dot c="r">{r.lights[2]}′</Dot></> : r.only ? <Dot c="r">{r.only}′</Dot> : null}</div></td>
                  </tr>
                )))}
              </tbody>
            </table>
            <div className="ss-sum"><span>{rows.filter((r) => !r.head).length} sessions</span><span>Total duration ≈ {Math.floor(total / 60)}h {total % 60}m</span></div>
          </div>
          <aside>
            {a.word && (
              <div className="ss-word">
                <h2>Word of the Day</h2>
                <p><b>{a.word.word}</b> <i>{a.word.pos}</i></p>
                {a.word.meaning && <p>{a.word.meaning}</p>}
                {a.word.example && <p>{a.word.example}</p>}
              </div>
            )}
            {a.officers.length > 0 && (
              <>
                <h2>Executive Committee</h2>
                <dl>{a.officers.map((o) => <div key={o.role}><dt>{o.role}:</dt><dd>{o.name}</dd></div>)}</dl>
              </>
            )}
            <div className="ss-mission"><h2>Club Mission</h2><p>{MISSION}</p></div>
          </aside>
        </div>
        <footer>Agenda design by BRICS+ Advanced Online Toastmasters · <a href="https://speechaholic.online" target="_blank" rel="noreferrer">speechaholic.online</a></footer>
      </article>
    </div>
  );
}
