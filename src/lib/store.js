// Things that must survive a locked phone, a dead signal or a closed tab.
const get = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const set = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };
export const loadLive = () => get('ladder.live');
export const saveLive = (v) => set('ladder.live', v);
export const loadDraft = () => get('ladder.draft');
export const saveDraft = (v) => set('ladder.draft', v);
