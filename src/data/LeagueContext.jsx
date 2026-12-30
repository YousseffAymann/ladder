/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  collection, deleteDoc, doc, getDocs, onSnapshot, query, runTransaction, serverTimestamp, setDoc, updateDoc, where, writeBatch,
} from 'firebase/firestore';
import { db } from '../config/firebase.js';
import { useAuth } from './AuthContext.jsx';
import { buildTimeline, playerStats } from '../lib/engine.js';
import { formatSets, scoreSession } from '../lib/score.js';
import { withSurfaces } from '../lib/people.js';
import { keepSaved, loadSaved } from './saved.js';

const LeagueContext = createContext(null);
const LEAGUE_ID = 'global-league';
const MAX_SETS = 10; // firestore.rules checks each set up to this many
const asDate = (v) => (v?.toDate ? v.toDate() : v ? new Date(v) : new Date());
const list = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }));

function requireSignal() {
  if (!navigator.onLine) throw new Error('No signal. Your score is saved on this phone, so send it when you’re back online.');
}

export function LeagueProvider({ children }) {
  const { user } = useAuth();
  const uid = user?.status === 'approved' ? user.id : null;
  const isAdmin = !!user?.isAdmin;
  const [raw, setRaw] = useState(() => loadSaved() || { uid: null });
  const [live, setLive] = useState(false);

  useEffect(() => {
    if (!uid) return undefined;
    const heard = {};
    let timer;
    const keep = () => {
      const all = Object.values(heard);
      if (all.length === 4 && all.every((h) => h.settled)) keepSaved({ uid, ...Object.fromEntries(Object.entries(heard).map(([k, h]) => [k, h.rows])) });
    };
    const put = (key, least = 1) => (snap) => {
      const { fromCache, hasPendingWrites } = snap.metadata;
      if (key === 'matches') setLive(!fromCache);
      // On a weak signal the phone's own copy answers first and can have people or
      // scores missing. Too little to be the whole ladder: wait for the real answer.
      if (fromCache && !heard[key] && snap.size < least) return;
      const news = !heard[key] || snap.docChanges().length > 0;
      const rows = news ? list(snap) : heard[key].rows;
      heard[key] = { rows, settled: !hasPendingWrites };
      clearTimeout(timer);
      timer = setTimeout(keep, 500);
      if (news) setRaw((r) => ({ ...(r.uid === uid ? r : { uid }), [key]: rows }));
    };
    const fail = (key) => (err) => {
      console.error(key, err);
      setRaw((r) => ({ ...(r.uid === uid ? r : { uid }), error: err }));
    };
    const inLeague = (name) => query(collection(db, name), where('leagueId', '==', LEAGUE_ID));
    const watch = { includeMetadataChanges: true };
    const stops = [
      onSnapshot(collection(db, 'users'), watch, put('users', 2), fail('users')),
      onSnapshot(inLeague('matches'), watch, put('matches'), fail('matches')),
      onSnapshot(inLeague('tournaments'), watch, put('cups'), fail('cups')),
      onSnapshot(inLeague('trophies'), watch, put('trophies'), fail('trophies')),
    ];
    return () => { clearTimeout(timer); setLive(false); stops.forEach((stop) => stop()); };
  }, [uid]);

  const value = useMemo(() => {
    const data = raw.uid === uid ? raw : {};
    const users = data.users || [];
    const matches = (data.matches || []).map((m) => ({ ...m, date: asDate(m.date) }));
    const played = new Set(matches.filter((m) => m.status === 'confirmed').flatMap((m) => [m.player1Id, m.player2Id]));
    // Someone who leaves keeps their place in the history they are part of.
    const everyone = withSurfaces(users.filter((u) => (!u.isAdmin || played.has(u.id)) && !u.isTestAccount && (u.status === 'approved' || played.has(u.id))));
    const players = everyone.filter((u) => u.status === 'approved' && u.showOnLeaderboard !== false);
    const byId = Object.fromEntries(everyone.map((p) => [p.id, p]));
    const timeline = buildTimeline(matches, everyone.map((p) => p.id));
    const stats = Object.fromEntries(everyone.map((p) => [p.id, playerStats(timeline, p.id)]));
    const ranked = [...players].sort((a, b) => stats[b.id].rating - stats[a.id].rating
      || (timeline.leader === b.id) - (timeline.leader === a.id) || (a.name < b.name ? -1 : 1));
    const waiting = matches.filter((m) => m.status === 'pending_verification' && byId[m.player1Id] && byId[m.player2Id]).sort((a, b) => a.date - b.date);
    const disputed = matches.filter((m) => m.status === 'disputed' && byId[m.player1Id] && byId[m.player2Id]);
    const cups = (data.cups || []).map((c) => ({ ...c, createdAt: asDate(c.createdAt), completedAt: c.completedAt ? asDate(c.completedAt) : null }));

    const submitSession = async ({ opponentId, sets, date, tournamentId = null, note = '' }) => {
      requireSignal();
      if (sets.length > MAX_SETS) throw new Error(`One session can hold ${MAX_SETS} sets. Send the rest as a second session.`);
      const result = scoreSession(sets, !!tournamentId);
      const matchId = `m-${Date.now()}`;
      const batch = writeBatch(db);
      batch.set(doc(db, 'matches', matchId), {
        leagueId: LEAGUE_ID,
        player1Id: uid,
        player2Id: opponentId,
        sets: result.sets,
        sessionWinner: result.sessionWinner === 'p1' ? uid : result.sessionWinner === 'p2' ? opponentId : null,
        verified: false,
        ratingChanges: { [uid]: result.p1Change, [opponentId]: result.p2Change },
        tournamentId,
        note: note.trim(),
        date: date || new Date(),
        submittedAt: serverTimestamp(),
        status: 'pending_verification',
      });
      batch.set(doc(db, 'notifications', `n-${matchId}`), {
        type: 'match_verification',
        userId: opponentId,
        fromUserId: uid,
        matchId,
        message: `${user.displayName} submitted: ${formatSets(result.sets)}`,
        status: 'pending',
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      return matchId;
    };

    const answerSession = async (matchId, accept) => {
      requireSignal();
      const mine = [where('matchId', '==', matchId), ...(isAdmin ? [] : [where('userId', '==', uid)])];
      const notes = await getDocs(query(collection(db, 'notifications'), ...mine));
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'matches', matchId);
        const snap = await tx.get(ref);
        if (!snap.exists()) throw new Error('This score was withdrawn.');
        const m = snap.data();
        const open = m.status === 'pending_verification' || (isAdmin && m.status === 'disputed');
        if (!open) throw new Error('This score has already been answered.');
        const cupRef = m.tournamentId ? doc(db, 'tournaments', m.tournamentId) : null;
        const cup = accept && cupRef ? await tx.get(cupRef) : null;

        notes.forEach((n) => tx.update(n.ref, { status: accept ? 'confirmed' : 'disputed' }));
        if (!accept) { tx.update(ref, { status: 'disputed' }); return; }
        tx.update(ref, { status: 'confirmed', verified: true, confirmedAt: serverTimestamp() });

        // Keep the stored table in step with the session log.
        const next = buildTimeline(
          [...matches.filter((x) => x.id !== matchId), { ...m, id: matchId, date: asDate(m.date), status: 'confirmed' }],
          timeline.playerIds,
        );
        const table = {};
        for (const id of [m.player1Id, m.player2Id]) {
          table[`members.${id}.rating`] = next.ratings[id];
          table[`members.${id}.lastChange`] = m.ratingChanges?.[id] || 0;
        }
        tx.update(doc(db, 'leagues', LEAGUE_ID), table);

        if (cup?.exists() && cup.data().status === 'active' && m.sessionWinner) {
          const loser = m.sessionWinner === m.player1Id ? m.player2Id : m.player1Id;
          tx.update(cupRef, { status: 'completed', winner: m.sessionWinner, sets: m.sets, matchId, completedAt: serverTimestamp() });
          tx.set(doc(db, 'trophies', `t-${m.tournamentId}`), {
            userId: m.sessionWinner,
            leagueId: LEAGUE_ID,
            tournamentId: m.tournamentId,
            tournamentName: cup.data().name,
            dateWon: serverTimestamp(),
            opponent: byId[loser]?.displayName || 'Opponent',
            finalScore: formatSets(m.sets),
          });
        }
      });
    };

    return {
      ready: !!uid && !!data.users && !!data.matches,
      error: data.error,
      live,
      users, everyone, players, byId, timeline, stats, ranked, waiting, disputed, cups,
      trophies: (data.trophies || []).map((t) => ({ ...t, dateWon: asDate(t.dateWon) })).sort((a, b) => b.dateWon - a.dateWon),
      me: byId[uid] || null,
      submitSession,
      answerSession,
      withdrawSession: (matchId) => deleteDoc(doc(db, 'matches', matchId)),
      react: (matchId, emoji) => updateDoc(doc(db, 'matches', matchId), { [`reactions.${uid}`]: emoji }),
      createCup: (name, format, opponentId) => setDoc(doc(collection(db, 'tournaments')), {
        leagueId: LEAGUE_ID, name, format, status: 'active', players: [uid, opponentId], sets: [], winner: null, ratingChange: 50,
        createdBy: uid, createdAt: serverTimestamp(), completedAt: null,
      }),
      cancelCup: (id) => deleteDoc(doc(db, 'tournaments', id)),
      updateUser: (id, patch) => updateDoc(doc(db, 'users', id), patch),
      approveUser: async (id) => {
        await updateDoc(doc(db, 'users', id), { status: 'approved' });
        await updateDoc(doc(db, 'leagues', LEAGUE_ID), { [`members.${id}`]: { rating: timeline.ratings[id] ?? 1000, lastChange: 0, rank: 0 } });
      },
    };
  }, [raw, live, uid, isAdmin, user]);

  return <LeagueContext.Provider value={value}>{children}</LeagueContext.Provider>;
}

export const useLeague = () => useContext(LeagueContext);
