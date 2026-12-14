// FERRAMENTA DE TESTE VISUAL (não faz parte do app publicado).
// Simula Firebase na memória, com dados FICTÍCIOS só para tirar prints de layout.
import { seed } from "./seed.mjs";
const G = globalThis;
const S = (G.__DB ||= new Map());         // caminho da coleção -> Map(id -> dados)
const L = (G.__LISTENERS ||= new Set());
let seq = 1;
export class Timestamp {
  constructor(ms) { this.ms = ms; }
  static now() { return new Timestamp(Date.now()); }
  static fromDate(d) { return new Timestamp(d.getTime()); }
  static fromMillis(ms) { return new Timestamp(ms); }
  toDate() { return new Date(this.ms); }
  toMillis() { return this.ms; }
  get seconds() { return Math.floor(this.ms / 1000); }
}
export const serverTimestamp = () => Timestamp.now();
export const arrayUnion = (...v) => ({ __union: v });
const col = (p) => S.get(p) || (S.set(p, new Map()), S.get(p));
const notify = () => L.forEach((f) => f());
export const initializeApp = () => ({});
export const deleteApp = async () => {};
export const getAuth = () => G.__AUTH;
G.__AUTH ||= { currentUser: null };
export const onAuthStateChanged = (a, cb) => { const u = G.__MOCK_UID ? { uid: G.__MOCK_UID, email: G.__MOCK_UID + "@teste" } : null; a.currentUser = u; setTimeout(() => cb(u), 0); return () => {}; };
export const signInWithEmailAndPassword = async () => ({ user: { uid: G.__MOCK_UID } });
export const signOut = async () => {};
export const sendPasswordResetEmail = async () => {};
export const createUserWithEmailAndPassword = async () => ({ user: { uid: "novo" + seq++ } });
export const getFirestore = () => ({}); export const initializeFirestore = () => ({});
export const persistentLocalCache = () => ({}); export const persistentMultipleTabManager = () => ({});
export const terminate = async () => {}; export const clearIndexedDbPersistence = async () => {};
export const collection = (_d, ...seg) => ({ kind: "col", path: seg.join("/") });
export const doc = (base, ...seg) => {
  if (base.kind === "col") { const id = seg[0] || "id" + seq++; return { kind: "doc", path: base.path + "/" + id, col: base.path, id }; }
  const p = seg.join("/"); const parts = p.split("/"); const id = parts.pop();
  return { kind: "doc", path: p, col: parts.join("/"), id };
};
export const where = (f, op, v) => ({ t: "w", f, op, v });
export const orderBy = (f, d = "asc") => ({ t: "o", f, d });
export const limit = (n) => ({ t: "l", n });
export const query = (c, ...cs) => ({ ...c, cs });
const get = (o, f) => f.split(".").reduce((a, k) => a?.[k], o);
const cmp = (a, b) => { const x = a?.ms ?? a, y = b?.ms ?? b; return x < y ? -1 : x > y ? 1 : 0; };
const ok = (v, op, w) => op === "==" ? cmp(v, w) === 0 : op === "!=" ? cmp(v, w) !== 0 : op === ">=" ? cmp(v, w) >= 0 : op === "<=" ? cmp(v, w) <= 0 : op === ">" ? cmp(v, w) > 0 : op === "<" ? cmp(v, w) < 0 : op === "in" ? w.some((x) => cmp(v, x) === 0) : op === "array-contains" ? (v || []).includes(w) : true;
const mkDoc = (ref, d) => ({ id: ref.id, ref, exists: () => d !== undefined, data: () => (d === undefined ? undefined : cloneKeep(d)) });
const cloneKeep = (d) => { if (d instanceof Timestamp) return d; if (Array.isArray(d)) return d.map(cloneKeep); if (d && typeof d === "object") return Object.fromEntries(Object.entries(d).map(([k, v]) => [k, cloneKeep(v)])); return d; };
const run = (q) => {
  let rows = [...col(q.path).entries()].map(([id, d]) => [id, d]);
  for (const c of q.cs || []) if (c.t === "w") rows = rows.filter(([, d]) => ok(get(d, c.f), c.op, c.v));
  for (const c of [...(q.cs || [])].reverse()) if (c.t === "o") rows.sort((a, b) => cmp(get(a[1], c.f), get(b[1], c.f)) * (c.d === "desc" ? -1 : 1));
  const l = (q.cs || []).find((c) => c.t === "l"); if (l) rows = rows.slice(0, l.n);
  const docs = rows.map(([id, d]) => mkDoc({ id, path: q.path + "/" + id, col: q.path }, d));
  return { docs, size: docs.length, empty: !docs.length, forEach: (f) => docs.forEach(f), docChanges: () => docs.map((d) => ({ type: "added", doc: d })), metadata: { fromCache: false, hasPendingWrites: false } };
};
export const getDocs = async (q) => run(q);
export const getDoc = async (r) => mkDoc(r, col(r.col).get(r.id));
export const onSnapshot = (t, cb, err) => {
  const fire = () => { try { cb(t.kind === "doc" ? mkDoc(t, col(t.col).get(t.id)) : run(t)); } catch (e) { err ? err(e) : console.error(e); } };
  L.add(fire); setTimeout(fire, 0); return () => L.delete(fire);
};
const merge = (old, nw) => { const o = { ...(old || {}) }; for (const [k, v] of Object.entries(nw)) o[k] = v && v.__union ? [...new Set([...(o[k] || []), ...v.__union])] : v; return o; };
export const setDoc = async (r, d, opt) => { col(r.col).set(r.id, opt?.merge ? merge(col(r.col).get(r.id), d) : merge({}, d)); notify(); };
export const updateDoc = async (r, d) => { col(r.col).set(r.id, merge(col(r.col).get(r.id), d)); notify(); };
export const addDoc = async (c, d) => { const id = "id" + seq++; col(c.path).set(id, merge({}, d)); notify(); return { id, path: c.path + "/" + id }; };
export const deleteDoc = async (r) => { col(r.col).delete(r.id); notify(); };
export const writeBatch = () => { const ops = []; const b = { set: (r, d, o) => (ops.push(() => setDoc(r, d, o)), b), update: (r, d) => (ops.push(() => updateDoc(r, d)), b), delete: (r) => (ops.push(() => deleteDoc(r)), b), commit: async () => { for (const f of ops) await f(); } }; return b; };
export const runTransaction = async (_d, fn) => { const ops = []; const t = { get: getDoc, set: (r, d, o) => ops.push(() => setDoc(r, d, o)), update: (r, d) => ops.push(() => updateDoc(r, d)), delete: (r) => ops.push(() => deleteDoc(r)) }; const out = await fn(t); for (const f of ops) await f(); return out; };
export { S as __S, notify as __notify };

if (!G.__SEEDED) { G.__SEEDED = 1; seed(S, Timestamp); }
