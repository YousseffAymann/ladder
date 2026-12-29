/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword, signInWithEmailAndPassword, onAuthStateChanged,
  sendPasswordResetEmail, signOut as fbSignOut,
} from 'firebase/auth';
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from '../config/firebase.js';
import { initialsOf } from '../lib/people.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [account, setAccount] = useState(undefined);
  const [profile, setProfile] = useState(undefined);
  const joining = useRef(false);

  useEffect(() => {
    let stopProfile = () => {};
    const stopAuth = onAuthStateChanged(auth, (next) => {
      stopProfile();
      setProfile(undefined);
      setAccount(next);
      if (!next) return;
      // Live, so an approval or a new photo shows up without a refresh.
      stopProfile = onSnapshot(doc(db, 'users', next.uid), { includeMetadataChanges: true }, (snap) => {
        if (snap.exists()) setProfile({ id: next.uid, ...snap.data() });
        else if (!snap.metadata.fromCache && !joining.current) setProfile(null);
      }, () => setProfile(null));
    });
    return () => { stopAuth(); stopProfile(); };
  }, []);

  const value = useMemo(() => ({
    user: account && profile ? profile : null,
    loading: account === undefined || (!!account && profile === undefined),
    orphaned: !!account && profile === null,
    signIn: (email, password) => signInWithEmailAndPassword(auth, email.trim(), password),
    resetPassword: (email) => sendPasswordResetEmail(auth, email.trim()),
    signOut: () => fbSignOut(auth),
    signUp: async (email, password, displayName, username) => {
      joining.current = true;
      try {
        const { user } = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await setDoc(doc(db, 'users', user.uid), {
          email: email.trim(),
          displayName: displayName.trim(),
          username: username.trim().replace(/^@/, ''),
          initials: initialsOf({ displayName }),
          createdAt: serverTimestamp(),
          leagues: [],
          status: 'pending',
          isAdmin: false,
        });
      } finally {
        joining.current = false;
      }
    },
  }), [account, profile]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
