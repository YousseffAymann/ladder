import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../data/AuthContext.jsx';
import { Button, CourtLines, Mark } from '../components/ui.jsx';
import { friendlyError } from '../lib/people.js';

export default function LoginPage() {
  const { user, signIn, signUp, resetPassword } = useAuth();
  const [joining, setJoining] = useState(false);
  const [f, setF] = useState({ email: '', password: '', name: '', username: '' });
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null);
  if (user) return <Navigate to="/" replace />;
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
    <main className="gate"><CourtLines />
      <div><Mark style={{ width: 64, height: 64 }} /><h1 className="display">Ladder</h1><p style={{ fontSize: '1.125rem', marginTop: 8 }}>There’s only one No. 1.</p></div>
      <form className="card stack" onSubmit={submit}>
        {status && <p className={`notice ${status.bad ? 'error' : ''}`} role="alert">{status.text}</p>}
        {joining && <><label className="field">Name<input autoComplete="name" maxLength={40} {...bind('name')} /></label><label className="field">Username<input autoCapitalize="none" autoComplete="username" maxLength={24} {...bind('username')} /></label></>}
        <label className="field">Email<input type="email" autoComplete="email" {...bind('email')} /></label>
        <label className="field">Password<input type="password" minLength={joining ? 8 : 6} autoComplete={joining ? 'new-password' : 'current-password'} {...bind('password')} /></label>
        <Button type="submit" full disabled={busy}>{busy ? 'One moment' : joining ? 'Ask to join' : 'Sign in'}</Button>
        <div className="between" style={{ flexWrap: 'wrap', gap: 0 }}><Button look="plain slim" onClick={() => { setJoining(!joining); setStatus(null); }}>{joining ? 'I have an account' : 'Join the ladder'}</Button>{!joining && <Button look="plain slim" onClick={reset}>Forgot password</Button>}</div>
      </form>
    </main>
  );
}
