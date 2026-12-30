import { Component, lazy, Suspense, useCallback, useState } from 'react';
import { Navigate, NavLink, Outlet, Route, Routes, ScrollRestoration, useNavigate } from 'react-router-dom';
import { CircleDot, ListOrdered, PencilLine, Plus, Swords, Trophy } from 'lucide-react';
import { useAuth } from './data/AuthContext.jsx';
import { useLeague } from './data/LeagueContext.jsx';
import { Arrived, Button, CourtLines, LadderArt, Loading, Sheet, Tap } from './components/ui.jsx';
import { whenOpened } from './lib/opening.js';
import { later } from './lib/chunks.js';
import { play } from './lib/feel.js';
import { friendlyError } from './lib/people.js';
import HomePage from './pages/HomePage.jsx';
import LoginPage from './pages/LoginPage.jsx';

const pages = {
  RecordPage: () => import('./pages/RecordPage.jsx'),
  LivePage: () => import('./pages/LivePage.jsx'),
  SessionsPage: () => import('./pages/SessionsPage.jsx'),
  SessionPage: () => import('./pages/SessionPage.jsx'),
  RivalryPage: () => import('./pages/RivalryPage.jsx'),
  HonoursPage: () => import('./pages/HonoursPage.jsx'),
  RecapPage: () => import('./pages/RecapPage.jsx'),
  ProfilePage: () => import('./pages/ProfilePage.jsx'),
  MembersPage: () => import('./pages/MembersPage.jsx'),
};
const RecordPage = lazy(pages.RecordPage);
const LivePage = lazy(pages.LivePage);
const SessionsPage = lazy(pages.SessionsPage);
const SessionPage = lazy(pages.SessionPage);
const RivalryPage = lazy(pages.RivalryPage);
const HonoursPage = lazy(pages.HonoursPage);
const RecapPage = lazy(pages.RecapPage);
const ProfilePage = lazy(pages.ProfilePage);
const MembersPage = lazy(pages.MembersPage);
// Fetch the other screens once the app is open, so a tab never waits on the signal.
whenOpened(() => later(Object.values(pages)));

const Fetching = () => <div className="fetching" role="status"><span className="tball"><i /></span><span className="sr">Loading</span></div>;
const Message = ({ title, children }) => <main className="gate"><CourtLines /><LadderArt /><h1 className="display" style={{ fontSize: '2.5rem' }}>{title}</h1>{children}<Arrived /></main>;

class Boundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error) { console.error(error); }
  render() {
    if (!this.state.error) return this.props.children;
    return <Message title="Double fault"><p>Something broke on this screen. Your scores are safe.</p><button className="btn white" onClick={() => { window.location.href = '/'; }}>Reload Ladder</button></Message>;
  }
}

function Gate() {
  const { user, loading, orphaned, signOut } = useAuth();
  const league = useLeague();
  if (loading) return <Loading />;
  if (orphaned) return <Message title="No profile found"><p>This account isn’t part of the ladder. Sign out and join again with another email.</p><Button look="white" full onClick={signOut}>Sign out</Button></Message>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.status === 'pending') return <Message title="You’re in the queue"><p>An admin needs to let you in. This screen changes by itself when they do.</p><Button look="glass" full onClick={signOut}>Sign out</Button></Message>;
  if (user.status !== 'approved') return <Message title="You’re not in the ladder"><p>Ask an admin to let you back in.</p><Button look="white" full onClick={signOut}>Sign out</Button></Message>;
  if (league.error && !league.ready) return <Message title="Can’t reach the ladder"><p>{friendlyError(league.error)}</p><Button look="white" full onClick={() => window.location.reload()}>Try again</Button></Message>;
  if (!league.ready) return <Loading />;
  return <Outlet />;
}

function Shell() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { me, players, live } = useLeague();
  const close = useCallback(() => setOpen(false), []);
  const go = (to) => { setOpen(false); navigate(to); };
  const tab = (to, Icon, label) => <Tap full><NavLink to={to} end={to === '/'}><Icon />{label}</NavLink></Tap>;
  return (
    <div className="shell">
      <main><Suspense fallback={<Fetching />}><Outlet /><Arrived /></Suspense></main>
      {!live && <p className="catching" role="status"><span>Showing saved scores until your signal is back</span></p>}
      <nav className="nav" aria-label="Main">
        {tab('/', CircleDot, 'Ladder')}{tab('/sessions', ListOrdered, 'Sessions')}
        <span className="serve"><Tap kind="hit" quiet><button className="ball" aria-label="Add a session" onClick={() => { play.hit(0.9); setOpen(true); }}><Plus /></button></Tap></span>
        {tab('/rivalry', Swords, 'Rivalry')}{tab('/honours', Trophy, 'Honours')}
      </nav>
      <Sheet open={open} onClose={close} title="Add a session">
        {me && players.length > 1 ? <>
          <Button full onClick={() => go('/live')}><CircleDot />Keep score live</Button>
          <Button full look="quiet" onClick={() => go('/record')}><PencilLine />Enter a finished score</Button>
        </> : <p className="soft">{me ? 'There’s nobody to play yet. Send a friend the link so they can join.' : 'Only players on the ladder can add sessions. This account manages members.'}</p>}
      </Sheet>
    </div>
  );
}

const Bare = () => <div className="shell" style={{ paddingBottom: 40 }}><Suspense fallback={<Fetching />}><Outlet /><Arrived /></Suspense></div>;
function AdminOnly() { const { user } = useAuth(); return user.isAdmin ? <Outlet /> : <Navigate to="/" replace />; }

export default function Root() {
  return (
    <Boundary>
      <ScrollRestoration />
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<Gate />}>
          <Route element={<Shell />}>
            <Route index element={<HomePage />} /><Route path="sessions" element={<SessionsPage />} /><Route path="session/:id" element={<SessionPage />} />
            <Route path="rivalry" element={<RivalryPage />} /><Route path="honours" element={<HonoursPage />} /><Route path="profile" element={<ProfilePage />} />
            <Route element={<AdminOnly />}><Route path="members" element={<MembersPage />} /></Route>
          </Route>
          <Route element={<Bare />}><Route path="record" element={<RecordPage />} /><Route path="live" element={<LivePage />} /><Route path="recap/:year" element={<RecapPage />} /></Route>
        </Route>
        <Route path="/match" element={<Navigate to="/record" replace />} /><Route path="/history" element={<Navigate to="/sessions" replace />} /><Route path="/stats" element={<Navigate to="/rivalry" replace />} />
        <Route path="/tournaments" element={<Navigate to="/honours" replace />} /><Route path="/trophies" element={<Navigate to="/honours" replace />} /><Route path="/settings" element={<Navigate to="/profile" replace />} /><Route path="/admin" element={<Navigate to="/members" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Boundary>
  );
}
