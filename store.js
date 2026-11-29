'use strict';
/* THE VELVET REEL — store.
   State lives in memory, written through to DATA_DIR/state.json on every
   mutation (the free Render disk survives restarts, not redeploys).
   On a cold disk the house reseeds from seed.js + catalog-seed.json:
   the roster, the settings, and the Scout's pinned verified catalog
   return exactly; post-deploy approvals return when Molly re-pins
   the seed after an approval session. MEMBER ACCOUNTS are kept by
   the member vault (vault.js, build 2026.11.29.7): backed up to a
   private repo and restored on a genesis boot — member data never
   enters this tree or the public repo. That truth is printed in the
   deck, not hidden. */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const seed = require('./seed');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const STATE_FILE = path.join(DATA_DIR, 'state.json');

function id(n) { return crypto.randomBytes(n || 6).toString('hex'); }
function nowISO() { return new Date().toISOString(); }
function todayKey() { return new Date().toISOString().slice(0, 10); }

function hashPassword(password, salt) {
  salt = salt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return { salt, hash };
}
function checkPassword(password, rec) {
  if (!rec || !rec.salt || !rec.hash) return false;
  const h = crypto.scryptSync(String(password), rec.salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(h, 'hex'), Buffer.from(rec.hash, 'hex'));
}
function hashKey(key) { return crypto.createHash('sha256').update(String(key)).digest('hex'); }

/* Member records always carry their shelves as arrays — favorite
   films, watch-later, favorite TYPES (follows), favorite performer
   COLLECTIONS (favCollections, build 2026.11.29.5), favorite classic
   MODELS (favModels, build 2026.11.29.7), continue-watching.
   Older records (and pinned member seeds) are normalized through here
   so no page or Scout pass ever meets a missing list. */
function normMember(mem) {
  if (!mem || typeof mem !== 'object') return mem;
  for (const f of ['favorites', 'later', 'follows', 'favCollections', 'favModels']) {
    if (!Array.isArray(mem[f])) mem[f] = [];
  }
  if (!Array.isArray(mem.continueWatching)) mem.continueWatching = [];
  return mem;
}

function freshState() {
  const s = {
    build: seed.BUILD,
    createdAt: nowISO(),
    settings: Object.assign({}, seed.SETTINGS),
    roster: seed.ROSTER.map(r => Object.assign({}, r)),
    performerHunts: seed.PERFORMER_HUNTS.map(h => Object.assign({}, h)),
    videos: {},        // id -> video record
    videoOrder: [],    // ids in arrival order
    members: {},       // id -> member
    memberByEmail: {}, // email -> id
    sessions: {},      // token -> memberId
    doNotFetch: {},    // fingerprint -> {reason, at}
    scanLog: [],       // capped kill/survivor log
    scout: {
      dayKey: todayKey(), dayScanned: 0,
      lastRun: null, running: false
    },
    ownerKeyHash: null // set from env or minted at first boot
  };
  for (const v of seed.CATALOG) {
    s.videos[v.id] = v;
    s.videoOrder.push(v.id);
    if (v.status === 'rejected') s.doNotFetch[v.fingerprint] = { reason: v.killReason || 'rejected', at: v.at || nowISO() };
  }
  /* pinned members return with the seed — favorites included */
  for (const mem of seed.MEMBERS || []) {
    const rec = normMember(Object.assign({}, mem));
    if (rec && rec.id) { s.members[rec.id] = rec; if (rec.email) s.memberByEmail[rec.email] = rec.id; }
  }
  return s;
}

let state = null;
let saveTimer = null;

/* NEW-for-the-day stamps (build 2026.11.29.3): every film on the shelves
   carries the date it landed (landedDate). Deck approvals stamp it as
   they happen (see server.js); films already live before the stamp
   existed are backfilled here from their arrival time — for the launch
   catalog that is launch day, 2026-11-29, honestly when they landed. */
function backfillLanded() {
  let changed = false;
  for (const id of state.videoOrder) {
    const v = state.videos[id];
    if (v && v.status === 'live' && !v.landedDate) {
      v.landedDate = String(v.at || '').slice(0, 10) || '2026-11-29';
      changed = true;
    }
  }
  return changed;
}

function load() {
  if (state) return state;
  try {
    if (fs.existsSync(STATE_FILE)) {
      state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
      if (!Array.isArray(state.performerHunts)) state.performerHunts = seed.PERFORMER_HUNTS.map(h => Object.assign({}, h));
      for (const mem of Object.values(state.members || {})) normMember(mem);
      // reconcile pinned roster entries that are new in the seed
      const have = new Set(state.roster.map(r => r.slug));
      for (const r of seed.ROSTER) if (!have.has(r.slug)) state.roster.push(Object.assign({}, r));
      if (backfillLanded()) saveNow();
      return state;
    }
  } catch (e) { /* fall through to reseed */ }
  state = freshState();
  backfillLanded();
  saveNow();
  return state;
}

function saveNow() {
  if (!state) return;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = STATE_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(state));
    fs.renameSync(tmp, STATE_FILE);
  } catch (e) { /* diskless hiccup: memory still holds the truth */ }
}
function save() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => { saveTimer = null; saveNow(); }, 150);
}

function logScan(entry) {
  state.scanLog.push(entry);
  if (state.scanLog.length > 3000) state.scanLog.splice(0, state.scanLog.length - 3000);
}

module.exports = {
  load, save, saveNow, logScan, normMember,
  id, nowISO, todayKey, hashPassword, checkPassword, hashKey,
  get state() { return state; },
  DATA_DIR
};
