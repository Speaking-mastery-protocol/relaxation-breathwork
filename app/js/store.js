/***** What is saved on this device. Breathworks, levels and sessions are in localStorage; MP3 files are in IndexedDB. *****/
const KEY = 'smpb.data', DRAFT = 'smpb.draft', RUNNING = 'smpb.running';

/* The three breathworks from the app document. Levels added to them are saved in DB.levels. */
const BUILT_IN = [
  { id: 'relaxation', name: 'Relaxation', img: 'assets/relaxation.webp', cycles: 21, rounds: 1, retention: 0,
    steps: [{ type: 'in', sec: 5 }, { type: 'hold', sec: 1 }, { type: 'top', sec: 1 }, { type: 'hold', sec: 2 }, { type: 'out', sec: 5 }] },
  { id: 'energy', name: 'Energy Boost', img: 'assets/energy.webp', cycles: 30, rounds: 1, retention: 60,
    steps: [{ type: 'in', sec: 2 }, { type: 'out', sec: 2 }] },
  { id: 'five-step', name: 'Five-Step Breathing', img: 'assets/five.webp', cycles: 20, rounds: 1, retention: 0,
    steps: [{ type: 'in', sec: 3 }, { type: 'top', sec: 1 }, { type: 'hold', sec: 3 }, { type: 'out', sec: 6 }, { type: 'hold', sec: 5 }] }
];

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (_) { return d; } };
const write = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); return true; } catch (_) { return false; } };
/* works: made by you. levels: {workId: [[seconds of each step, then retention if it has one]]}, from level 2 up. sessions: history. */
const DB = Object.assign({ works: [], levels: {}, sessions: [] }, read(KEY, {}));
const save = () => { if (!write(KEY, DB)) toast('This could not be saved. The storage on this device may be full or turned off.'); };
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

const allWorks = () => [...DB.works, ...BUILT_IN];
const getWork = id => allWorks().find(w => w.id === id);
const levelsOf = w => [secsOf(w), ...(DB.levels[w.id] || [])];
const secsOf = p => [...p.steps.map(s => s.sec), ...(p.retention ? [p.retention] : [])];
/* A breathwork with other times for its steps */
function withSecs(w, secs) {
  return { ...w, steps: w.steps.map((s, i) => ({ type: s.type, sec: secs[i] })), retention: w.retention ? secs[w.steps.length] : 0 };
}

/* Moving data to another device: adds what is missing, never removes anything */
const exportData = () => JSON.stringify({ app: 'breathwork', v: 1, ...DB });
function importData(text) {
  const d = JSON.parse(text);
  const okSec = n => typeof n === 'number' && n >= 0.5 && n <= 600;
  const okWork = w => w && typeof w.name === 'string' && Array.isArray(w.steps) && w.steps.length &&
    w.steps.every(s => ['in', 'top', 'hold', 'out'].includes(s.type) && okSec(s.sec)) && w.cycles >= 1 && w.rounds >= 1 && w.cycles <= 500 && w.rounds <= 50;
  if (!d || d.app !== 'breathwork' || !Array.isArray(d.works) || !Array.isArray(d.sessions)) throw new Error('format');
  let n = 0;
  d.works.filter(okWork).forEach(w => { if (!getWork(w.id)) { DB.works.push(w); n++; } });
  d.sessions.filter(s => s && s.at && (s.kind === 'relax' || okWork(s))).forEach(s => { if (!DB.sessions.some(x => x.id === s.id)) { DB.sessions.push(s); n++; } });
  Object.entries(d.levels || {}).forEach(([id, list]) => {
    const w = getWork(id);
    if (!w || !Array.isArray(list)) return;
    const mine = DB.levels[id] ||= [];
    list.forEach(l => { if (Array.isArray(l) && l.length === secsOf(w).length && l.every(okSec) && !mine.some(m => String(m) === String(l))) { mine.push(l); n++; } });
  });
  save();
  return n;
}

/* Relaxation MP3s */
let idb = null;
const openIdb = () => idb ||= new Promise((ok, no) => {
  const r = indexedDB.open('smpb', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('tracks', { keyPath: 'id' });
  r.onsuccess = () => ok(r.result);
  r.onerror = () => { idb = null; no(r.error); };
});
async function tracks(mode, fn) {
  const db = await openIdb();
  return new Promise((ok, no) => {
    const tx = db.transaction('tracks', mode), r = fn(tx.objectStore('tracks'));
    tx.oncomplete = () => ok(r.result);
    tx.onerror = tx.onabort = () => no(tx.error);
  });
}
const Tracks = {
  all: () => tracks('readonly', s => s.getAll()).then(l => l.sort((a, b) => a.name.localeCompare(b.name))),
  get: id => tracks('readonly', s => s.get(id)),
  put: t => tracks('readwrite', s => s.put(t)),
  del: id => tracks('readwrite', s => s.delete(id))
};
