'use strict';
/* THE VELVET REEL — server.
   An 18+ discovery house. It hosts nothing: approved videos play in the
   source's own embed. Membership is FREE (Steven's order, 2026-11-29) —
   every member feature is free for every member; there is no paid tier
   and no price anywhere in this house. */
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const store = require('./store');
const scout = require('./scout');
const seed = require('./seed');
const vault = require('./vault');
/* Build 2026.12.01.39: the New from the Store rail is GONE —
   the keeper's order ("Take my audiobook off the reel"):
   store-rail.js and store-covers.js are out of the tree, and
   the /store-covers route with them. His audiobooks live at
   his store and in Ember's Listening Room, not on the Reel. */

store.load();
const S = () => store.state;

/* ---------- owner key ---------- */
(function bootOwner() {
  const st = S();
  if (process.env.REEL_OWNER_KEY) {
    st.ownerKeyHash = store.hashKey(process.env.REEL_OWNER_KEY);
  } else if (!st.ownerKeyHash) {
    const key = crypto.randomBytes(24).toString('hex');
    st.ownerKeyHash = store.hashKey(key);
    console.log('==============================================================');
    console.log('VELVET REEL OWNER KEY (shown ONCE — keep it): ' + key);
    console.log('==============================================================');
  }
  store.saveNow();
})();

/* ---------- poster proxy (build 2026.12.08.poster-proxy) ----------
   Steven's order Dec 8, 2026 ("Fix everything"): 170 films carry
   RedTube poster URLs whose date/id path segments are missing
   ('/videos//original/' — the CDN answers 410 Gone). The films are
   still live at the source, but RedTube now serves their posters
   only as signed CDN URLs that 403 without a redtube.com Referer
   and hard-expire in ~1 hour — no durable URL exists to store.
   So the house does what Ember does for Drive media: the browser
   never talks to the source CDN. For an affected record the pages
   render /poster/<filmId>; this house fetches the film's watch
   page server-side, reads its og:image (the fresh signed poster),
   fetches that with a RedTube Referer, caches the bytes on disk
   under DATA_DIR/poster-cache, and serves them same-origin from
   then on. A failed fetch serves the house placeholder (an honest
   velvet placeholder, never a borrowed image) and is retried no
   sooner than 10 minutes later. Records with healthy posters keep
   their direct URLs — posterSrc() below is the only switch. */
const POSTER_CACHE_DIR = path.join(process.env.DATA_DIR || path.join(__dirname, 'data'), 'poster-cache');
try { fs.mkdirSync(POSTER_CACHE_DIR, { recursive: true }); } catch (e) { /* cache is best-effort */ }
const POSTER_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const posterInflight = new Map();
const posterFailedAt = new Map();
function isBrokenPoster(url) {
  return typeof url === 'string' && /rdtcdn\.com\/videos\/\/original\//.test(url);
}
function posterSrc(v) {
  if (v && v.id && isBrokenPoster(v.thumb)) return '/poster/' + v.id;
  return (v && v.thumb) || '';
}
const POSTER_PLACEHOLDER = Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">' +
  '<defs><radialGradient id="g" cx="50%" cy="0%" r="130%"><stop offset="0%" stop-color="#3a0d1e"/><stop offset="70%" stop-color="#170810"/></radialGradient></defs>' +
  '<rect width="640" height="360" fill="url(#g)"/>' +
  '<text x="320" y="172" font-family="Georgia,serif" font-size="30" fill="#c99b45" text-anchor="middle">The Velvet Reel</text>' +
  '<text x="320" y="206" font-family="Georgia,serif" font-size="15" fill="#a9834f" text-anchor="middle">poster unavailable</text></svg>');
function posterCachePaths(id) {
  return { img: path.join(POSTER_CACHE_DIR, id + '.img'), meta: path.join(POSTER_CACHE_DIR, id + '.meta') };
}
function readPosterCache(id) {
  try {
    const { img, meta } = posterCachePaths(id);
    const ct = fs.readFileSync(meta, 'utf8').trim();
    const buf = fs.readFileSync(img);
    if (buf.length > 1000 && /^image\//.test(ct)) return { buf, ct };
  } catch (e) { /* no cache yet */ }
  return null;
}
async function fetchText(url, referer) {
  const r = await fetch(url, { headers: { 'User-Agent': POSTER_UA, Referer: referer }, redirect: 'follow', signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error('source page ' + r.status);
  return await r.text();
}
async function resolvePoster(v) {
  const hit = readPosterCache(v.id);
  if (hit) return hit;
  if (posterInflight.has(v.id)) return posterInflight.get(v.id);
  const job = (async () => {
    try {
      const html = await fetchText(v.watchUrl, 'https://www.redtube.com/');
      const m = html.match(/property="og:image"\s+content="([^"]+)"/) || html.match(/content="([^"]+)"\s+property="og:image"/);
      if (!m) throw new Error('no og:image on watch page');
      const imgUrl = m[1].replace(/&amp;/g, '&');
      const r = await fetch(imgUrl, { headers: { 'User-Agent': POSTER_UA, Referer: 'https://www.redtube.com/' }, redirect: 'follow', signal: AbortSignal.timeout(15000) });
      if (!r.ok) throw new Error('poster fetch ' + r.status);
      const ct = String(r.headers.get('content-type') || '').split(';')[0].trim();
      if (!/^image\//.test(ct)) throw new Error('poster not an image: ' + ct);
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length < 1000) throw new Error('poster too small: ' + buf.length);
      try {
        const { img, meta } = posterCachePaths(v.id);
        fs.writeFileSync(img + '.tmp', buf); fs.renameSync(img + '.tmp', img);
        fs.writeFileSync(meta, ct);
      } catch (e) { /* serving works without the disk cache */ }
      posterFailedAt.delete(v.id);
      return { buf, ct };
    } catch (e) {
      posterFailedAt.set(v.id, Date.now());
      console.error('[poster-proxy] ' + v.id + ': ' + (e && e.message));
      return null;
    } finally {
      posterInflight.delete(v.id);
    }
  })();
  posterInflight.set(v.id, job);
  return job;
}
async function servePoster(req, res, id) {
  const v = S().videos[id];
  if (!v || v.status !== 'live' || !isBrokenPoster(v.thumb)) {
    res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('no such poster');
  }
  let hit = readPosterCache(id);
  if (!hit && !(posterFailedAt.has(id) && Date.now() - posterFailedAt.get(id) < 600000)) {
    hit = await resolvePoster(v);
  }
  if (hit) {
    res.writeHead(200, { 'Content-Type': hit.ct, 'Content-Length': hit.buf.length, 'Cache-Control': 'public, max-age=604800' });
    return res.end(hit.buf);
  }
  res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Content-Length': POSTER_PLACEHOLDER.length, 'Cache-Control': 'public, max-age=600' });
  return res.end(POSTER_PLACEHOLDER);
}

/* ---------- helpers ---------- */
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function fmtDur(sec) {
  sec = Math.round(sec || 0);
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return (h ? h + ':' : '') + String(m).padStart(h ? 2 : 1, '0') + ':' + String(s).padStart(2, '0');
}
function fmtViews(n) {
  if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K';
  return String(n || 0);
}
function parseCookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
function readBody(req) {
  return new Promise(resolve => {
    let data = '';
    req.on('data', c => { data += c; if (data.length > 1e6) req.destroy(); });
    req.on('end', () => {
      const ct = req.headers['content-type'] || '';
      if (ct.includes('application/json')) { try { return resolve(JSON.parse(data || '{}')); } catch (e) { return resolve({}); } }
      const out = {};
      for (const pair of data.split('&')) {
        if (!pair) continue;
        const i = pair.indexOf('=');
        out[decodeURIComponent(pair.slice(0, i).replace(/\+/g, ' '))] = decodeURIComponent(pair.slice(i + 1).replace(/\+/g, ' '));
      }
      resolve(out);
    });
    req.on('error', () => resolve({}));
  });
}
function member(req) {
  const t = parseCookies(req).vr_session;
  if (!t) return null;
  const mid = S().sessions[t];
  return mid ? S().members[mid] || null : null;
}
function isOwner(req) {
  const c = parseCookies(req).vr_deck;
  if (!!c && c === S().ownerKeyHash) return true;
  /* keeper admin (build 2026.11.29.10): a signed-in member whose
     record carries the admin role — derived in store.normMember
     from the keeper's exact account email — opens the deck on the
     member session alone. The owner key above stays exactly as it
     was: the recovery route, unweakened. */
  const m = member(req);
  return !!m && m.role === 'admin';
}

/* ---------- the One Membership bridge (build 2026.12.01.41) ----------
   Steven's order (2026-12-01): ONE MEMBERSHIP ACROSS ALL HOUSES, and
   the memberships live in the Gatekeeper. This is the Reel's half of
   the hub's contract (~/workspace/gatekeeper/MEMBERSHIP.md):
   — THE GATE DOOR. A member signed in at the hub arrives through the
     Reel's gate (/s/47c651c41129/) carrying the gate's signed pass
     (the x-gk-sso header); the Reel verifies the signature itself
     and lands the member signed in — no second login. The landing
     maps hub member → Reel member by hub id, then by email (linking
     the standing membership), then opens a free membership on first
     sight.
   — THE MEMBER KEY DOOR. The sign-in page's key form accepts the
     GATEKEEPER member key: the hub's verify door answers, its answer
     is HMAC-signed, and only a trusted answer lands anyone.
   — THE STANDING. Rank and paidMultiplier are read from the hub on
     every arrival and kept on the member's record (gkMemberId,
     gkRank, gkMultiplier) — read live from the hub, never hard-coded
     here. The Reel is a FREE house: no metered allowance, no paid
     shelf, so the standing is carried and shown on the member's
     profile, ready for the day a meter exists.
   The whole bridge is inert until the keeper sets
   GK_MEMBERSHIP_SECRET on this service to the same value the hub
   holds: with no secret configured, no pass is trusted, no key is
   carried to the hub, and the house behaves exactly as before.
   Keys and passes are never stored, logged, or echoed. */
const GK_HUB_URL = String(process.env.GK_HUB_URL || 'https://gatekeeper-gd3n.onrender.com').replace(/\/+$/, '');
/* Browser-facing hub address: landing/check/begin URLs a visitor's
   browser is handed use the public name; GK_HUB_URL stays loopback for
   the server-to-server membership calls only. */
const GK_PUBLIC_URL = String(process.env.GK_PUBLIC_URL || 'https://gatekeeper.hallsenterprise.com').replace(/\/+$/, '');
const GK_MEMBERSHIP_SECRET = String(process.env.GK_MEMBERSHIP_SECRET || '');
function gkHubEnabled() { return GK_MEMBERSHIP_SECRET.length > 0; }
function gkStableStringify(x) {
  if (x === null || typeof x !== 'object') return JSON.stringify(x);
  if (Array.isArray(x)) return '[' + x.map(gkStableStringify).join(',') + ']';
  return '{' + Object.keys(x).sort().map(k => JSON.stringify(k) + ':' + gkStableStringify(x[k])).join(',') + '}';
}
function gkAnswerTrusted(payload) {
  if (!payload || typeof payload !== 'object' || typeof payload.sig !== 'string') return false;
  const { sig, ...rest } = payload;
  const expected = crypto.createHmac('sha256', GK_MEMBERSHIP_SECRET).update(gkStableStringify(rest)).digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(String(sig), 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
const gkVerifyCache = new Map(); // key sha256 -> { member, at } — five minutes, the hub's own cache rhythm
async function gkVerifyKey(key) {
  const value = String(key || '').trim();
  if (!gkHubEnabled() || !value) return null;
  const cacheKey = crypto.createHash('sha256').update(value).digest('hex');
  const hit = gkVerifyCache.get(cacheKey);
  if (hit && Date.now() - hit.at < 5 * 60 * 1000) return hit.member;
  try {
    const res = await fetch(GK_HUB_URL + '/__gk/api/membership/verify', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-gk-house-secret': GK_MEMBERSHIP_SECRET },
      body: JSON.stringify({ key: value }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data || data.ok !== true || !gkAnswerTrusted(data) || !data.member) return null;
    gkVerifyCache.set(cacheKey, { member: data.member, at: Date.now() });
    return data.member;
  } catch { return null; }
}
const GK_SSO_MAX_AGE_MS = 5 * 60 * 1000;
function gkSsoClaims(req) {
  if (!gkHubEnabled()) return null;
  const token = String((req.headers && req.headers['x-gk-sso']) || '');
  const dot = token.indexOf('.');
  if (dot < 1) return null;
  const data = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = crypto.createHmac('sha256', GK_MEMBERSHIP_SECRET).update('gk-sso.' + data).digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(sig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  let claims;
  try { claims = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')); } catch { return null; }
  if (!claims || typeof claims !== 'object') return null;
  if (!claims.mid || !claims.email || !claims.rank) return null;
  const iat = Number(claims.iat || 0);
  if (!iat || Date.now() - iat > GK_SSO_MAX_AGE_MS || iat - Date.now() > 60 * 1000) return null;
  return {
    mid: String(claims.mid), email: String(claims.email), rank: String(claims.rank),
    mult: claims.mult === null || claims.mult === undefined ? null : Number(claims.mult),
    badges: Array.isArray(claims.badges) ? claims.badges.map(String) : [],
  };
}
/* Land a hub member on their Reel membership: by hub id, then by
   email, then a birth in the join route's own record shape — and
   write the hub standing onto the record on every landing, so a
   change at the hub is this house's truth from the next arrival.
   A hub-born membership carries an unusable password record (empty
   salt and hash can never verify): their doors are the gate and
   the member key — the hub is their credential — and the Reel's
   own member key on their profile still serves the house's
   recovery route, as for any member. normMember derives the
   keeper-admin role from the email itself, as at a manual join. */
function landHubMember(claims) {
  const email = String(claims.email).toLowerCase();
  let mem = Object.values(S().members).find(x => x.gkMemberId && x.gkMemberId === claims.mid) || null;
  if (!mem) mem = S().members[S().memberByEmail[email] || ''] || null;
  if (!mem) {
    const name = email.split('@')[0].replace(/[._-]+/g, ' ').trim() || 'Member';
    mem = {
      id: 'm' + store.id(5), name, email,
      pass: { salt: '', hash: '' }, memberKey: 'vrk_' + store.id(10),
      createdAt: store.nowISO(), favorites: [], later: [], follows: [], favCollections: [], favModels: [], favCompanies: [], continueWatching: [], hidden: [], affinity: {}
    };
    store.normMember(mem);
    S().members[mem.id] = mem; S().memberByEmail[email] = mem.id;
  }
  const before = [mem.gkMemberId || '', mem.gkRank || '', String(mem.gkMultiplier), mem.gkDeviceId || ''].join('|');
  mem.gkMemberId = claims.mid;
  mem.gkRank = claims.rank;
  mem.gkMultiplier = claims.mult;
  /* build 2026.12.01.42: a landing that carries a hub device (a
     mint pass, §3 of the device-cookie design) stamps it on the
     record too — the session itself carries it for the §5
     re-check (see gkStartSession below). */
  if (claims.device) mem.gkDeviceId = String(claims.device);
  const after = [mem.gkMemberId || '', mem.gkRank || '', String(mem.gkMultiplier), mem.gkDeviceId || ''].join('|');
  if (before !== after) store.saveNow();
  return mem;
}
/* The gate door, run on every request past the age gate: a valid
   pass lands the member and lends the request their session, so
   every route below simply sees a signed-in member. Any failure
   leaves a guest a guest. */
async function gkLanding(req, res) {
  try {
    if (!gkHubEnabled()) return;
    const claims = gkSsoClaims(req);
    if (!claims) return;
    const mem = landHubMember(claims);
    if (!mem) return;
    const cur = member(req);
    if (cur && cur.id === mem.id) return; // already landed; standing refreshed above
    const tok = store.id(18); S().sessions[tok] = mem.id; store.saveNow();
    const cookie = 'vr_session=' + tok;
    req.headers.cookie = req.headers.cookie ? req.headers.cookie + '; ' + cookie : cookie;
    res.setHeader('Set-Cookie', cookie + '; Path=/; Max-Age=2592000; HttpOnly; SameSite=Lax');
  } catch (e) {
    console.error('[gk] landing failed, visitor left as guest:', e && e.message);
  }
}

/* ---------- the device-cookie pass (build 2026.12.01.42) ----------
   The device-cookie + master-hub design
   (~/workspace/goals/one-membership-across-all-houses/files/
   device-cookie-master-hub-design.md, §2–§5) — the Reel's half.
   Steven's decision 2 stands over all of it: THE AGE GATE STANDS
   FIRST for everyone, hub members included. Every piece below
   runs only past the age gate in the request handler — a request
   that has not confirmed 18+ gets the age gate, never a bounce,
   never a landing, and a mint pass in its hand is not even read.

   — ARM CHECK (§5's secret law, sharpened): the new behaviors
     arm ONLY when (a) GK_MEMBERSHIP_SECRET stands in the env AND
     (b) a signed hub terms answer carries features.deviceCookie
     (cached five minutes on a trusted answer, thirty seconds on
     a failure). Not armed → the house behaves EXACTLY as build
     .41: the Stage 2 gate door and key door above keep their
     .41 shape, native sign-in/join is the only sign-in, and no
     bounce is ever offered.
   — AUTH RELAY (§2a/b): the sign-in's email+password and the
     member-key door relay server-to-server to the hub's auth
     door; a signed ok + one-time ticket sends the browser once
     through the hub's landing, which plants the device cookie
     and returns with a mint pass. Passkey/Google (§2c) are a
     door to the hub's own sign-in, never a form here.
   — DIRECT-VISIT BOUNCE (§3): an age-confirmed guest on a
     member-aware page (GK_BOUNCE_* below) is sent once per
     fifteen minutes to the hub's check; a mint pass lands them,
     a guest marker serves them as a guest, and two returns with
     neither answer pause checks for that browser for 24 hours.
   — STANDING DOOR (§4): GET /__gk/standing answers the hub's
     profile aggregation, signed, behind the house secret alone
     (server-to-server; the age gate does not apply to it).
   — DEVICE RE-CHECK (§5): hub-born sessions carry the hub
     deviceId in a parallel meta map (S().gkSessionMeta — the
     sessions map itself keeps its .41 token → memberId shape);
     past the session's half-life the device is re-verified at
     the hub, and a signed alive:false ends the session. The
     half-life defaults to fifteen days (half the session
     cookie's thirty) and is settable for tests via
     GK_DEVICE_HALF_LIFE_MS. Hub unreachable → fail open + log. */
const GK_HOUSE_ID = 'reel';
const GK_DEVICE_HALF_LIFE_MS = Math.max(250, Number(process.env.GK_DEVICE_HALF_LIFE_MS || 15 * 24 * 3600 * 1000) || 15 * 24 * 3600 * 1000);
const gkArm = { at: 0, ok: false, armed: false };
async function gkFetchJson(urlPath, opts) {
  opts = opts || {};
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 2500);
  try {
    const res = await fetch(GK_HUB_URL + urlPath, {
      method: opts.method || 'GET',
      headers: { 'content-type': 'application/json', 'x-gk-house-secret': GK_MEMBERSHIP_SECRET },
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      signal: ctl.signal,
    });
    const data = await res.json().catch(() => null);
    return { status: res.status, data };
  } catch (e) {
    return null;
  } finally { clearTimeout(timer); }
}
async function gkRefreshArm() {
  if (!gkHubEnabled()) { gkArm.armed = false; gkArm.ok = false; gkArm.at = Date.now(); return false; }
  const ttl = gkArm.ok ? 5 * 60 * 1000 : 30 * 1000;
  if (gkArm.at && Date.now() - gkArm.at < ttl) return gkArm.armed;
  gkArm.at = Date.now();
  const r = await gkFetchJson('/__gk/api/membership/terms');
  if (r && r.data && r.data.ok === true && gkAnswerTrusted(r.data)) {
    gkArm.ok = true;
    gkArm.armed = !!(r.data.features && r.data.features.deviceCookie);
    if (!gkArm.armed) console.error('[gk] hub terms carry no deviceCookie feature — device-cookie pass stays disarmed (.41 behavior)');
  } else {
    gkArm.ok = false;
    gkArm.armed = false;
    console.error('[gk] hub terms unread — device-cookie pass disarmed, house behaves as build .41');
  }
  return gkArm.armed;
}
function gkArmed() { return gkArm.armed; }
/* §2a/b: relay one credential to the hub's auth door. Returns the
   signed answer, or null when the hub is unreachable or its
   answer cannot be trusted (the caller then fails open to the
   house's own doors, exactly as .41). Credentials transit this
   server once, over the fetch above; they are never stored,
   logged, or cached here. */
async function gkAuthRelay(method, fields) {
  const r = await gkFetchJson('/__gk/api/membership/auth', { method: 'POST', body: Object.assign({ house: GK_HOUSE_ID, method }, fields) });
  if (!r || !r.data || typeof r.data !== 'object' || !gkAnswerTrusted(r.data)) {
    if (r) console.error('[gk] hub auth answer untrusted — relay declined, house doors decide');
    return null;
  }
  return r.data;
}
function gkHubLandUrl(ticket) {
  return GK_PUBLIC_URL + '/__gk/sso/land?ticket=' + encodeURIComponent(String(ticket));
}
function gkHouseOrigin(req) {
  const proto = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim() || 'http';
  return proto + '://' + String(req.headers.host || 'localhost');
}
/* Signed one-purpose passes (§3): base64url(payload) + "." +
   HMAC-SHA256(secret, "<prefix>" + data) — the gate pass's own
   shape, a different prefix per purpose so no pass can be spent
   at the wrong door. */
function gkParseSignedPass(token, prefix) {
  const t = String(token || '');
  const dot = t.indexOf('.');
  if (dot < 1) return null;
  const data = t.slice(0, dot);
  const sig = t.slice(dot + 1);
  const expected = crypto.createHmac('sha256', GK_MEMBERSHIP_SECRET).update(prefix + data).digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(sig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const c = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    return c && typeof c === 'object' ? c : null;
  } catch { return null; }
}
const gkSeenJti = new Map(); // jti -> expiry — a mint pass is single-use inside its window
function gkVerifyMint(token) {
  const c = gkParseSignedPass(token, 'gk-mint.');
  if (!c) return null;
  if (c.house !== GK_HOUSE_ID || !c.mid || !c.email) return null;
  const iat = Number(c.iat || 0);
  if (!iat || Date.now() - iat > 60 * 1000 || iat - Date.now() > 60 * 1000) return null;
  if (!c.jti) return null;
  const now = Date.now();
  for (const [k, exp] of gkSeenJti) if (exp < now) gkSeenJti.delete(k);
  if (gkSeenJti.has(String(c.jti))) return null;
  gkSeenJti.set(String(c.jti), now + 60 * 1000);
  return {
    mid: String(c.mid), email: String(c.email), rank: String(c.rank || 'FREE'),
    mult: c.mult === null || c.mult === undefined ? null : Number(c.mult),
    badges: Array.isArray(c.badges) ? c.badges.map(String) : [],
    device: c.device ? String(c.device) : null,
  };
}
function gkVerifyGuest(token) {
  const c = gkParseSignedPass(token, 'gk-guest.');
  if (!c || c.house !== GK_HOUSE_ID) return false;
  const iat = Number(c.iat || 0);
  return !!iat && Date.now() - iat <= 5 * 60 * 1000 && iat - Date.now() <= 60 * 1000;
}
/* Session helpers: the sessions map keeps its .41 shape; hub-born
   sessions additionally stand in the meta map with their device. */
function gkSessionMeta() {
  const s = S();
  if (!s.gkSessionMeta || typeof s.gkSessionMeta !== 'object' || Array.isArray(s.gkSessionMeta)) s.gkSessionMeta = {};
  return s.gkSessionMeta;
}
function queueCookie(res, str) {
  const prev = res.getHeader('Set-Cookie');
  if (!prev) res.setHeader('Set-Cookie', str);
  else if (Array.isArray(prev)) res.setHeader('Set-Cookie', prev.concat(str));
  else res.setHeader('Set-Cookie', [prev, str]);
}
function gkStartSession(req, res, mem, deviceId) {
  const tok = store.id(18);
  S().sessions[tok] = mem.id;
  if (deviceId) gkSessionMeta()[tok] = { deviceId: String(deviceId), born: Date.now(), checkedAt: Date.now() };
  store.saveNow();
  const cookie = 'vr_session=' + tok;
  req.headers.cookie = req.headers.cookie ? req.headers.cookie + '; ' + cookie : cookie;
  queueCookie(res, cookie + '; Path=/; Max-Age=2592000; HttpOnly; SameSite=Lax');
  return tok;
}
/* §3 steps 4–5: a returning bounce carries ?gk_mint= or ?gk_guest=.
   Either way the pass is consumed here and the browser is sent to
   the same URL clean — a pass never lingers in an address bar, a
   history entry, or a second load. A pass that fails verification
   lands nobody and still ends the bounce (gk_checked stands), so
   a forged pass cannot start a bounce loop. */
function gkMintGuestStep(req, res, url) {
  if (req.method !== 'GET') return false;
  const mint = url.searchParams.get('gk_mint');
  const guest = url.searchParams.get('gk_guest');
  if (!mint && !guest) return false;
  if (!gkArmed()) return false; // not armed: these parameters are not ours to honor (.41 behavior)
  const clean = new URL(url.toString());
  clean.searchParams.delete('gk_mint');
  clean.searchParams.delete('gk_guest');
  const target = clean.pathname + clean.search;
  queueCookie(res, 'gk_bpending=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax');
  if (mint) {
    const claims = gkVerifyMint(mint);
    if (claims) {
      const mem = landHubMember(claims);
      if (mem) gkStartSession(req, res, mem, claims.device);
    } else {
      queueCookie(res, 'gk_checked=1; Path=/; Max-Age=900; HttpOnly; SameSite=Lax');
      console.error('[gk] a mint pass failed verification — nobody landed');
    }
  } else if (!gkVerifyGuest(guest)) {
    console.error('[gk] a guest marker failed verification — treated as no answer');
  } else {
    queueCookie(res, 'gk_checked=1; Path=/; Max-Age=900; HttpOnly; SameSite=Lax');
  }
  res.writeHead(302, { Location: target });
  res.end();
  return true;
}
/* §5: the device re-check. A hub-born session past its half-life
   asks the hub whether its device still stands; a signed
   alive:false (or a signed ok:false — the device is a stranger)
   ends the session on the spot. Anything else — hub down,
   unsigned, slow — fails open and says so in the log. */
async function gkDeviceRecheck(req, res) {
  try {
    const tok = parseCookies(req).vr_session;
    if (!tok) return;
    const meta = gkSessionMeta()[tok];
    if (!meta || !meta.deviceId) return;
    if (Date.now() - Number(meta.checkedAt || 0) < GK_DEVICE_HALF_LIFE_MS) return;
    meta.checkedAt = Date.now();
    store.save();
    const r = await gkFetchJson('/__gk/api/membership/verify', { method: 'POST', body: { device: meta.deviceId } });
    if (!r || !r.data || !gkAnswerTrusted(r.data)) {
      console.error('[gk] device re-check unanswered or untrusted — failing open');
      return;
    }
    if (r.data.alive === false || r.data.ok === false) {
      delete S().sessions[tok];
      delete gkSessionMeta()[tok];
      store.saveNow();
      queueCookie(res, 'vr_session=; Path=/; Max-Age=0');
      console.error('[gk] the hub reports this device signed out — the Reel session ends with it');
    }
  } catch (e) {
    console.error('[gk] device re-check failed — failing open:', e && e.message);
  }
}
/* §3 steps 1–2: the bounce. The route list is the bridge config:
   the member-aware pages a guest can also be served — the home
   shelves and everything a member reads. NEVER bounced: /api/*,
   /__gk/*, the deck, media/asset paths (a file extension), the
   age-gate road itself, and the whole auth road (/signin, /join,
   /recover, /signout) — those stand behind the age gate on their
   own terms, and a guest must always be able to reach them. */
const GK_BOUNCE_EXACT = new Set(['/', '/profile', '/collections', '/series', '/models', '/search', '/links', '/contact']);
const GK_BOUNCE_PREFIX = ['/type/', '/collection/', '/company/', '/watch/', '/model/', '/series/'];
function gkBounceEligible(req, path) {
  if (req.method !== 'GET') return false;
  if (path.startsWith('/api/') || path.startsWith('/__gk/') || path.startsWith('/deck')) return false;
  if (path === '/signin' || path === '/join' || path === '/recover' || path === '/signout' || path === '/age/enter') return false;
  if (/\.[a-z0-9]{2,5}$/i.test(path)) return false;
  const dest = String(req.headers['sec-fetch-dest'] || '');
  if (dest) { if (dest !== 'document') return false; }
  else if (!String(req.headers.accept || '').includes('text/html')) return false;
  return GK_BOUNCE_EXACT.has(path) || GK_BOUNCE_PREFIX.some(p => path.startsWith(p));
}
function gkBounceStep(req, res, url, cookies) {
  if (!gkArmed()) return false;
  const path = url.pathname;
  /* a bounce that came back with neither a pass nor a marker:
     the hub was asked and did not answer properly. Strike it;
     the second strike pauses hub checks for this browser for
     24 hours and the house stands on its own feet (.41). */
  if (cookies.gk_bpending && !url.searchParams.get('gk_mint') && !url.searchParams.get('gk_guest')) {
    queueCookie(res, 'gk_bpending=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax');
    if (gkBounceEligible(req, path)) {
      const strikes = Number(cookies.gk_strikes || 0) + 1;
      if (strikes >= 2) {
        queueCookie(res, 'gk_checked=1; Path=/; Max-Age=86400; HttpOnly; SameSite=Lax');
        queueCookie(res, 'gk_strikes=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax');
        console.error('[gk] two bounce returns with no hub answer — hub checks paused for this browser for 24 hours');
      } else {
        queueCookie(res, 'gk_strikes=' + strikes + '; Path=/; Max-Age=86400; HttpOnly; SameSite=Lax');
        console.error('[gk] a bounce returned with no hub answer — strike ' + strikes);
      }
    }
    return false;
  }
  if (member(req)) return false;
  if (cookies.gk_checked) return false;
  if (!gkBounceEligible(req, path)) return false;
  const ret = gkHouseOrigin(req) + url.pathname + url.search;
  queueCookie(res, 'gk_checked=1; Path=/; Max-Age=900; HttpOnly; SameSite=Lax');
  queueCookie(res, 'gk_bpending=1; Path=/; Max-Age=900; HttpOnly; SameSite=Lax');
  res.writeHead(302, { Location: GK_PUBLIC_URL + '/__gk/sso/check?house=' + GK_HOUSE_ID + '&return=' + encodeURIComponent(ret) });
  res.end();
  return true;
}
/* §4: the standing door. Server-to-server — the house secret is
   the credential, so the age gate does not apply (the handler
   answers this road before it). The answer is signed in the
   contract's own scheme so the hub can prove it came from here.
   The Reel is free and unmetered, and its tile says so in the
   house's own words. */
function gkStandingAnswer(req, url) {
  const given = String((req.headers && req.headers['x-gk-house-secret']) || '');
  if (!gkHubEnabled() || given.length !== GK_MEMBERSHIP_SECRET.length ||
      !crypto.timingSafeEqual(Buffer.from(given, 'utf8'), Buffer.from(GK_MEMBERSHIP_SECRET, 'utf8'))) return null;
  const mid = String(url.searchParams.get('member') || '');
  const mem = mid ? (Object.values(S().members).find(x => x.gkMemberId && x.gkMemberId === mid) || null) : null;
  const payload = {
    ok: true, house: GK_HOUSE_ID,
    member: mem ? { linked: true, localName: mem.name } : { linked: false, localName: null },
    rankSeen: mem ? (mem.gkRank || null) : null,
    multiplierApplied: mem ? (mem.gkMultiplier === undefined ? null : mem.gkMultiplier) : null,
    numbers: mem ? [
      { label: 'Member since', value: String(mem.createdAt || '').slice(0, 10) },
      { label: 'Standing', value: String(mem.gkRank || 'FREE') + ' — the Reel is free and unmetered' },
    ] : [],
    updatedAt: store.nowISO(),
  };
  payload.sig = crypto.createHmac('sha256', GK_MEMBERSHIP_SECRET).update(gkStableStringify(payload)).digest('hex');
  return payload;
}

function liveVideos() {
  return S().videoOrder.map(id => S().videos[id]).filter(v => v && v.status === 'live');
}
/* NEW for the day (build 2026.11.29.3): a film wears the mark on the
   house's own day — the same dayKey the Scout counts by — when its
   landedDate is today. The mark derives from the stamp, so tomorrow's
   approvals wear it tomorrow with no manual step. */
function isNewToday(v) {
  return !!v && v.status === 'live' && v.landedDate === store.todayKey();
}
function typeName(slug) {
  const r = S().roster.find(r => r.slug === slug);
  return r ? r.name : slug;
}
/* ---------- the shelves family tree (build 2026.11.29.17) ----------
   The roster's parent map, read exactly as the seed states it —
   no relationship invented, none dropped. A shelf whose parent is
   missing from the active roster stands as a root (the data has
   none today; the tree never orphans a shelf). Counts are computed
   from the live films' own filings: ownCount is the shelf's own
   films; familyCount is the distinct films filed anywhere in its
   subtree, itself included. */
function shelfFamilies() {
  const act = S().roster.filter(r => r.status === 'active');
  const bySlug = new Map(act.map(r => [r.slug, r]));
  const kidsOf = new Map();
  for (const r of act) {
    if (r.parent && bySlug.has(r.parent)) {
      if (!kidsOf.has(r.parent)) kidsOf.set(r.parent, []);
      kidsOf.get(r.parent).push(r);
    }
  }
  const live = liveVideos();
  const ownCount = slug => live.reduce((n, v) => n + (v.types.includes(slug) ? 1 : 0), 0);
  const subtree = slug => {
    const out = [slug];
    for (const c of kidsOf.get(slug) || []) out.push(...subtree(c.slug));
    return out;
  };
  const familyCount = slug => {
    const set = new Set(subtree(slug));
    return live.reduce((n, v) => n + (v.types.some(t => set.has(t)) ? 1 : 0), 0);
  };
  const roots = act.filter(r => !r.parent || !bySlug.has(r.parent));
  return { act, bySlug, kidsOf, ownCount, familyCount, roots };
}
/* ---------- the female-centered re-aim (build 2026.11.30.34) ----------
   Steven's ruling (2026-11-30): "Re-aim the Velvet Reel —
   female-centered from here on." Presentation only: the women
   lead the house's order — the models, women with women, solo
   women, her pleasure, her feet, the gothic women — and the
   rest follow. Nothing is hidden, removed or re-filed: every
   shelf, series, company and film stands exactly where it
   stood, reachable the same ways as before. The priority below
   orders the family tree's ROOTS; within every family the
   parent map's own order rules, exactly as build .17 left it. */
const WOMEN_FIRST_ROOTS = ['lesbian', 'solo', 'female-squirting', 'foot-fetish', 'gothic-vampire', 'milf'];
function womenFirstRoots(roots) {
  const rank = slug => { const i = WOMEN_FIRST_ROOTS.indexOf(slug); return i < 0 ? WOMEN_FIRST_ROOTS.length : i; };
  return roots.slice().sort((a, b) => rank(a.slug) - rank(b.slug));
}
/* The slugs of a shelf's whole family — itself and every
   descendant on the roster's own parent map (the same map
   shelfFamilies reads; no relation invented, none dropped). */
function familySlugs(slug) {
  const kids = new Map();
  for (const r of S().roster) {
    if (r.parent) { if (!kids.has(r.parent)) kids.set(r.parent, []); kids.get(r.parent).push(r.slug); }
  }
  const walk = s => { const out = [s]; for (const c of kids.get(s) || []) out.push(...walk(c)); return out; };
  return walk(slug);
}
/* ---------- favorite types + recommendations (build 2026.11.29.5) ----------
   A member's favorite TYPES are their followed shelves/sub-shelves
   (m.follows) plus their favorite performer collections
   (m.favCollections). Build 2026.11.30.35 adds the fourth family —
   favorite COMPANIES (m.favCompanies, seed.COMPANIES slugs) —
   riding the same derivations: New in Your Favorites, the
   recommendations score, kept-always, the drawer and profile
   chips. Everything below derives from the house's own
   records — the member's lists and their Continue Watching shelf —
   never from anywhere else. */
function favTypeSlugs(m) { return m ? (m.follows || []) : []; }
function favCollectionSlugs(m) { return m ? (m.favCollections || []) : []; }
function favModelSlugs(m) { return m ? (m.favModels || []) : []; }
function favCompanySlugs(m) { return m ? (m.favCompanies || []) : []; }
function isFavType(m, slug) { return !!m && favTypeSlugs(m).includes(slug); }
function isFavCollection(m, collection) { return !!m && !!collection && favCollectionSlugs(m).includes(collection); }
function isFavModel(m, slug) { return !!m && !!slug && favModelSlugs(m).includes(slug); }
function isFavCompany(m, slug) { return !!m && !!slug && favCompanySlugs(m).includes(slug); }
function hasFavoriteTypes(m) { return !!m && (favTypeSlugs(m).length > 0 || favCollectionSlugs(m).length > 0 || favModelSlugs(m).length > 0 || favCompanySlugs(m).length > 0); }
function huntOf(collection) { return (S().performerHunts || []).find(h => h.collection === collection) || null; }
const FAV_PILL = '<span class="pill favstar">★ Your favorite</span>';
/* A star credit resolves to the model's canonical slug: her/his
   collection slug when the house hunts a collection for them
   (Abella Danger's films credit her full name; her slug is
   'danger'), else the name's own slug (the classic standard). */
function modelSlugForStar(name) {
  const ns = slugify(name);
  const h = (S().performerHunts || []).find(h => h.collection === ns || slugify(h.name) === ns);
  return h ? h.collection : ns;
}
function filmInFavorites(m, v) {
  return v.types.some(t => isFavType(m, t)) || isFavCollection(m, v.collection) ||
    (v.collection && isFavModel(m, v.collection)) ||
    (v.stars || []).some(s => isFavModel(m, modelSlugForStar(s))) ||
    companiesOf(v).some(c => isFavCompany(m, c.slug));
}
/* ---------- classic models (build 2026.11.29.7) ----------
   Steven's order: "get the old taboo movies and organized by model
   and have their profile." Classic-era performers are organized
   from the house's OWN catalog records: a classic film carries a
   `stars` list only where the source itself credits the performer
   (her name in the film's own title or its own tags — the same
   standard as the performer collections). A model with 2+ live
   classic films gets a profile. Facts come only from records: the
   era span is printed from her films' recorded years, and no
   biography is invented. Portraits are thumbnails from her own
   films — imagery the house already lawfully displays. */
function classicModels() {
  const byName = new Map();
  for (const v of liveVideos()) {
    if (!v.types.includes('old-classics')) continue;
    for (const name of (v.stars || [])) {
      if (!byName.has(name)) byName.set(name, []);
      byName.get(name).push(v);
    }
  }
  const out = [];
  for (const [name, films] of byName) {
    if (films.length < 2) continue;
    const filmography = films.slice().sort((a, b) => ((a.year || 9999) - (b.year || 9999)) || ((b.views || 0) - (a.views || 0)));
    const years = films.map(v => v.year).filter(y => typeof y === 'number');
    const era = !years.length ? 'Years unrecorded on her prints'
      : Math.min(...years) === Math.max(...years) ? String(Math.min(...years))
      : Math.min(...years) + '–' + Math.max(...years);
    const portrait = films.slice().sort((a, b) => (b.views || 0) - (a.views || 0))[0];
    out.push({ name, slug: slugify(name), films: filmography, count: films.length, era, portrait });
  }
  out.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  return out;
}
/* ---------- every model a profile (build 2026.11.29.12) ---------- */
/* One roster, three kinds: hunted collections (women and men),
   classic models folded in from the Old Classics credits, and
   anyone who is both. A model stands with 2+ live films — the
   standing classic standard — and the roster is rebuilt from the
   catalog on every read, so a keeper's approval surfaces her or
   him everywhere at once: profile, collection, dropdown, cards. */
const MODEL_FACTS = seed.MODEL_FACTS || {};
/* Complete collections (build 2026.12.15.55): the seed's
   COMPLETE_MODELS table names the models a hunt record has
   affirmatively proven complete — her/his full findable
   filmography under the house's gates stands on the Reel. A
   model in the table carries the ★ Complete collection notice
   on her/his page; a model absent from it claims nothing. */
const COMPLETE_MODELS = seed.COMPLETE_MODELS || {};
function modelFacts(slug) { return MODEL_FACTS[slug] || null; }
function factsSpan(f) {
  if (!f) return '';
  if (f.span) return f.span;
  if (f.display) return f.display;
  if (typeof f.start !== 'number') return '';
  return f.end ? (f.start + '–' + f.end) : (f.start + '–present');
}
function allModels() {
  const live = liveVideos();
  const bySlug = new Map();
  for (const h of (S().performerHunts || [])) {
    const films = live.filter(v => v.collection === h.collection);
    bySlug.set(h.collection, { name: h.name, slug: h.collection, nameSlug: slugify(h.name), gender: h.gender || 'f', classic: false, collection: h.collection, films });
  }
  for (const x of classicModels()) {
    const ex = bySlug.get(x.slug);
    if (ex) {
      const ids = new Set(ex.films.map(v => v.id));
      ex.films = ex.films.concat(x.films.filter(v => !ids.has(v.id)));
      ex.classic = true; ex.classicEra = x.era;
    } else {
      bySlug.set(x.slug, { name: x.name, slug: x.slug, nameSlug: x.slug, gender: 'f', classic: true, collection: null, films: x.films.slice(), classicEra: x.era });
    }
  }
  const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
  const today = store.todayKey();
  const out = [];
  for (const x of bySlug.values()) {
    if (x.films.length < 2) continue;
    x.films.sort((a, b) => ((a.year || 9999) - (b.year || 9999)) || ((b.views || 0) - (a.views || 0)));
    x.count = x.films.length;
    x.portrait = x.films.slice().sort((a, b) => (b.views || 0) - (a.views || 0))[0];
    x.facts = modelFacts(x.slug);
    x.complete = !!(COMPLETE_MODELS[x.slug] || COMPLETE_MODELS[x.nameSlug]);
    x.factsText = factsSpan(x.facts);
    const yrs = x.films.map(v => v.year).filter(y => typeof y === 'number');
    x.filmSpan = !yrs.length ? '' : (Math.min(...yrs) === Math.max(...yrs) ? String(Math.min(...yrs)) : Math.min(...yrs) + '–' + Math.max(...yrs));
    /* Verified work years where a source states them; else the
       films' own span, plainly labeled; the classic cards keep
       the span they have always printed. */
    x.yearsText = x.factsText || (x.classic ? (x.classicEra || '') : (x.filmSpan ? 'Films here: ' + x.filmSpan : ''));
    /* A model carries ★ NEW while any of her/his films sits in the
       house's seven-day new-arrivals window (the window the
       favorites rail uses); the films themselves keep the stricter
       landed-today ★ NEW tile mark. The window's films are kept
       as newFilms: they are exactly what the model's ★ New view
       (build 2026.11.29.16, /model/<slug>?new=1) lists. */
    x.newFilms = x.films.filter(v => v.landedDate && v.landedDate >= weekAgo && v.landedDate <= today);
    x.hasNew = x.newFilms.length > 0;
    const tc = new Map();
    for (const v of x.films) for (const t of v.types) tc.set(t, (tc.get(t) || 0) + 1);
    x.typeCounts = [...tc.entries()].sort((a, b) => b[1] - a[1]);
    out.push(x);
  }
  out.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  return out;
}
function modelBySlug(slug) { return allModels().find(x => x.slug === slug || x.nameSlug === slug) || null; }

/* ---------- series (build 2026.11.29.12) ---------- */
function seriesDef(slug) { return (seed.SERIES || []).find(s => s.slug === slug) || null; }
/* Episodic places (build 2026.11.30.31): a show's films carry
   their place as (season, episode) on their own records — the
   season defaults to 1 and the episode to the installment where
   a record carries only the older single number (build .27's
   Season 1 records). One place key serves the series pages, the
   Next-Episode drawer and the watch pages, so a place means the
   same thing everywhere in the house. */
function placeSeason(v) { return typeof v.season === 'number' ? v.season : 1; }
function placeEpisode(v) { return typeof v.episode === 'number' ? v.episode : v.installment; }
function placeKey(v) { return placeSeason(v) * 10000 + placeEpisode(v); }
function placeText(v, def) {
  if (typeof v.installment !== 'number') return '';
  if (def && def.kind === 'show' && typeof v.season === 'number') return 'Season ' + v.season + ', Episode ' + placeEpisode(v);
  return (def && def.kind === 'show' ? 'Episode ' : 'Part ') + v.installment;
}
function allSeries() {
  /* Membership is the `series` field on the film's own record.
     An installment number stands only where the record carries
     one: numbered members sort first, in their order; members
     with no number (build .22 — a series standing by the name
     in its films' own titles) follow in title order, and the
     house claims no order for them. */
  const live = liveVideos().filter(v => v.series);
  const bySlug = new Map();
  for (const v of live) {
    if (!bySlug.has(v.series)) bySlug.set(v.series, []);
    bySlug.get(v.series).push(v);
  }
  const out = [];
  for (const [slug, films] of bySlug) {
    const def = seriesDef(slug) || { slug, name: slug, kind: 'movies' };
    films.sort((a, b) => {
      const an = typeof a.installment === 'number', bn = typeof b.installment === 'number';
      if (an && bn) return placeKey(a) - placeKey(b) || (a.year || 9999) - (b.year || 9999);
      if (an) return -1;
      if (bn) return 1;
      return a.title.localeCompare(b.title);
    });
    const yrs = films.map(v => v.year).filter(y => typeof y === 'number');
    out.push({ slug, name: def.name, kind: def.kind || 'movies', note: def.note || '', gaps: Array.isArray(def.gaps) ? def.gaps : null, films, count: films.length,
      numbered: films.filter(v => typeof v.installment === 'number').length,
      portrait: films.slice().sort((a, b) => (b.views || 0) - (a.views || 0))[0],
      span: !yrs.length ? '' : (Math.min(...yrs) === Math.max(...yrs) ? String(Math.min(...yrs)) : Math.min(...yrs) + '–' + Math.max(...yrs)) });
  }
  out.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  return out;
}
function seriesBySlug(slug) { return allSeries().find(s => s.slug === slug) || null; }

/* ---------- companies (build 2026.11.30.33) ----------
   Collections by company, beside the performer collections
   and the series: a film stands in a company's collection
   where its own record carries the company's name — the
   brand at the head of its title or as its closing credit,
   pinned as film-id lists in seed.COMPANIES by the audit
   (company-audit-33/) and re-derived by the proof suite.
   The filing is in addition to everything the film already
   carries; nothing is re-filed away from anywhere. */
function companyDef(slug) { return (seed.COMPANIES || []).find(c => c.slug === slug) || null; }
function companiesOf(v) { return (seed.COMPANIES || []).filter(c => (c.films || []).includes(v.id)); }
function allCompanies() {
  const live = liveVideos();
  return (seed.COMPANIES || [])
    .map(c => ({ slug: c.slug, name: c.name, films: live.filter(v => (c.films || []).includes(v.id)) }))
    .filter(c => c.films.length)
    .sort((a, b) => b.films.length - a.films.length || a.name.localeCompare(b.name));
}

/* New in your favorites: films that landed today first, then the last
   seven days, in the member's favorite types/collections — newest
   first, with the true counts, never a dressed-up number. */
function newInFavorites(m, live) {
  const today = store.todayKey();
  const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
  const films = live.filter(v => filmInFavorites(m, v) && v.landedDate && v.landedDate >= weekAgo && v.landedDate <= today)
    .sort((a, b) => (b.landedDate || '').localeCompare(a.landedDate || '') || (b.at || '').localeCompare(a.at || ''));
  return { films, todayCount: films.filter(v => v.landedDate === today).length };
}
/* Recommendations: unwatched, un-hearted films scored from the
   member's own signals — favorite collections and types first, then
   collections/types shared with films they favorited or watched,
   then sibling sub-shelves (and parents) of favorited shelves. */
function recommendationsFor(m, live, capN) {
  if (!m) return [];
  const watched = new Set((m.continueWatching || []).map(c => c.id));
  const hearted = new Set(m.favorites || []);
  const favTypes = new Set(favTypeSlugs(m));
  const favCols = new Set(favCollectionSlugs(m));
  const favModels = new Set(favModelSlugs(m));
  const favCompanies = new Set(favCompanySlugs(m));
  if (!favTypes.size && !favCols.size && !favModels.size && !favCompanies.size && !watched.size && !hearted.size) return [];
  const kinTypes = new Set();
  for (const slug of favTypes) {
    const r = S().roster.find(x => x.slug === slug);
    if (!r) continue;
    if (r.parent) kinTypes.add(r.parent);
    for (const c of S().roster.filter(x => x.parent === slug)) kinTypes.add(c.slug);
  }
  const sigCols = new Set(favCols), sigTypes = new Set(), sigModels = new Set();
  for (const id of [...watched, ...hearted]) {
    const v = S().videos[id];
    if (!v) continue;
    if (v.collection) sigCols.add(v.collection);
    (v.types || []).forEach(t => sigTypes.add(t));
    (v.stars || []).forEach(n => sigModels.add(slugify(n)));
  }
  const scored = [];
  for (const v of live) {
    if (watched.has(v.id) || hearted.has(v.id)) continue;
    let s = 0;
    if (v.collection && favCols.has(v.collection)) s += 4;
    else if (v.collection && sigCols.has(v.collection)) s += 3;
    if (companiesOf(v).some(c => favCompanies.has(c.slug))) s += 4;
    if (v.collection && favModels.has(v.collection)) s += 4;
    if ((v.stars || []).some(n => favModels.has(modelSlugForStar(n)))) s += 4;
    else if ((v.stars || []).some(n => sigModels.has(slugify(n)))) s += 3;
    if (v.types.some(t => favTypes.has(t))) s += 3;
    else if (v.types.some(t => kinTypes.has(t))) s += 2;
    else if (v.types.some(t => sigTypes.has(t))) s += 1;
    /* build .30: the viewer's learned affinity rides the score —
       liked kinds rise, dismissed kinds sink (and vanish entirely
       where the caller passes the viewer-visible list, as the
       drawer does). */
    if (s > 0) scored.push({ v, s: s + affinityOfVideo(m, v) });
  }
  scored.sort((a, b) => b.s - a.s || (b.v.views || 0) - (a.v.views || 0));
  return scored.slice(0, capN || 12).map(x => x.v);
}
/* ---------- taste learning: "Not for me" (build 2026.11.30.30) ----------
   Steven's order: "add a button on the video to push and they
   disappear or down vote and it doesn't show other like it — make
   it learn from the video to know what the person will like."
   Rules, not magic: no model, no tracking, nothing leaves the
   viewer's own vault record. Each film carries facets the house
   already keeps — type:<shelf slug> for every filing on its
   record (shelves and sub-shelves alike), model:<slug> for its
   collection and for every credited star (resolved to the model's
   canonical slug), series:<slug> when its record names one, and
   source:<name>. The viewer's affinity for a facet is RECOMPUTED
   from their own shelves whenever a signal changes, and stored on
   the record:
     favorite a film          +3 to that film's facets
     follow a type            +2 to type:<slug>
     favorite a collection    +2 to model:<slug>
     favorite a model         +2 to model:<slug>
     continue watching        +1 to that film's facets
     downvote ("Not for me")  -4 to that film's facets — and the
                              film itself goes on the viewer's
                              hidden list and never renders for
                              them again until un-hidden.
   THE SUPPRESSION RULE: a film the viewer has not downvoted is
   hidden from their view when the sum of their affinity over the
   film's facets is at or below SUPPRESS_AT (-8) — the weight of
   TWO shared facets of dislike; a single shared facet alone (-4)
   never suppresses. EXCEPTIONS — kept always wins: a film the
   viewer has favorited, is partway through, or reaches through a
   followed type / favorited collection / favorited model is never
   suppressed. An explicit downvote always wins over everything.
   The same affinity re-ranks the drawer's recommendations
   (highest first), so liked kinds rise and dismissed kinds sink.
   Guests see none of it: hiding and taste learning are a viewer
   feature of membership, and the button says so plainly. */
const SUPPRESS_AT = -8;
function videoFacets(v) {
  const out = new Set();
  for (const t of v.types || []) out.add('type:' + t);
  if (v.collection) out.add('model:' + v.collection);
  for (const s of v.stars || []) out.add('model:' + modelSlugForStar(s));
  if (v.series) out.add('series:' + v.series);
  if (v.source) out.add('source:' + v.source);
  return [...out];
}
function computeAffinity(m) {
  const aff = {};
  const add = (v, w) => { if (!v) return; for (const f of videoFacets(v)) aff[f] = (aff[f] || 0) + w; };
  for (const id of m.favorites || []) add(S().videos[id], 3);
  for (const slug of m.follows || []) aff['type:' + slug] = (aff['type:' + slug] || 0) + 2;
  for (const col of m.favCollections || []) aff['model:' + col] = (aff['model:' + col] || 0) + 2;
  for (const slug of m.favModels || []) aff['model:' + slug] = (aff['model:' + slug] || 0) + 2;
  for (const c of m.continueWatching || []) add(S().videos[c.id], 1);
  for (const id of m.hidden || []) add(S().videos[id], -4);
  for (const k of Object.keys(aff)) if (!aff[k]) delete aff[k];
  return aff;
}
function refreshAffinity(m) { if (m) m.affinity = computeAffinity(m); }
function affinityOfVideo(m, v) {
  if (!m || !m.affinity) return 0;
  let s = 0;
  for (const f of videoFacets(v)) s += m.affinity[f] || 0;
  return s;
}
function keptByMember(m, v) {
  return (m.favorites || []).includes(v.id) ||
    (m.continueWatching || []).some(c => c.id === v.id) ||
    (v.types || []).some(t => (m.follows || []).includes(t)) ||
    (!!v.collection && (m.favCollections || []).includes(v.collection)) ||
    companiesOf(v).some(c => (m.favCompanies || []).includes(c.slug)) ||
    (!!v.collection && (m.favModels || []).includes(v.collection)) ||
    (v.stars || []).some(s => (m.favModels || []).includes(modelSlugForStar(s)));
}
function isHiddenFor(m, v) { return !!m && (m.hidden || []).includes(v.id); }
function isSuppressedFor(m, v) {
  if (!m || isHiddenFor(m, v) || keptByMember(m, v)) return false;
  return affinityOfVideo(m, v) <= SUPPRESS_AT;
}
function memberVisible(m, v) { return !isHiddenFor(m, v) && !isSuppressedFor(m, v); }
/* the live shelves as THIS viewer may see them (guests: the house) */
function visibleLive(m) { const live = liveVideos(); return m ? live.filter(v => memberVisible(m, v)) : live; }
/* the viewer's own picked shelves: only an explicit downvote hides */
function personalLive(m) { const live = liveVideos(); return m ? live.filter(v => !isHiddenFor(m, v)) : live; }
function facetName(f) {
  const i = f.indexOf(':');
  const kind = f.slice(0, i), key = f.slice(i + 1);
  if (kind === 'type') return typeName(key);
  if (kind === 'model') { const h = huntOf(key); if (h) return h.name; const x = modelBySlug(key); return x ? x.name : key; }
  if (kind === 'series') { const d = seriesDef(key); return d ? d.name : key; }
  if (kind === 'source') return key === 'redtube' ? 'RedTube' : key === 'eporner' ? 'Eporner' : key;
  return key;
}
function newInFavoritesRail(m, live) {
  const { films, todayCount } = newInFavorites(m, live);
  if (!films.length) {
    return '<h2>New in your favorites</h2><div class="card"><p class="lede" style="margin:0">Nothing new in your favorites this week — the Scout hunts your types every day, and the keeper approves the best of what it finds. When something lands, it shows up here first.</p></div>';
  }
  return '<h2>New in your favorites <span class="small">' + todayCount + ' new today · ' + films.length + ' this week</span></h2><div class="grid">' + films.slice(0, 12).map(v => tile(v, m)).join('') + '</div>';
}
/* ---------- the member sidebar (build 2026.11.29.14) ----------
   Steven's order: "Make it have the side bar that opens and
   closes with all the nice things that they picked out and the
   recommended ones go only here and all the personally stuff is
   easy available here." A slide-in drawer on every page: the
   member's own picks (Continue Watching, Favorites, Watch Later,
   their taste), their personal links (profile, taste pickers,
   sign out, the Deck for the keeper's admin account) — and the
   house's recommendations, which render HERE AND NOWHERE ELSE.
   The "Recommended for you" rail that stood on the home page and
   on the profile until this build is gone from both; the
   selection itself (recommendationsFor, unchanged) renders only
   inside this drawer, as compact poster rows. Signed-out
   visitors get the same drawer carrying an honest invitation —
   no picks are faked for a guest. (The "New in your favorites"
   rail is NOT a recommendation — it is new arrivals inside the
   member's own followed shelves — and Member Favorites / New
   Today are house-wide, not personal; those stand where they
   were, audited and untouched.) */
function sbRow(v) {
  return '<a class="sbrow" href="/watch/' + v.id + '"><img loading="lazy" src="' + esc(posterSrc(v)) + '" alt=""><span class="sbt">' + esc(v.title) + '</span></a>';
}
function sidebarRecs(m, live) {
  const head = '<h2>Recommended for you</h2>';
  const recs = recommendationsFor(m, live, 8);
  if (!recs.length) {
    if (!hasFavoriteTypes(m) && !(m.continueWatching || []).length) {
      return head + '<p class="small" style="margin:0 10px">Pick some favorite types and this panel fills with picks from them — tap ★ Favorite on any shelf or collection, or choose them on <a href="/profile">your profile</a>.</p>';
    }
    return head + '<p class="small" style="margin:0 10px">You\u2019ve already been through everything the shelves hold for your favorites — the Scout hunts for more every day.</p>';
  }
  return head + '<p class="small" style="margin:0 10px 6px">Picked from your favorites and what you\u2019ve watched — this house\u2019s own shelves only, nothing tracked anywhere else</p>' + recs.map(sbRow).join('');
}
/* Next episode (build 2026.11.30.27 — the promise made to the
   keeper the night the Season-1 lane opened): a member partway
   through a series finds the next unwatched installment named
   at the top of this drawer. The math runs ONLY on the member's
   own vault data — the episodes they have in Continue Watching
   or Favorites. "Next" is the first held episode past the
   furthest place they have reached; if they have reached the
   end of what the house holds but skipped a place on the way,
   the skipped place is named instead. An episode that landed
   this week is marked — so a newly landed episode of a series
   they follow surfaces here the same way. A series they have
   finished, or never started, earns no entry: nothing is
   invented, nothing is tracked anywhere else. */
function nextEpisodeEntries(m, live) {
  if (!m) return [];
  const byId = new Map(live.map(v => [v.id, v]));
  const engagedIds = new Set([...(m.favorites || []), ...(m.continueWatching || []).map(c => c.id)]);
  if (!engagedIds.size) return [];
  const bySlug = new Map();
  for (const v of live) {
    if (!v.series || typeof v.installment !== 'number') continue;
    if (!bySlug.has(v.series)) bySlug.set(v.series, []);
    bySlug.get(v.series).push(v);
  }
  const recency = new Map();
  (m.continueWatching || []).forEach((c, i) => {
    const v = byId.get(c.id);
    if (v && v.series && !recency.has(v.series)) recency.set(v.series, i);
  });
  const today = store.todayKey();
  const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
  const out = [];
  for (const [slug, films] of bySlug) {
    const watched = films.filter(v => engagedIds.has(v.id));
    if (!watched.length) continue;
    const watchedKeys = new Set(watched.map(placeKey));
    const maxW = Math.max(...watchedKeys);
    const sorted = films.slice().sort((a, b) => placeKey(a) - placeKey(b));
    const next = sorted.find(v => placeKey(v) > maxW) || sorted.find(v => !watchedKeys.has(placeKey(v)));
    if (!next) continue;
    const def = seriesDef(slug) || { slug, name: slug, kind: 'movies' };
    out.push({ slug, def, film: next, fresh: !!(next.landedDate && next.landedDate >= weekAgo && next.landedDate <= today), rec: recency.has(slug) ? recency.get(slug) : 9999 });
  }
  out.sort((a, b) => a.rec - b.rec || a.def.name.localeCompare(b.def.name));
  return out.slice(0, 4);
}
function nextEpisodeSection(m, live) {
  const entries = nextEpisodeEntries(m, live);
  if (!entries.length) return '';
  let h = '<h2>Next episode</h2>';
  for (const e of entries) {
    h += '<p class="small" style="margin:0 10px 6px">' + esc(e.def.name) + ' — ' + placeText(e.film, e.def) + ' is next in your run' + (e.fresh ? ' · ★ landed this week' : '') + '</p>' + sbRow(e.film);
  }
  return h;
}
function memberSidebar(req, m) {
  let inner = '<div class="sbhead"><span class="sbtitle">' + (m ? 'My Reel' : 'Your Reel') + '</span>' +
    '<button class="btn small" id="sbClose" type="button" aria-label="Close the panel">✕ Close</button></div>';
  if (!m) {
    inner += '<h2>Your picks live here</h2>' +
      '<p class="lede" style="font-size:15.5px">Join free and tell the Reel your favorite types — your favorites, your watch-later list and the films you are in the middle of will wait for you in this panel, and the Reel will pick recommendations for you from your favorites. They live here, and nowhere else in the house.</p>' +
      '<p><a class="btn brass" href="/join">Join free</a> <a class="btn" href="/signin">Sign in</a></p>';
    return '<div class="sbbg" id="sbBg" hidden></div><aside class="sidebar" id="sbPanel" hidden aria-hidden="true" aria-label="Your Reel panel">' + inner + '</aside>';
  }
  const live = visibleLive(m);
  const byId = id => S().videos[id];
  const shelfOf = ids => (ids || []).map(byId).filter(v => v && v.status === 'live' && !isHiddenFor(m, v));
  const cont = (m.continueWatching || []).map(c => byId(c.id)).filter(v => v && v.status === 'live' && !isHiddenFor(m, v));
  const favFilms = shelfOf(m.favorites);
  const laterFilms = shelfOf(m.later);
  const sbList = (vids, capN, total, label) => vids.slice(0, capN).map(sbRow).join('') +
    (total > capN ? '<p class="small" style="margin:6px 10px 0">All ' + total + ' ' + label + ' on <a href="/profile">your profile</a>.</p>' : '');
  const sbEmpty = text => '<p class="small" style="margin:0 10px">' + text + '</p>';
  /* the personal stuff, easy available at the top of the drawer */
  inner += '<div style="margin-top:10px">' +
    '<a class="sblink" href="/profile">My Reel — your profile</a>' +
    '<a class="sblink" href="/profile">Choose your taste</a>' +
    (m.role === 'admin' ? '<a class="sblink" href="/deck">The Keeper\u2019s Deck</a>' : '') +
    '<a class="sblink" href="/signout">Sign out</a></div>';
  /* next episode — on top of the drawer's own picks (build .27) */
  inner += nextEpisodeSection(m, live);
  /* the recommended ones — only here */
  inner += sidebarRecs(m, live);
  /* all the nice things they picked out */
  inner += '<h2>Continue watching</h2>' + (cont.length ? sbList(cont, 6, cont.length, 'waiting') : sbEmpty('Films you open will wait for you here.'));
  inner += '<h2>Favorites</h2>' + (favFilms.length ? sbList(favFilms, 8, favFilms.length, 'favorites') : sbEmpty('Tap the heart on any film and it lands here.'));
  inner += '<h2>Watch Later</h2>' + (laterFilms.length ? sbList(laterFilms, 8, laterFilms.length, 'saved for later') : sbEmpty('Nothing saved for later yet.'));
  inner += '<h2>Your Taste</h2>';
  if (hasFavoriteTypes(m)) {
    inner += '<div class="tastechips">' +
      favTypeSlugs(m).map(slug => '<a class="chip" href="/type/' + slug + '">★ ' + esc(typeName(slug)) + '</a>').join('') +
      favCollectionSlugs(m).map(col => { const h = huntOf(col); return h ? '<a class="chip" href="/collection/' + col + '">★ The ' + esc(h.label) + ' Collection</a>' : ''; }).join('') +
      favModelSlugs(m).map(slug => { const x = modelBySlug(slug); return x ? '<a class="chip" href="/model/' + slug + '">★ ' + esc(x.name) + '</a>' : ''; }).join('') +
      favCompanySlugs(m).map(slug => { const c = companyDef(slug); return c ? '<a class="chip" href="/company/' + slug + '">★ ' + esc(c.name) + '</a>' : ''; }).join('') +
      '</div>';
  } else {
    inner += sbEmpty('No favorite types yet — <a href="/profile">pick them on your profile</a>.');
  }
  inner += '<p class="small" style="margin:8px 10px 0"><a href="/profile#taste">What the Reel has learned — your taste and your hidden films</a></p>';
  return '<div class="sbbg" id="sbBg" hidden></div><aside class="sidebar" id="sbPanel" hidden aria-hidden="true" aria-label="Your Reel panel">' + inner + '</aside>';
}
function slugify(name) {
  return String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
}

/* ---------- design ---------- */
const CSS = `
:root{--bg:#120509;--bg2:#1c0810;--panel:#22101a;--panel2:#2a1220;--line:#472335;--ink:#f3e7dd;--mut:#c8a9a0;--brass:#c9a35c;--brass2:#e8c987;--red:#a4123f;--red2:#d81b60;--good:#7fc97f}
*{box-sizing:border-box}html{scroll-behavior:smooth}
body{margin:0;background:radial-gradient(1200px 600px at 50% -10%,#3a0d1e 0%,var(--bg) 55%);color:var(--ink);font-family:Georgia,'Times New Roman',serif;min-height:100vh}
a{color:var(--brass2);text-decoration:none}a:hover{text-decoration:underline}
.wrap{max-width:1240px;margin:0 auto;padding:0 18px 90px}
header.top{display:flex;align-items:center;gap:16px;padding:20px 0 8px;flex-wrap:wrap}
.wordmark{font-size:30px;letter-spacing:.14em;color:var(--ink)} .wordmark b{color:var(--brass);font-weight:normal}
.tagline{color:var(--mut);font-style:italic;font-size:14px}
nav.main{margin-left:auto;display:flex;gap:8px;flex-wrap:wrap}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:10px 18px;border-radius:999px;border:1px solid var(--line);background:linear-gradient(180deg,#38101f,#240a14);color:var(--ink);font-family:Georgia,serif;font-size:15px;cursor:pointer}
.btn:hover{border-color:var(--brass);text-decoration:none}
.btn.primary{background:linear-gradient(180deg,#c21847,#7d0c2c);border-color:#e05575;color:#fff}
.btn.brass{background:linear-gradient(180deg,#e8c987,#b98c3e);border-color:#f0d9a0;color:#2a1802}
.btn.small{min-height:36px;padding:6px 13px;font-size:13.5px}
.btn.danger{border-color:#7d2438;color:#ff9db1}
h1{font-size:40px;font-weight:normal;letter-spacing:.02em;margin:18px 0 6px}
h2{font-size:24px;font-weight:normal;color:var(--brass2);margin:34px 0 12px;letter-spacing:.03em}
h3{font-size:18px;font-weight:normal;color:var(--brass2);margin:20px 0 8px}
h3.gap{color:var(--mut);font-style:italic}
p.lede{color:var(--mut);font-size:17px;line-height:1.55;max-width:760px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:18px}
.tile{background:linear-gradient(180deg,var(--panel2),var(--panel));border:1px solid var(--line);border-radius:14px;overflow:hidden;position:relative}
.tile img{width:100%;aspect-ratio:16/9;object-fit:cover;display:block;background:#000}
.tile .pad{padding:11px 13px 13px}
.tile .t{font-size:16.5px;line-height:1.3;color:var(--ink);display:block}
.tile .meta{color:var(--mut);font-size:12.5px;margin-top:6px;display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.dur{position:absolute;top:8px;right:8px;background:rgba(0,0,0,.78);color:#fff;font-size:12px;padding:2px 7px;border-radius:6px;font-family:Arial,sans-serif}
.heart{position:absolute;top:8px;left:8px;width:40px;height:40px;border-radius:50%;border:1px solid rgba(255,255,255,.35);background:rgba(10,2,5,.66);color:#fff;font-size:19px;cursor:pointer;line-height:1}
.heart.on{color:#ff5c84;border-color:#ff5c84}
.pill{display:inline-block;font-size:11px;letter-spacing:.06em;padding:2.5px 8px;border-radius:999px;border:1px solid var(--line);color:var(--brass2);font-family:Arial,sans-serif;text-transform:uppercase}
a.pill{text-decoration:none;cursor:pointer;display:inline-flex;align-items:center;min-height:26px;padding-left:10px;padding-right:10px}
button.pill{background:none;cursor:pointer}
button.pill:hover{background:rgba(201,163,92,.16)}
.tile.hiddenone{display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:190px;text-align:center;padding:18px}
a.pill:hover{text-decoration:none;background:rgba(201,163,92,.16)}
a.pill:active{background:rgba(201,163,92,.34)}
.pill.red{color:#ff9db1;border-color:#7d2438}.pill.good{color:var(--good);border-color:#2f5b2f}
.pill.new{background:linear-gradient(180deg,#c21847,#7d0c2c);color:#fff;border-color:var(--brass)}
.newmark{position:absolute;top:8px;left:50%;transform:translateX(-50%);background:linear-gradient(180deg,#d81b60,#7d0c2c);color:#fff;border:1px solid var(--brass);font-family:Arial,sans-serif;font-size:11.5px;font-weight:bold;letter-spacing:.14em;padding:3px 11px;border-radius:999px;box-shadow:0 2px 10px rgba(0,0,0,.55);white-space:nowrap;z-index:2}
.card{background:linear-gradient(180deg,var(--panel2),var(--panel));border:1px solid var(--line);border-radius:16px;padding:22px;margin:16px 0}
input,select,textarea{width:100%;background:#170810;border:1px solid var(--line);border-radius:10px;color:var(--ink);padding:12px 14px;font-size:16px;font-family:Georgia,serif;margin:6px 0 14px}
label{font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:var(--mut);font-family:Arial,sans-serif}
form.inline{display:inline} form.inline .btn{width:auto}
.row{display:flex;gap:10px;flex-wrap:wrap;align-items:center}
.err{background:#3d0a18;border:1px solid #7d2438;color:#ffb3c2;border-radius:10px;padding:11px 14px;margin:12px 0}
.ok{background:#12351a;border:1px solid #2f5b2f;color:#bfe8bf;border-radius:10px;padding:11px 14px;margin:12px 0}
table{width:100%;border-collapse:collapse;font-size:14.5px}
td,th{border-bottom:1px solid var(--line);padding:9px 8px;text-align:left;vertical-align:top}
th{color:var(--mut);font-family:Arial,sans-serif;font-size:12px;text-transform:uppercase;letter-spacing:.07em}
.playerwrap{position:relative;background:#000;border-radius:16px;overflow:hidden;border:1px solid var(--line)}
.playerwrap iframe{width:100%;aspect-ratio:16/9;border:0;display:block}
.playerwrap:fullscreen{border-radius:0;border:0}
.playerwrap:-webkit-full-screen{border-radius:0;border:0}
.playerwrap:fullscreen iframe,.playerwrap:-webkit-full-screen iframe{width:100%;height:100%;aspect-ratio:auto}
iframe:fullscreen,iframe:-webkit-full-screen{width:100%;height:100%;aspect-ratio:auto}
footer{margin-top:60px;border-top:1px solid var(--line);padding:26px 0 10px;color:var(--mut);font-size:13.5px}
.gate{max-width:560px;margin:9vh auto;text-align:center;background:linear-gradient(180deg,var(--panel2),var(--panel));border:1px solid var(--brass);border-radius:20px;padding:44px 34px}
.gate h1{font-size:34px;margin-top:0}
.small{font-size:13px;color:var(--mut)}
.kv{font-family:'Courier New',monospace;font-size:12.5px;word-break:break-all;color:var(--brass2)}
.searchbar{display:flex;gap:8px;margin:14px 0 4px}
.searchbar input{flex:1;margin:0;min-height:52px;font-size:17px;border-radius:999px;padding:12px 20px}
.searchbar input:focus{border-color:var(--brass);outline:none}
.searchbar .btn{min-height:52px;padding:10px 22px;flex:none}
.searchhero{margin:22px 0 6px}
.searchhero input{min-height:60px;font-size:19px}
.searchhero .btn{min-height:60px;font-size:17px;padding:10px 28px}
.chips{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;align-items:center}
.matchcard{display:flex;align-items:center;gap:14px;background:linear-gradient(180deg,var(--panel2),var(--panel));border:1px solid var(--line);border-radius:14px;padding:14px 18px;margin:10px 0;color:var(--ink)}
.matchcard:hover{text-decoration:none;border-color:var(--brass)}
.matchcard .grow{flex:1}
.matchcard .nm{font-size:19px;color:var(--ink)}
.matchcard .kind{font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--mut);font-family:Arial,sans-serif}
.pill.favstar{background:linear-gradient(180deg,#e8c987,#b98c3e);color:#2a1802;border-color:#f0d9a0;font-weight:bold;text-transform:none;letter-spacing:.02em}
.matchcard.fav{border-color:var(--brass);box-shadow:inset 0 0 0 1px var(--brass)}
.btn.faved{border-color:var(--brass);color:var(--brass2);background:linear-gradient(180deg,#4a3410,#2a1c08)}
h2 .favstar{vertical-align:middle;margin-left:8px}
.masthead{font-size:52px;letter-spacing:.04em;margin:22px 0 2px;color:var(--ink)}
.eraspan{font-size:19px;color:var(--brass2);font-style:italic;margin:2px 0 6px}
.modelhero{border:1px solid var(--brass);border-radius:18px;overflow:hidden;margin:16px 0;background:#000;box-shadow:0 10px 34px rgba(0,0,0,.5)}
.modelhero img{width:100%;aspect-ratio:21/9;object-fit:cover;object-position:center 22%;display:block}
.tile.modelcard img{aspect-ratio:4/3}
.profilehead{display:flex;gap:20px;align-items:center;flex-wrap:wrap}
.medallion{width:82px;height:82px;border-radius:50%;background:radial-gradient(circle at 35% 28%,#f0d9a0,#c9a35c 55%,#7d5f22);color:#2a1802;display:flex;align-items:center;justify-content:center;font-size:31px;letter-spacing:.05em;border:2px solid #f0d9a0;box-shadow:0 5px 18px rgba(0,0,0,.55);flex:none}
.profilehead .who{flex:1;min-width:230px}
.profilehead .nm{font-size:34px;color:var(--ink);line-height:1.15}
.stats{display:flex;gap:10px;flex-wrap:wrap}
.stat{background:linear-gradient(180deg,var(--panel2),var(--panel));border:1px solid var(--line);border-radius:14px;padding:13px 17px;flex:1;min-width:118px}
.stat .n{font-size:25px;color:var(--brass2);line-height:1.1}
.stat .l{font-size:11.5px;letter-spacing:.07em;text-transform:uppercase;color:var(--mut);font-family:Arial,sans-serif;margin-top:3px}
.tastechips{display:flex;gap:9px;flex-wrap:wrap;margin:4px 0 6px}
.chip{display:inline-flex;align-items:center;gap:6px;padding:9px 15px;border-radius:999px;border:1px solid var(--brass);background:linear-gradient(180deg,#4a3410,#2a1c08);color:var(--brass2);font-size:14.5px}
.navdrop{position:relative;display:inline-flex}
.navdrop>a.btn{border-radius:999px 0 0 999px}
.dropbtn{border-radius:0 999px 999px 0;margin-left:-7px;padding-left:4px;padding-right:11px}
.dropanel{position:absolute;top:calc(100% + 10px);right:0;width:min(330px,88vw);max-height:72vh;overflow-y:auto;background:linear-gradient(180deg,var(--panel2),var(--panel));border:1px solid var(--brass);border-radius:16px;padding:8px 10px 14px;z-index:60;box-shadow:0 18px 44px rgba(0,0,0,.62);text-align:left}
.dropanel h4{margin:12px 4px 4px;font-size:11.5px;letter-spacing:.1em;text-transform:uppercase;color:var(--mut);font-family:Arial,sans-serif;font-weight:normal}
.modelrow{display:flex;align-items:center;gap:8px;min-height:44px;padding:6px 10px;border-radius:10px;color:var(--ink);font-family:Arial,sans-serif}
.modelrow:hover{background:rgba(201,163,92,.14);text-decoration:none}
.modelrow .mn{flex:1;font-size:16px;font-family:Georgia,serif}
.modelrow a.mn{color:var(--ink);text-decoration:none}
.modelrow a.mn:hover{text-decoration:none}
.modelrow.all{color:var(--brass2);font-size:16px}
/* build 2026.11.29.16 — every dropdown row carries its two
   buttons (★ New / All films) on their own line under the name:
   the row wraps, the name keeps the full first line beside the
   pills, and nothing can clip at the panel's phone width. */
.modelrow{flex-wrap:wrap}
.modelrow .mbtns{flex-basis:100%;display:flex;gap:8px;flex-wrap:wrap}
.modelrow .mbtns a.pill{flex:none}
/* build 2026.11.29.17 — the browse hub and the family tree.
   Doors: four big tappable cards, grid-wrapped so a phone gets
   two per row and nothing can overflow. Tree rows: the name may
   shrink and wrap (min-width:0, the .13 lesson), the count pill
   and the arrow never shrink; sub-shelves step in by margin, one
   step per generation, so the nesting reads at a glance. */
.doors{display:grid;grid-template-columns:repeat(auto-fit,minmax(148px,1fr));gap:12px;margin:4px 0 6px}
.door{display:block;background:linear-gradient(180deg,var(--panel2),var(--panel));border:1px solid var(--brass);border-radius:16px;padding:18px 16px;color:var(--ink)}
.door:hover{text-decoration:none;border-color:var(--brass2)}
.door .dn{display:block;font-size:23px;letter-spacing:.05em;color:var(--ink)}
.door .dc{display:block;color:var(--brass2);font-size:14px;margin-top:3px}
.famsec{margin:0 0 24px}
h2.rareh{scroll-margin-top:16px}
.treerow{display:flex;align-items:center;gap:12px;background:linear-gradient(180deg,var(--panel2),var(--panel));border:1px solid var(--line);border-radius:14px;padding:12px 16px;margin:8px 0;color:var(--ink)}
.treerow:hover{text-decoration:none;border-color:var(--brass)}
.treerow .grow{flex:1;min-width:0}
.treerow .nm{font-size:19px;color:var(--ink)}
.treerow .kind{font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--mut);font-family:Arial,sans-serif}
.treerow .pill{flex:none}
.treerow.root{border-color:var(--brass);padding:16px 18px}
.treerow.root .nm{font-size:24px}
.treerow.d1{margin-left:26px}
.treerow.d2{margin-left:52px}
.treerow.d1 .nm,.treerow.d2 .nm{font-size:16.5px}
.treerow.fav{border-color:var(--brass);box-shadow:inset 0 0 0 1px var(--brass)}
.famhead{display:flex;align-items:center;gap:12px;background:linear-gradient(180deg,var(--panel2),var(--panel));border:1px dashed var(--line);border-radius:14px;padding:12px 16px;margin:8px 0;color:var(--mut)}
.famhead .grow{flex:1;min-width:0}
.famhead .nm{font-size:19px;color:var(--mut)}
.famhead.d1{margin-left:26px}
.famhead.d2{margin-left:52px}
.famhead .pill{flex:none}
.emberdoor{text-align:center;border-color:var(--brass);padding:36px 24px;background:radial-gradient(720px 320px at 50% -70px,rgba(232,201,135,.26),transparent 70%),linear-gradient(180deg,var(--panel2),var(--panel))}
.emberdoor h3{font-size:36px;margin:6px 0 8px;letter-spacing:.06em}
.raredoor{text-align:center;border-color:#8e2434;padding:36px 24px;background:radial-gradient(720px 320px at 50% -70px,rgba(214,69,96,.30),transparent 70%),linear-gradient(180deg,var(--panel2),var(--panel))}
.raredoor h3{font-size:36px;margin:6px 0 8px;letter-spacing:.06em}
.chip:hover{border-color:var(--brass2);text-decoration:none}
/* the member sidebar (build 2026.11.29.14) — a slide-in drawer
   that carries the member's picks, the house's recommendations
   (which live ONLY here now), and their personal links. Fixed to
   the right edge, never wider than the viewport minus a backdrop
   strip (the .13 lesson: nothing runs off a phone screen), full
   height against the dynamic viewport, scrolling internally. */
.sbbg{position:fixed;inset:0;background:rgba(5,1,3,.62);z-index:90}
.sidebar{position:fixed;top:0;right:0;height:100vh;height:100dvh;width:min(360px,calc(100vw - 40px));background:linear-gradient(180deg,var(--panel2),var(--panel));border-left:1px solid var(--brass);z-index:95;overflow-y:auto;padding:16px 16px 44px;transform:translateX(105%);transition:transform .28s ease;box-shadow:-18px 0 44px rgba(0,0,0,.62)}
.sidebar.open{transform:translateX(0)}
.sidebar h2{font-size:19px;margin:24px 0 8px}
.sbhead{display:flex;align-items:center;justify-content:space-between;gap:10px}
.sbtitle{font-size:21px;color:var(--brass2);letter-spacing:.04em}
.sblink{display:flex;align-items:center;min-height:44px;padding:6px 10px;border-radius:10px;color:var(--ink);font-size:16px}
.sblink:hover{background:rgba(201,163,92,.14);text-decoration:none}
.sbrow{display:flex;align-items:center;gap:10px;padding:6px;border-radius:10px;color:var(--ink)}
.sbrow:hover{background:rgba(201,163,92,.14);text-decoration:none}
.sbrow img{width:72px;aspect-ratio:16/9;object-fit:cover;border-radius:7px;background:#000;flex:none}
.sbrow .sbt{flex:1;min-width:0;font-size:14.5px;line-height:1.3}
footer a{color:var(--brass2)}
/* build 2026.11.29.13 — the Models panel on a phone: it was anchored
   right:0 to the Models nav item at width min(330px,88vw); on a phone
   the nav wraps and that item sits mid-header, so the panel ran off
   the LEFT edge of the screen and clipped every model name (the
   keeper's screenshot). On narrow screens the panel now anchors to
   the header itself (navdrop goes static, header becomes the
   containing block): left/right -8px against the wrap's 18px side
   padding lands it 10px inside each viewport edge, width auto, top
   just under the header, height capped so its bottom stays on
   screen, still scrolling internally. Rows: the name may shrink and
   wrap (min-width:0), the pills never shrink. Desktop is untouched. */
@media (max-width:640px){h1{font-size:30px}.wordmark{font-size:23px}.masthead{font-size:36px}header.top{position:relative}.navdrop{position:static}.dropanel{left:-8px;right:-8px;width:auto;top:calc(100% + 8px);max-height:min(72vh,calc(100vh - 210px));max-height:min(72vh,calc(100dvh - 210px))}.modelrow .mn{min-width:0}.modelrow .pill{flex:none}}
/* ---------- 10X presentation pass (2026-12-06) ----------
   Presentation only: type scale, spacing rhythm, tap targets,
   contrast polish — within the house's own velvet-and-brass
   identity. No rule above is edited; this block refines by
   cascade, and deleting it whole returns the house to its
   prior presentation with identical behavior. */
body{font-size:18px;line-height:1.6}
img,iframe,video{max-width:100%}html,body{overflow-x:hidden}
.wrap{padding:0 22px 100px}
header.top{padding:26px 0 12px;gap:18px}
.wordmark{font-size:32px}
.tagline{font-size:15px}
h1{font-size:44px;margin:24px 0 10px;line-height:1.15}
h2{font-size:27px;margin:42px 0 14px}
h3{font-size:20px;margin:26px 0 10px}
p.lede{font-size:18.5px;line-height:1.65}
.small{font-size:14.5px;line-height:1.55}
footer{font-size:14.5px;line-height:1.6;padding:32px 0 14px;margin-top:72px}
label{font-size:13.5px}
.btn{min-height:48px;padding:12px 22px;font-size:16px;box-shadow:0 2px 10px rgba(0,0,0,.35)}
.btn.primary{min-height:60px;padding:14px 28px;font-size:17px}
.btn.small{min-height:48px;padding:10px 16px;font-size:15px}
.btn:focus-visible,a:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible{outline:2px solid var(--brass2);outline-offset:2px}
input,select,textarea{min-height:52px;padding:14px 16px;font-size:16.5px;border-radius:12px}
.card{padding:28px;border-radius:18px;margin:20px 0}
.grid{gap:22px}
.tile{border-radius:16px;box-shadow:0 4px 18px rgba(0,0,0,.35)}
.tile .pad{padding:16px 18px 18px}
.tile .t{font-size:17.5px;line-height:1.35}
.tile .meta{font-size:13.5px;margin-top:8px;gap:9px}
.heart{width:48px;height:48px;font-size:21px}
.dur{font-size:12.5px;padding:3px 8px}
.pill{font-size:11.5px;padding:3px 9px}
a.pill,button.pill{min-height:40px;padding:6px 13px;font-size:12px}
.chip{min-height:48px;padding:11px 18px;font-size:15.5px}
.chips{gap:10px}
.searchbar{gap:10px;margin:18px 0 6px}
.searchbar input{min-height:56px}
.searchbar .btn{min-height:56px}
.matchcard{padding:18px 22px;margin:12px 0;border-radius:16px}
.matchcard .nm{font-size:20px}
.doors{gap:16px}
.door{padding:24px 20px;border-radius:18px}
.door .dn{font-size:25px}
.door .dc{font-size:15px;margin-top:5px;line-height:1.5}
.treerow{padding:16px 20px;margin:10px 0;min-height:60px;border-radius:16px}
.treerow.root{padding:20px 22px}
.famhead{padding:16px 20px;margin:10px 0}
.modelrow{min-height:48px;padding:8px 12px}
.sblink{min-height:48px;padding:8px 12px;font-size:16.5px}
.sbrow{padding:8px}
.sbrow .sbt{font-size:15.5px}
.stat{padding:16px 20px}
.stat .l{font-size:12px}
.gate{padding:56px 42px;border-radius:22px;box-shadow:0 18px 50px rgba(0,0,0,.55)}
.gate .btn.primary{min-height:64px;font-size:18.5px}
.err,.ok{padding:14px 18px;font-size:16px}
td,th{padding:12px 10px}
@media (max-width:640px){
  body{font-size:17.5px}
  .wrap{padding:0 15px 76px}
  h1{font-size:32px;margin:18px 0 8px}
  h2{font-size:24px;margin:34px 0 12px}
  .masthead{font-size:38px}
  .card{padding:22px 18px}
  .grid{grid-template-columns:1fr;gap:18px}
  .gate{padding:40px 24px;margin:6vh auto}
  .profilehead .who{min-width:0}
  .treerow.d1{margin-left:14px}
  .treerow.d2{margin-left:28px}
  .famhead.d1{margin-left:14px}
  .famhead.d2{margin-left:28px}
  .emberdoor,.raredoor{padding:30px 18px}
  .emberdoor h3,.raredoor h3{font-size:30px}
}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}.sidebar{transition:none}}
/* ---------- Raised-bar refinement (2026-12-06) ----------
   Second presentation pass, on Steven's raised bar: bigger,
   roomier, more polished — same velvet-and-brass identity, same
   cascade method as the 10X block above. Presentation only;
   deleting this block returns the house to the 10X presentation
   with identical behavior. */
/* Bigger canvas, grander type */
.wrap{max-width:1320px;padding:0 26px 110px}
h1{font-size:48px}
.masthead{font-size:58px}
.eraspan{font-size:20.5px}
h2{font-size:29px;letter-spacing:.045em;border-bottom:1px solid var(--line);padding-bottom:10px}
.sidebar h2{border-bottom:0;padding-bottom:0}
.wordmark{font-size:34px}
header.top{padding:30px 0 14px}
/* Shelf headings inside the tree keep their quiet register */
.famsec h2{border-bottom:0;padding-bottom:0}
/* Poster grid: larger cards, more air */
.grid{grid-template-columns:repeat(auto-fill,minmax(272px,1fr));gap:26px}
.tile{transition:transform .25s ease,box-shadow .25s ease,border-color .25s ease}
.tile:hover{transform:translateY(-4px);border-color:var(--brass);box-shadow:0 16px 36px rgba(0,0,0,.52)}
.tile .pad{padding:18px 20px 20px}
.tile .t{font-size:18.5px}
.tile .meta{margin-top:9px}
/* A poster the source CDN has retired (HTTP 410) lands on deep
   velvet, not a black hole — presentation grace only; the dead
   URLs themselves are a data matter, recorded in the section. */
.tile img{background:radial-gradient(120% 130% at 50% 0%,#3a0d1e 0%,#170810 70%)}
.sbrow img{background:radial-gradient(120% 130% at 50% 0%,#3a0d1e 0%,#170810 70%)}
/* Doors, tree rows, match cards: roomier still */
.doors{grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:20px}
.door{padding:30px 24px;transition:transform .25s ease,box-shadow .25s ease,border-color .25s ease}
.door:hover{transform:translateY(-3px);box-shadow:0 14px 32px rgba(0,0,0,.5)}
.door .dn{font-size:28px}
.treerow{padding:18px 22px}
.treerow .nm{font-size:20.5px}
.treerow.root{padding:24px 26px}
.treerow.root .nm{font-size:27px}
.matchcard{padding:20px 24px}
.matchcard .nm{font-size:21px}
.stat{padding:18px 22px}
.stat .n{font-size:28px}
.medallion{width:92px;height:92px;font-size:35px}
.profilehead .nm{font-size:38px}
/* Special doors get their full ceremonial size */
.emberdoor,.raredoor{padding:48px 32px}
.emberdoor h3,.raredoor h3{font-size:40px}
/* Model hero + film player: framed like the main feature */
.modelhero{border-radius:20px;margin:20px 0;box-shadow:0 16px 44px rgba(0,0,0,.58)}
.playerwrap{border-radius:20px;border-color:var(--brass);box-shadow:0 22px 60px rgba(0,0,0,.6)}
.playerwrap:fullscreen{border-radius:0}
.playerwrap:-webkit-full-screen{border-radius:0}
/* The film page's title carries an inline 30px in the template;
   the raised bar asks for a title worthy of the screen under it. */
h1[style*="font-size:30px"]{font-size:37px!important;line-height:1.22!important}
/* Form cards (sign in, join, recover, contact) sit at a centered,
   readable measure instead of sprawling the full 1320px canvas;
   cards carrying tables keep the full width. */
.card:has(>form):not(:has(>table)),.card:has(>a.btn[style*="width:100%"]):not(:has(>table)){max-width:680px;margin-left:auto;margin-right:auto}
.card:has(>form) .btn.primary,.card:has(>a.btn[style*="width:100%"]) .btn{min-height:60px;font-size:17px}
/* Age gate: the front door of the company — a touch more ceremony */
.gate{max-width:600px;padding:64px 48px;box-shadow:0 24px 60px rgba(0,0,0,.6),0 0 0 6px rgba(201,163,92,.14)}
.gate h1{font-size:38px;line-height:1.2}
.gate .lede{font-size:19px}
/* Sidebar rows breathe */
.sbrow img{width:84px}
.sidebar{padding:20px 18px 48px}
@media (max-width:640px){
  .wrap{padding:0 16px 84px}
  h1{font-size:34px}
  .masthead{font-size:40px}
  h2{font-size:25px;padding-bottom:8px}
  .grid{grid-template-columns:1fr;gap:20px}
  .door{padding:24px 20px}
  .door .dn{font-size:25px}
  .emberdoor,.raredoor{padding:36px 20px}
  .emberdoor h3,.raredoor h3{font-size:32px}
  .gate{padding:44px 24px}
  .gate h1{font-size:31px}
  h1[style*="font-size:30px"]{font-size:30px!important}
  .profilehead .nm{font-size:32px}
  .card:has(>form):not(:has(>table)),.card:has(>a.btn[style*="width:100%"]):not(:has(>table)){max-width:none}
}
@media (prefers-reduced-motion:reduce){.tile,.door{transition:none}.tile:hover,.door:hover{transform:none}}
/* ================= EXPANSION PACK 2026-12-08 — LEG A (Graphics Everywhere) — LIGHT =================
   Presentation only, appended after the raised-bar block inside the CSS
   string. Velvet-and-brass finish: poster sheen, selection, scrollbar.
   Deleting this block returns the house to the raised-bar presentation
   with identical behavior. No catalog/seed/state content touched. */
::selection{background:#5e1226;color:#ffd9a0}
html{scrollbar-color:#a3742c #170810}
body::-webkit-scrollbar{width:11px}
body::-webkit-scrollbar-track{background:#170810}
body::-webkit-scrollbar-thumb{background:linear-gradient(180deg,#c99b45,#5e4020);border-radius:6px;border:2px solid #170810}
.tile img{transition:filter .25s ease}
.tile:hover img{filter:brightness(1.07) saturate(1.06)}
input:focus,select:focus,textarea:focus{box-shadow:0 0 0 3px rgba(201,155,69,.3)}
@media (prefers-reduced-motion:reduce){.tile img{transition:none}}

`;

const SEARCH_FORM = '<form class="searchbar" method="GET" action="/search" role="search"><input type="search" name="q" placeholder="Search films, performers, types\u2026" aria-label="Search the Reel" autocomplete="off"><button class="btn primary" type="submit">Search</button></form>';

/* BADGE FADE (2026-12-21 sweep, Steven's order): the pasted badge wears the Two-Minute Farewell — per-house session key, same shape as the Gatekeeper shim (.82). */
const GK_BADGE = `<a id="gk-badge" class="gk-badge gk-badge-plus" data-gk-tier="plus" href="https://gatekeeper.hallsenterprise.com/" target="_top" rel="noopener" title="Protected by Gatekeeper" style="position:fixed;right:14px;bottom:14px;z-index:2147483000;display:inline-flex;align-items:center;gap:6px;padding:6px 11px;border-radius:999px;background:rgba(9,12,10,.93);border:1px solid #3dff8e;color:#f0ead6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:11.5px;font-weight:600;line-height:1.2;letter-spacing:.02em;text-decoration:none;box-shadow:0 2px 12px rgba(0,0,0,.4)"><svg width="12" height="14" viewBox="0 0 24 28" fill="none" aria-hidden="true" focusable="false"><path d="M12 1.5 21.5 5v8c0 6.6-4 11.3-9.5 13.5C6.5 24.3 2.5 19.6 2.5 13V5Z" fill="#3dff8e"/><path d="m8.3 13.4 2.6 2.6 4.9-5.4" stroke="#0b0f0c" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Protected by Gatekeeper</span></a><script>(function(){try{var K="gkBadgeT0:house/velvet-reel",L=120000,now=Date.now(),t0=0;try{t0=parseInt(window.sessionStorage.getItem(K)||"0",10)||0;}catch(e){}if(!t0||t0>now){t0=now;try{window.sessionStorage.setItem(K,String(t0));}catch(e){}}var el=document.getElementById("gk-badge");if(!el)return;var hide=function(){try{var rm=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;if(rm){el.style.display="none";return;}el.style.transition="opacity .8s ease";el.style.opacity="0";window.setTimeout(function(){el.style.display="none";},850);}catch(e){el.style.display="none";}};var left=t0+L-now;if(left<=0)el.style.display="none";else window.setTimeout(hide,left);}catch(e){}})();</script>`;
function layout(req, title, body, opts) {
  opts = opts || {};
  const m = member(req);
  const nav = [
    '<button class="btn small" id="sbBtn" type="button" aria-haspopup="true" aria-expanded="false" aria-controls="sbPanel">☰ My Reel</button>',
    '<a class="btn small" href="/">Shelves</a>',
    modelsNav(),
    '<a class="btn small" href="/search">Search</a>',
    m ? '<a class="btn small" href="/profile">My Reel (' + esc(m.name.split(' ')[0]) + ')</a>' : '<a class="btn small" href="/signin">Sign in</a>',
    '<a class="btn small" href="/my-membership" data-mm>My Membership</a>',
    m ? '<a class="btn small" href="/signout">Sign out</a>' : '<a class="btn small brass" href="/join">Join free</a>'
  ].join('');
  return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<meta name="robots" content="noindex,nofollow">' +
    '<meta name="rating" content="adult">' +
    '<meta name="rating" content="RTA-5042-1996-1400-1577-RTA">' +
    '<link rel="icon" type="image/png" href="/favicon.png">' +
    '<link rel="icon" type="image/x-icon" href="/favicon.ico">' +
    '<link rel="apple-touch-icon" href="/apple-touch-icon.png">' +
    '<link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png">' +
    '<link rel="icon" type="image/png" sizes="512x512" href="/icon-512.png">' +
    '<title>' + esc(title) + ' · The Velvet Reel</title><style>' + CSS + '</style></head><body><div class="wrap">' +
    (opts.bare ? '' : '<header class="top"><div><div class="wordmark">THE VELVET <b>REEL</b></div><div class="tagline">' + esc(S().settings.tagline) + '</div></div><nav class="main">' + nav + '</nav></header>' + (opts.homeSearch ? '' : SEARCH_FORM)) +
    (opts.bare ? '' : memberSidebar(req, m)) +
    body +
    (opts.bare ? '' : '<footer>The Velvet Reel is an 18+ discovery house. It hosts no video: every film plays in its source\u2019s own player, found by the Scout and approved by the keeper. Membership is free. <a href="/links">Links</a> — friendly directories.<br><span class="small">Sister house: <a href="https://ember-date-site-amx8.onrender.com">Ember</a> — the candlelit dating house.</span><br><span class="small">Partner directory: <a href="https://toppornsites.net">TopPornSites</a>.</span><br><span class="small"><a href="/contact">Contact</a> — takedowns, corrections, questions: write to the keeper.</span><br><span class="small"></span><br><span class=\"small\"><a href=\"mailto:steven@hallsenterprise.com\">Contact me</a></span><br><span class=\"small\">Adults only. If you are under 18, please leave.</span></footer>') +
    (opts.bare ? '' : DROP_JS + SIDEBAR_JS) +
    '</div>' + mmSnippet(req, opts) + GK_BADGE + '</body></html>';
}
/* The Models dropdown (build 2026.11.29.12, Steven's order:
   "Replace with the models and a click drop down menu site wide").
   The nav control is a plain link to /models (that is the no-JS
   path — it always works); the ▾ button opens the panel by tap or
   click, closes on outside tap or Esc. Rows are compact by design:
   name, ★ NEW, film count. */
function modelsNav() {
  const groups = [['Women', []], ['Men', []], ['Classic Models', []]];
  for (const x of allModels()) {
    if (x.classic && !x.collection) groups[2][1].push(x);
    else if (x.gender === 'm') groups[1][1].push(x);
    else groups[0][1].push(x);
  }
  /* Build 2026.11.29.16 (Steven's order: "a button to open the
     new ones and all of them for everyone"): every row carries
     TWO buttons beside the name — "★ New" opens the model's page
     showing only the ★ New additions (?new=1), "All films" opens
     the full page — and they stand for EVERY visitor, signed in
     or not, on every row, whether or not the model currently has
     anything new (the view itself says so honestly). The name
     itself still opens the full page, exactly as before; the
     ★ New and count pills stay as they were. The buttons ride
     their own line under the name (.mbtns) so the row fits the
     phone-width panel without ever clipping the name. */
  const row = x => '<span class="modelrow"><a class="mn" href="/model/' + x.slug + '">' + esc(x.name) + '</a>' + (x.hasNew ? '<span class="pill new">★ New</span>' : '') + '<span class="pill">' + x.count + ' films</span>' +
    '<span class="mbtns"><a class="pill new" href="/model/' + x.slug + '?new=1">★ New</a><a class="pill" href="/model/' + x.slug + '">All films</a></span></span>';
  const panel = groups.filter(g => g[1].length).map(g => '<h4>' + g[0] + '</h4>' + g[1].map(row).join('')).join('') +
    '<h4>Browse</h4><a class="modelrow all" href="/models">All models →</a><a class="modelrow all" href="/series">Series →</a>';
  return '<span class="navdrop"><a class="btn small" href="/models">Models</a><button class="btn small dropbtn" id="modelsBtn" type="button" aria-haspopup="true" aria-expanded="false" aria-label="Open the models menu">▾</button>' +
    '<span class="dropanel" id="modelsPanel" hidden>' + panel + '</span></span>';
}
const DROP_JS = '<script>' +
  '(function(){var b=document.getElementById("modelsBtn"),p=document.getElementById("modelsPanel");if(!b||!p)return;' +
  'function close(){p.hidden=true;b.setAttribute("aria-expanded","false");}' +
  'b.addEventListener("click",function(e){e.stopPropagation();var open=p.hidden;p.hidden=!open;b.setAttribute("aria-expanded",String(open));});' +
  'document.addEventListener("click",function(e){if(!p.hidden&&!p.contains(e.target)&&e.target!==b)close();});' +
  'document.addEventListener("keydown",function(e){if(e.key==="Escape")close();});})();' +
  '</script>';

/* The sidebar's open/close (build 2026.11.29.14) — the header
   toggle opens and closes it, and so do its own Close button, a
   tap on the backdrop, and Esc. It slides: unhide first, then the
   .open class lands on the next frame so the transition runs;
   closing reverses it and re-hides once the slide is done. */
const SIDEBAR_JS = '<script>' +
  '(function(){var b=document.getElementById("sbBtn"),p=document.getElementById("sbPanel"),g=document.getElementById("sbBg"),c=document.getElementById("sbClose");if(!b||!p||!g)return;' +
  'function open(){g.hidden=false;p.hidden=false;requestAnimationFrame(function(){p.classList.add("open");});b.setAttribute("aria-expanded","true");p.setAttribute("aria-hidden","false");}' +
  'function close(){p.classList.remove("open");b.setAttribute("aria-expanded","false");p.setAttribute("aria-hidden","true");setTimeout(function(){if(!p.classList.contains("open")){p.hidden=true;g.hidden=true;}},300);}' +
  'b.addEventListener("click",function(e){e.stopPropagation();if(p.classList.contains("open"))close();else open();});' +
  'g.addEventListener("click",close);' +
  'if(c)c.addEventListener("click",close);' +
  'document.addEventListener("keydown",function(e){if(e.key==="Escape"&&p.classList.contains("open"))close();});})();' +
  '</script>';

function tile(v, m) {
  const fav = m && m.favorites.includes(v.id);
  const badges = [];
  const hunt = v.collection && (S().performerHunts || []).find(h => h.collection === v.collection);
  /* tap-to-open collections (build 2026.11.29.10, Steven's order:
     "Make every collection tap to open from now on") — the gold
     collection pill on every film card is a real link, same pill,
     same look; it simply works now. Build 2026.11.29.11: the pill
     opens the collection's OWN page (/collection/<slug>) — a
     fragment jump into a giant shelf page was not opening, and
     the keeper said so on his phone. */
  if (hunt) badges.push('<a class="pill" href="/collection/' + hunt.collection + '" style="border-color:var(--brass);color:var(--brass2)" title="Open the ' + esc(hunt.label) + ' Collection">★ ' + esc(hunt.label) + ' Collection</a>');
  if (v.badges && v.badges.fullscreen) badges.push('<span class="pill">Fullscreen</span>');
  if (v.badges && v.badges.mobile) badges.push('<span class="pill">Mobile</span>');
  if (v.badges && v.badges.popout) badges.push('<span class="pill">Pop-out</span>');
  if (v.maxRes) badges.push('<span class="pill good">' + v.maxRes + 'p</span>');
  return '<div class="tile"><a href="/watch/' + v.id + '"><img loading="lazy" src="' + esc(posterSrc(v)) + '" alt=""></a>' +
    '<span class="dur">' + fmtDur(v.durationSec) + '</span>' +
    (isNewToday(v) ? '<span class="newmark">★ NEW</span>' : '') +
    (m ? '<button class="heart' + (fav ? ' on' : '') + '" data-fav="' + v.id + '" title="Favorite" aria-label="Save to favorites">' + (fav ? '♥' : '♡') + '</button>' : '') +
    '<div class="pad"><a class="t" href="/watch/' + v.id + '">' + esc(v.title) + '</a>' +
    '<div class="meta"><span>' + fmtViews(v.views) + ' views</span>' + badges.join('') + (m ? '<button class="pill" type="button" data-notforme="' + v.id + '" title="Hide this film from your view — and see less like it">Not for me</button>' : '') + '</div></div></div>';
}
/* The roster card — Steven's pinned presentation (build .12, his
   words on the Classic Models page: "Make sure all the models are
   listed like this, it's nice"): portrait film still, name big,
   "N films · years" line. Used on /models, the home Browse by
   Model section, and model entries in search results. */
function modelCard(x, m, opts) {
  opts = opts || {};
  const fav = isFavModel(m, x.slug);
  const corner = (x.hasNew ? '<span class="newmark">★ NEW</span>' : '') +
    (fav && !x.hasNew ? '<span class="newmark" style="background:linear-gradient(180deg,#e8c987,#b98c3e);color:#2a1802;border-color:#f0d9a0">★ Favorite</span>' : '');
  return '<div class="tile modelcard">' + corner +
    '<a href="/model/' + x.slug + '"><img loading="lazy" src="' + esc(posterSrc(x.portrait)) + '" alt=""></a>' +
    '<div class="pad"><a class="t" href="/model/' + x.slug + '">' + esc(x.name) + '</a>' +
    '<div class="meta"><span>' + x.count + ' films</span>' + (x.yearsText ? '<span>' + esc(x.yearsText) + '</span>' : '') +
    (fav && x.hasNew ? '<span>★ Favorite</span>' : '') +
    (opts.kind ? '<span>' + (x.classic && !x.collection ? 'Classic model' : 'Model') + '</span>' : '') +
    '</div></div></div>';
}
function seriesCard(s) {
  const label = s.numbered === 0 ? s.count + ' film' + (s.count === 1 ? '' : 's')
    : s.numbered === s.count ? s.count + ' installment' + (s.count === 1 ? '' : 's')
    : s.count + ' films · ' + s.numbered + ' numbered';
  return '<div class="tile modelcard"><a href="/series/' + s.slug + '"><img loading="lazy" src="' + esc(posterSrc(s.portrait)) + '" alt=""></a>' +
    '<div class="pad"><a class="t" href="/series/' + s.slug + '">' + esc(s.name) + '</a>' +
    '<div class="meta"><span>' + label + '</span>' + (s.span ? '<span>' + esc(s.span) + '</span>' : '') + '<span>Series</span></div></div></div>';
}
const CLIENT_JS = '<script>' +
  'document.addEventListener("click",function(e){var b=e.target.closest("[data-fav]");if(!b)return;e.preventDefault();' +
  'fetch("/fav/"+b.dataset.fav,{method:"POST",headers:{"Accept":"application/json"}}).then(r=>r.json()).then(j=>{b.classList.toggle("on",j.favorite);b.textContent=j.favorite?"♥":"♡";}).catch(()=>{});});' +
  '</script>';

/* "Not for me", in place (build 2026.11.30.30, the .13 fetch-save
   pattern): a tile tap POSTs the downvote and the tile becomes a
   slim "Hidden — Undo" card where it stood; Undo un-hides and the
   page reloads with the film back. The watch page's button stays
   on the page: it flips to "Hidden — Undo" with the confirmation
   line beside it, and tapping again un-hides. Un-hide buttons on
   the profile's hidden list ride the same handler. A failed
   request changes nothing on screen. */
const NOTFORME_JS = '<script>' +
  'document.addEventListener("click",function(e){' +
  'var u=e.target.closest("[data-unhide]");if(u&&!u.closest("form")){e.preventDefault();fetch("/unhide/"+u.dataset.unhide,{method:"POST",headers:{"Accept":"application/json"}}).then(function(){location.reload();}).catch(function(){});return;}' +
  'var w=e.target.closest("[data-notforme-watch]");if(w){e.preventDefault();if(w.dataset.busy)return;w.dataset.busy="1";var wasHidden=w.dataset.state==="hidden";' +
  'fetch((wasHidden?"/unhide/":"/downvote/")+w.dataset.notformeWatch,{method:"POST",headers:{"Accept":"application/json"}}).then(r=>r.json()).then(function(j){delete w.dataset.busy;' +
  'var msg=document.querySelector("[data-nf-msg]");' +
  'if(j&&j.hidden===true){w.dataset.state="hidden";w.textContent="Hidden — Undo";if(msg)msg.textContent="Hidden. We’ll show you less like this.";}' +
  'else if(j&&j.hidden===false){w.dataset.state="";w.textContent="Not for me";if(msg)msg.textContent="Back on your shelves.";}' +
  '}).catch(function(){delete w.dataset.busy;});return;}' +
  'var b=e.target.closest("[data-notforme]");if(!b)return;e.preventDefault();if(b.dataset.busy)return;b.dataset.busy="1";var id=b.dataset.notforme;' +
  'fetch("/downvote/"+id,{method:"POST",headers:{"Accept":"application/json"}}).then(r=>r.json()).then(function(j){' +
  'if(!j||j.hidden!==true){delete b.dataset.busy;return;}' +
  'var t=b.closest(".tile");if(t){var d=document.createElement("div");d.className="tile hiddenone";' +
  'var p=document.createElement("p");p.className="small";p.style.margin="0 0 8px";p.textContent="Hidden. We’ll show you less like this.";d.appendChild(p);' +
  'var un=document.createElement("button");un.className="btn small";un.type="button";un.textContent="Undo";' +
  'un.addEventListener("click",function(ev){ev.preventDefault();fetch("/unhide/"+id,{method:"POST",headers:{"Accept":"application/json"}}).then(function(){location.reload();}).catch(function(){});});' +
  'd.appendChild(un);t.replaceWith(d);}' +
  '}).catch(function(){delete b.dataset.busy;});});' +
  '</script>';
const MEMBER_JS = CLIENT_JS + NOTFORME_JS;

/* Profile pickers toggle in place (build 2026.11.29.13, Steven's
   order: "Make it stay while you choose your stuff instead of one
   at a time"). Every picker on /profile — shelves & sub-shelves,
   performer collections, models, and the Your Taste remove rows —
   was a plain form POST: each tap reloaded the whole page and threw
   the member back to the top, so choosing several favorites meant
   tap, reload, scroll back, tap. The buttons now carry
   data-pick="<toggle url>"; this script follows the watch-page
   heart's convention: POST the SAME endpoint with an Accept:
   application/json header (those endpoints have always answered
   {favorite:on} to it) and flip the gold state from the response —
   so a failed request changes nothing on screen and never lies
   about what is saved. Every control for one target shares its
   data-pick url and stays in sync, and a toggle-off also takes the
   target's Your Taste row and chip off the page. The plain form
   POST remains untouched as the no-JS fallback. */
const PICK_JS = '<script>' +
  'document.addEventListener("click",function(e){var b=e.target.closest("[data-pick]");if(!b)return;e.preventDefault();' +
  'if(b.dataset.busy)return;b.dataset.busy="1";var url=b.dataset.pick;' +
  'fetch(url,{method:"POST",headers:{"Accept":"application/json"}}).then(r=>r.json()).then(j=>{' +
  'delete b.dataset.busy;if(!j||typeof j.favorite!=="boolean")return;var on=j.favorite;' +
  'document.querySelectorAll("[data-pick=\\""+url+"\\"]").forEach(function(x){' +
  'if(x.hasAttribute("data-pick-remove"))return;' +
  'x.classList.toggle("faved",on);' +
  'var tx=x.textContent;x.textContent=on?(tx.indexOf("★")===0?tx:"★ "+tx):tx.replace(/^★ /,"");});' +
  'if(!on){var rb=document.querySelector("[data-pick=\\""+url+"\\"][data-pick-remove]");' +
  'if(rb){var row=rb.closest("div.row");if(row)row.remove();}' +
  'var seg=url.split("/");var href=(seg[1]==="follow"?"/type/":seg[1]==="favcol"?"/collection/":seg[1]==="favcompany"?"/company/":"/model/")+seg[2];' +
  'var chip=document.querySelector(".tastechips a[href=\\""+href+"\\"]");if(chip)chip.remove();}' +
  '}).catch(function(){delete b.dataset.busy;});});' +
  '</script>';

/* Select all / Clear all (build 2026.11.29.16, Steven's order:
   "Fix so you can select all of everything you like and save
   it"). Each picker group on /profile — shelves & sub-shelves,
   performer collections, models + classic models — carries a
   Select all and a Clear all control at its head. They are plain
   forms (the no-JS fallback POSTs and lands back on /profile);
   with JS, this script POSTs the same bulk endpoint with an
   Accept: application/json header and flips the WHOLE group
   from the response — every picker button in the group takes
   its gold state from the server's answer, so a failed request
   changes nothing on screen. Only the tapped group is touched:
   the script keys off the group's own toggle-url prefix. On a
   clear, the group's Your Taste rows and chips come off the
   page too (the .13 convention); on a select-all, missing taste
   chips are added from the pickers' own labels — the remove
   rows for newly-added picks render on the next page load. */
const BULK_JS = '<script>' +
  'document.addEventListener("click",function(e){var b=e.target.closest("[data-bulk]");if(!b)return;e.preventDefault();' +
  'if(b.dataset.busy)return;b.dataset.busy="1";var url=b.dataset.bulkUrl;' +
  'var pre={shelves:"/follow/",collections:"/favcol/",models:"/favmodel/",companies:"/favcompany/"}[b.dataset.bulk];' +
  'var hre={shelves:"/type/",collections:"/collection/",models:"/model/",companies:"/company/"}[b.dataset.bulk];' +
  'fetch(url,{method:"POST",headers:{"Accept":"application/json"}}).then(r=>r.json()).then(j=>{' +
  'delete b.dataset.busy;if(!j||typeof j.favorite!=="boolean"||!pre)return;var on=j.favorite;' +
  'document.querySelectorAll("[data-pick]").forEach(function(x){var u=x.getAttribute("data-pick");' +
  'if(!u||u.indexOf(pre)!==0||x.hasAttribute("data-pick-remove"))return;' +
  'x.classList.toggle("faved",on);' +
  'var tx=x.textContent;x.textContent=on?(tx.indexOf("★")===0?tx:"★ "+tx):tx.replace(/^★ /,"");});' +
  'if(!on){document.querySelectorAll("[data-pick-remove]").forEach(function(x){var u=x.getAttribute("data-pick");' +
  'if(!u||u.indexOf(pre)!==0)return;var row=x.closest("div.row");if(row)row.remove();});' +
  'document.querySelectorAll(".tastechips a").forEach(function(c){var h=c.getAttribute("href");if(h&&h.indexOf(hre)===0)c.remove();});}' +
  'else{var box=document.querySelector(".tastechips");if(box){' +
  'document.querySelectorAll("[data-pick]").forEach(function(x){var u=x.getAttribute("data-pick");' +
  'if(!u||u.indexOf(pre)!==0||x.hasAttribute("data-pick-remove"))return;' +
  'var href=hre+u.slice(pre.length);' +
  'if(box.querySelector("a[href=\\""+href+"\\"]"))return;' +
  'var a=document.createElement("a");a.className="chip";a.href=href;' +
  'a.textContent="★ "+x.textContent.replace(/^★ /,"");box.appendChild(a);});}}' +
  '}).catch(function(){delete b.dataset.busy;});});' +
  '</script>';

function gatePage() {
  return '<div class="gate"><div class="wordmark" style="font-size:26px">THE VELVET <b>REEL</b></div>' +
    '<h1>Adults only beyond this door</h1>' +
    '<p class="lede" style="margin:0 auto">The Velvet Reel is an 18+ house of adult film, scouted and curated for grown-ups. Confirm you are of legal age to enter.</p>' +
    '<form method="POST" action="/age/enter" style="margin-top:22px"><button class="btn primary" style="width:100%" type="submit">I am 18 or older — Enter</button></form>' +
    '<p style="margin-top:16px"><a href="https://www.google.com/">I am under 18 — take me out</a></p>' +
    '<p class="small">Membership is free. This house hosts no video; films play in their sources\u2019 own players.</p><p class=\"small\"><a href=\"mailto:steven@hallsenterprise.com\">Contact me</a></p></div>';
}

/* ---------- pages ---------- */
/* The New Today rail: today's newly-landed films with their true count.
   On a day with no new approvals yet it never fakes one — it shows the
   most recent arrivals under their own landed date instead. */
function newTodayRail(m, live) {
  if (!live.length) return '';
  const todays = live.filter(isNewToday);
  if (todays.length) {
    return '<h2>New today <span class="small">' + todays.length + ' new today</span></h2><div class="grid">' + todays.slice(0, 12).map(v => tile(v, m)).join('') + '</div>';
  }
  const dates = [...new Set(live.map(v => v.landedDate).filter(Boolean))].sort();
  if (!dates.length) return '';
  const last = dates[dates.length - 1];
  const recent = live.filter(v => v.landedDate === last);
  return '<h2>Latest arrivals <span class="small">landed ' + last + ' — nothing new yet today; the Scout\u2019s finds wait in the Keeper\u2019s deck</span></h2><div class="grid">' + recent.slice(0, 12).map(v => tile(v, m)).join('') + '</div>';
}

/* Ember's door (build 2026.11.29.9, Steven's order: "Tie ember into
   this good place for it") — a card HIGH on the Reel's home page,
   directly under the New Today rail, before every shelf (Steven's
   correction, 2026-11-29: "Don't put it on the end of the page
   make it easier to see"). One direction only: the card
   links to Ember's own public door, where Ember's own age gate
   stands; the copy claims nothing about Ember beyond what it is. */
/* Build 2026.11.29.12 (Steven's order: "Make ember more visible
   and nice — up top") — the Ember door moved to the very TOP of
   the home page, the first feature a visitor meets under the
   hero, above New Today and every rail, and made a full-width
   doorway in Ember's own candlelit-gothic identity. Exactly one
   door, same live URL as always. */
/* Build 2026.11.30.34: the house line — the female-centered
   re-aim stated on the home page's face, in the house's own
   voice. It claims nothing but the house's own ordering,
   which this build makes true: the women lead every shelf.
   The same line stands on the contact page, which already
   carries the house's own copy. */
const HOUSE_LINE = 'This is a house built around women — her stars, her pleasure, her films lead every shelf.';
const EMBER_DOOR = '<div class="card emberdoor">' +
  '<div class="small" style="letter-spacing:.16em;color:var(--brass2)">A SISTER HOUSE</div>' +
  '<h3>Ember</h3>' +
  '<p class="lede" style="margin:0 auto 16px;max-width:560px">The candlelit dating house — where adults meet, from the same keeper.</p>' +
  '<a class="btn brass" href="https://ember-date-site-amx8.onrender.com">Visit Ember</a></div>';
/* Build 2026.11.30.28: the Rare Finds door — the keeper's order
   that all the rare movies have an easy-to-find place. It stands
   directly under the Ember door, in the same prominence class
   (the Ember door keeps its place; this one matches it, in ruby
   rather than brass), and it names the shelf's true count from
   the live catalog at render time. */
function rareDoor() {
  const n = liveVideos().filter(v => v.types.includes('rare-finds')).length;
  return '<div class="card raredoor">' +
    '<div class="small" style="letter-spacing:.16em;color:#e88ca0">THE RAREST IN THE HOUSE</div>' +
    '<h3>Rare Finds</h3>' +
    '<p class="lede" style="margin:0 auto 16px;max-width:560px">' + n + ' films whose own hunt records prove them rare — vintage prints, near-vanished titles, the lowest circulations in the house — gathered from every shelf into one place, rarest first.</p>' +
    '<a class="btn brass" href="/type/rare-finds">Enter Rare Finds</a></div>';
}
/* Build 2026.12.01.39: the New from the Store rail stood
   here (builds .37–.38) — storeRailSection, its link-out
   cards and its volume strips. The keeper ordered his
   audiobooks off the Reel; the rail, its data files and its
   cover route are removed whole. The home page keeps its
   build .36 order: Browse doors → Ember door → Rare
   Finds door → the intro and the rest. */
function browseModelsSection(m) {
  const models = allModels();
  if (!models.length) return '';
  /* build 2026.11.30.34: the home section leads with the women —
     the roster's own order holds inside each company (count,
     then name, as allModels has always dealt them); the men
     follow with their standing order kept. The roster itself,
     the /models page's groups and the dropdown's are untouched. */
  const ordered = models.filter(x => x.gender !== 'm').concat(models.filter(x => x.gender === 'm'));
  return '<h2>Browse by Model <a class="small" href="/models">all ' + models.length + ' models →</a></h2><div class="grid">' +
    ordered.slice(0, 12).map(x => modelCard(x, m)).join('') + '</div>';
}
function browseSeriesSection() {
  const list = allSeries();
  if (!list.length) return '';
  return '<h2>Series <a class="small" href="/series">all series →</a></h2><div class="grid">' +
    list.slice(0, 6).map(s => seriesCard(s)).join('') + '</div>';
}

/* The browse hub (build 2026.11.29.17) — big plain doors
   over the shelves family tree. Every count is the house's own:
   models with profiles, performer collections standing with
   films, series, active shelves. The Shelves door steps down to the tree that
   stands directly beneath the doors on this same page.
   Build 2026.11.30.33 adds the sixth door: Companies.
   Build 2026.11.30.34 re-aims the doors women-first: Models
   and Collections lead, the rest follow in their standing
   company — every door's name, count and road unchanged.
   Build 2026.11.30.36 stands this block at the very top of
   the home page, above everything else — the keeper's order;
   the block itself, its doors and their order do not change. */
function browseHubSection() {
  const live = liveVideos();
  const doors = [
    ['Models', allModels().length + ' models, each with a profile', '/models'],
    ['Collections', (S().performerHunts || []).filter(h => h.status === 'active' && live.some(v => v.collection === h.collection)).length + ' performer collections', '/collections'],
    ['Rare Finds', live.filter(v => v.types.includes('rare-finds')).length + ' rare films, rarest first', '/type/rare-finds'],
    ['Companies', allCompanies().length + ' companies, by studio and brand', '/companies'],
    ['Series', allSeries().length + ' series, numbered and by name', '/series'],
    ['Shelves', S().roster.filter(r => r.status === 'active').length + ' shelves in the tree below', '/#shelves']
  ];
  return '<h2>Browse the Reel</h2><p class="lede">Six doors into the house — by the women first: their profiles, their collections. Then the rarest films of all in one room, the companies behind the films, the series, and the shelves with everything filed under them.</p>' +
    '<div class="doors">' + doors.map(d => '<a class="door" href="' + d[2] + '"><span class="dn">' + d[0] + '</span><span class="dc">' + d[1] + '</span></a>').join('') + '</div>';
}

/* The shelves family tree (build 2026.11.29.17) — Steven's
   ruling: the deep organization STANDS (types, sub-types and
   sub-sub-types, all of it), presented beautifully. Every active
   shelf renders exactly once, in its family position: a parent
   stands big with its whole family's count, its sub-shelves nest
   visibly beneath it as smaller rows with their own counts, and
   theirs nest one step deeper. The nesting does the explaining —
   no flat list of "under X" labels. One tap opens any shelf. */
function shelfTreeSection(m) {
  if (!liveVideos().length) return '';
  const F = shelfFamilies();
  const row = (r, depth) => {
    const fav = isFavType(m, r.slug);
    const kids = F.kidsOf.get(r.slug) || [];
    const own = F.ownCount(r.slug);
    const kind = depth === 0
      ? (kids.length ? 'Shelf · ' + F.familyCount(r.slug) + ' films in the whole family' : 'Shelf')
      : 'Sub-shelf · under ' + typeName(r.parent);
    let h = '<a class="treerow' + (depth === 0 ? ' root' : ' d' + Math.min(depth, 2)) + (fav ? ' fav' : '') + '" href="/type/' + r.slug + '">' +
      '<span class="grow"><span class="kind">' + kind + '</span><br><span class="nm">' + (fav ? '★ ' : '') + esc(r.name) + '</span></span>' +
      (fav ? FAV_PILL : '') +
      '<span class="pill">' + own + ' film' + (own === 1 ? '' : 's') + '</span><span aria-hidden="true">→</span></a>';
    for (const c of kids) h += row(c, depth + 1);
    return h;
  };
  let body = '<h2 id="shelves">The shelves, family by family</h2>' +
    '<p class="lede">Every shelf in the house, standing with its family — each big shelf, the sub-shelves under it, and theirs under them, all the way down. One tap opens any of them.</p>';
  /* build 2026.11.30.34: the roots stand women-first — the
     families of the women lead the tree, the rest follow in
     their standing roster order; inside every family the
     parent map's own order is untouched. */
  for (const root of womenFirstRoots(F.roots)) body += '<div class="famsec">' + row(root, 0) + '</div>';
  return body;
}

function homePage(req) {
  const m = member(req);
  const live = visibleLive(m);
  /* build 2026.11.30.36: the browse doors lead the home page —
     the keeper's order, standing on the hub's six doors on his
     phone: "Move the Browse doors to the top of the home page."
     The doors block (the browse hub's own helper, its live
     counts) stands at the very top, above everything else;
     the Ember door stands directly under it, second now, its
     card and copy untouched; the Rare Finds door directly
     under Ember, keeping its build .28 place relative to it.
     Then the intro and the house line, the search, and the
     rest of the page exactly as build .34/.35 left it. The
     doors block stands once — it no longer also stands
     between the rails and the tree below.
     Build 2026.12.01.39 takes the New from the Store rail
     (builds .37–.38) back off the page whole — the
     keeper's audiobooks come off the Reel; the rest of the
     order is unchanged. */
  let body = browseHubSection();
  body += EMBER_DOOR;
  body += rareDoor();
  body += '<h1>The shelves</h1><p class="lede">Every film here was found by the Scout, deep-scanned through six gates, and approved by the keeper. Nothing is hosted here — each plays in its source\u2019s own player.</p>' +
    /* build 2026.11.30.34: the house line, under the intro */
    '<p class="lede" style="color:var(--brass2)">' + HOUSE_LINE + '</p>';
  const shelf = (title, vids, href, fav) => {
    if (!vids.length) return '';
    return '<h2>' + (fav ? '★ ' : '') + esc(title) + (fav ? FAV_PILL : '') + (href ? ' <a class="small" href="' + href + '">see the shelf →</a>' : '') + '</h2><div class="grid">' + vids.slice(0, 12).map(v => tile(v, m)).join('') + '</div>';
  };
  body += '<form class="searchbar searchhero" method="GET" action="/search" role="search"><input type="search" name="q" placeholder="Search films, performers, types\u2026" aria-label="Search the Reel" autocomplete="off"><button class="btn primary" type="submit">Search</button></form>' +
    '<div class="chips"><span class="small">Popular:</span>' +
    [['Feet', 'feet'], ['MILF', 'milf'], ['Lisa Ann', 'lisa ann'], ['Danger', 'danger'], ['Massage', 'massage'], ['Lesbian', 'lesbian']].map(p => '<a class="btn small" href="/search?q=' + encodeURIComponent(p[1]) + '">' + p[0] + '</a>').join('') + '</div>';
  /* build 2026.11.29.17: the browse hub stood under the Ember
     door — four doors, then the family tree (build .28: the
     Rare Finds door stood between the Ember door and the hub,
     and the hub carried five doors; build .33: six, with the
     Companies door). The tree replaces
     the old per-shelf film rails that scrolled the home page
     shelf after shelf; the rails that remain below are the
     house's living ones (new today, your favorites, new on the
     Reel), and every shelf is one tap away in the tree.
     Build 2026.11.30.34 re-aimed what stood between the doors
     and the hub: the women lead the page — the models first,
     then her own rails (women with women, solo women, her
     pleasure, her feet, the gothic women), each rail the
     shelf's own films at their most watched. The hub and the
     tree followed, then New Today and the series, as before.
     Build 2026.11.30.36 moves the hub itself to the head of
     the page (see the note at this function's head): what
     stands here now is the models, her rails, then the tree
     where the hub used to stand before it, then New Today
     and the series, as before. */
  body += browseModelsSection(m);
  const byViews = arr => arr.slice().sort((a, b) => (b.views || 0) - (a.views || 0) || a.title.localeCompare(b.title));
  const SQ34 = familySlugs('female-squirting');
  body += shelf('Women & Women', byViews(live.filter(v => v.types.includes('lesbian'))), '/type/lesbian');
  body += shelf('Solo Women', byViews(live.filter(v => v.types.includes('solo'))), '/type/solo');
  body += shelf('Female Squirting', byViews(live.filter(v => v.types.some(t => SQ34.includes(t)))), '/type/female-squirting');
  body += shelf('Foot Fetish', byViews(live.filter(v => v.types.includes('foot-fetish'))), '/type/foot-fetish');
  body += shelf('Gothic & Vampire', byViews(live.filter(v => v.types.includes('gothic-vampire'))), '/type/gothic-vampire');
  body += shelfTreeSection(m);
  body += newTodayRail(m, live);
  body += browseSeriesSection();
  if (!live.length) {
    body += '<div class="card"><h3 style="margin-top:0">The first shelves are being stocked</h3><p class="lede">The Scout has run its first round and the keeper\u2019s deck is full of verified finds. Shelves open as he approves the best of them — very soon.</p>' +
      (m ? '' : '<p><a class="btn brass" href="/join">Join free</a> <a class="btn" href="/signin">Sign in</a></p>') + '</div>';
  }
  /* the shelf rail builder stands at the head of this page
     since build .34 — the women's rails use it above the hub */
  if (hasFavoriteTypes(m)) body += newInFavoritesRail(m, live);
  /* build 2026.11.29.14: the Recommended for you rail no longer
     stands on the home page — recommendations live only in the
     member sidebar now (see memberSidebar). */
  if (m && m.follows.length) {
    for (const slug of m.follows) {
      body += shelf(typeName(slug) + ' — your type', live.filter(v => v.types.includes(slug)), '/type/' + slug, true);
    }
  }
  body += shelf('New on the Reel', [...live].sort((a, b) => (b.at || '').localeCompare(a.at || '')), null);
  /* build 2026.11.29.17: the per-shelf rails that used to unroll
     here are gone — the family tree above is the shelves' home
     now, each shelf one tap from it. */
  return layout(req, 'Shelves', body + MEMBER_JS, { homeSearch: true });
}

/* build 2026.11.30.29 — the Rare Finds shelf, organized by
   family (Steven's order, standing on the .28 shelf: "Please
   organize them also"). Each film stands in exactly ONE section:
   its home family — the family of the FIRST filing on its own
   record, walked up the roster's own parent map to its root
   (the same map the family tree reads; no relationship invented,
   none dropped). A film filed across several families stands
   here under its first-listed family only; it keeps every one
   of its home shelves — this page groups, it never re-files.
   Sections stand in the order their rarest film stands in
   RARE_ORDER (the caller passes the films already sorted by it),
   and inside each section that order runs untouched. */
function rareFamilyRoot(v) {
  const bySlug = new Map(S().roster.map(r => [r.slug, r]));
  for (const t of v.types || []) {
    if (t === 'rare-finds') continue;
    let cur = bySlug.get(t);
    if (!cur) continue;
    const seen = new Set();
    while (cur.parent && bySlug.get(cur.parent) && !seen.has(cur.slug)) { seen.add(cur.slug); cur = bySlug.get(cur.parent); }
    return cur.slug;
  }
  return 'rare-finds';
}
function rareGroupsHtml(vids, m) {
  const groups = [];
  const byKey = new Map();
  for (const v of vids) {
    const key = rareFamilyRoot(v);
    if (!byKey.has(key)) { const g = { slug: key, name: typeName(key), vids: [] }; byKey.set(key, g); groups.push(g); }
    byKey.get(key).vids.push(v);
  }
  let h = '<div class="chips"><span class="small">By family:</span>' +
    groups.map(g => '<a class="btn small" href="#rare-' + g.slug + '">' + esc(g.name) + ' · ' + g.vids.length + '</a>').join('') + '</div>';
  for (const g of groups) {
    h += '<div class="famsec"><h2 class="rareh" id="rare-' + g.slug + '">' + esc(g.name) + ' rarities</h2>' +
      '<p class="small">' + g.vids.length + ' of the ' + vids.length + ' — rarest first · <a href="/type/' + g.slug + '">the ' + esc(g.name) + ' shelf →</a></p>' +
      '<div class="grid" style="margin-top:14px">' + g.vids.map(v => tile(v, m)).join('') + '</div></div>';
  }
  return h;
}

function typePage(req, slug) {
  const r = S().roster.find(x => x.slug === slug);
  if (!r) return null;
  const m = member(req);
  let vids = liveVideos().filter(v => v.types.includes(slug));
  /* build 2026.11.30.28: the Rare Finds shelf runs rarest-first,
     in the provenance order pinned in seed.RARE_ORDER — the one
     shelf whose running order is the hunts' evidence, not the
     catalog's landing order. */
  if (slug === 'rare-finds' && Array.isArray(seed.RARE_ORDER)) {
    const rank = new Map(seed.RARE_ORDER.map((id, i) => [id, i]));
    vids = vids.slice().sort((a, b) => (rank.has(a.id) ? rank.get(a.id) : 1e9) - (rank.has(b.id) ? rank.get(b.id) : 1e9));
  }
  /* build .30: a viewer's shelf is their own view — hidden and
     suppressed films do not render, and the count printed above
     is the count of what they can actually see. Guests see the
     house as it stands. */
  if (m) vids = vids.filter(v => memberVisible(m, v));
  const following = m && m.follows.includes(slug);
  const parentRec = r.parent ? S().roster.find(x => x.slug === r.parent) : null;
  const children = S().roster.filter(x => x.parent === slug && x.status === 'active');
  /* build 2026.11.29.17: the family strip — this shelf's kin as
     signposts on its own page: its parent (↑), the shelves under
     the same parent (its siblings), and the shelves under it
     (↓ — the children chips that stood here alone before, now in
     the family row where they belong). */
  const siblings = parentRec ? S().roster.filter(x => x.parent === r.parent && x.slug !== slug && x.status === 'active') : [];
  let famStrip = '';
  if (parentRec || siblings.length || children.length) {
    const chip = (x, mark) => '<a class="btn small' + (isFavType(m, x.slug) ? ' faved' : '') + '" href="/type/' + x.slug + '">' + (isFavType(m, x.slug) ? '★ ' : '') + mark + esc(x.name) + '</a>';
    famStrip = '<div class="row" style="margin-bottom:8px"><span class="small">Family:</span>' +
      (parentRec ? chip(parentRec, '↑ ') : '') +
      siblings.map(x => chip(x, '')).join('') +
      children.map(x => chip(x, '↓ ')).join('') + '</div>';
  }
  let body = '<h1>' + esc(r.name) + (following ? ' ' + FAV_PILL : '') + '</h1>' +
    (parentRec ? '<p class="small">A sub-shelf of <a href="/type/' + parentRec.slug + '">' + esc(parentRec.name) + '</a>' + (isFavType(m, parentRec.slug) ? ' ' + FAV_PILL : '') + '</p>' : '') +
    (r.intro ? '<p class="lede">' + esc(r.intro) + '</p>' : '') +
    '<p class="lede">' + vids.length + ' approved film' + (vids.length === 1 ? '' : 's') + ' on this shelf.</p>' +
    famStrip;
  if (slug === 'old-classics' || slug === 'classic-stars') {
    const models = classicModels();
    if (models.length) body += '<div class="card" style="margin:14px 0"><h3 style="margin-top:0">★ Classic Models</h3><p class="lede" style="margin:0 0 10px">The women of these films, organized by name — ' + models.length + ' models with full profiles, built from the credits on the films themselves.</p><a class="btn brass" href="/models">Meet the Classic Models</a></div>';
  }
  if (m) body += '<form class="inline" method="POST" action="/follow/' + slug + '"><button class="btn small' + (following ? ' faved' : ' brass') + '" type="submit">' + (following ? '★ Favorited — tap to remove' : '★ Favorite this type') + '</button></form>' +
    (following ? '<p class="small">One of your favorite types: new arrivals in it lead your home page, and the Scout gives it a bigger share of its daily hunt.</p>' : '<p class="small">Favorite a type and its new arrivals lead your home page — and the Scout hunts it harder, every day.</p>');
  else body += '<p class="small"><a href="/join">Join free</a> to favorite this type — its new arrivals will lead your home page, and the Scout will hunt it harder for you.</p>';
  if (!vids.length) {
    body += '<div class="card">Nothing approved on this shelf yet — the Scout is hunting.</div>';
  } else if (slug === 'rare-finds') {
    /* build 2026.11.30.29: the one river becomes five family
       sections under a compact index — see rareGroupsHtml. */
    body += rareGroupsHtml(vids, m);
  } else {
    const inCollection = new Set();
    for (const h of (S().performerHunts || []).filter(h => h.typeSlug === slug)) {
      const cv = vids.filter(v => v.collection === h.collection);
      if (!cv.length) continue;
      cv.forEach(v => inCollection.add(v.id));
      const colFav = isFavCollection(m, h.collection);
      body += '<h2 id="collection-' + h.collection + '">★ The ' + esc(h.label) + ' Collection' + (colFav ? FAV_PILL : '') + '</h2>' +
        (m ? '<form class="inline" method="POST" action="/favcol/' + h.collection + '"><button class="btn small' + (colFav ? ' faved' : ' brass') + '" type="submit">' + (colFav ? '★ Favorited — tap to remove' : '★ Favorite this collection') + '</button></form>' : '') +
        '<div class="grid" style="margin-top:14px">' + cv.map(v => tile(v, m)).join('') + '</div>';
    }
    const rest = vids.filter(v => !inCollection.has(v.id));
    if (rest.length) body += (inCollection.size ? '<h2>More on this shelf</h2>' : '') + '<div class="grid" style="margin-top:18px">' + rest.map(v => tile(v, m)).join('') + '</div>';
  }
  return layout(req, r.name, body + MEMBER_JS);
}

/* Dedicated collection pages (build 2026.11.29.11) — every
   performer collection stands on its own page at
   /collection/<slug>, so a tap on any collection pill anywhere
   in the house OPENS the collection: its name, its true count,
   its films. (Build .10 pointed the pills at a fragment inside
   the shelf page; on a phone the jump was lost among late-loading
   thumbnails, and the keeper reported it still did not open.) */
function collectionPage(req, slug) {
  const h = huntOf(slug);
  if (!h) {
    /* A classic model stands as a collection too (build .12):
       her films are the ones the sources credit to her on the
       Old Classics shelf, and her favorite runs through the
       model favorite, same as her profile's. */
    const cm = classicModels().find(x => x.slug === slug) || null;
    if (!cm) return null;
    const m = member(req);
    const fav = isFavModel(m, slug);
    const cmFilms = m ? cm.films.filter(v => memberVisible(m, v)) : cm.films;
    let cbody = '<h1>★ The ' + esc(cm.name) + ' Collection' + (fav ? ' ' + FAV_PILL : '') + '</h1>' +
      '<p class="lede">' + cmFilms.length + ' approved film' + (cmFilms.length === 1 ? '' : 's') + ' in this collection.</p>' +
      '<p class="small">The classic films of <a href="/model/' + slug + '">' + esc(cm.name) + '</a> — her full profile stands with the Models, and every film here was deep-scanned through six gates and approved by the keeper.</p>' +
      (m ? '<form class="inline" method="POST" action="/favmodel/' + slug + '"><button class="btn small' + (fav ? ' faved' : ' brass') + '" type="submit">' + (fav ? '★ Favorited — tap to remove' : '★ Favorite this model') + '</button></form>'
        : '<p class="small"><a href="/join">Join free</a> to favorite her — her films will join your favorites.</p>') +
      '<div class="grid" style="margin-top:18px">' + cmFilms.map(v => tile(v, m)).join('') + '</div>';
    return layout(req, 'The ' + cm.name + ' Collection', cbody + MEMBER_JS);
  }
  const m = member(req);
  const vids = visibleLive(m).filter(v => v.collection === slug);
  const colFav = isFavCollection(m, slug);
  let body = '<h1>★ The ' + esc(h.label) + ' Collection' + (colFav ? ' ' + FAV_PILL : '') + '</h1>' +
    '<p class="lede">' + vids.length + ' approved film' + (vids.length === 1 ? '' : 's') + ' in this collection.</p>' +
    '<p class="small">' + (h.gender === 'm' ? 'His' : 'Her') + ' full profile: <a href="/model/' + slug + '">' + esc(h.name) + '</a> — years, types, and every film.</p>' +
    '<p class="small">Part of the <a href="/type/' + h.typeSlug + '">' + esc(typeName(h.typeSlug)) + '</a> shelf — every film here was found by the Scout, deep-scanned through six gates, and approved by the keeper.</p>' +
    (m ? '<form class="inline" method="POST" action="/favcol/' + slug + '"><button class="btn small' + (colFav ? ' faved' : ' brass') + '" type="submit">' + (colFav ? '★ Favorited — tap to remove' : '★ Favorite this collection') + '</button></form>' +
      (colFav ? '<p class="small">One of your favorite collections: its new arrivals surface in your favorites rail, and the Scout gives it a bigger share of its daily hunt.</p>' : '<p class="small">Favorite a collection and its new arrivals surface on your home page — and the Scout hunts it harder, every day.</p>')
      : '<p class="small"><a href="/join">Join free</a> to favorite this collection — its new arrivals will surface on your home page, and the Scout will hunt it harder for you.</p>');
  if (!vids.length) {
    body += '<div class="card">Nothing approved in this collection yet — the Scout is hunting.</div>';
  } else {
    body += '<div class="grid" style="margin-top:18px">' + vids.map(v => tile(v, m)).join('') + '</div>';
  }
  return layout(req, 'The ' + h.label + ' Collection', body + MEMBER_JS);
}

/* The collections index (build 2026.11.29.17) — the browse
   hub's Collections door opens here: every performer collection
   in the house on one page, each card carrying its true count
   and a poster still from its own films, one tap to the
   collection's own page. Classic models keep their collections
   on their profiles and the Models door; this page is the
   performer collections the Scout hunts by name. */
function collectionsPage(req) {
  const m = member(req);
  const live = liveVideos();
  const hunts = (S().performerHunts || []).filter(h => h.status === 'active')
    .map(h => ({ h, vids: live.filter(v => v.collection === h.collection) }))
    .filter(x => x.vids.length)
    .sort((a, b) => b.vids.length - a.vids.length || a.h.label.localeCompare(b.h.label));
  let body = '<h1>Collections</h1>' +
    '<p class="lede">The house hunts its favorite performers by name — every film the Scout found under a name and the keeper approved stands in that performer\u2019s collection, on its own page.</p>' +
    '<p class="lede">' + hunts.length + ' collections stand in the house.</p>';
  body += '<div class="grid">' + hunts.map(({ h, vids }) => {
    const fav = isFavCollection(m, h.collection);
    return '<div class="tile"><a href="/collection/' + h.collection + '"><img src="' + esc(posterSrc(vids[0])) + '" alt="" loading="lazy"></a><div class="pad">' +
      '<a class="t" href="/collection/' + h.collection + '">★ The ' + esc(h.label) + ' Collection</a>' +
      '<div class="meta"><span>' + vids.length + ' film' + (vids.length === 1 ? '' : 's') + '</span>' + (fav ? FAV_PILL : '') + '</div></div></div>';
  }).join('') + '</div>';
  return layout(req, 'Collections', body + MEMBER_JS);
}

/* The companies index (build 2026.11.30.33) — the browse hub's
   Companies door opens here: every company standing in the
   house on one page, each card carrying its true count and a
   poster still from its own films, one tap to the company's
   own page — the collections index's pattern, carried over. */
function companiesPage(req) {
  const m = member(req);
  const list = allCompanies();
  let body = '<h1>Companies</h1>' +
    '<p class="lede">The studios and brands behind the films. A film stands in a company\u2019s collection only where its own record carries the company\u2019s name \u2014 at the head of its title, or as its closing credit \u2014 never on a guess, and every film keeps its shelves, its series and its performer collection besides.</p>' +
    '<p class="lede">' + list.length + ' companies stand in the house.</p>';
  body += '<div class="grid">' + list.map(c => {
    const fav = isFavCompany(m, c.slug);
    return '<div class="tile"><a href="/company/' + c.slug + '"><img src="' + esc(posterSrc(c.films[0])) + '" alt="" loading="lazy"></a><div class="pad">' +
    '<a class="t" href="/company/' + c.slug + '">' + esc(c.name) + '</a>' +
    '<div class="meta"><span>' + c.films.length + ' film' + (c.films.length === 1 ? '' : 's') + '</span>' + (fav ? FAV_PILL : '') + '</div></div></div>';
  }).join('') + '</div>';
  return layout(req, 'Companies', body + MEMBER_JS);
}

/* A company's own page (build 2026.11.30.33) — the collection
   page's pattern: its name, its true count, its films in the
   house's own order, the same chrome and cards. */
function companyPage(req, slug) {
  const c = companyDef(slug);
  if (!c) return null;
  const m = member(req);
  const vids = visibleLive(m).filter(v => (c.films || []).includes(v.id));
  const coFav = isFavCompany(m, slug);
  let body = '<h1>' + esc(c.name) + (coFav ? ' ' + FAV_PILL : '') + '</h1>' +
    '<p class="lede">' + vids.length + ' approved film' + (vids.length === 1 ? '' : 's') + ' from ' + esc(c.name) + ' in this collection.</p>' +
    '<p class="small">Every film here carries the ' + esc(c.name) + ' name on its own record \u2014 the brand at the head of its title, or as its closing credit, exactly as its source filed it. Each film keeps its shelves, its series and its performer collection too; this is one more way through the house, not a move. Every film was found by the Scout, deep-scanned through six gates, and approved by the keeper.</p>' +
    /* favorite companies (build 2026.11.30.35): the company
       joins the favorite families — the collection page's own
       button, saving in place through the .13 pick round-trip
       (PICK_JS rides this page for it), the plain form POST
       standing as the no-JS fallback. Guests get the standing
       join line, same as the collections. */
    (m ? '<form class="inline" method="POST" action="/favcompany/' + slug + '"><button class="btn small' + (coFav ? ' faved' : ' brass') + '" type="submit" data-pick="/favcompany/' + slug + '">' + (coFav ? '★ Favorited — tap to remove' : '★ Favorite this company') + '</button></form>' +
      (coFav ? '<p class="small">One of your favorite companies: its new arrivals surface in your favorites rail.</p>' : '<p class="small">Favorite a company and its new arrivals surface in your favorites rail on your home page.</p>')
      : '<p class="small"><a href="/join">Join free</a> to favorite this company — its new arrivals will surface in your favorites rail.</p>');
  if (!vids.length) {
    body += '<div class="card">Nothing from this company is showing for you right now.</div>';
  } else {
    body += '<div class="grid" style="margin-top:18px">' + vids.map(v => tile(v, m)).join('') + '</div>';
  }
  return layout(req, c.name + ' \u2014 Company Collection', body + MEMBER_JS + PICK_JS);
}

function watchPage(req, id) {
  const v = S().videos[id];
  if (!v || v.status !== 'live') return null;
  const m = member(req);
  if (m) {
    m.continueWatching = [{ id: v.id, at: store.nowISO() }].concat(m.continueWatching.filter(c => c.id !== v.id)).slice(0, 24);
    refreshAffinity(m);
    store.save();
  }
  const fav = m && m.favorites.includes(v.id);
  const later = m && m.later.includes(v.id);
  const badges = [];
  if (isNewToday(v)) badges.push('<span class="pill new">★ New today</span>');
  if (v.badges.fullscreen) badges.push('<span class="pill">Fullscreen</span>');
  if (v.badges.mobile) badges.push('<span class="pill">Mobile</span>');
  if (v.badges.popout) badges.push('<span class="pill">Pop-out</span>');
  if (v.badges.airplay) badges.push('<span class="pill">AirPlay</span>');
  if (v.maxRes) badges.push('<span class="pill good">Up to ' + v.maxRes + 'p</span>');
  badges.push('<span class="pill red">Source: ' + esc(v.source) + '</span>');
  let body = '<h1 style="font-size:30px">' + esc(v.title) + '</h1>' +
    '<div class="row" style="margin-bottom:12px">' + badges.join('') + '<span class="small">' + fmtDur(v.durationSec) + ' · ' + fmtViews(v.views) + ' views at source</span></div>' +
    '<div class="playerwrap" id="pw"><iframe id="player" src="' + esc(v.embedUrl) + '" allowfullscreen allow="autoplay; fullscreen; picture-in-picture; encrypted-media" title="' + esc(v.title) + '"></iframe></div>' +
    '<div class="row" style="margin-top:14px">' +
    '<button class="btn" id="fsBtn" type="button">Fullscreen</button>' +
    '<button class="btn" id="pipBtn" type="button">Pop-out player</button>' +
    '<button class="btn" id="shareBtn" type="button">Share (AirDrop the link)</button>' +
    (m ? '<button class="btn' + (fav ? ' brass' : '') + '" data-fav="' + v.id + '" type="button">' + (fav ? '♥ In favorites' : '♡ Favorite') + '</button>' +
          '<form class="inline" method="POST" action="/later/' + v.id + '"><button class="btn" type="submit">' + (later ? 'In Watch Later ✓' : 'Watch Later') + '</button></form>' +
          '<button class="btn" data-notforme-watch="' + v.id + '" type="button">Not for me</button>'
        : '<a class="btn brass" href="/join">Join free to save favorites</a><a class="btn" href="/join">Not for me</a>') +
    '</div>' +
    (m ? '<div class="row" style="margin-top:8px"><span class="small" data-nf-msg></span></div>'
       : '<p class="small" style="margin-top:8px">Hiding a film — and the Reel learning your taste from what you keep and what you dismiss — is a member feature. <a href="/join">Join free</a> or <a href="/signin">sign in</a>.</p>') +
    '<div class="row" style="margin-top:12px"><span class="small">On the shelves:</span>' +
    v.types.map(t => '<a class="btn small' + (isFavType(m, t) ? ' faved' : '') + '" href="/type/' + t + '">' + (isFavType(m, t) ? '★ ' : '') + esc(typeName(t)) + '</a>').join('') +
    (v.collection && huntOf(v.collection) ? '<a class="btn small' + (isFavCollection(m, v.collection) ? ' faved' : '') + '" href="/collection/' + v.collection + '">' + (isFavCollection(m, v.collection) ? '★ ' : '') + 'The ' + esc(huntOf(v.collection).label) + ' Collection</a>' : '') +
    '</div>' +
    (v.series && seriesDef(v.series) ? '<div class="row" style="margin-top:10px"><span class="small">Series:</span><a class="btn small" href="/series/' + v.series + '">' + (typeof v.installment === 'number' ? placeText(v, seriesDef(v.series)) + ' of ' : '') + esc(seriesDef(v.series).name) + '</a></div>' : '') +
    (companiesOf(v).length ? '<div class="row" style="margin-top:10px"><span class="small">Company:</span>' + companiesOf(v).map(c => '<a class="btn small' + (isFavCompany(m, c.slug) ? ' faved' : '') + '" href="/company/' + c.slug + '">' + (isFavCompany(m, c.slug) ? '★ ' : '') + esc(c.name) + '</a>').join('') + '</div>' : '') +
    ((v.stars || []).length ? '<div class="row" style="margin-top:10px"><span class="small">Starring:</span>' + v.stars.map(s => { const mm = modelBySlug(slugify(s)); return mm ? '<a class="btn small' + (isFavModel(m, mm.slug) ? ' faved' : '') + '" href="/model/' + mm.slug + '">' + (isFavModel(m, mm.slug) ? '★ ' : '') + esc(s) + '</a>' : '<span class="pill">' + esc(s) + '</span>'; }).join('') + '</div>' : '') +
    '<p class="small" style="margin-top:14px">Plays in the source\u2019s own player — the Reel hosts nothing. AirPlay: start playback, then use your device\u2019s AirPlay control where the source player offers it; the Reel never badges what it cannot verify. Found via the Scout\u2019s deep scan · score ' + v.score + '/100.</p>' +
    '<script>' +
    'document.getElementById("fsBtn").addEventListener("click",function(){var w=document.getElementById("pw");var lock=function(){try{if(screen.orientation&&screen.orientation.lock){var q=screen.orientation.lock("landscape");if(q&&q.catch)q.catch(function(){});}}catch(e){}};if(w.requestFullscreen){var p=w.requestFullscreen();if(p&&p.then)p.then(lock).catch(function(){});else lock();}else if(w.webkitRequestFullscreen)w.webkitRequestFullscreen();});' +
    'document.getElementById("pipBtn").addEventListener("click",async function(){try{if(document.pictureInPictureElement){await document.exitPictureInPicture();return;}var f=document.getElementById("player");if(f.requestPictureInPicture){await f.requestPictureInPicture();}else if(window.documentPictureInPicture){var win=await documentPictureInPicture.requestWindow({width:640,height:360});win.document.body.style.margin="0";win.document.body.append(f);}else{alert("Pop-out is not supported in this browser.");}}catch(e){alert("Pop-out was refused by the player.");}});' +
    'document.getElementById("shareBtn").addEventListener("click",async function(){var url=location.href;if(navigator.share){try{await navigator.share({title:document.title,url:url});}catch(e){}}else if(navigator.clipboard){await navigator.clipboard.writeText(url);alert("Link copied — send it anywhere, including AirDrop from your share sheet.");}});' +
    '</script>';
  const rel = visibleLive(m).filter(x => x.id !== v.id && x.types.some(t => v.types.includes(t))).slice(0, 8);
  if (rel.length) body += '<h2>More like this</h2><div class="grid">' + rel.map(x => tile(x, m)).join('') + '</div>';
  return layout(req, v.title, body + MEMBER_JS);
}

/* ---------- search ----------
   Search covers ONLY this house's own catalog metadata: film titles,
   the types on each film, and the performer collections the Scout
   brought in. Everyday words are mapped to the shelves they mean
   (feet -> Foot Fetish, moms -> MILF) using the facets the catalog
   itself carries. Nothing external is ever searched, and nothing is
   ever invented: a word that matches nothing gets suggestions, not
   fake results. */
const SEARCH_SYNONYMS = {
  feet: ['foot-fetish'], foot: ['foot-fetish'], toes: ['foot-fetish'], toe: ['foot-fetish'],
  soles: ['foot-fetish'], footjob: ['foot-fetish'], footjobs: ['foot-fetish'], heels: ['feet-in-heels', 'foot-fetish'],
  wives: ['milf'], wife: ['milf'], moms: ['milf'], mom: ['milf'], mommy: ['milf'], mother: ['milf'], mothers: ['milf'],
  mature: ['milf'], cougar: ['milf'], cougars: ['milf'], stepmom: ['milf'], stepmother: ['milf'],
  homemade: ['amateur', 'couples-homemade'], lesbians: ['lesbian'], strapon: ['lesbian-strapon'],
  threesome: ['threesomes'], '3some': ['threesomes'], ffm: ['threesomes-ffm'], mmf: ['threesomes-mmf'],
  toys: ['solo-toys'], masturbation: ['solo'], blowjob: ['pov-blowjob'], bj: ['pov-blowjob'],
  oiled: ['oiled-massage'], oil: ['oiled-massage'], transgender: ['trans'],
  orgasm: ['solo-orgasm'], orgasms: ['solo-orgasm'], trending: ['new-trending'], kissing: ['lesbian-kissing'],
  classics: ['old-classics'], classic: ['old-classics'], old: ['old-classics'], vintage: ['old-classics'],
  retro: ['old-classics'], golden: ['golden-age-70s', 'old-classics'],
  '70s': ['golden-age-70s', 'old-classics'], seventies: ['golden-age-70s', 'old-classics'],
  '80s': ['classics-80s', 'old-classics'], eighties: ['classics-80s', 'old-classics']
};
const SEARCH_PHRASES = [
  ['foot worship', ['foot-worship', 'foot-fetish']],
  ['happy ending', ['happy-ending-massage', 'massage']],
  ['point of view', ['pov']],
  ['girl on girl', ['lesbian']],
  ['new faces', ['new-people']],
  ['golden age', ['golden-age-70s', 'old-classics']],
  ['full movie', ['full-features', 'old-classics']],
  ['full movies', ['full-features', 'old-classics']]
];
function normText(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim(); }
function parseQuery(q) {
  let text = ' ' + normText(q) + ' ';
  const phraseTypes = new Set();
  for (const [phrase, slugs] of SEARCH_PHRASES) {
    if (text.includes(' ' + phrase + ' ')) { slugs.forEach(s => phraseTypes.add(s)); text = text.split(' ' + phrase + ' ').join(' '); }
  }
  const tokens = text.split(' ').map(t => t.trim()).filter(t => t.length >= 2);
  const synTypes = new Set(phraseTypes);
  for (const t of tokens) if (SEARCH_SYNONYMS[t]) SEARCH_SYNONYMS[t].forEach(s => synTypes.add(s));
  return { tokens, phraseTypes, synTypes };
}
function runSearch(q, m) {
  const liveAll = liveVideos();
  const live = m ? liveAll.filter(v => memberVisible(m, v)) : liveAll;
  const { tokens, phraseTypes, synTypes } = parseQuery(q);
  const hunts = (S().performerHunts || []).filter(h => h.status === 'active');
  const huntByCollection = {};
  for (const h of hunts) huntByCollection[h.collection] = h;
  const filmCount = slug => live.filter(v => v.types.includes(slug)).length;
  const qNorm = normText(q);

  /* group 1: shelves & collections */
  const shelves = [];
  for (const r of S().roster.filter(r => r.status === 'active')) {
    const nameN = normText(r.name);
    let score = 0;
    if (nameN && (nameN === qNorm || nameN.includes(qNorm) || qNorm.includes(nameN))) score = 100;
    else if (synTypes.has(r.slug)) score = 80;
    else if (tokens.some(t => t.length >= 3 && nameN.split(' ').some(w => w.includes(t) || (w.length >= 3 && t.includes(w))))) score = 60;
    if (score) shelves.push({ kind: r.parent ? 'Sub-shelf' : 'Shelf', name: r.name, sub: r.parent ? 'under ' + typeName(r.parent) : '', count: filmCount(r.slug), href: '/type/' + r.slug, score, slug: r.slug, parent: r.parent || null });
  }
  for (const h of hunts) {
    const nameN = normText(h.name), labelN = normText(h.label);
    let score = 0;
    if ((nameN && (nameN === qNorm || nameN.includes(qNorm) || qNorm.includes(nameN))) || (labelN && (labelN === qNorm || qNorm.includes(labelN)))) score = 100;
    else if (tokens.some(t => t.length >= 3 && (nameN + ' ' + labelN).split(' ').some(w => w.startsWith(t) || w.includes(t)))) score = 70;
    if (score) {
      shelves.push({ kind: 'Performer collection', name: 'The ' + h.label + ' Collection', sub: 'on the ' + typeName(h.typeSlug) + ' shelf', count: live.filter(v => v.collection === h.collection).length, href: '/collection/' + h.collection, score, collection: h.collection });
    }
  }
  /* models resolve to their profiles, by the same name standard
     as the performer collections — and since build .12 they are
     their OWN group, shown FIRST (Steven's order: "everything is
     organized by model"). */
  const models = [];
  for (const x of allModels()) {
    const nameN = normText(x.name);
    let score = 0;
    if (nameN && (nameN === qNorm || nameN.includes(qNorm) || qNorm.includes(nameN))) score = 100;
    else if (tokens.some(t => t.length >= 3 && nameN.split(' ').some(w => w.startsWith(t) || w.includes(t)))) score = 70;
    if (score) models.push({ x, score });
  }
  models.sort((a, b) => b.score - a.score || b.x.count - a.x.count);
  shelves.sort((a, b) => b.score - a.score || b.count - a.count);

  /* group 2: films — every typed word must match somewhere honest:
     the title, the film's type names, its performer's name, or a
     synonym that points at one of the film's types. */
  const scored = [];
  if (tokens.length || phraseTypes.size) {
    for (const v of live) {
      const h = huntByCollection[v.collection];
      const titleN = normText(v.title);
      const hay = titleN + ' ' + v.types.map(typeName).map(normText).join(' ') + (h ? ' ' + normText(h.name) + ' ' + normText(h.label) : '') + ((v.stars || []).length ? ' ' + v.stars.map(normText).join(' ') : '');
      let ok = true, score = 0;
      if (phraseTypes.size && !v.types.some(t => phraseTypes.has(t))) ok = false;
      for (const t of tokens) {
        if (hay.includes(t)) score += titleN.includes(t) ? 2 : 1;
        else if (SEARCH_SYNONYMS[t] && v.types.some(x => SEARCH_SYNONYMS[t].includes(x))) score += 1;
        else { ok = false; break; }
      }
      if (ok) scored.push({ v, score });
    }
    scored.sort((a, b) => b.score - a.score || (b.v.views || 0) - (a.v.views || 0));
  }
  return { shelves, films: scored.map(f => f.v), totalFilms: scored.length, models };
}

function searchPage(req, q) {
  const m = member(req);
  const query = String(q || '').trim();
  const form = '<form class="searchbar searchhero" method="GET" action="/search" role="search"><input type="search" name="q" value="' + esc(query) + '" placeholder="Search films, performers, types\u2026" aria-label="Search the Reel" autocomplete="off"><button class="btn primary" type="submit">Search</button></form>';
  const scope = '<p class="small" style="margin-top:26px">Search looks through this house\u2019s own shelves only — the titles, types and performer collections the Scout has brought in and the keeper has approved. It does not search the wider web, and it never invents a result.</p>';
  let body = '<h1>Search the Reel</h1>' + form;
  if (!query) {
    body += '<p class="lede">Type a film title, a performer\u2019s name, or a type — plain words work: try \u201Cfeet\u201D, \u201Cmoms\u201D, or \u201CDanger\u201D.</p>' +
      '<h2>Browse the shelves</h2><div class="chips">' + S().roster.filter(r => r.status === 'active' && !r.parent).map(r => '<a class="btn small' + (isFavType(m, r.slug) ? ' faved' : '') + '" href="/type/' + r.slug + '">' + (isFavType(m, r.slug) ? '★ ' : '') + esc(r.name) + '</a>').join('') + '</div>' + scope;
    return layout(req, 'Search', body + MEMBER_JS);
  }
  const found = runSearch(query, m);
  const shelves = found.shelves, films = found.films, totalFilms = found.totalFilms, models = found.models || [];
  if (models.length) {
    body += '<h2>Models</h2><div class="grid">' + models.map(({ x }) => modelCard(x, m, { kind: true })).join('') + '</div>';
  }
  if (shelves.length) {
    /* build 2026.11.29.17: the shelves group by FAMILY, the way
       the house is organized — a family's matching parent card
       first, its matching sub-shelves nested beneath it, never a
       flat jumble of "under X" labels (the keeper's screenshot).
       A matching sub-shelf whose parent did not itself match
       still nests: the parent stands as the family's heading,
       styled as a heading (dashed, muted) rather than a result,
       and still tappable to its shelf. Collections have no
       family; they stand after the families, as before. */
    body += '<h2>Shelves &amp; collections</h2>';
    const F = shelfFamilies();
    const shelfHits = shelves.filter(s => !s.collection);
    const colHits = shelves.filter(s => s.collection);
    const hitSlugs = new Set(shelfHits.map(s => s.slug));
    const rootOf = slug => {
      let cur = F.bySlug.get(slug), seen = new Set();
      while (cur && cur.parent && F.bySlug.has(cur.parent) && !seen.has(cur.slug)) { seen.add(cur.slug); cur = F.bySlug.get(cur.parent); }
      return cur ? cur.slug : slug;
    };
    const famRoots = [];
    for (const s of shelfHits) { const rt = rootOf(s.slug); if (!famRoots.includes(rt)) famRoots.push(rt); }
    const card = (s, depth) => {
      const fav = isFavType(m, s.slug);
      return '<a class="matchcard' + (fav ? ' fav' : '') + ' treerow' + (depth === 0 ? ' root' : ' d' + Math.min(depth, 2)) + '" href="' + s.href + '"><span class="grow"><span class="kind">' + esc(s.kind) + (s.sub ? ' · ' + esc(s.sub) : '') + '</span><br><span class="nm">' + esc(s.name) + '</span></span>' + (fav ? FAV_PILL : '') + '<span class="pill">' + s.count + ' film' + (s.count === 1 ? '' : 's') + '</span><span aria-hidden="true">→</span></a>';
    };
    const subtreeHasHit = slug => hitSlugs.has(slug) || (F.kidsOf.get(slug) || []).some(c => subtreeHasHit(c.slug));
    const renderFam = (r, depth) => {
      if (!subtreeHasHit(r.slug)) return '';
      let h = '';
      const hit = shelfHits.find(s => s.slug === r.slug);
      if (hit) h += card(hit, depth);
      else h += '<div class="famhead' + (depth > 0 ? ' d' + Math.min(depth, 2) : '') + '"><span class="grow"><span class="kind">Shelf · the family of</span><br><span class="nm"><a href="/type/' + r.slug + '">' + esc(r.name) + '</a></span></span><span class="pill">' + F.ownCount(r.slug) + ' film' + (F.ownCount(r.slug) === 1 ? '' : 's') + '</span></div>';
      for (const c of F.kidsOf.get(r.slug) || []) h += renderFam(c, depth + 1);
      return h;
    };
    for (const rt of famRoots) {
      const root = F.bySlug.get(rt);
      if (root) body += '<div class="famsec">' + renderFam(root, 0) + '</div>';
    }
    body += colHits.map(s => {
      const fav = isFavCollection(m, s.collection);
      return '<a class="matchcard' + (fav ? ' fav' : '') + '" href="' + s.href + '"><span class="grow"><span class="kind">' + esc(s.kind) + (s.sub ? ' · ' + esc(s.sub) : '') + '</span><br><span class="nm">' + esc(s.name) + '</span></span>' + (fav ? FAV_PILL : '') + '<span class="pill">' + s.count + ' film' + (s.count === 1 ? '' : 's') + '</span><span aria-hidden="true">→</span></a>';
    }).join('');
  }
  if (films.length) {
    const shown = films.slice(0, 60);
    body += '<h2>Films</h2><p class="lede">' + totalFilms + ' film' + (totalFilms === 1 ? '' : 's') + ' match' + (totalFilms === 1 ? 'es' : '') + ' \u201C' + esc(query) + '\u201D' + (totalFilms > shown.length ? ' — showing the ' + shown.length + ' best matches; add a word to narrow it down' : '') + '.</p>' +
      '<div class="grid">' + shown.map(v => tile(v, m)).join('') + '</div>';
  }
  if (!shelves.length && !films.length && !models.length) {
    const live = visibleLive(m);
    const top = S().roster.filter(r => r.status === 'active' && !r.parent)
      .map(r => ({ r, n: live.filter(v => v.types.includes(r.slug)).length })).sort((a, b) => b.n - a.n).slice(0, 6);
    const perfs = (S().performerHunts || []).filter(h => h.status === 'active');
    body += '<div class="card"><h3 style="margin-top:0">Nothing on the shelves matches \u201C' + esc(query) + '\u201D yet</h3>' +
      '<p class="lede">The Scout hunts every day and the keeper approves the best of what it finds — a shelf for those words may still be coming. Meanwhile, try the nearest shelves:</p>' +
      '<div class="chips">' + top.map(x => '<a class="btn small' + (isFavType(m, x.r.slug) ? ' faved' : '') + '" href="/type/' + x.r.slug + '">' + (isFavType(m, x.r.slug) ? '★ ' : '') + esc(x.r.name) + ' (' + x.n + ')</a>').join('') +
      perfs.map(h => '<a class="btn small' + (isFavCollection(m, h.collection) ? ' faved' : ' brass') + '" href="/collection/' + h.collection + '">★ ' + esc(h.label) + ' Collection</a>').join('') +
      allModels().slice(0, 6).map(x => '<a class="btn small' + (isFavModel(m, x.slug) ? ' faved' : '') + '" href="/model/' + x.slug + '">' + (isFavModel(m, x.slug) ? '★ ' : '') + esc(x.name) + ' (' + x.count + ')</a>').join('') + '</div></div>';
  } else if (!films.length) {
    body += '<p class="lede" style="margin-top:18px">No film titles match those exact words — the shelves above are the closest match.</p>';
  }
  return layout(req, 'Search', body + scope + MEMBER_JS);
}

/* ---------- model profiles (builds .7 classic models, .12 every model) ---------- */
function modelsPage(req) {
  const m = member(req);
  const q = new URLSearchParams(new URL(req.url, 'http://x').search).get('q') || '';
  const all = allModels();
  const classics = all.filter(x => x.classic && !x.collection);
  let body = '<h1>Models</h1>' +
    '<p class="lede">Every model in the house with a collection and a profile — women, men, and the classic models of the golden age. Every name below is credited by the sources themselves on the films the Reel carries — in a film\u2019s own title or its own tags. Nothing is guessed, and no biography is written that the records do not carry.</p>' +
    '<form class="searchbar" method="GET" action="/models" role="search"><input type="search" name="q" value="' + esc(q) + '" placeholder="Search the models\u2026" aria-label="Search the models" autocomplete="off"><button class="btn primary" type="submit">Search</button></form>' +
    '<p class="small">Looking for a film instead? <a href="/search">Search the whole Reel</a>.</p>';
  if (q) {
    const hits = all.filter(x => x.name.toLowerCase().includes(q.toLowerCase()));
    body += '<h2>' + hits.length + ' model' + (hits.length === 1 ? '' : 's') + ' matching \u201C' + esc(q) + '\u201D</h2>' +
      (hits.length ? '<div class="grid">' + hits.map(x => modelCard(x, m)).join('') + '</div>' : '<p class="lede">No model by that name stands in the house yet — the Scout hunts new faces every day.</p>');
    return layout(req, 'Models', body + MEMBER_JS);
  }
  const women = all.filter(x => x.gender !== 'm' && (!x.classic || x.collection));
  const men = all.filter(x => x.gender === 'm');
  body += '<p class="lede">' + all.length + ' models stand in the house.</p>';
  if (women.length) body += '<h2>Women</h2><div class="grid">' + women.map(x => modelCard(x, m)).join('') + '</div>';
  if (men.length) body += '<h2>Men</h2><div class="grid">' + men.map(x => modelCard(x, m)).join('') + '</div>';
  if (classics.length) body += '<h2>Classic Models</h2><p class="lede">The women of the golden age, organized from the house\u2019s own shelves — ' + classics.length + ' models with two or more films on the <a href="/type/old-classics">Old Classics</a> shelf.</p><div class="grid">' + classics.map(x => modelCard(x, m)).join('') + '</div>';
  return layout(req, 'Models', body + MEMBER_JS);
}

function modelPage(req, slug) {
  const x = modelBySlug(slug);
  if (!x) return null;
  const m = member(req);
  const fav = isFavModel(m, x.slug);
  const his = x.gender === 'm';
  /* Build 2026.11.29.16: ?new=1 renders this same profile listing
     ONLY the films wearing the model's ★ New mark — the seven-day
     new-arrivals window that gives the model her ★ New badge
     (x.newFilms). The dropdown's ★ New button lands here; the
     view carries its own "New additions" heading and an
     "All films" switch back to the full page, and a model with
     nothing new gets the view with an honest empty line — the
     button is never hidden per model. */
  const newOnly = new URL(req.url, 'http://x').searchParams.get('new') === '1';
  const films = m ? x.films.filter(v => memberVisible(m, v)) : x.films;
  const newFilms = m ? x.newFilms.filter(v => memberVisible(m, v)) : x.newFilms;
  let body = '<p class="small" style="margin-top:14px"><a href="/models">← All Models</a>' +
    (x.collection ? ' · <a href="/collection/' + x.collection + '">The ' + esc(x.name) + ' Collection</a>' : '') +
    (x.classic ? ' · <a href="/type/old-classics">Old Classics</a>' : '') + '</p>' +
    '<h1 class="masthead">' + esc(x.name) + '</h1>' +
    '<p class="eraspan">' + (x.yearsText ? esc(x.yearsText) + ' · ' : '') + x.count + ' films on the Reel</p>' +
    (x.complete ? '<p><span class="pill new">★ Complete collection — all of ' + (his ? 'his' : 'her') + ' films are here</span></p>' : '') +
    (x.hasNew ? '<p><span class="pill new">★ New additions this week</span></p>' : '') +
    '<div class="modelhero"><img src="' + esc(posterSrc(x.portrait)) + '" alt=""></div>' +
    (m ? '<form class="inline" method="POST" action="/favmodel/' + x.slug + '"><button class="btn' + (fav ? ' faved' : ' brass') + '" type="submit">' + (fav ? '★ Your favorite model — tap to remove' : '★ Favorite this model') + '</button></form>' +
      (fav ? '<p class="small">One of your favorite models: ' + (his ? 'his' : 'her') + ' new arrivals lead your home page, and your recommendations are picked with ' + (his ? 'him' : 'her') + ' in mind.</p>' : '<p class="small">Favorite ' + (his ? 'him' : 'her') + ' and ' + (his ? 'his' : 'her') + ' films join your favorites — ' + (his ? 'his' : 'her') + ' new arrivals will lead your home page.</p>')
      : '<p class="small"><a href="/join">Join free</a> to favorite ' + (his ? 'him' : 'her') + ' — ' + (his ? 'his' : 'her') + ' films will join your favorites.</p>');
  if (x.facts) body += '<p class="small">Career years as stated by ' + esc(x.facts.sourceName || 'a public record') + '.</p>';
  if (x.typeCounts.length) {
    body += '<h2>Types of movies</h2><div class="chips">' + x.typeCounts.map(([t, n]) => '<a class="btn small' + (isFavType(m, t) ? ' faved' : '') + '" href="/type/' + t + '">' + (isFavType(m, t) ? '★ ' : '') + esc(typeName(t)) + ' (' + n + ')</a>').join('') + '</div>';
  }
  if (x.collection) {
    body += '<div class="card" style="margin-top:18px"><h3 style="margin-top:0">★ The ' + esc(x.name) + ' Collection</h3><p class="lede" style="margin:0 0 10px">' + (his ? 'His' : 'Her') + ' standing collection in the house — every film the Scout hunted under ' + (his ? 'his' : 'her') + ' name and the keeper approved.</p><a class="btn brass" href="/collection/' + x.collection + '">Open the collection</a></div>';
  }
  if (newOnly) {
    body += '<h2>New additions</h2>' +
      '<p class="row" style="margin:0 0 12px"><a class="btn small brass" href="/model/' + x.slug + '">All films</a>' +
      '<span class="small">Only ' + (his ? 'his' : 'her') + ' ★ New additions — the films that landed on the Reel this week.</span></p>' +
      (newFilms.length
        ? '<div class="grid">' + newFilms.map(v => tile(v, m)).join('') + '</div>'
        : '<p class="lede">No new additions this week — ' + (his ? 'his' : 'her') + ' shelf is quiet right now. Everything the Reel holds stands under All films.</p>');
  } else {
    body += '<h2>' + (his ? 'His' : 'Her') + ' films on the Reel</h2>' +
      (x.hasNew ? '<p class="row" style="margin:0 0 12px"><a class="btn small" href="/model/' + x.slug + '?new=1">★ New additions</a><span class="small">' + newFilms.length + ' landed this week</span></p>' : '') +
      '<div class="grid">' + films.map(v => tile(v, m)).join('') + '</div>';
  }
  body += '<p class="small" style="margin-top:16px">This profile is built only from the house\u2019s own records: the sources credit ' + esc(x.name) + ' on each film above, in its title or its tags.' +
    (x.facts ? '' : ' No verified career years are published for ' + (his ? 'him' : 'her') + ', so none are printed — the house never invents them.') + '</p>';
  return layout(req, x.name, body + MEMBER_JS);
}

/* ---------- series pages (build 2026.11.29.12) ---------- */
function seriesPage(req, slug) {
  const s = seriesBySlug(slug);
  if (!s) return null;
  const m = member(req);
  const films = m ? s.films.filter(v => memberVisible(m, v)) : s.films;
  let lede;
  if (s.numbered === s.count) lede = s.count + ' installment' + (s.count === 1 ? '' : 's') + ' on the Reel' + (s.span ? ' · ' + esc(s.span) : '') + ' — in order, first installment first. A series stands here only where each film\u2019s own record carries its place; a missing installment is a gap, never papered over.';
  else if (s.numbered === 0) lede = s.count + ' film' + (s.count === 1 ? '' : 's') + ' on the Reel — a series by the name in their own titles. No record carries an installment number for them, so the house claims no order; they stand in title order.';
  else lede = s.count + ' films on the Reel — the numbered installments stand first, in their order; the rest carry the series name in their own titles and no number on their records, so no place is claimed for them; they follow in title order.';
  let body = '<p class="small" style="margin-top:14px"><a href="/series">← All Series</a></p>' +
    '<h1>' + esc(s.name) + '</h1>' +
    '<p class="lede">' + lede + '</p>';
  if (s.note) body += '<p class="lede">' + esc(s.note) + '</p>';
  if (s.kind === 'show' && s.numbered > 0) {
    /* Episodic runs (build 2026.11.30.27; season-grouped at
       build .31, when hunt-30's haul brought whole multi-season
       runs into the collection): the run renders season by
       season, place by place — every held episode in its
       (season, episode) order, a place with no verified print
       as an explicit gap marker ("Episode #N — not yet on the
       Reel"), and a whole season the house does not hold,
       standing between seasons it does, as a season gap marker
       — never skipped silently and never renumbered over.
       (Movie series keep the standing rendering below: their
       numbers can run sparse by nature — Russian Feet at #59
       is a place, not a promise of 58 predecessors on these
       shelves.) */
    const bySeason = new Map();
    for (const v of films) {
      if (typeof v.installment !== 'number') continue;
      const sn = placeSeason(v);
      if (!bySeason.has(sn)) bySeason.set(sn, new Map());
      bySeason.get(sn).set(placeEpisode(v), v);
    }
    const heldSeasons = [...bySeason.keys()].sort((a, b) => a - b);
    for (let sn = heldSeasons[0]; sn <= heldSeasons[heldSeasons.length - 1]; sn++) {
      const eps = bySeason.get(sn);
      if (!eps) {
        body += '<h2 class="gap" style="margin-top:34px">Season ' + sn + ' — not yet on the Reel</h2>' +
          '<p class="small" style="margin:0 0 6px">No episode of this season stands verified in the run — the sources have not carried one through the house\u2019s gates — so the season\u2019s place stands open, honestly marked.</p>';
        continue;
      }
      body += '<h2 style="margin-top:34px">Season ' + sn + '</h2>';
      const maxN = Math.max(...eps.keys());
      for (let n = 1; n <= maxN; n++) {
        const v = eps.get(n);
        if (v) {
          body += '<h3 style="margin-top:26px">Episode ' + n + (v.year ? ' · ' + v.year : '') + '</h3><div class="grid">' + tile(v, m) + '</div>';
        } else {
          body += '<h3 class="gap" style="margin-top:26px">Episode #' + n + ' — not yet on the Reel</h3>' +
            '<p class="small" style="margin:0 0 6px">This episode\u2019s place stands open — no print of it has passed the house\u2019s gates yet, so the run shows its gap honestly.</p>';
        }
      }
    }
    body += films.filter(v => typeof v.installment !== 'number').map(v =>
      (v.year ? '<h3 style="margin-top:26px">' + v.year + '</h3>' : '') + '<div class="grid">' + tile(v, m) + '</div>').join('');
    return layout(req, s.name + ' — Series', body + MEMBER_JS);
  }
  if (Array.isArray(s.gaps)) {
    /* Declared-gap movie runs (build 2026.11.30.32, hunt 32): the
       short numbered-volume lines whose missing volumes a hunt has
       already sought. Their places render in order — each held
       film under its place's heading, in the standing shape (a
       volume held as two scene records stands as two prints at
       the one place) — and a declared gap, or a place this member
       has hidden (build .30), as the honest gap marker of the
       episodic pattern. Only the definition's own
       `gaps` are marked: a sparse line that declares none keeps
       the standing rendering below, its numbers places, not
       promises. */
    const heldNums = [...new Set(s.films.filter(v => typeof v.installment === 'number').map(v => v.installment))];
    const places = [...new Set([...heldNums, ...s.gaps])].sort((a, b) => a - b);
    for (const n of places) {
      const here = films.filter(v => v.installment === n);
      if (here.length) {
        body += here.map(v => '<h3 style="margin-top:26px">Part ' + n + (v.year ? ' · ' + v.year : '') + '</h3><div class="grid">' + tile(v, m) + '</div>').join('');
      } else {
        body += '<h3 class="gap" style="margin-top:26px">Part #' + n + ' — not yet on the Reel</h3>' +
          '<p class="small" style="margin:0 0 6px">This installment\u2019s place stands open — no print of it has passed the house\u2019s gates yet, so the run shows its gap honestly.</p>';
      }
    }
    body += films.filter(v => typeof v.installment !== 'number').map(v =>
      (v.year ? '<h3 style="margin-top:26px">' + v.year + '</h3>' : '') + '<div class="grid">' + tile(v, m) + '</div>').join('');
    return layout(req, s.name + ' — Series', body + MEMBER_JS);
  }
  body += films.map(v => (typeof v.installment === 'number'
    ? '<h3 style="margin-top:26px">' + (s.kind === 'show' ? 'Episode ' : 'Part ') + v.installment + (v.year ? ' · ' + v.year : '') + '</h3>'
    : (v.year ? '<h3 style="margin-top:26px">' + v.year + '</h3>' : '')) + '<div class="grid">' + tile(v, m) + '</div>').join('');
  return layout(req, s.name + ' — Series', body + MEMBER_JS);
}
function seriesIndexPage(req) {
  const m = member(req);
  const list = allSeries();
  const body = '<h1>Series</h1><p class="lede">Movie series and X-rated shows — numbered installments stand in their places, from the films\u2019 own records; a series carried by the name in its films\u2019 titles alone stands in title order and claims no sequence.</p>' +
    '<p class="lede">' + list.length + ' series stand in the house.</p><div class="grid">' + list.map(s => seriesCard(s)).join('') + '</div>';
  return layout(req, 'Series', body + MEMBER_JS);
}

/* ---------- links page (Steven's approved backlink decision, 2026-11-29) ----------
   Five friendly directories require a backlink from the Reel before
   they will list it. Each URL is taken exactly from the house's
   venue roster (venue-hunt-1.md) — never guessed.
   Build 2026.11.29.24 (the keeper's ruling: "All of everything"):
   two more stand here — Allover30 Pics at matureframe.com, the
   network backlink FamousPornSites' first step requires, and
   YouPornList in the code form that venue itself supplies (its
   title carried on the entry). The TopPornSites backlink is NOT
   here: its rule demands the main menu, sidebar or footer and
   expressly refuses a links page — it stands in the footer in
   layout() above. */
const LINK_VENUES = [
  { name: 'XPornKit', url: 'https://xpornkit.com/ad' },
  { name: 'AdultList', url: 'https://adultlist.net/' },
  { name: 'FamousPornSites', url: 'https://famouspornsites.com/' },
  { name: 'Allover30 Pics', url: 'https://matureframe.com/' },
  { name: 'PornMegaList', url: 'https://pornmegalist.com/' },
  { name: 'Only Best Sex', url: 'https://onlybestsex.com/' },
  { name: 'YouPornList', url: 'https://www.youpornlist.com/', title: 'Best Porn Sites' }
];
function linksPage(req) {
  const body = '<h1>Links</h1>' +
    '<p class="lede">Friendly directories and lists where the Reel keeps good company — grown-up corners of the web that point readers toward houses like this one.</p>' +
    '<div class="card">' + LINK_VENUES.map(v => '<p style="margin:12px 0;font-size:19px"><a href="' + v.url + '" target="_blank" rel="noopener"' + (v.title ? ' title="' + esc(v.title) + '"' : '') + '>' + esc(v.name) + '</a></p>').join('') + '</div>' +
    '<p class="small">Independent 18+ directories, run by other people. Listings there are free — and so is everything here.</p>';
  return layout(req, 'Links', body);
}

/* ---------- contact page (build 2026.11.29.25) ----------
   Steven's order of 2026-11-29: "add contact me on the website"
   in the next update. A plain page, no form — the house has no
   mail backend, so the keeper's published business email stands
   here as a mailto, and the copy says honestly what the house is:
   it hosts nothing, so takedowns and corrections go to the
   keeper, who answers for the shelves. Footer-linked in layout()
   beside the partner line. */
function contactPage(req) {
  const body = '<h1>Contact</h1>' +
    '<p class="lede">The Velvet Reel hosts no video — every film plays in its source\u2019s own player. For takedowns, corrections, and questions, write to the keeper:</p>' +
    '<div class="card"><p style="margin:12px 0;font-size:19px"><a href="mailto:stevenhall18828@gmail.com">stevenhall18828@gmail.com</a></p></div>' +
    '<p class="small">One inbox, read by the keeper himself. Membership is free — and so is writing.</p>' +
    /* build 2026.11.30.34: the house line stands here too —
       the contact page already carries the house's own copy */
    '<p class="small">' + HOUSE_LINE + '</p>';
  return layout(req, 'Contact', body);
}

function authPage(req, mode, err) {
  const isJoin = mode === 'join';
  let body = '<h1>' + (isJoin ? 'Join the Reel — free' : 'Sign in') + '</h1>' +
    '<p class="lede">' + (isJoin ? 'Free to join, free forever. No card, no tiers — every member feature is free for every member.' : 'Welcome back to your shelves.') + '</p>';
  if (err) body += '<div class="err">' + esc(err) + '</div>';
  /* The hub door FIRST (build 2026.12.02.44, the no-key pass;
     design §2c of build 2026.12.01.42): the Face ID ceremony
     belongs to the hub's own origin, so here it is a door, not
     a form — the hub signs the member in and returns them to
     their profile with a mint pass. Shown only while the
     device-cookie pass stands armed; the door itself lives
     behind the age gate like every sign-in road in this house.
     It carries Steven's named label, exactly: Sign in with
     Face ID. */
  if (!isJoin && gkArmed()) {
    const begin = GK_PUBLIC_URL + '/__gk/sso/begin?house=reel&return=' + encodeURIComponent(gkHouseOrigin(req) + '/profile');
    body += '<div class="card"><p class="small" style="margin-top:0">Fastest way in: your passkey lives at the Gatekeeper — sign in there with Face ID and you are signed in here too, and this device\u2019s cookie is planted for every house.</p>' +
      '<a class="btn brass" href="' + esc(begin) + '" style="width:100%">Sign in with Face ID</a></div>';
  }
  body += '<div class="card"><form method="POST" action="/' + mode + '">' +
    (isJoin ? '<label>Your name</label><input name="name" required autocomplete="name">' : '') +
    '<label>Email</label><input name="email" type="email" required autocomplete="email">' +
    '<label>Password</label><input name="password" type="password" required autocomplete="' + (isJoin ? 'new-password' : 'current-password') + '">' +
    '<button class="btn primary" type="submit" style="width:100%">' + (isJoin ? 'Join free' : 'Sign in') + '</button></form>' +
    (isJoin ? '<p class="small">Already a member? <a href="/signin">Sign in</a></p>' : '<p class="small">New here? <a href="/join">Join free</a> · Lost your password? <a href="/recover">Recover your account</a></p>') + '</div>';
  /* Build 2026.12.02.44: the Gatekeeper Member Key card that
     stood here (build 2026.12.01.41) is removed whole, per
     Steven's no-key standard — no member-key form stands on
     any sign-in surface. The /signin/gk-key POST handler
     stands server-side per the hub precedent, and arriving
     through the Gatekeeper's gate still signs a member in
     with no form at all. */
  return layout(req, isJoin ? 'Join free' : 'Sign in', body);
}

function recoverPage(req, err, ok) {
  /* Build 2026.12.02.44 (the no-key pass): this page is now
     formless honest copy — there is no member-key form here
     and no key field to type into. The /recover POST handler
     stands server-side per the hub precedent; this rendering
     simply no longer offers a key-typed road, and promises no
     reset email this house does not send. */
  let body = '<h1>Recover your account</h1><p class="lede">There is no member-key form — nobody types a key to come home.</p>';
  if (err) body += '<div class="err">' + esc(err) + '</div>';
  if (ok) body += '<div class="ok">Password reset. <a href="/signin">Sign in</a> with the new one.</div>';
  body += '<div class="card"><p style="margin-top:0">Locked out, or forgotten your password? The keeper restores access by hand:</p>' +
    '<p class="small">Write to the keeper from the email on your account through the <a href="/contact">Contact page</a> and say you are locked out of the Reel. Your Member Key stands on your account as your recovery identifier — its Key ID shows on your profile when you are signed in — and locked out of everything, the keeper verifies it is you from that key and restores you.</p>' +
    '<p class="small">This house sends no password-reset emails, so there is no reset form to fill in here and no email to wait for — the keeper\u2019s reply is the road back in.</p>' +
    '<p style="margin-bottom:0"><a class="btn" href="/signin">Back to sign in</a></p></div>';
  return layout(req, 'Recover', body);
}

/* Member profile (build 2026.11.29.8): My Reel is a real profile
   now — identity header, editable display name, a Your Numbers
   strip and a Your Taste panel, all computed from the member's OWN
   record and nothing else. A profile is visible only to its owner:
   /profile is session-gated and the house has no public member
   pages, no directory, and no cross-member visibility anywhere. */
function profilePage(req) {
  const m = member(req);
  const byId = id => S().videos[id];
  const shelfOf = ids => ids.map(byId).filter(v => v && v.status === 'live' && !isHiddenFor(m, v));
  const cont = (m.continueWatching || []).map(c => byId(c.id)).filter(v => v && v.status === 'live' && !isHiddenFor(m, v));
  const favFilms = shelfOf(m.favorites);
  const laterFilms = shelfOf(m.later);
  const since = esc((m.createdAt || '').slice(0, 10));
  const joinedAt = m.createdAt ? new Date(m.createdAt).getTime() : NaN;
  const daysMember = isNaN(joinedAt) ? 0 : Math.max(0, Math.floor((Date.now() - joinedAt) / 864e5));
  const initials = esc((String(m.name || 'M').trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('') || 'M').toUpperCase());

  /* (a) identity header */
  let body = '<h1>My Reel</h1>' +
    '<div class="card"><div class="profilehead"><div class="medallion">' + initials + '</div>' +
    '<div class="who"><div class="nm">' + esc(m.name) + '</div>' +
    '<p class="lede" style="margin:6px 0 8px">Member since ' + since + ' · membership: <b>free</b>, every feature included.</p>' +
    '<span class="pill favstar">★ Free member</span>' +
    /* keeper admin (build 2026.11.29.10): the admin standing shows
       honestly on the keeper's own header — and only there; the
       role itself is derived from his account email in code. */
    (m.role === 'admin' ? ' <span class="pill favstar">★ Keeper — Admin</span>' : '') +
    '</div></div>' +
    (m.role === 'admin' ? '<p class="small" style="margin:12px 0 0">You hold the keeper\u2019s standing on this house: your signed-in session opens <a href="/deck">the Keeper\u2019s Deck</a> directly — no key needed. The owner key still works as the recovery route.</p>' : '') +
    /* The One Membership standing (build 2026.12.01.41): shown to a
       hub-linked member on their own header — the rank the
       Gatekeeper holds for them, read live from the hub at their
       last arrival and carried on their record. */
    (m.gkRank ? '<p class="small" style="margin:12px 0 0">Gatekeeper standing: <b>' + esc(m.gkRank) + '</b> — one membership across all the houses, held at the Gatekeeper and read live from it.</p>' : '') +
    /* (b) display-name form */
    '<form method="POST" action="/profile/name" style="margin-top:18px"><label>Your display name</label>' +
    '<div class="row"><input name="name" value="' + esc(m.name) + '" maxlength="40" required style="flex:1;min-width:200px;margin:0">' +
    '<button class="btn brass" type="submit">Save name</button></div></form>' +
    /* (c) privacy line — true in fact: session-gated, owner only */
    '<p class="small" style="margin:14px 0 0">Your profile is yours alone — no other member can see it.</p></div>';

  /* (d) Your Numbers — the member's own record, counted live */
  const stat = (n, l) => '<div class="stat"><div class="n">' + n + '</div><div class="l">' + l + '</div></div>';
  body += '<h2>Your Numbers</h2><div class="stats">' +
    stat(cont.length, 'Continue watching') +
    stat(favFilms.length, 'Films favorited') +
    stat(laterFilms.length, 'Watch later') +
    stat(favTypeSlugs(m).length, 'Favorite types') +
    stat(daysMember, 'Days a member') +
    '</div><p class="small">Counted from your own shelves on this house — nothing here is tracked anywhere else.</p>';

  /* (e) Your Taste — gold ★ chips, then the remove-rows + pickers */
  body += '<h2>Your Taste</h2><p class="lede">My Favorite Types wear gold ★ everywhere in the house. New arrivals in them lead your home page, the Scout hunts them harder every day, and your recommendations are picked from them.</p>';
  if (hasFavoriteTypes(m)) {
    body += '<div class="tastechips">' +
      favTypeSlugs(m).map(slug => '<a class="chip" href="/type/' + slug + '">★ ' + esc(typeName(slug)) + '</a>').join('') +
      favCollectionSlugs(m).map(col => { const h = huntOf(col); return h ? '<a class="chip" href="/collection/' + col + '">★ The ' + esc(h.label) + ' Collection</a>' : ''; }).join('') +
      favModelSlugs(m).map(slug => { const x = modelBySlug(slug); return x ? '<a class="chip" href="/model/' + slug + '">★ ' + esc(x.name) + '</a>' : ''; }).join('') +
      favCompanySlugs(m).map(slug => { const c = companyDef(slug); return c ? '<a class="chip" href="/company/' + slug + '">★ ' + esc(c.name) + '</a>' : ''; }).join('') +
      '</div>' +
      '<div class="card" style="margin-top:0">' +
      favTypeSlugs(m).map(slug => '<div class="row" style="justify-content:space-between;border-bottom:1px solid var(--line);padding:7px 0"><a href="/type/' + slug + '">★ ' + esc(typeName(slug)) + '</a><form class="inline" method="POST" action="/follow/' + slug + '"><button class="btn small" type="submit" data-pick="/follow/' + slug + '" data-pick-remove="1">Remove</button></form></div>').join('') +
      favCollectionSlugs(m).map(col => { const h = huntOf(col); return h ? '<div class="row" style="justify-content:space-between;border-bottom:1px solid var(--line);padding:7px 0"><a href="/collection/' + col + '">★ The ' + esc(h.label) + ' Collection</a><form class="inline" method="POST" action="/favcol/' + col + '"><button class="btn small" type="submit" data-pick="/favcol/' + col + '" data-pick-remove="1">Remove</button></form></div>' : ''; }).join('') +
      favModelSlugs(m).map(slug => { const x = modelBySlug(slug); return x ? '<div class="row" style="justify-content:space-between;border-bottom:1px solid var(--line);padding:7px 0"><a href="/model/' + x.slug + '">★ ' + esc(x.name) + (x.classic && !x.collection ? ' — Classic Model' : ' — Model') + '</a><form class="inline" method="POST" action="/favmodel/' + x.slug + '"><button class="btn small" type="submit" data-pick="/favmodel/' + x.slug + '" data-pick-remove="1">Remove</button></form></div>' : ''; }).join('') +
      favCompanySlugs(m).map(slug => { const c = companyDef(slug); return c ? '<div class="row" style="justify-content:space-between;border-bottom:1px solid var(--line);padding:7px 0"><a href="/company/' + c.slug + '">★ ' + esc(c.name) + ' — Company</a><form class="inline" method="POST" action="/favcompany/' + c.slug + '"><button class="btn small" type="submit" data-pick="/favcompany/' + c.slug + '" data-pick-remove="1">Remove</button></form></div>' : ''; }).join('') +
      '</div>';
  } else {
    body += '<p class="lede">No favorite types yet — pick from the shelves and collections below.</p>';
  }
  /* Select all / Clear all (build 2026.11.29.16): one pair of
     controls at the head of each picker group. They are forms —
     the no-JS fallback — and carry data-bulk so BULK_JS can run
     them in place; the endpoints apply the house's own roster
     server-side (see the bulk routes below). */
  const bulkRow = (group, allUrl, noneUrl) => '<div class="row" style="margin:0 0 10px">' +
    '<form class="inline" method="POST" action="' + allUrl + '"><button class="btn small brass" type="submit" data-bulk="' + group + '" data-bulk-url="' + allUrl + '">Select all</button></form>' +
    '<form class="inline" method="POST" action="' + noneUrl + '"><button class="btn small" type="submit" data-bulk="' + group + '" data-bulk-url="' + noneUrl + '">Clear all</button></form></div>';
  body += '<h3>Shelves &amp; sub-shelves</h3>' + bulkRow('shelves', '/follow-all', '/follow-none') + '<div class="row">' +
    S().roster.filter(r => r.status === 'active').map(r => '<form class="inline" method="POST" action="/follow/' + r.slug + '"><button class="btn small' + (m.follows.includes(r.slug) ? ' faved' : '') + '" type="submit" data-pick="/follow/' + r.slug + '">' + (m.follows.includes(r.slug) ? '★ ' : '') + esc(r.name) + '</button></form>').join('') + '</div>';
  const hunts = (S().performerHunts || []).filter(h => h.status === 'active');
  if (hunts.length) {
    body += '<h3>Performer collections</h3>' + bulkRow('collections', '/favcol-all', '/favcol-none') + '<div class="row">' +
      hunts.map(h => '<form class="inline" method="POST" action="/favcol/' + h.collection + '"><button class="btn small' + (isFavCollection(m, h.collection) ? ' faved' : '') + '" type="submit" data-pick="/favcol/' + h.collection + '">' + (isFavCollection(m, h.collection) ? '★ ' : '') + 'The ' + esc(h.label) + ' Collection</button></form>').join('') + '</div>';
  }
  const pickerRow = list => '<div class="row">' + list.map(x => '<form class="inline" method="POST" action="/favmodel/' + x.slug + '"><button class="btn small' + (isFavModel(m, x.slug) ? ' faved' : '') + '" type="submit" data-pick="/favmodel/' + x.slug + '">' + (isFavModel(m, x.slug) ? '★ ' : '') + esc(x.name) + '</button></form>').join('') + '</div>';
  const rosterMods = allModels().filter(x => x.collection);
  if (rosterMods.length) body += '<h3>Models</h3>' + bulkRow('models', '/favmodel-all', '/favmodel-none') + pickerRow(rosterMods);
  const classicMods = allModels().filter(x => x.classic && !x.collection);
  if (classicMods.length) body += '<h3>Classic models</h3>' + pickerRow(classicMods);
  /* favorite companies (build 2026.11.30.35): the fourth picker
     group — every company standing in the house, the server's
     own roster (allCompanies, the same list the bulk route
     sets), toggled in place like the other three groups. */
  const companies35 = allCompanies();
  if (companies35.length) {
    body += '<h3>Companies</h3>' + bulkRow('companies', '/favcompany-all', '/favcompany-none') + '<div class="row">' +
      companies35.map(c => '<form class="inline" method="POST" action="/favcompany/' + c.slug + '"><button class="btn small' + (isFavCompany(m, c.slug) ? ' faved' : '') + '" type="submit" data-pick="/favcompany/' + c.slug + '">' + (isFavCompany(m, c.slug) ? '★ ' : '') + esc(c.name) + '</button></form>').join('') + '</div>';
  }

  /* (e2) What the Reel has learned (build 2026.11.30.30) — the
     viewer's own taste, shown back to them plainly: the kinds
     their keeps have taught the Reel they like, the kinds their
     dismissals have taught it to show less of, the films they
     have hidden (each with its way back), and the reset. The
     kinds are their own facet scores, named in plain words —
     nothing here is a guess about anyone else, and nothing here
     touches anyone else's view. */
  const affEntries = Object.entries(m.affinity || {});
  const likedFacets = affEntries.filter(([, s]) => s > 0).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const lessFacets = affEntries.filter(([, s]) => s < 0).sort((a, b) => a[1] - b[1]).slice(0, 6);
  const hiddenFilms = (m.hidden || []).map(byId).filter(v => v && v.status === 'live');
  body += '<h2 id="taste">What the Reel has learned</h2>' +
    '<p class="lede">The Reel learns from what you keep and what you dismiss — your favorites, your follows and the films you are partway through teach it what you like; the films you mark “Not for me” teach it what to show you less of. It only ever applies to your own view: no one else’s shelves change, and the catalog itself is untouched.</p>';
  if (likedFacets.length) body += '<p class="small" style="margin-bottom:6px">Kinds you like most, from your own keeps:</p><div class="tastechips">' + likedFacets.map(([f]) => '<span class="chip">★ ' + esc(facetName(f)) + '</span>').join('') + '</div>';
  if (lessFacets.length) body += '<p class="small" style="margin:10px 0 6px">Kinds you have taught it to show less of:</p><div class="tastechips">' + lessFacets.map(([f]) => '<span class="chip">' + esc(facetName(f)) + '</span>').join('') + '</div>';
  if (!likedFacets.length && !lessFacets.length) body += '<p class="lede">Nothing learned yet — favorite a few films, or mark one “Not for me”, and this page will show you what the Reel made of it.</p>';
  body += '<h3>Hidden films</h3>' +
    (hiddenFilms.length
      ? '<p class="small">You have hidden ' + hiddenFilms.length + ' film' + (hiddenFilms.length === 1 ? '' : 's') + '. A hidden film never shows on your shelves, in your search, or in your recommendations — un-hide one and that film\u2019s own lesson is forgotten.</p>' +
        '<div class="card" style="margin-top:0">' + hiddenFilms.map(v => '<div class="row" style="justify-content:space-between;border-bottom:1px solid var(--line);padding:7px 0"><a href="/watch/' + v.id + '">' + esc(v.title) + '</a><form class="inline" method="POST" action="/unhide/' + v.id + '"><button class="btn small" type="submit" data-unhide="' + v.id + '">Un-hide</button></form></div>').join('') + '</div>'
      : '<p class="lede">You have not hidden any films. The “Not for me” button on any film hides it from your view and teaches the Reel to show you less like it.</p>');
  /* reset — the house's plain two-step: a link asks, a form confirms */
  if (new URL(req.url, 'http://x').searchParams.get('taste') === 'reset') {
    body += '<div class="card"><h3 style="margin-top:0">Reset my taste?</h3><p class="lede" style="margin:0 0 10px">This clears every film you have hidden and everything the Reel has learned from your keeps and dismissals. Your favorites, follows and watch-later lists stay exactly as they are — only the hidden list and the learned scores go.</p>' +
      '<form class="inline" method="POST" action="/taste/reset"><button class="btn brass" type="submit">Yes — reset my taste</button></form> <a class="btn" href="/profile#taste">Cancel</a></div>';
  } else {
    body += '<p style="margin-top:14px"><a class="btn small" href="/profile?taste=reset#taste">Reset my taste</a></p>';
  }

  /* (f) New in Your Favorites, standing on the profile itself */
  if (hasFavoriteTypes(m)) body += newInFavoritesRail(m, visibleLive(m));

  /* (g) unchanged: key card and the three shelves. Build
     2026.11.29.14: the recommendations rail no longer stands on
     the profile either — recommendations live only in the member
     sidebar now (see memberSidebar). */
  body += '<div class="card"><h3 style="margin-top:0">Your member key (recovery)</h3><p>Keep this somewhere safe — it is the only way back in if you lose your password.</p><p class="kv">' + esc(m.memberKey) + '</p></div>';
  /* Sign-out copy (build 2026.12.01.42, design §2): the two
     sign-outs named plainly — this house's button ends the Reel
     only; signing a DEVICE out lives on the Gatekeeper profile,
     where every signed-in device is listed by name. */
  body += '<div class="card"><h3 style="margin-top:0">Sign out</h3><p>Signing out here ends the Reel on this device only — your other houses stay as they are. To sign a device out of every house at once, open your profile at the Gatekeeper, where every signed-in device is listed by name.</p><p style="margin-bottom:0"><a class="btn" href="/signout">Sign out of the Reel</a></p></div>';
  const section = (t, vids, empty) => '<h2>' + t + '</h2>' + (vids.length ? '<div class="grid">' + vids.map(v => tile(v, m)).join('') + '</div>' : '<p class="lede">' + empty + '</p>');
  body += section('Continue watching', cont, 'Films you open will wait for you here.');
  body += section('Favorites', favFilms, 'Tap the heart on any film and it lands here.');
  body += section('Watch Later', laterFilms, 'Nothing saved for later yet.');
  return layout(req, 'My Reel', body + MEMBER_JS + PICK_JS + BULK_JS);
}

/* ---------- deck ---------- */
function deckPage(req, msg) {
  const st = S();
  if (!isOwner(req)) {
    return layout(req, 'Keeper\u2019s Deck', '<h1>The Keeper\u2019s Deck</h1><div class="card"><form method="POST" action="/deck/unlock"><label>Owner key</label><input name="key" type="password" required><button class="btn brass" type="submit" style="width:100%">Unlock the deck</button></form></div>', {});
  }
  const deck = S().videoOrder.map(id => S().videos[id]).filter(v => v && v.status === 'deck');
  const live = liveVideos();
  const last = st.scout.lastRun;
  const bands = { elite: [], good: [], borderline: [] };
  for (const v of deck) bands[v.band] = bands[v.band] || [], bands[v.band].push(v);
  let body = '<h1>The Keeper\u2019s Deck</h1>';
  if (msg) body += '<div class="ok">' + esc(msg) + '</div>';
  body += '<div class="card"><h3 style="margin-top:0">The house, plainly</h3>' +
    '<p><b>' + live.length + '</b> films live on the shelves · <b>' + deck.length + '</b> verified finds waiting in this deck · <b>' + live.filter(isNewToday).length + '</b> marked new today · <b>' + Object.keys(st.members).length + '</b> members · membership is <b>free</b> — no paid tier, no prices, by the keeper\u2019s order.</p>' +
    '<p class="small">PERSISTENCE TRUTH: this house runs on the free Render plan with no permanent disk. State is written to the service disk on every change and survives restarts, but a REDEPLOY reseeds the house from its pinned seed: roster, settings, and the pinned verified catalog (below) return exactly; approvals made after the last pin return only when the seed is re-pinned. After an approval session, download the current catalog and hand it to Molly to pin: <a href="/deck/seed.json">download pinned-seed candidate (JSON)</a>. ' +
    (vault.enabled()
      ? 'MEMBER ACCOUNTS are kept automatically by the member vault: the whole roll — names, member keys, favorite films, favorite types, collections and classic models, watch-later and continue-watching — is backed up to a PRIVATE vault only this house can reach and restored after every update or redeploy. No manual pin step, and member data never enters the public code repository. The owner-only download stays as a manual extra: <a href="/deck/members.json">download members (JSON)</a> — keep it private.'
      : 'MEMBER ACCOUNTS: the member vault is NOT configured on this deployment (REEL_STATE_REPO / REEL_STATE_TOKEN unset), so member accounts do NOT survive a redeploy right now. The owner-only download is the manual backup: <a href="/deck/members.json">download members (JSON)</a> — keep it private; member data must never be committed to the public code repository.') +
    '</p>' +
    '<form class="inline" method="POST" action="/deck/scout/run"><button class="btn primary" type="submit">Run a Scout round now</button></form> ' +
    '<span class="small">Daily cap ' + st.settings.dailyScanCap + ' scans · used today: ' + st.scout.dayScanned + (st.scout.running ? ' · A ROUND IS RUNNING' : '') + '</span></div>';

  body += '<div class="card"><h3 style="margin-top:0">Scout scorecard</h3>';
  if (last) {
    body += '<p>Last round: ' + esc(last.startedAt) + ' → ' + esc(last.finishedAt || 'running') + '<br>Hunted <b>' + last.hunted + '</b> · deep-scanned <b>' + last.scanned + '</b> · survivors brought to you <b>' + last.survivors + '</b></p>' +
      '<table><tr><th>Gate</th><th>Kills</th></tr>' + Object.entries(last.kills || {}).map(([g, n]) => '<tr><td>' + esc(g) + '</td><td>' + n + '</td></tr>').join('') + '</table>';
  } else body += '<p>No round has run on this boot yet.</p>';
  const demand = scout.favoriteDemand(st);
  if (!demand.members) {
    body += '<p class="small">Member favorites: <b>none yet</b> — the Scout splits every round evenly across all shelves (equal fair share), exactly as it always has. When members favorite types or collections, those earn a bigger share of the daily ' + st.settings.dailyScanCap + ' scans, and the finds they bring in are marked <b>★ members\u2019 favorite</b> in the bands below.</p>';
  } else {
    const topTypes = Object.entries(demand.type).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([s, n]) => esc(typeName(s)) + ' ★×' + n).join(' · ');
    const topCols = Object.entries(demand.collection).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([c, n]) => { const h = huntOf(c); return esc(h ? h.label : c) + ' Collection ★×' + n; }).join(' · ');
    body += '<p class="small">Member favorites are <b>steering the Scout</b>: <b>' + demand.members + '</b> member' + (demand.members === 1 ? '' : 's') + ' hold favorites. Aggregate demand — ' + [topTypes, topCols].filter(Boolean).join(' · ') + '. Favorited types get a larger share of the daily scan cap, and finds they bring in are marked <b>★ members\u2019 favorite</b> below. Totals only — whose favorites they are is never shown.</p>';
  }
  body += '<h3>Latest scan log</h3><table><tr><th>Result</th><th>Title</th><th>Detail</th></tr>' +
    st.scanLog.slice(-15).reverse().map(e => '<tr><td>' + esc(e.result) + '</td><td>' + esc((e.title || '').slice(0, 60)) + '</td><td>' + esc(e.result === 'kill' ? (e.gate + ': ' + e.reason) : ('score ' + e.score + ' · ' + e.band)) + '</td></tr>').join('') + '</table></div>';

  body += '<div class="card"><h3 style="margin-top:0">Type Roster — what the Scout hunts</h3>' +
    '<table><tr><th>Type</th><th>Status</th><th>Live</th><th>In deck</th><th></th></tr>' +
    st.roster.map(r => {
      const deckN = deck.filter(v => v.types.includes(r.slug)).length;
      return '<tr><td>' + (r.parent ? '↳ ' : '') + esc(r.name) + (r.parent ? ' <span class="small">under ' + esc(typeName(r.parent)) + '</span>' : '') + '</td><td>' + esc(r.status) + '</td><td>' + live.filter(v => v.types.includes(r.slug)).length + '</td><td>' + deckN + '</td>' +
      '<td>' + (deckN ? '<form class="inline" method="POST" action="/deck/approve"><input type="hidden" name="scope" value="type"><input type="hidden" name="value" value="' + r.slug + '"><button class="btn small brass" type="submit">Approve all ' + deckN + ' in deck</button></form> ' : '') +
      '<form class="inline" method="POST" action="/deck/roster/' + r.slug + '/' + (r.status === 'active' ? 'pause' : 'activate') + '"><button class="btn small" type="submit">' + (r.status === 'active' ? 'Pause' : 'Activate') + '</button></form> ' +
      (r.status !== 'retired' ? '<form class="inline" method="POST" action="/deck/roster/' + r.slug + '/retire"><button class="btn small danger" type="submit">Retire</button></form>' : '') + '</td></tr>';
    }).join('') + '</table>' +
    '<form method="POST" action="/deck/roster/add" style="margin-top:14px"><label>New type to hunt</label><input name="name" required placeholder="e.g. Vintage">' +
    '<label>Under (subdirectories)</label><select name="parentSlug"><option value="">Top-level shelf</option>' + st.roster.filter(r => !r.parent && r.status !== 'retired').map(r => '<option value="' + r.slug + '">' + esc(r.name) + '</option>').join('') + '</select>' +
    '<button class="btn brass" type="submit">Add to the roster</button></form>' +
    '<p class="small">A brand-new type hunts by its name as a search until Molly wires it a tuned brief. Sub-shelves hunt and approve independently of their parent.</p></div>';

  body += '<div class="card"><h3 style="margin-top:0">Performer Hunts — standing collections</h3>' +
    '<p class="small">A hunt pairs a performer with a shelf and bulk-hunts that pairing every round. The Truth gate requires her surname in a video\u2019s title/tags before it can join her collection — nothing is attributed to her on a guess.</p>' +
    '<table><tr><th>Performer</th><th>Shelf</th><th>Collection</th><th>Live</th><th>In deck</th><th>Status</th><th></th></tr>' +
    (st.performerHunts || []).map(h => '<tr><td>' + esc(h.name) + '</td><td>' + esc(typeName(h.typeSlug)) + '</td><td>' + esc(h.label) + '</td>' +
      '<td>' + live.filter(v => v.collection === h.collection).length + '</td><td>' + deck.filter(v => v.collection === h.collection).length + '</td><td>' + esc(h.status) + '</td>' +
      '<td><form class="inline" method="POST" action="/deck/hunts/' + h.id + '/' + (h.status === 'active' ? 'pause' : 'activate') + '"><button class="btn small" type="submit">' + (h.status === 'active' ? 'Pause' : 'Activate') + '</button></form></td></tr>').join('') + '</table>' +
    '<form method="POST" action="/deck/hunts/add" style="margin-top:14px"><label>New performer hunt</label><input name="name" required placeholder="Performer name">' +
    '<label>Shelf</label><select name="typeSlug">' + st.roster.filter(r => r.status !== 'retired').map(r => '<option value="' + r.slug + '">' + esc(r.name) + '</option>').join('') + '</select>' +
    '<button class="btn brass" type="submit">Add the hunt</button></form></div>';

  const bandSection = (key, label) => {
    const vids = bands[key] || [];
    if (!vids.length) return '';
    return '<div class="card"><h3 style="margin-top:0">' + label + ' (' + vids.length + ')</h3>' +
      '<div class="row"><form class="inline" method="POST" action="/deck/approve"><input type="hidden" name="scope" value="band"><input type="hidden" name="value" value="' + key + '"><button class="btn brass small" type="submit">Approve all ' + label.toLowerCase() + '</button></form>' +
      '<form class="inline" method="POST" action="/deck/reject-band"><input type="hidden" name="value" value="' + key + '"><button class="btn small danger" type="submit">Reject all</button></form></div>' +
      '<table><tr><th></th><th>Title</th><th>Type</th><th>Score</th><th>Specs</th><th></th></tr>' +
      vids.slice(0, 60).map(v => '<tr><td><img src="' + esc(posterSrc(v)) + '" style="width:96px;aspect-ratio:16/9;object-fit:cover;border-radius:6px"></td>' +
        '<td>' + esc(v.title) + (v.favDriven ? ' <span class="pill favstar">★ members\u2019 favorite</span>' : '') + '<br><span class="small">' + esc(v.source) + ' · <a href="' + esc(v.watchUrl) + '" target="_blank" rel="noopener">source page</a></span></td>' +
        '<td>' + v.types.map(typeName).map(esc).join(', ') + '</td><td>' + v.score + '</td>' +
        '<td>' + fmtDur(v.durationSec) + (v.maxRes ? ' · ' + v.maxRes + 'p' : ' · res unverified') + '<br>' + fmtViews(v.views) + ' views</td>' +
        '<td><form class="inline" method="POST" action="/deck/approve/' + v.id + '"><button class="btn small brass" type="submit">Approve</button></form> ' +
        '<form class="inline" method="POST" action="/deck/reject/' + v.id + '"><button class="btn small danger" type="submit">Reject</button></form></td></tr>').join('') + '</table>' +
      (vids.length > 60 ? '<p class="small">Showing the first 60 — approve or reject to see more.</p>' : '') + '</div>';
  };
  body += bandSection('elite', 'Elite');
  body += bandSection('good', 'Good');
  body += bandSection('borderline', 'Borderline');

  if (live.length) {
    body += '<div class="card"><h3 style="margin-top:0">On the shelves (' + live.length + ')</h3><table><tr><th>Title</th><th>Type</th><th></th></tr>' +
      live.slice(0, 40).map(v => '<tr><td>' + esc(v.title) + '</td><td>' + v.types.map(typeName).map(esc).join(', ') + '</td><td><form class="inline" method="POST" action="/deck/unpublish/' + v.id + '"><button class="btn small" type="submit">Pull back to deck</button></form></td></tr>').join('') + '</table></div>';
  }
  body += '<p><a href="/deck/logout">Lock the deck</a></p>';
  return layout(req, 'Keeper\u2019s Deck', body, {});
}


/* ================= MY MEMBERSHIP (build .58) =================
   Steven's order (2026-12-20): every house carries a My Membership
   button in the same place, opening a panel that answers three
   things in plain words — your standing in THIS house, what
   membership here is, and how to join. The standing is read from
   the house's own roll at the moment the panel is served (the
   member record and the Gatekeeper rank it carries); the Reel is
   free and unmetered and says so. A visitor with no session is
   told plainly they are not a member here yet. Nothing here is
   cached or guessed. The age gate stands in front of this page
   like every page of the house (Steven's decision 2). */
const MM_SNIPPET_A = `<style>
.mm-overlay{position:fixed;inset:0;background:rgba(0,0,0,.66);z-index:99990;display:flex;align-items:flex-start;justify-content:center;padding:22px 12px;overflow:auto}
.mm-overlay[hidden]{display:none}
.mm-card{background:#171310;color:#f3ead8;max-width:560px;width:100%;border:1px solid #8a6d1d;border-radius:12px;padding:20px 22px;box-shadow:0 18px 60px rgba(0,0,0,.55);position:relative;text-align:left}
.mm-x{position:absolute;top:8px;right:12px;background:none;border:0;color:#cbbd97;font-size:20px;cursor:pointer}
.mm-panel h2{margin:0 24px 10px 0;font-size:22px;color:#f3ead8}
.mm-sec{border-top:1px solid #3a3227;padding:10px 0 2px}
.mm-sec h3{margin:0 0 6px;font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:#d8b25c}
.mm-sec p{margin:0 0 10px;line-height:1.55;color:#f3ead8}
.mm-sec a{color:#ffd98a}
.mm-foot{border-top:1px solid #3a3227;padding-top:10px;font-size:13px;color:#cbbd97;line-height:1.5}
.mm-foot a{color:#ffd98a}
</style>
<div id="mmOverlay" class="mm-overlay" hidden><div class="mm-card" role="dialog" aria-modal="true" aria-label="My Membership"><button class="mm-x" type="button" aria-label="Close">&times;</button><div id="mmBody" data-mm-state="filled">`;
const MM_SNIPPET_B = `</div></div></div>
<script>(function(){try{var ov=document.getElementById('mmOverlay');if(!ov)return;var body=document.getElementById('mmBody');var FB='<p><b>The house could not read the roll just now.</b></p><p>Nothing about your membership has changed — the read simply did not come back. <a href=/my-membership>Open the full My Membership page</a>, or close this panel and try again in a moment.</p>';function close(){ov.hidden=true}ov.addEventListener('click',function(e){if(e.target===ov)close()});var x=ov.querySelector('.mm-x');if(x)x.addEventListener('click',close);document.addEventListener('keydown',function(e){if(e.key==='Escape')close()});var t=null;function rescue(){if(!ov.hidden&&body.getAttribute('data-mm-state')==='loading'){body.innerHTML=FB;body.setAttribute('data-mm-state','fallback')}}function arm(){if(t)clearTimeout(t);t=setTimeout(rescue,8000)}if(window.MutationObserver){new MutationObserver(function(){if(!ov.hidden)arm()}).observe(ov,{attributes:true,attributeFilter:['hidden']})}if(!ov.hidden)arm()}catch(e){}})();</script>
<script>(function(){try{var ov=document.getElementById('mmOverlay');if(!ov)return;var body=document.getElementById('mmBody');var FB='<p><b>The house could not read the roll just now.</b></p><p>Nothing about your membership has changed — the read simply did not come back. <a href=/my-membership>Open the full My Membership page</a>, or close this panel and try again in a moment.</p>';function open(e){if(e)e.preventDefault();if(body.getAttribute('data-mm-state')==='filled'){ov.hidden=false;return}body.setAttribute('data-mm-state','loading');body.innerHTML='<p>One moment — the house is checking the roll…</p>';ov.hidden=false;var done=false;function fin(h){if(done)return;done=true;body.innerHTML=h;body.setAttribute('data-mm-state','filled')}function fail(){if(done)return;done=true;body.innerHTML=FB;body.setAttribute('data-mm-state','fallback')}var ctl=('AbortController' in window)?new AbortController():null;var to=setTimeout(function(){try{if(ctl)ctl.abort()}catch(e){}fail()},8000);fetch('/my-membership?frag=1',{signal:ctl?ctl.signal:undefined}).then(function(r){if(!r.ok)throw new Error('read');return r.text()}).then(function(h){clearTimeout(to);fin(h)}).catch(function(){clearTimeout(to);fail()})}var bs=document.querySelectorAll('[data-mm]');for(var i=0;i<bs.length;i++)bs[i].addEventListener('click',open)}catch(e){}})();</script>`;
const MM_SNIPPET_FETCH = `<style>
.mm-overlay{position:fixed;inset:0;background:rgba(0,0,0,.66);z-index:99990;display:flex;align-items:flex-start;justify-content:center;padding:22px 12px;overflow:auto}
.mm-overlay[hidden]{display:none}
.mm-card{background:#171310;color:#f3ead8;max-width:560px;width:100%;border:1px solid #8a6d1d;border-radius:12px;padding:20px 22px;box-shadow:0 18px 60px rgba(0,0,0,.55);position:relative;text-align:left}
.mm-x{position:absolute;top:8px;right:12px;background:none;border:0;color:#cbbd97;font-size:20px;cursor:pointer}
.mm-panel h2{margin:0 24px 10px 0;font-size:22px;color:#f3ead8}
.mm-sec{border-top:1px solid #3a3227;padding:10px 0 2px}
.mm-sec h3{margin:0 0 6px;font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:#d8b25c}
.mm-sec p{margin:0 0 10px;line-height:1.55;color:#f3ead8}
.mm-sec a{color:#ffd98a}
.mm-foot{border-top:1px solid #3a3227;padding-top:10px;font-size:13px;color:#cbbd97;line-height:1.5}
.mm-foot a{color:#ffd98a}
</style>
<div id="mmOverlay" class="mm-overlay" hidden><div class="mm-card" role="dialog" aria-modal="true" aria-label="My Membership"><button class="mm-x" type="button" aria-label="Close">&times;</button><div id="mmBody" data-mm-state="loading"><p>One moment — the house is checking the roll…</p></div></div></div>
<script>(function(){try{var ov=document.getElementById('mmOverlay');if(!ov)return;var body=document.getElementById('mmBody');var FB='<p><b>The house could not read the roll just now.</b></p><p>Nothing about your membership has changed — the read simply did not come back. <a href=/my-membership>Open the full My Membership page</a>, or close this panel and try again in a moment.</p>';function close(){ov.hidden=true}ov.addEventListener('click',function(e){if(e.target===ov)close()});var x=ov.querySelector('.mm-x');if(x)x.addEventListener('click',close);document.addEventListener('keydown',function(e){if(e.key==='Escape')close()});var t=null;function rescue(){if(!ov.hidden&&body.getAttribute('data-mm-state')==='loading'){body.innerHTML=FB;body.setAttribute('data-mm-state','fallback')}}function arm(){if(t)clearTimeout(t);t=setTimeout(rescue,8000)}if(window.MutationObserver){new MutationObserver(function(){if(!ov.hidden)arm()}).observe(ov,{attributes:true,attributeFilter:['hidden']})}if(!ov.hidden)arm()}catch(e){}})();</script>
<script>(function(){try{var ov=document.getElementById('mmOverlay');if(!ov)return;var body=document.getElementById('mmBody');var FB='<p><b>The house could not read the roll just now.</b></p><p>Nothing about your membership has changed — the read simply did not come back. <a href=/my-membership>Open the full My Membership page</a>, or close this panel and try again in a moment.</p>';function open(e){if(e)e.preventDefault();if(body.getAttribute('data-mm-state')==='filled'){ov.hidden=false;return}body.setAttribute('data-mm-state','loading');body.innerHTML='<p>One moment — the house is checking the roll…</p>';ov.hidden=false;var done=false;function fin(h){if(done)return;done=true;body.innerHTML=h;body.setAttribute('data-mm-state','filled')}function fail(){if(done)return;done=true;body.innerHTML=FB;body.setAttribute('data-mm-state','fallback')}var ctl=('AbortController' in window)?new AbortController():null;var to=setTimeout(function(){try{if(ctl)ctl.abort()}catch(e){}fail()},8000);fetch('/my-membership?frag=1',{signal:ctl?ctl.signal:undefined}).then(function(r){if(!r.ok)throw new Error('read');return r.text()}).then(function(h){clearTimeout(to);fin(h)}).catch(function(){clearTimeout(to);fail()})}var bs=document.querySelectorAll('[data-mm]');for(var i=0;i<bs.length;i++)bs[i].addEventListener('click',open)}catch(e){}})();</script>`;
function mmSnippet(req, opts) { if (opts && opts.bare) return MM_SNIPPET_FETCH; return MM_SNIPPET_A + mmPanelHtml(member(req)) + MM_SNIPPET_B; }

function mmPanelHtml(m) {
  let standing;
  if (m && m.role === 'admin') standing = 'Your standing: <b>ADMIN</b> — you hold the keeper\u2019s standing on this house; your signed-in session opens the Keeper\u2019s Deck. The Reel itself is free and unmetered for every member.';
  else if (m && m.gkRank) standing = 'Your standing: <b>MEMBER</b> of The Velvet Reel — and your one Gatekeeper membership carries the rank <b>' + esc(m.gkRank) + '</b>, read from your record here. The Reel itself is free and unmetered: your rank changes nothing here, and this house charges nothing.';
  else if (m) standing = 'Your standing: <b>MEMBER</b> of The Velvet Reel — a free member of this house' + (m.createdAt ? ' since ' + esc(String(m.createdAt).slice(0, 10)) : '') + '. The Reel is free and unmetered.';
  else standing = 'You are <b>not a member of The Velvet Reel</b> yet — no account here carries your name. The shelves are open to every age-confirmed visitor, member or not.';
  const what = 'Membership here is <b>FREE</b> — there is no paid tier in this house, no meter and no charge, ever. A member\u2019s Reel holds their keeps and favourites, their collections and follows, their continue-watching, and the taste the Reel learns from what they keep. Browsing the shelves costs nothing whether you join or not — joining is the free road, and it is the only road this house has.';
  const join = m
    ? 'You are already in — this panel is your standing, read from the roll just now. Your master membership lives at the Gatekeeper: <a href="https://gatekeeper.hallsenterprise.com/__gk/me">My Gatekeeper</a> shows everything you belong to, in every house.'
    : 'Join on this house\u2019s own door: <a href="/join">Join free</a> — a name and an email, and the house makes your member key. Already a member? <a href="/signin">Sign in</a>. New to everything? One free account at the Gatekeeper opens every house: <a href="https://gatekeeper.hallsenterprise.com/#opengate">join free at the Gatekeeper</a>.';
  return '<div class="mm-panel"><h2>My Membership — The Velvet Reel</h2>'
    + '<div class="mm-sec"><h3>Your standing here</h3><p>' + standing + '</p></div>'
    + '<div class="mm-sec"><h3>What membership here is</h3><p>' + what + '</p></div>'
    + '<div class="mm-sec"><h3>How to join</h3><p>' + join + '</p></div>'
    + '<p class="mm-foot">One account opens every house — free to join, and every house shows its price on its own door. This panel was read from the house roll at the moment you opened it.</p></div>';
}

/* ---------- server ---------- */
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const path = url.pathname;
  const send = (code, html, headers) => {
    res.writeHead(code, Object.assign({ 'Content-Type': 'text/html; charset=utf-8' }, headers || {}));
    res.end(html);
  };
  const redirect = (to, headers) => { res.writeHead(302, Object.assign({ Location: to }, headers || {})); res.end(); };
  const json = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
  try {
    if (path === '/api/version') return json(200, { house: 'the-velvet-reel', build: seed.BUILD, ok: true });

    /* The standing door (build 2026.12.01.42, design §4):
       server-to-server — the house secret is the credential, so
       this road stands BEFORE the age gate, which governs
       browsers, not the hub. A wrong or absent secret gets 401
       and nothing else. */
    if (path === '/__gk/standing' && req.method === 'GET') {
      const ans = gkStandingAnswer(req, url);
      if (!ans) return json(401, { ok: false, error: 'house secret required' });
      return json(200, ans);
    }

    /* Site icons (2026-12-16): served BEFORE the age gate -- a browser
       asks for the favicon while it is still looking at the gate page.
       Files live in icons/ beside this server; long cache like the
       house's other static assets. */
    const ICON_FILES = { '/favicon.svg': ['favicon.svg', 'image/svg+xml'], '/favicon.ico': ['favicon.ico', 'image/x-icon'], '/favicon.png': ['favicon.png', 'image/png'], '/apple-touch-icon.png': ['apple-touch-icon.png', 'image/png'], '/icon-192.png': ['icon-192.png', 'image/png'], '/icon-512.png': ['icon-512.png', 'image/png'] };
    if (req.method === 'GET' && ICON_FILES[path]) {
      try {
        const ibuf = fs.readFileSync(__dirname + '/icons/' + ICON_FILES[path][0]);
        res.writeHead(200, { 'Content-Type': ICON_FILES[path][1], 'Content-Length': ibuf.length, 'Cache-Control': 'public, max-age=604800' });
        return res.end(ibuf);
      } catch (e) { /* fall through to the normal handlers */ }
    }

    // age gate
    const cookies = parseCookies(req);
    if (path === '/age/enter' && req.method === 'POST') {
      return redirect('/', { 'Set-Cookie': 'vr_age=1; Path=/; Max-Age=2592000; SameSite=Lax' });
    }
    if (!cookies.vr_age && path !== '/age/enter') {
      return send(200, layout(req, 'Adults only', gatePage(), { bare: true }));
    }

    // Poster proxy (2026.12.08): stands behind the age gate above,
    // before the member bridge — a poster is not a member-aware page.
    const pm = path.match(/^\/poster\/([a-z0-9]+)$/);
    if (pm && req.method === 'GET') {
      return servePoster(req, res, pm[1]);
    }

    // The Gatekeeper gate door (build 2026.12.01.41): a hub member's
    // signed pass lands them signed in — see the bridge above. The
    // age gate above still stands first, for members as for guests.
    await gkLanding(req, res);

    /* The device-cookie pass (build 2026.12.01.42): every step
       below stands BEHIND the age gate (Steven's decision 2) —
       nothing here can run for a visitor who has not confirmed
       18+, and a mint pass in an unconfirmed request's hand is
       never even read. Order: read the arm state, consume a
       returning bounce's pass or marker, re-check a hub-born
       session's device, then — only for an age-confirmed guest
       on a member-aware page — offer the one bounce. */
    await gkRefreshArm();
    if (gkMintGuestStep(req, res, url)) return;
    await gkDeviceRecheck(req, res);
    if (gkBounceStep(req, res, url, cookies)) return;

    if (path === '/' && req.method === 'GET') return send(200, homePage(req));
    let m;
    if ((m = path.match(/^\/type\/([a-z0-9-]+)$/)) && req.method === 'GET') {
      const p = typePage(req, m[1]);
      return p ? send(200, p) : send(404, layout(req, 'Not found', '<h1>No such shelf</h1>'));
    }
    if (path === '/collections' && req.method === 'GET') return send(200, collectionsPage(req));
    if ((m = path.match(/^\/collection\/([a-z0-9-]+)$/)) && req.method === 'GET') {
      const p = collectionPage(req, m[1]);
      return p ? send(200, p) : send(404, layout(req, 'Not found', '<h1>No such collection</h1>'));
    }
    if (path === '/companies' && req.method === 'GET') return send(200, companiesPage(req));
    if ((m = path.match(/^\/company\/([a-z0-9-]+)$/)) && req.method === 'GET') {
      const p = companyPage(req, m[1]);
      return p ? send(200, p) : send(404, layout(req, 'Not found', '<h1>No such company</h1>'));
    }
    if ((m = path.match(/^\/watch\/([a-z0-9]+)$/)) && req.method === 'GET') {
      const p = watchPage(req, m[1]);
      return p ? send(200, p) : send(404, layout(req, 'Not found', '<h1>That film is not on the shelves</h1><p class="lede">It may still be in the keeper\u2019s deck, or it was pulled.</p>'));
    }
    if (path === '/search' && req.method === 'GET') return send(200, searchPage(req, url.searchParams.get('q') || ''));
    if (path === '/links' && req.method === 'GET') return send(200, linksPage(req));
    if (path === '/contact' && req.method === 'GET') return send(200, contactPage(req));
    if (path === '/models' && req.method === 'GET') return send(200, modelsPage(req));
    if ((m = path.match(/^\/model\/([a-z0-9-]+)$/)) && req.method === 'GET') {
      const p = modelPage(req, m[1]);
      return p ? send(200, p) : send(404, layout(req, 'Not found', '<h1>No such model</h1><p class="lede">Profiles stand for the models the sources credit on two or more of the house\u2019s films.</p>'));
    }
    if (path === '/series' && req.method === 'GET') return send(200, seriesIndexPage(req));
    if ((m = path.match(/^\/series\/([a-z0-9-]+)$/)) && req.method === 'GET') {
      const p = seriesPage(req, m[1]);
      return p ? send(200, p) : send(404, layout(req, 'Not found', '<h1>No such series</h1>'));
    }

    // auth
    if (path === '/my-membership' && req.method === 'GET') {
      const mm = member(req);
      if (url.searchParams.get('frag')) return send(200, mmPanelHtml(mm));
      return send(200, layout(req, 'My Membership', mmPanelHtml(mm), {}));
    }
    if (path === '/join' && req.method === 'GET') return send(200, authPage(req, 'join'));
    if (path === '/signin' && req.method === 'GET') return send(200, authPage(req, 'signin'));
    if (path === '/join' && req.method === 'POST') {
      const b = await readBody(req);
      const email = String(b.email || '').toLowerCase().trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return send(200, authPage(req, 'join', 'That email does not look right.'));
      if (String(b.password || '').length < 8) return send(200, authPage(req, 'join', 'Password needs at least 8 characters.'));
      if (S().memberByEmail[email]) return send(200, authPage(req, 'join', 'That email already has a membership — sign in instead.'));
      const mem = {
        id: 'm' + store.id(5), name: String(b.name || 'Member').slice(0, 60), email,
        pass: store.hashPassword(b.password), memberKey: 'vrk_' + store.id(10),
        createdAt: store.nowISO(), favorites: [], later: [], follows: [], favCollections: [], favModels: [], favCompanies: [], continueWatching: [], hidden: [], affinity: {}
      };
      /* normMember derives the keeper-admin role from the email
         itself (build 2026.11.29.10): joining with the keeper's
         exact address makes the account admin from the first
         minute; any other address gains nothing here. */
      store.normMember(mem);
      S().members[mem.id] = mem; S().memberByEmail[email] = mem.id;
      const tok = store.id(18); S().sessions[tok] = mem.id; store.saveNow();
      return redirect('/profile', { 'Set-Cookie': 'vr_session=' + tok + '; Path=/; Max-Age=2592000; HttpOnly; SameSite=Lax' });
    }
    if (path === '/signin' && req.method === 'POST') {
      const b = await readBody(req);
      const email = String(b.email || '').toLowerCase().trim();
      /* The auth relay (build 2026.12.01.42, design §2a): armed,
         the hub checks the password — this house never checks a
         hub member's password itself. A signed ok + ticket sends
         the browser once through the hub's landing, which plants
         the device cookie and returns with a mint pass. A signed
         ok:false, an unreachable hub, or a disarmed bridge all
         fall through to the Reel's own door below, unchanged —
         native sign-in keeps working (the fail-open law). */
      if (gkArmed()) {
        const relay = await gkAuthRelay('password', { email, password: String(b.password || '') });
        if (relay && relay.ok === true && relay.ticket && relay.member) {
          return redirect(gkHubLandUrl(relay.ticket));
        }
        if (relay) console.error('[gk] the hub did not land this sign-in — the Reel\u2019s own door decides');
      }
      const mem = S().members[S().memberByEmail[email] || ''];
      if (!mem || !store.checkPassword(b.password || '', mem.pass)) return send(200, authPage(req, 'signin', 'Email or password not recognised.'));
      const tok = store.id(18); S().sessions[tok] = mem.id; store.saveNow();
      return redirect('/profile', { 'Set-Cookie': 'vr_session=' + tok + '; Path=/; Max-Age=2592000; HttpOnly; SameSite=Lax' });
    }
    /* The Gatekeeper member key door (build 2026.12.01.41): the
       hub's signed verify answer lands the member on the same
       membership the gate door lands — one member, every door. */
    if (path === '/signin/gk-key' && req.method === 'POST') {
      const b = await readBody(req);
      /* The auth relay (build 2026.12.01.42, design §2b): armed,
         the key is relayed to the hub's auth door and a signed
         ok + ticket lands the member through the hub, planting
         the device cookie. A signed ok:false is the normal key
         error. An unreachable hub falls through to the Stage 2
         verify door below — the .41 door, kept whole as the
         not-armed fallback. */
      if (gkArmed()) {
        const relay = await gkAuthRelay('key', { key: String(b.key || '') });
        if (relay && relay.ok === true && relay.ticket && relay.member) {
          return redirect(gkHubLandUrl(relay.ticket));
        }
        if (relay && relay.ok === false) return send(200, authPage(req, 'signin', 'That Gatekeeper member key did not open the Reel. Check it and try again.'));
        if (relay) console.error('[gk] hub key relay answered without a landing — the verify door decides');
      }
      const hubMember = await gkVerifyKey(b.key || '');
      if (!hubMember) return send(200, authPage(req, 'signin', 'That Gatekeeper member key did not open the Reel. Check it and try again.'));
      const mem = landHubMember({
        mid: String(hubMember.id), email: String(hubMember.email), rank: String(hubMember.rank),
        mult: hubMember.paidMultiplier === undefined ? null : hubMember.paidMultiplier,
        badges: Array.isArray(hubMember.badges) ? hubMember.badges.map(String) : [],
      });
      const tok = store.id(18); S().sessions[tok] = mem.id; store.saveNow();
      return redirect('/profile', { 'Set-Cookie': 'vr_session=' + tok + '; Path=/; Max-Age=2592000; HttpOnly; SameSite=Lax' });
    }
    if (path === '/signout') {
      const t = cookies.vr_session; if (t) { delete S().sessions[t]; if (S().gkSessionMeta) delete S().gkSessionMeta[t]; } store.save();
      return redirect('/', { 'Set-Cookie': 'vr_session=; Path=/; Max-Age=0' });
    }
    if (path === '/recover' && req.method === 'GET') return send(200, recoverPage(req));
    if (path === '/recover' && req.method === 'POST') {
      const b = await readBody(req);
      const email = String(b.email || '').toLowerCase().trim();
      const mem = S().members[S().memberByEmail[email] || ''];
      if (!mem || mem.memberKey !== String(b.memberKey || '').trim()) return send(200, recoverPage(req, 'Email or member key not recognised.'));
      if (String(b.password || '').length < 8) return send(200, recoverPage(req, 'New password needs at least 8 characters.'));
      mem.pass = store.hashPassword(b.password); store.saveNow();
      return send(200, recoverPage(req, null, true));
    }
    if (path === '/profile' && req.method === 'GET') {
      if (!member(req)) return redirect('/signin');
      return send(200, profilePage(req));
    }
    /* display name (build 2026.11.29.8): a member renames the name
       the house greets them by. Session-gated, trimmed, capped at
       40 chars, empty refused. Saved through the ordinary store
       save path, so the member vault's change-watcher backs the
       new name up with the rest of the roll automatically. */
    if (path === '/profile/name' && req.method === 'POST') {
      const mem = member(req);
      if (!mem) return redirect('/signin');
      const b = await readBody(req);
      const name = String(b.name || '').trim().slice(0, 40);
      if (name) { mem.name = name; store.save(); }
      return redirect('/profile');
    }

    // member shelves
    const shelfToggle = (field) => async (req2, id) => {
      const mem = member(req2);
      if (!mem) { if ((req2.headers.accept || '').includes('json')) return json(401, { error: 'sign in' }); return redirect('/signin'); }
      const i = mem[field].indexOf(id);
      let on;
      if (i >= 0) { mem[field].splice(i, 1); on = false; } else { mem[field].unshift(id); on = true; }
      if (field === 'favorites') refreshAffinity(mem);
      store.save();
      if ((req2.headers.accept || '').includes('json')) return json(200, { [field === 'favorites' ? 'favorite' : field]: on });
      return redirect(req2.headers.referer || '/profile');
    };
    if ((m = path.match(/^\/fav\/([a-z0-9]+)$/)) && req.method === 'POST') return shelfToggle('favorites')(req, m[1]);
    if ((m = path.match(/^\/later\/([a-z0-9]+)$/)) && req.method === 'POST') return shelfToggle('later')(req, m[1]);
    if ((m = path.match(/^\/follow\/([a-z0-9-]+)$/)) && req.method === 'POST') {
      const mem = member(req);
      if (!mem) { if ((req.headers.accept || '').includes('json')) return json(401, { error: 'sign in' }); return redirect('/signin'); }
      if (!S().roster.find(r => r.slug === m[1])) return send(404, layout(req, 'Not found', '<h1>No such shelf</h1>'));
      const i = mem.follows.indexOf(m[1]);
      let on;
      if (i >= 0) { mem.follows.splice(i, 1); on = false; } else { mem.follows.push(m[1]); on = true; }
      refreshAffinity(mem);
      store.save();
      if ((req.headers.accept || '').includes('json')) return json(200, { favorite: on });
      return redirect(req.headers.referer || '/profile');
    }
    if ((m = path.match(/^\/favcol\/([a-z0-9-]+)$/)) && req.method === 'POST') {
      const mem = member(req);
      if (!mem) { if ((req.headers.accept || '').includes('json')) return json(401, { error: 'sign in' }); return redirect('/signin'); }
      if (!huntOf(m[1])) return send(404, layout(req, 'Not found', '<h1>No such collection</h1>'));
      if (!Array.isArray(mem.favCollections)) mem.favCollections = [];
      const i = mem.favCollections.indexOf(m[1]);
      let on;
      if (i >= 0) { mem.favCollections.splice(i, 1); on = false; } else { mem.favCollections.push(m[1]); on = true; }
      refreshAffinity(mem);
      store.save();
      if ((req.headers.accept || '').includes('json')) return json(200, { favorite: on });
      return redirect(req.headers.referer || '/profile');
    }
    if ((m = path.match(/^\/favmodel\/([a-z0-9-]+)$/)) && req.method === 'POST') {
      const mem = member(req);
      if (!mem) { if ((req.headers.accept || '').includes('json')) return json(401, { error: 'sign in' }); return redirect('/signin'); }
      const mx = modelBySlug(m[1]);
      if (!mx) return send(404, layout(req, 'Not found', '<h1>No such model</h1>'));
      const modelSlug = mx.slug; /* canonical: 'abella-danger' stores as 'danger' */
      if (!Array.isArray(mem.favModels)) mem.favModels = [];
      const i = mem.favModels.indexOf(modelSlug);
      let on;
      if (i >= 0) { mem.favModels.splice(i, 1); on = false; } else { mem.favModels.push(modelSlug); on = true; }
      refreshAffinity(mem);
      store.save();
      if ((req.headers.accept || '').includes('json')) return json(200, { favorite: on });
      return redirect(req.headers.referer || '/profile');
    }
    /* favorite companies (build 2026.11.30.35, Steven's order:
       "Make a way to add the company to your favorite list
       also") — the fourth favorite family, the favcol route's
       own shape: members only, the slug must be a company the
       house itself stands (companyDef over seed.COMPANIES),
       saved through the ordinary store save so the member
       vault backs it up with the rest of the record. */
    if ((m = path.match(/^\/favcompany\/([a-z0-9-]+)$/)) && req.method === 'POST') {
      const mem = member(req);
      if (!mem) { if ((req.headers.accept || '').includes('json')) return json(401, { error: 'sign in' }); return redirect('/signin'); }
      if (!companyDef(m[1])) return send(404, layout(req, 'Not found', '<h1>No such company</h1>'));
      if (!Array.isArray(mem.favCompanies)) mem.favCompanies = [];
      const i = mem.favCompanies.indexOf(m[1]);
      let on;
      if (i >= 0) { mem.favCompanies.splice(i, 1); on = false; } else { mem.favCompanies.push(m[1]); on = true; }
      refreshAffinity(mem);
      store.save();
      if ((req.headers.accept || '').includes('json')) return json(200, { favorite: on });
      return redirect(req.headers.referer || '/profile');
    }
    /* bulk taste (build 2026.11.29.16, Steven's order: "select
       all of everything you like and save it"): Select all /
       Clear all for one whole picker group at a time. SET
       semantics — the group becomes exactly the house's own
       roster for that group, computed server-side from the same
       lists the profile pickers render (active shelves &
       sub-shelves; active performer hunts; every model on the
       roster, collections and classics alike). A client-supplied
       list is never read, let alone trusted. Saved through the
       ordinary store save, so the member vault backs the new
       taste up with the rest of the roll. JSON callers get the
       toggle convention's answer — {favorite: on} — plus the
       group and how many it now holds; plain forms land back on
       the profile. One group per call: the other two are never
       touched. */
    if ((m = path.match(/^\/(follow|favcol|favmodel|favcompany)-(all|none)$/)) && req.method === 'POST') {
      const mem = member(req);
      if (!mem) { if ((req.headers.accept || '').includes('json')) return json(401, { error: 'sign in' }); return redirect('/signin'); }
      const on = m[2] === 'all';
      let count = 0;
      if (m[1] === 'follow') {
        mem.follows = on ? S().roster.filter(r => r.status === 'active').map(r => r.slug) : [];
        count = mem.follows.length;
      } else if (m[1] === 'favcol') {
        mem.favCollections = on ? (S().performerHunts || []).filter(h => h.status === 'active').map(h => h.collection) : [];
        count = mem.favCollections.length;
      } else if (m[1] === 'favcompany') {
        /* build 2026.11.30.35: the companies group sets exactly
           the house's own company roster — the same allCompanies
           list the profile picker renders, server-side. */
        mem.favCompanies = on ? allCompanies().map(c => c.slug) : [];
        count = mem.favCompanies.length;
      } else {
        mem.favModels = on ? allModels().map(x => x.slug) : [];
        count = mem.favModels.length;
      }
      refreshAffinity(mem);
      store.save();
      if ((req.headers.accept || '').includes('json')) return json(200, { favorite: on, bulk: m[1], count });
      return redirect('/profile');
    }

    /* taste learning (build 2026.11.30.30): "Not for me" and its
       ways back. A downvote puts the film on the viewer's hidden
       list — it never renders for them again: shelves, search,
       Rare Finds, series pages, recommendations — and recomputes
       their facet affinity, so films like it sink or vanish too
       (the suppression rule stands with computeAffinity above).
       Un-hide restores the film everywhere and forgets its
       lesson. Reset clears the hidden list and the learned
       scores; favorites, follows and lists are never touched.
       Saved through the ordinary store save, so the vault backs
       the new taste up with the rest of the record. Viewers only:
       a guest is told plainly it is a feature of membership —
       401 to JSON callers, the sign-in door to plain forms. */
    if ((m = path.match(/^\/downvote\/([a-z0-9]+)$/)) && req.method === 'POST') {
      const mem = member(req);
      if (!mem) { if ((req.headers.accept || '').includes('json')) return json(401, { error: 'sign in — hiding films is a member feature' }); return redirect('/signin'); }
      const v = S().videos[m[1]];
      if (!v) return json(404, { error: 'no such film' });
      if (!Array.isArray(mem.hidden)) mem.hidden = [];
      if (!mem.hidden.includes(v.id)) mem.hidden.unshift(v.id);
      refreshAffinity(mem);
      store.save();
      if ((req.headers.accept || '').includes('json')) return json(200, { hidden: true });
      return redirect(req.headers.referer || '/');
    }
    if ((m = path.match(/^\/unhide\/([a-z0-9]+)$/)) && req.method === 'POST') {
      const mem = member(req);
      if (!mem) { if ((req.headers.accept || '').includes('json')) return json(401, { error: 'sign in' }); return redirect('/signin'); }
      if (Array.isArray(mem.hidden)) mem.hidden = mem.hidden.filter(id => id !== m[1]);
      refreshAffinity(mem);
      store.save();
      if ((req.headers.accept || '').includes('json')) return json(200, { hidden: false });
      return redirect('/profile#taste');
    }
    if (path === '/taste/reset' && req.method === 'POST') {
      const mem = member(req);
      if (!mem) return redirect('/signin');
      mem.hidden = [];
      mem.affinity = {};
      store.save();
      return redirect('/profile#taste');
    }

    // deck
    if (path === '/deck' && req.method === 'GET') return send(200, deckPage(req, url.searchParams.get('msg') || ''));
    if (path === '/deck/unlock' && req.method === 'POST') {
      const b = await readBody(req);
      if (store.hashKey(String(b.key || '')) === S().ownerKeyHash) {
        return redirect('/deck', { 'Set-Cookie': 'vr_deck=' + S().ownerKeyHash + '; Path=/; Max-Age=604800; HttpOnly; SameSite=Lax' });
      }
      return send(200, layout(req, 'Deck', '<h1>The Keeper\u2019s Deck</h1><div class="err">That key does not open this deck.</div><p><a href="/deck">Try again</a></p>', {}));
    }
    if (path === '/deck/logout') return redirect('/', { 'Set-Cookie': 'vr_deck=; Path=/; Max-Age=0' });
    if (path.startsWith('/deck/')) {
      if (!isOwner(req)) return redirect('/deck');
      if (path === '/deck/seed.json' && req.method === 'GET') {
        const cat = S().videoOrder.map(id => S().videos[id]).filter(Boolean);
        res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Disposition': 'attachment; filename="catalog-seed.json"' });
        return res.end(JSON.stringify(cat, null, 1));
      }
      if (path === '/deck/members.json' && req.method === 'GET') {
        const mems = Object.values(S().members);
        res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Disposition': 'attachment; filename="members-seed.json"' });
        return res.end(JSON.stringify(mems, null, 1));
      }
      if (path === '/deck/scout/run' && req.method === 'POST') {
        scout.runRound(store, {}).catch(() => {});
        return redirect('/deck?msg=' + encodeURIComponent('Scout round started — refresh the deck in a few minutes for the scorecard.'));
      }
      if (path === '/deck/roster/add' && req.method === 'POST') {
        const b = await readBody(req);
        const name = String(b.name || '').trim().slice(0, 40);
        if (name) {
          const slug = slugify(name);
          const parentSlug = String(b.parentSlug || '');
          const parent = parentSlug && S().roster.find(r => r.slug === parentSlug && !r.parent) ? parentSlug : null;
          if (!S().roster.find(r => r.slug === slug)) S().roster.push({ slug, name, status: 'active', parent });
          store.saveNow();
        }
        return redirect('/deck?msg=' + encodeURIComponent('Roster updated.'));
      }
      if (path === '/deck/hunts/add' && req.method === 'POST') {
        const b = await readBody(req);
        const name = String(b.name || '').trim().slice(0, 50);
        const typeSlug = String(b.typeSlug || 'milf');
        if (name) {
          const collection = slugify(name);
          if (!(S().performerHunts || []).find(h => h.collection === collection)) {
            S().performerHunts.push({ id: 'hunt-' + collection, name, typeSlug, collection, label: name, status: 'active' });
            store.saveNow();
          }
        }
        return redirect('/deck?msg=' + encodeURIComponent('Performer hunt added — the Scout hunts it on the next round.'));
      }
      if ((m = path.match(/^\/deck\/hunts\/([a-z0-9-]+)\/(pause|activate)$/)) && req.method === 'POST') {
        const h = (S().performerHunts || []).find(x => x.id === m[1]);
        if (h) { h.status = m[2] === 'pause' ? 'paused' : 'active'; store.saveNow(); }
        return redirect('/deck?msg=' + encodeURIComponent('Hunt updated.'));
      }
      if ((m = path.match(/^\/deck\/roster\/([a-z0-9-]+)\/(pause|activate|retire)$/)) && req.method === 'POST') {
        const r = S().roster.find(x => x.slug === m[1]);
        if (r) { r.status = m[2] === 'pause' ? 'paused' : m[2] === 'retire' ? 'retired' : 'active'; store.saveNow(); }
        return redirect('/deck?msg=' + encodeURIComponent('Roster updated.'));
      }
      const setStatus = (id, status) => {
        const v = S().videos[id];
        if (!v) return;
        v.status = status;
        if (status === 'live') v.landedDate = store.todayKey();
        if (status === 'rejected') S().doNotFetch[v.fingerprint] = { reason: 'keeper rejected', at: store.nowISO() };
        store.saveNow();
      };
      if ((m = path.match(/^\/deck\/approve\/([a-z0-9]+)$/)) && req.method === 'POST') { setStatus(m[1], 'live'); return redirect('/deck?msg=' + encodeURIComponent('Approved — it is on the shelves.')); }
      if ((m = path.match(/^\/deck\/reject\/([a-z0-9]+)$/)) && req.method === 'POST') { setStatus(m[1], 'rejected'); return redirect('/deck?msg=' + encodeURIComponent('Rejected — the Scout will not fetch it again.')); }
      if ((m = path.match(/^\/deck\/unpublish\/([a-z0-9]+)$/)) && req.method === 'POST') { setStatus(m[1], 'deck'); return redirect('/deck?msg=' + encodeURIComponent('Pulled back to the deck.')); }
      if (path === '/deck/approve' && req.method === 'POST') {
        const b = await readBody(req);
        let n = 0;
        for (const v of Object.values(S().videos)) {
          if (v.status !== 'deck') continue;
          if ((b.scope === 'band' && v.band === b.value) || (b.scope === 'type' && v.types.includes(b.value)) || b.scope === 'all') { v.status = 'live'; v.landedDate = store.todayKey(); n++; }
        }
        store.saveNow();
        return redirect('/deck?msg=' + encodeURIComponent('Approved ' + n + ' films to the shelves.'));
      }
      if (path === '/deck/reject-band' && req.method === 'POST') {
        const b = await readBody(req);
        let n = 0;
        for (const v of Object.values(S().videos)) {
          if (v.status === 'deck' && v.band === b.value) { v.status = 'rejected'; S().doNotFetch[v.fingerprint] = { reason: 'keeper rejected band', at: store.nowISO() }; n++; }
        }
        store.saveNow();
        return redirect('/deck?msg=' + encodeURIComponent('Rejected ' + n + ' — the Scout will not fetch them again.'));
      }
    }

    return send(404, layout(req, 'Not found', '<h1>Nothing here</h1><p class="lede">That page is not in this house.</p>'));
  } catch (e) {
    try { send(500, layout(req, 'Error', '<h1>The house stumbled</h1><p class="lede">Something broke on our side. Try again in a moment.</p>', {})); } catch (e2) { /* response already gone */ }
  }
});

const PORT = process.env.PORT || 3000;
if (require.main === module) {
  /* Member vault first (build 2026.11.29.7): restore the roll from
     the private vault on a genesis boot, then start the backup
     watcher. The restore never throws and is raced against a short
     timeout — a slow vault can never keep the house closed. */
  const boot = Promise.race([vault.restore(), new Promise(r => setTimeout(r, 8000))]);
  boot.then(() => {
    vault.start();
    server.listen(PORT, () => console.log('Velvet Reel ' + seed.BUILD + ' listening on ' + PORT));
  });
}
module.exports = server;
