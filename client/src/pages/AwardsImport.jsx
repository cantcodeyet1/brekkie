import { useRef, useState } from 'react';
import { matchMember, readAchievements } from '../achievements.js';
import { PATH_CODES } from '../roster.js';
import { I, Select } from '../ui.jsx';

const code = (path) => Object.keys(PATH_CODES).find((c) => PATH_CODES[c] === path);
const day = (d) => new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/* Upload the Education Achievements report and check who each award belongs to. `items` are the awards, each with the
   member it goes to (`to`); names the two reports spell differently are picked by hand. */
export default function AwardsImport({ members, clubNumber = '', items, onItems }) {
  const names = members.map((m) => m.name);
  const [err, setErr] = useState('');
  const file = useRef(null);
  const read = async (f) => {
    setErr('');
    if (!f) return;
    try {
      const list = await readAchievements(f, clubNumber);
      if (!list.length) throw new Error('No path awards for your club in that file.');
      onItems(list.map((a) => ({ ...a, to: matchMember(a, members) })));
    } catch (e) { setErr(e.message); }
  };
  const people = [...new Set(items.map((a) => a.name))];
  const give = (name, to) => onItems(items.map((a) => (a.name === name ? { ...a, to } : a)));
  const options = [{ value: '', label: 'Leave out' }, ...[...names].sort().map((n) => ({ value: n, label: n }))];
  const left = people.filter((p) => !items.find((a) => a.name === p).to).length;
  return (
    <div className="ri">
      <input ref={file} type="file" accept=".xlsx,.csv" hidden onChange={(e) => { read(e.target.files?.[0]); e.target.value = ''; }} />
      {!items.length ? (
        <button type="button" className="ri-drop" onClick={() => file.current?.click()}
          onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); read(e.dataTransfer.files?.[0]); }}>
          <span className="ri-ic">{I.plus}</span>
          <b>Choose your Education Achievements report</b>
          <small>The .xlsx or .csv with Award, Date and Member columns. A district report is fine: only your club is read.</small>
        </button>
      ) : (
        <>
          <div className="ri-bar">
            <span className="ri-sum"><b>{items.filter((a) => a.to).length}</b> of {items.length} awards matched{left > 0 && <i className="ri-chip">{left} {left === 1 ? 'name' : 'names'} to check</i>}</span>
            <button type="button" className="lnk" onClick={() => onItems([])}>Choose a different file</button>
          </div>
          <ul className="ri-list">
            {people.map((p) => {
              const mine = items.filter((a) => a.name === p);
              return (
                <li key={p} className="ri-aw">
                  <span className="ri-t"><b>{mine[0].member_no ? `Member ${mine[0].member_no}` : p}</b>{mine[0].member_no && <small>The report gives no name{mine[0].to ? ', matched by member number' : ''}</small>}<span className="ri-awards">{mine.map((a) => <i className="ri-chip in" key={a.path + a.level}>{code(a.path)}{a.level} · {day(a.date)}</i>)}</span></span>
                  <Select sm value={mine[0].to} placeholder="Who is this?" options={options} onChange={(v) => give(p, v)} />
                </li>
              );
            })}
          </ul>
        </>
      )}
      {err && <p className="err">{err}</p>}
    </div>
  );
}
