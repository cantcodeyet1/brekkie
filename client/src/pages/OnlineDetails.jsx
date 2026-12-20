import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Btn, Select, useToast } from '../ui.jsx';
import { ZONES } from '../zones.js';

const BLANK = { slogan: '', platform: 'Zoom', meeting_id: '', passcode: '', zone: 'Asia/Shanghai', wechat: '', whatsapp: '', note: '' };

/* a QR picture made small enough to keep with the club's details */
const small = (file) => new Promise((ok, no) => {
  const url = URL.createObjectURL(file), img = new Image();
  img.onload = () => {
    const k = Math.min(1, 360 / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url); ok(c.toDataURL('image/png'));
  };
  img.onerror = () => { URL.revokeObjectURL(url); no(new Error('That file is not a picture')); };
  img.src = url;
});

/* what the Speechaholic sheet shows about joining: tagline, online room, the time zone of the running order, QR codes */
export default function OnlineDetails({ value, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState(BLANK);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setF({ ...BLANK, ...(value || {}) }); }, [JSON.stringify(value)]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));
  const pick = (k) => async (e) => { const file = e.target.files?.[0]; e.target.value = ''; if (!file) return; try { const data = await small(file); setF((s) => ({ ...s, [k]: data })); } catch (x) { toast(x.message); } };
  const save = async () => {
    setBusy(true);
    try { await api('/vpe/club/agenda-online', { method: 'PUT', body: f }); toast('Meeting details saved'); onSaved?.(); } catch (e) { toast(e.message); } finally { setBusy(false); }
  };
  const field = (k, label, ph) => <div><label className="fl" htmlFor={`on-${k}`}>{label}</label><input id={`on-${k}`} className="inp" value={f[k]} placeholder={ph} onChange={set(k)} /></div>;
  return (
    <div className="odet">
      {field('slogan', 'Club tagline', 'e.g. Building Relations. Sharing Growth.')}
      <div className="two">{field('platform', 'Platform', 'Zoom')}{field('meeting_id', 'Meeting ID', '')}</div>
      <div className="two">{field('passcode', 'Passcode', '')}<div><label className="fl">Times are in</label><Select label="Time zone" searchable value={f.zone} options={ZONES.map(([v, l]) => ({ value: v, label: l }))} onChange={(zone) => setF((s) => ({ ...s, zone }))} /></div></div>
      <p className="fine">Anyone with the shared link can see the meeting ID and passcode.</p>
      <div className="two">
        {[['wechat', 'WeChat QR'], ['whatsapp', 'WhatsApp QR']].map(([k, l]) => (
          <div key={k}>
            <p className="fl">{l}</p>
            {f[k] ? <div className="odet-qr"><img src={f[k]} alt={l} /><button type="button" className="lnk" onClick={() => setF((s) => ({ ...s, [k]: '' }))}>Remove</button></div>
              : <label className="lnk odet-up">Add picture<input type="file" accept="image/*" onChange={pick(k)} /></label>}
          </div>
        ))}
      </div>
      {field('note', 'Line under the QR codes', 'e.g. Scan to reach our VPM')}
      <div className="cl-btns"><Btn onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save meeting details'}</Btn></div>
    </div>
  );
}
