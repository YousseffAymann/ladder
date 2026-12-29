import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { useLeague } from '../data/LeagueContext.jsx';
import { Button, CourtLines, Tap } from '../components/ui.jsx';
import Scoreboard from '../components/Scoreboard.jsx';
import { friendlyError, longDay } from '../lib/people.js';

export default function MembersPage() {
  const { users, byId, disputed, approveUser, updateUser, answerSession, withdrawSession } = useLeague();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const act = (work) => async () => { setError(''); try { await work(); } catch (e) { setError(friendlyError(e)); } };
  const groups = [['Asking to join', users.filter((u) => u.status === 'pending')], ['In the ladder', users.filter((u) => u.status === 'approved')], ['Not in the ladder', users.filter((u) => ['rejected', 'banned', 'left'].includes(u.status))]];
  return (
    <>
      <header className="court"><CourtLines /><div className="bar"><Tap><button className="round" style={{ marginLeft: -12 }} aria-label="Back" onClick={() => navigate('/profile')}><ChevronLeft /></button></Tap></div><h1 className="display page-title">Members</h1></header>
      <div className="sheet">
        {error && <p className="notice error" role="alert">{error}</p>}
        {disputed.length > 0 && <section><h2>Scores in dispute</h2>{disputed.map((m) => <div key={m.id} className="card stack"><p className="small soft">{longDay(m.date)}</p><Scoreboard sets={m.sets} top={byId[m.player1Id]} bottom={byId[m.player2Id]} /><div className="row"><Button look="slim" onClick={act(() => answerSession(m.id, true))}>Count it</Button><Button look="quiet slim" onClick={act(() => withdrawSession(m.id))}>Remove it</Button></div></div>)}</section>}
        {groups.map(([title, people]) => people.length > 0 && <section key={title}><h2>{title}</h2>{people.map((u) => (
          <div key={u.id} className="card stack"><div><b>{u.displayName?.trim()}</b> <span className="soft">@{u.username}</span><p className="small soft">{u.email}{u.isAdmin ? ', admin' : ''}</p></div>
            <div className="row" style={{ flexWrap: 'wrap' }}>
              {u.status !== 'approved' && <Button look="slim" onClick={act(() => approveUser(u.id))}>Let in</Button>}
              {u.status === 'pending' && <Button look="quiet slim" onClick={act(() => updateUser(u.id, { status: 'rejected' }))}>Turn down</Button>}
              {u.status === 'approved' && !u.isAdmin && <><Button look="quiet slim" onClick={act(() => updateUser(u.id, { showOnLeaderboard: u.showOnLeaderboard === false }))}>{u.showOnLeaderboard === false ? 'Show on ladder' : 'Hide from ladder'}</Button><Button look="danger slim" onClick={act(() => updateUser(u.id, { status: 'banned' }))}>Remove</Button></>}
            </div></div>))}</section>)}
      </div>
    </>
  );
}
