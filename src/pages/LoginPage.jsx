import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../data/AuthContext.jsx';
import { Arrived, Button, CourtLines, LadderArt, Loading } from '../components/ui.jsx';
import { friendlyError } from '../lib/people.js';

export default function LoginPage() {
  const { user, loading, orphaned, signIn, signUp, resetPassword } = useAuth();
  const [joining, setJoining] = useState(false);
  const [f, setF] = useState({ email: '', password: '', name: '', username: '' });
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!busy) return undefined;
    const t = setTimeout(() => setSlow(true), 6000);
    return () => { clearTimeout(t); setSlow(false); };
  }, [busy]);
  // Someone without a profile gets an explanation there.
  if (user || orphaned) return <Navigate to="/" replace />;
  // Not known yet whether this person is signed in, so don't flash a form at them.
  if (loading && !busy) return <Loading />;
  const bind = (key) => ({ value: f[key], onChange: (e) => setF((v) => ({ ...v, [key]: e.target.value })), required: true });
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setStatus(null);
    try { if (joining) await signUp(f.email, f.password, f.name, f.username); else await signIn(f.email, f.password); } catch (err) { setStatus({ bad: true, text: friendlyError(err) }); setBusy(false); }
  };
  const reset = async () => {
    if (!f.email) { setStatus({ bad: true, text: 'Type your email first, then tap this again.' }); return; }
    try { await resetPassword(f.email); setStatus({ text: 'Check your email for a link to set a new password.' }); } catch (err) { setStatus({ bad: true, text: friendlyError(err) }); }
  };
  return (
    <main className={`gate join ${busy && loading ? 'going' : ''}`}><CourtLines /><Arrived />
      <header><div><h1 className="display">Ladder</h1><p>There’s only one No. 1.</p></div><LadderArt /></header>
      <form className="card stack" onSubmit={submit}>
        {status && <p className={`notice ${status.bad ? 'error' : ''}`} role="alert">{status.text}</p>}
        {joining && <><label className="field">Name<input autoComplete="name" maxLength={40} {...bind('name')} /></label><label className="field">Username<input autoCapitalize="none" autoComplete="username" maxLength={24} {...bind('username')} /></label></>}
        <label className="field">Email<input type="email" autoComplete="email" {...bind('email')} /></label>
        <label className="field">Password<input type="password" minLength={joining ? 8 : 6} autoComplete={joining ? 'new-password' : 'current-password'} {...bind('password')} /></label>
        <Button type="submit" full disabled={busy} aria-busy={busy}>{busy ? <><span className="tball"><i /></span>{joining ? 'Joining' : 'Signing in'}</> : joining ? 'Ask to join' : 'Sign in'}</Button>
        {busy && slow && <p className="small soft" role="status" style={{ textAlign: 'center' }}>Slow signal. Still trying.</p>}
        <div className="between" style={{ flexWrap: 'wrap', gap: 0 }}><Button look="plain slim" onClick={() => { setJoining(!joining); setStatus(null); }}>{joining ? 'I have an account' : 'Join the ladder'}</Button>{!joining && <Button look="plain slim" onClick={reset}>Forgot password</Button>}</div>
      </form>
    </main>
  );
}
