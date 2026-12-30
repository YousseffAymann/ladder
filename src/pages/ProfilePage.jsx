import { useCallback, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { updateEmail, updatePassword } from 'firebase/auth';
import { Camera, Check, ChevronRight, LogOut, Users } from 'lucide-react';
import { auth } from '../config/firebase.js';
import { useAuth } from '../data/AuthContext.jsx';
import { useLeague } from '../data/LeagueContext.jsx';
import { Avatar, Button, CourtLines, Sheet, Tap } from '../components/ui.jsx';
import { SURFACES, friendlyError, initialsOf } from '../lib/people.js';
import { feel, play, setFeel } from '../lib/feel.js';
import { useCourt } from '../lib/useCourt.js';

// Shrinks a photo to a small square so it can live in the profile itself.
async function toAvatar(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const c = document.createElement('canvas'); c.width = 224; c.height = 224;
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    c.getContext('2d').drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 224, 224);
    return c.toDataURL('image/jpeg', 0.82);
  } catch { throw new Error('Couldn’t read that photo. Try a different one.'); } finally { URL.revokeObjectURL(url); }
}

function Toggle({ label, value, onChange }) {
  return <div className="between"><b>{label}</b><Tap><button className="switch" role="switch" aria-checked={value} aria-label={label} onClick={() => onChange(!value)} /></Tap></div>;
}

export default function ProfilePage() {
  const { user, signOut } = useAuth();
  const { me, byId, everyone, timeline, updateUser, users } = useLeague();
  const [name, setName] = useState(user.displayName || '');
  const [username, setUsername] = useState(user.username || '');
  const [email, setEmail] = useState(user.email || '');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [, refresh] = useState(0);
  const file = useRef(null);
  useCourt(byId[timeline.leader]);
  const closeLeaving = useCallback(() => setLeaving(false), []);
  const run = async (work, done) => { setBusy(true); setStatus(null); try { await work(); setStatus({ text: done }); } catch (e) { setStatus({ text: friendlyError(e), bad: true }); } setBusy(false); };
  const save = () => run(async () => {
    if (!name.trim() || !username.trim()) throw new Error('Name and username can’t be empty.');
    if (email.trim() !== user.email) await updateEmail(auth.currentUser, email.trim());
    if (password) { await updatePassword(auth.currentUser, password); setPassword(''); }
    await updateUser(user.id, { displayName: name.trim(), username: username.trim().replace(/^@/, ''), email: email.trim(), initials: initialsOf({ displayName: name }) });
  }, 'Saved');
  const photo = (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) run(async () => updateUser(user.id, { profileImage: await toAvatar(f) }), 'Photo updated'); };
  const flip = (key) => (v) => { setFeel({ [key]: v }); if (key === 'sound' && v) play.hit(0.7); refresh((n) => n + 1); };
  const pending = users.filter((u) => u.status === 'pending').length;
  return (
    <>
      <header className="court"><CourtLines />
        <div className="row" style={{ marginTop: 22, gap: 16 }}>
          <Tap><button onClick={() => file.current.click()} aria-label="Change photo" style={{ position: 'relative' }}><Avatar player={me || { initials: initialsOf(user), profileImage: user.profileImage }} size={84} /><span className="crown" style={{ width: 32, height: 32, right: -4, top: 'auto', bottom: -4 }}><Camera size={17} /></span></button></Tap>
          <div><h1 className="display" style={{ fontSize: '2rem' }}>{user.displayName?.trim()}</h1><p className="soft">@{user.username}</p></div>
        </div>
        <input ref={file} type="file" accept="image/*" hidden onChange={photo} />
      </header>
      <div className="sheet">
        {status && <p className={`notice ${status.bad ? 'error' : ''}`} style={status.bad ? undefined : { background: 'var(--card)' }} role="status">{status.text}</p>}
        {user.isAdmin && <Link to="/members" className="card between"><span className="row"><Users size={22} /><b>Members{pending ? ` (${pending} waiting)` : ''}</b></span><ChevronRight size={20} /></Link>}
        {me && <section><h2>Your court</h2><div className="card stack"><p className="small soft">When you’re No. 1, the whole app turns this color for everyone.</p>
          <div className="swatches">{Object.entries(SURFACES).map(([key, s]) => { const owner = everyone.find((p) => p.surfaceKey === key && p.id !== me.id); return <Tap key={key} full><button className="swatch" style={{ '--own': s.court }} aria-pressed={me.surfaceKey === key} aria-label={owner ? `${s.name}, taken by ${owner.name}` : s.name} disabled={!!owner || busy} onClick={() => run(() => updateUser(user.id, { surface: key }), `${s.name} is yours`)}>{me.surfaceKey === key && <Check />}</button></Tap>; })}</div>
          <p className="small"><b>{SURFACES[me.surfaceKey].name}</b></p></div></section>}
        <section><h2>Feel</h2><div className="card stack"><Toggle label="Sounds" value={feel.sound} onChange={flip('sound')} /><Toggle label="Haptics" value={feel.haptics} onChange={flip('haptics')} /></div></section>
        <section><h2>Account</h2><form className="card stack" onSubmit={(e) => { e.preventDefault(); save(); }}>
          <label className="field">Name<input value={name} maxLength={40} autoComplete="name" onChange={(e) => setName(e.target.value)} /></label>
          <label className="field">Username<input value={username} maxLength={24} autoCapitalize="none" autoComplete="username" onChange={(e) => setUsername(e.target.value)} /></label>
          <label className="field">Email<input type="email" value={email} autoComplete="email" onChange={(e) => setEmail(e.target.value)} /></label>
          <label className="field">New password<input type="password" value={password} minLength={8} autoComplete="new-password" placeholder="Leave empty to keep yours" onChange={(e) => setPassword(e.target.value)} /></label>
          <Button type="submit" full disabled={busy}>{busy ? 'Saving' : 'Save changes'}</Button></form></section>
        <section><Button look="quiet" full onClick={signOut} style={{ background: 'var(--card)' }}><LogOut />Sign out</Button>{!user.isAdmin && <Button look="danger" full onClick={() => setLeaving(true)}>Leave the ladder</Button>}</section>
      </div>
      <Sheet open={leaving} onClose={closeLeaving} title="Leave the ladder?">
        <p>You’ll be signed out and dropped from the rankings. Sessions you played stay in the history, because they’re your rival’s too. An admin can let you back in.</p>
        <Button full look="quiet" onClick={closeLeaving}>Stay</Button>
        <Button full look="danger" disabled={busy} onClick={() => run(async () => { await updateUser(user.id, { status: 'left' }); await signOut(); }, '')}>Leave</Button>
      </Sheet>
    </>
  );
}
