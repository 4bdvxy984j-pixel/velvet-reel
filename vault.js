'use strict';
/* THE MEMBER VAULT — Velvet Reel (Steven's order 2026-11-29:
   "Keep the members"). Member accounts must survive updates and
   redeploys automatically, WITHOUT ever touching the public code
   repository: the roll is backed up to a PRIVATE GitHub repo
   (velvet-reel-state) through the Contents API, using a token that
   lives only in this service's environment (REEL_STATE_TOKEN) and
   is scoped to that one private repo.

   - Boot: if the token is set and the local roll is empty/genesis,
     members-seed.json is fetched from the private repo and restored
     through the same normMember path the pinned seed uses. A 404
     means no backup exists yet — a normal first run, not an error.
   - Change: a watcher polls the roll's hash; on any change it waits
     out a debounce (~30s) and pushes the updated members-seed.json
     (create-or-update with the current SHA). A slow max-dirty
     interval (~10 min) bounds how long a change can sit unbacked.
   - Failure: logged honestly, retried on the next change/poll. A
     failed backup NEVER breaks the member's own action.
   - Env absent: the vault is off and the house behaves exactly as
     it did before — the deck says so plainly.

   HARD RULE: member data (names, emails, password hashes, member
   keys, favorites) is NEVER written to the public velvet-reel repo
   or to any file in this tree. The only copy this module writes
   goes to the private state repo, over the API, in memory. */
const store = require('./store');

const API = 'https://api.github.com';
const FILE = 'members-seed.json';
let fetcher = null;        // tests may inject a fetch implementation
let currentSha = null;     // SHA of the vault file as last seen
let lastHash = null;       // hash of the roll as last backed up
let firstSeenDirtyAt = 0;  // when the current dirty streak began
let timer = null;
let lastResult = { state: 'not started' };

function cfg() {
  const repo = process.env.REEL_STATE_REPO || '4bdvxy984j-pixel/velvet-reel-state';
  const token = process.env.REEL_STATE_TOKEN || '';
  if (!token) return null;
  return { repo, token };
}
function enabled() { return !!cfg(); }
function debounceMs() { const n = parseInt(process.env.REEL_STATE_DEBOUNCE_MS || '30000', 10); return isFinite(n) && n >= 0 ? n : 30000; }
function maxDirtyMs() { const n = parseInt(process.env.REEL_STATE_MAX_DIRTY_MS || '600000', 10); return isFinite(n) && n > 0 ? n : 600000; }
function setFetcher(fn) { fetcher = fn; }
function doFetch(url, opts) { return (fetcher || fetch)(url, opts); }

function rollList() { return Object.values(store.state.members || {}); }
function rollHash() {
  let h = 0; const s = JSON.stringify(store.state.members || {});
  for (let i = 0; i < s.length; i++) { h = ((h << 5) - h + s.charCodeAt(i)) | 0; }
  return s.length + ':' + h;
}
function headers(c) {
  return { Authorization: 'Bearer ' + c.token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'velvet-reel-vault' };
}

/* Restore on a genesis boot only — never overwrite a living roll. */
async function restore() {
  const c = cfg();
  if (!c) { lastResult = { state: 'off', reason: 'vault not configured (REEL_STATE_TOKEN unset)' }; return lastResult; }
  if (rollList().length) { lastResult = { state: 'skipped', reason: 'local roll already populated' }; return lastResult; }
  try {
    const r = await doFetch(API + '/repos/' + c.repo + '/contents/' + FILE, { headers: headers(c) });
    if (r.status === 404) { lastResult = { state: 'empty', reason: 'no backup in the vault yet (first run)' }; return lastResult; }
    if (!r.ok) { lastResult = { state: 'failed', reason: 'vault read HTTP ' + r.status }; console.error('[vault] restore failed: HTTP', r.status); return lastResult; }
    const j = await r.json();
    currentSha = j.sha || null;
    const raw = JSON.parse(Buffer.from(String(j.content || '').replace(/\s/g, ''), 'base64').toString('utf8'));
    const members = {};
    const byEmail = {};
    for (const m of (Array.isArray(raw) ? raw : [])) {
      const nm = store.normMember(m);
      if (nm && nm.id && nm.email) { members[nm.id] = nm; byEmail[nm.email] = nm.id; }
    }
    if (Object.keys(members).length) {
      store.state.members = members;
      store.state.memberByEmail = byEmail;
      store.save();
      lastHash = rollHash();
      lastResult = { state: 'restored', count: Object.keys(members).length };
      console.log('[vault] member roll restored from the private vault:', lastResult.count, 'member(s)');
    } else {
      lastResult = { state: 'empty', reason: 'vault backup held no members' };
    }
    return lastResult;
  } catch (e) {
    lastResult = { state: 'failed', reason: String(e && e.message || e) };
    console.error('[vault] restore failed:', lastResult.reason);
    return lastResult;
  }
}

/* Push the current roll to the private repo (create-or-update). */
async function backupNow() {
  const c = cfg();
  if (!c) { lastResult = { state: 'off', reason: 'vault not configured (REEL_STATE_TOKEN unset)' }; return lastResult; }
  try {
    if (currentSha === null) {
      const g = await doFetch(API + '/repos/' + c.repo + '/contents/' + FILE, { headers: headers(c) });
      if (g.ok) { const gj = await g.json(); currentSha = gj.sha || null; }
      else if (g.status !== 404) { lastResult = { state: 'failed', reason: 'vault sha read HTTP ' + g.status }; return lastResult; }
    }
    const body = {
      message: 'member vault backup ' + new Date().toISOString(),
      content: Buffer.from(JSON.stringify(rollList(), null, 1), 'utf8').toString('base64')
    };
    if (currentSha) body.sha = currentSha;
    const r = await doFetch(API + '/repos/' + c.repo + '/contents/' + FILE, {
      method: 'PUT', headers: Object.assign(headers(c), { 'Content-Type': 'application/json' }), body: JSON.stringify(body)
    });
    if (!r.ok) {
      if (r.status === 409 || r.status === 422) currentSha = null; // stale SHA — re-read next time
      lastResult = { state: 'failed', reason: 'vault write HTTP ' + r.status };
      console.error('[vault] backup failed: HTTP', r.status, '— will retry on the next change');
      return lastResult;
    }
    const j = await r.json();
    if (j && j.content && j.content.sha) currentSha = j.content.sha;
    lastHash = rollHash();
    firstSeenDirtyAt = 0;
    lastResult = { state: 'backed-up', at: new Date().toISOString(), count: rollList().length };
    return lastResult;
  } catch (e) {
    lastResult = { state: 'failed', reason: String(e && e.message || e) };
    console.error('[vault] backup failed:', lastResult.reason, '— will retry on the next change');
    return lastResult;
  }
}

/* One watcher tick: back up when the roll changed and either the
   debounce has passed or the change has waited too long. */
async function pollOnce(now) {
  if (!cfg()) return { state: 'off' };
  const t = typeof now === 'number' ? now : Date.now();
  const h = rollHash();
  if (lastHash === null) { lastHash = h; return { state: 'baseline' }; }
  if (h === lastHash) { firstSeenDirtyAt = 0; return { state: 'clean' }; }
  if (!firstSeenDirtyAt) { firstSeenDirtyAt = t; return { state: 'dirty', waitingMs: 0 }; }
  const waited = t - firstSeenDirtyAt;
  if (waited >= debounceMs() || waited >= maxDirtyMs()) return backupNow();
  return { state: 'dirty', waitingMs: waited };
}

function start() {
  if (!cfg() || timer) return false;
  timer = setInterval(() => { pollOnce().catch(e => console.error('[vault] poll error:', e && e.message || e)); }, 5000);
  if (timer.unref) timer.unref();
  return true;
}
function stop() { if (timer) { clearInterval(timer); timer = null; } }
function status() { return Object.assign({ enabled: enabled() }, lastResult); }

module.exports = { restore, backupNow, pollOnce, start, stop, status, enabled, setFetcher, rollHash, _reset: () => { currentSha = null; lastHash = null; firstSeenDirtyAt = 0; lastResult = { state: 'reset' }; } };
