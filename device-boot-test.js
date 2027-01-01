'use strict';
/* THE VELVET REEL — device-cookie boot test (build 2026.12.01.42).
   Boots the real Reel server as a child process (scratch DATA_DIR,
   fixture ports) against a MOCK hub implementing the device-cookie
   design contract (~/workspace/goals/one-membership-across-all-houses/
   files/device-cookie-master-hub-design.md §2–§5):
     GET  /__gk/api/membership/terms   — signed, carries features
     POST /__gk/api/membership/auth    — signed ok + one-time ticket
     GET  /__gk/sso/land?ticket=       — plants gk_sess, returns a mint pass
     GET  /__gk/sso/check              — mint pass or signed guest marker
     GET  /__gk/sso/begin              — the hub-hosted sign-in door
     POST /__gk/api/membership/verify  — {key} and {device} forms, signed
   Run:  node device-boot-test.js
   Env:  HUB_URL (where the mock hub listens; the Reel child is pointed
         at it as GK_HUB_URL), GK_MEMBERSHIP_SECRET (fixture secret).
   Localhost fixtures only — no live surface, no real member data. */
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const SECRET = process.env.GK_MEMBERSHIP_SECRET || 'boot-test-secret';
const HUB_URL = String(process.env.HUB_URL || 'http://127.0.0.1:3473').replace(/\/+$/, '');
const HUB_PORT = Number(new URL(HUB_URL).port || 3473);
const REEL_PORT = 3491;
const REEL = 'http://127.0.0.1:' + REEL_PORT;
const DEAD_HUB = 'http://127.0.0.1:3498';

const MEMBER = { id: 'hubmemboot', email: 'paid@boot.test', password: 'boot-password-1', key: 'BOOT-KEY-1', rank: 'PAID', mult: 10 };
const TERMS = { version: 9, updatedAt: '2026-12-01T05:20:00.000Z', multipliers: { FREE: 1, PAID: 10, HOST: 10, ADMIN: null } };

let pass = 0, fail = 0;
const failures = [];
function t(name, cond) {
  if (cond) { pass++; }
  else { fail++; failures.push(name); console.log('  FAIL: ' + name); }
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ---------- signing helpers (the contract's own scheme) ---------- */
function ss(x) {
  if (x === null || typeof x !== 'object') return JSON.stringify(x);
  if (Array.isArray(x)) return '[' + x.map(ss).join(',') + ']';
  return '{' + Object.keys(x).sort().map(k => JSON.stringify(k) + ':' + ss(x[k])).join(',') + '}';
}
function sign(payload, secret) {
  const p = Object.assign({}, payload);
  p.sig = crypto.createHmac('sha256', secret || SECRET).update(ss(p)).digest('hex');
  return p;
}
function trusted(payload, secret) {
  if (!payload || typeof payload.sig !== 'string') return false;
  const { sig, ...rest } = payload;
  return sig === crypto.createHmac('sha256', secret || SECRET).update(ss(rest)).digest('hex');
}
function passToken(payload, prefix, secret) {
  const d = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return d + '.' + crypto.createHmac('sha256', secret || SECRET).update(prefix + d).digest('hex');
}
function mintPass(device, iat, secret) {
  return passToken({ mid: MEMBER.id, email: MEMBER.email, rank: MEMBER.rank, mult: MEMBER.mult, badges: [], house: 'reel', device: device || 'dev-test', iat: iat || Date.now(), jti: crypto.randomBytes(8).toString('hex') }, 'gk-mint.', secret);
}
function guestMarker() {
  return passToken({ house: 'reel', iat: Date.now() }, 'gk-guest.');
}

/* ---------- the mock hub ---------- */
const hubState = {
  feature: true, bare: false,
  tickets: new Map(),   // ticket -> { mid, device }
  sessions: new Map(),  // gk_sess token -> { mid, device }
  devices: new Map(),   // deviceId -> alive
};
function hubMemberView() {
  return { id: MEMBER.id, email: MEMBER.email, rank: MEMBER.rank, paidMultiplier: MEMBER.mult, badges: [], keyId: 'keyboot', status: 'ACTIVE' };
}
const hub = http.createServer((rq, rs) => {
  const u = new URL(rq.url, 'http://x');
  const sendJ = (code, obj) => { rs.writeHead(code, { 'content-type': 'application/json' }); rs.end(JSON.stringify(obj)); };
  const readJson = cb => { let b = ''; rq.on('data', c => { b += c; }); rq.on('end', () => { try { cb(JSON.parse(b || '{}')); } catch { cb({}); } }); };
  const cookies = {};
  for (const part of String(rq.headers.cookie || '').split(';')) { const i = part.indexOf('='); if (i > 0) cookies[part.slice(0, i).trim()] = part.slice(i + 1).trim(); }

  /* test-only control + fixture doors (not part of the contract) */
  if (u.pathname === '/__test/mint') return sendJ(200, { mint: mintPass(u.searchParams.get('device') || 'dev-test', Number(u.searchParams.get('iat') || 0) || undefined, u.searchParams.get('bad') ? 'wrong-secret' : undefined) });
  if (u.pathname === '/__test/hub-session') {
    const tok = crypto.randomBytes(16).toString('hex');
    const device = u.searchParams.get('device') || 'dev-hub';
    hubState.sessions.set(tok, { mid: MEMBER.id, device });
    hubState.devices.set(device, true);
    rs.writeHead(200, { 'content-type': 'application/json', 'Set-Cookie': 'gk_sess=' + tok + '; Path=/; HttpOnly' });
    return rs.end(JSON.stringify({ ok: true, device }));
  }
  if (u.pathname === '/__test/bare') { hubState.bare = u.searchParams.get('on') !== '0'; return sendJ(200, { ok: true, bare: hubState.bare }); }
  if (u.pathname === '/__test/feature') { hubState.feature = u.searchParams.get('on') !== '0'; return sendJ(200, { ok: true, feature: hubState.feature }); }
  if (u.pathname === '/__test/revoke') {
    const d = u.searchParams.get('device') || '';
    hubState.devices.set(d, false);
    return sendJ(200, { ok: true, device: d, alive: false });
  }

  if (u.pathname === '/__gk/sso/begin') { rs.writeHead(200, { 'content-type': 'text/html' }); return rs.end('MOCK HUB SIGN-IN'); }
  if (u.pathname === '/__gk/sso/land') {
    const tk = hubState.tickets.get(u.searchParams.get('ticket') || '');
    if (!tk) { rs.writeHead(400, { 'content-type': 'text/plain' }); return rs.end('unknown ticket'); }
    hubState.tickets.delete(u.searchParams.get('ticket'));
    const tok = crypto.randomBytes(16).toString('hex');
    hubState.sessions.set(tok, { mid: tk.mid, device: tk.device });
    rs.writeHead(302, { Location: REEL + '/profile?gk_mint=' + mintPass(tk.device), 'Set-Cookie': 'gk_sess=' + tok + '; Path=/; HttpOnly' });
    return rs.end();
  }
  if (u.pathname === '/__gk/sso/check') {
    const ret = u.searchParams.get('return') || (REEL + '/');
    if (hubState.bare) { rs.writeHead(302, { Location: ret }); return rs.end(); }
    const sess = hubState.sessions.get(cookies.gk_sess || '');
    const sep = ret.includes('?') ? '&' : '?';
    if (sess && hubState.devices.get(sess.device) !== false) {
      rs.writeHead(302, { Location: ret + sep + 'gk_mint=' + mintPass(sess.device) });
    } else {
      rs.writeHead(302, { Location: ret + sep + 'gk_guest=' + guestMarker() });
    }
    return rs.end();
  }

  if (rq.headers['x-gk-house-secret'] !== SECRET) return sendJ(401, { ok: false, error: 'house secret required' });
  if (u.pathname === '/__gk/api/membership/terms' && rq.method === 'GET') {
    return sendJ(200, sign({ ok: true, terms: TERMS, features: hubState.feature ? { deviceCookie: true } : {}, issuedAt: new Date().toISOString() }));
  }
  if (u.pathname === '/__gk/api/membership/auth' && rq.method === 'POST') {
    return readJson(b => {
      const okCred = b.house === 'reel' && ((b.method === 'password' && String(b.email || '').toLowerCase() === MEMBER.email && b.password === MEMBER.password) ||
        (b.method === 'key' && b.key === MEMBER.key));
      if (!okCred) return sendJ(200, sign({ ok: false, error: 'no member matches', issuedAt: new Date().toISOString() }));
      const ticket = crypto.randomBytes(16).toString('hex');
      const device = 'dev-' + crypto.randomBytes(4).toString('hex');
      hubState.tickets.set(ticket, { mid: MEMBER.id, device });
      hubState.devices.set(device, true);
      return sendJ(200, sign({ ok: true, member: hubMemberView(), terms: TERMS, ticket, issuedAt: new Date().toISOString() }));
    });
  }
  if (u.pathname === '/__gk/api/membership/verify' && rq.method === 'POST') {
    return readJson(b => {
      if (b.device) return sendJ(200, sign({ ok: true, device: String(b.device), alive: hubState.devices.get(String(b.device)) !== false, issuedAt: new Date().toISOString() }));
      if (b.key === MEMBER.key) return sendJ(200, sign({ ok: true, member: hubMemberView(), terms: TERMS, issuedAt: new Date().toISOString() }));
      return sendJ(200, sign({ ok: false, error: 'no member matches', issuedAt: new Date().toISOString() }));
    });
  }
  return sendJ(404, { ok: false, error: 'not here' });
});

/* ---------- a small cookie-jar client (one jar per origin) ---------- */
function jar() { return { cookies: {} }; }
async function req(j, method, urlStr, body, headers) {
  const h = Object.assign({}, headers || {});
  const cookie = Object.entries(j.cookies).map(([k, v]) => k + '=' + v).join('; ');
  if (cookie) h.Cookie = cookie;
  let payload;
  if (body && typeof body === 'object') { payload = new URLSearchParams(body).toString(); h['Content-Type'] = 'application/x-www-form-urlencoded'; }
  const res = await fetch(urlStr, { method, headers: h, body: payload, redirect: 'manual' });
  const raw = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  for (const sc of raw) {
    const pair = sc.split(';')[0];
    const i = pair.indexOf('=');
    const k = pair.slice(0, i).trim(), v = pair.slice(i + 1).trim();
    if (v) j.cookies[k] = v; else delete j.cookies[k];
  }
  return { status: res.status, text: await res.text(), location: res.headers.get('location'), setCookies: raw };
}
const DOC = { 'Sec-Fetch-Dest': 'document', Accept: 'text/html' };

/* ---------- Reel child process ---------- */
let reelChild = null, reelDataDir = '';
async function startReel(extraEnv) {
  reelDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'reel-boot-'));
  const env = Object.assign({}, process.env, {
    DATA_DIR: reelDataDir, PORT: String(REEL_PORT), REEL_OWNER_KEY: 'boot-owner',
    REEL_STATE_TOKEN: '', GK_HUB_URL: HUB_URL, GK_MEMBERSHIP_SECRET: SECRET,
    GK_DEVICE_HALF_LIFE_MS: '600',
  }, extraEnv || {});
  reelChild = spawn(process.execPath, ['server.js'], { cwd: __dirname, env, stdio: ['ignore', 'ignore', 'pipe'] });
  reelChild.stderr.on('data', d => { process.stderr.write('[reel] ' + d); });
  const until = Date.now() + 30000;
  while (Date.now() < until) {
    try { const r = await fetch(REEL + '/api/version'); if (r.ok) return; } catch { /* not up yet */ }
    await sleep(150);
  }
  throw new Error('the Reel did not come up');
}
async function stopReel() {
  if (!reelChild) return;
  const done = new Promise(r => reelChild.once('exit', r));
  reelChild.kill('SIGKILL');
  await done;
  reelChild = null;
}
function reelState() { return JSON.parse(fs.readFileSync(path.join(reelDataDir, 'state.json'), 'utf8')); }
async function ageIn(j) { await req(j, 'POST', REEL + '/age/enter'); }

async function main() {
  await new Promise(r => hub.listen(HUB_PORT, '127.0.0.1', r));

  /* ============ group A: armed hub (terms carry the feature) ============ */
  await startReel();
  let r = await req(jar(), 'GET', REEL + '/api/version');
  t('A0: /api/version reads the new build stamp 2026.12.01.42', r.text.includes('2026.12.01.42'));

  /* A1 — the age gate precedes everything, even a mint pass in hand */
  const mintAge = (await (await fetch(HUB_URL + '/__test/mint?device=dev-age')).json()).mint;
  const jarA = jar();
  r = await req(jarA, 'GET', REEL + '/profile?gk_mint=' + encodeURIComponent(mintAge), null, DOC);
  t('A1: an unconfirmed request carrying a valid mint pass gets the AGE GATE — never a bounce, never a landing',
    r.status === 200 && r.text.includes('Adults only') && !jarA.cookies.vr_session && !r.location);
  await ageIn(jarA);
  r = await req(jarA, 'GET', REEL + '/profile?gk_mint=' + encodeURIComponent(mintAge), null, DOC);
  t('A1: the same pass, presented again behind the gate, lands the member and is stripped to the clean URL (the gated attempt did not burn it)',
    r.status === 302 && r.location === '/profile' && !!jarA.cookies.vr_session);
  r = await req(jarA, 'GET', REEL + '/profile');
  t('A1: the landed member stands on their profile with the hub standing shown',
    r.status === 200 && r.text.includes('Gatekeeper standing') && r.text.includes('PAID'));
  let st = reelState();
  const memA = st.members[st.memberByEmail[MEMBER.email]];
  t('A1: the landing stamped gkMemberId + deviceId + gkRank + gkMultiplier on the record',
    !!memA && memA.gkMemberId === MEMBER.id && memA.gkDeviceId === 'dev-age' && memA.gkRank === 'PAID' && memA.gkMultiplier === 10);

  /* A2 — password relay lands the member, device stamped on the session */
  const jarB = jar(), hubB = jar();
  await ageIn(jarB);
  r = await req(jarB, 'POST', REEL + '/signin', { email: MEMBER.email, password: MEMBER.password });
  t('A2: armed password sign-in relays to the hub — 302 to the hub landing with a ticket, no Reel session yet',
    r.status === 302 && !!r.location && r.location.startsWith(HUB_URL + '/__gk/sso/land?ticket=') && !jarB.cookies.vr_session);
  r = await req(hubB, 'GET', r.location);
  t('A2: the hub landing plants the device cookie and returns to the Reel with a mint pass',
    r.status === 302 && !!hubB.cookies.gk_sess && !!r.location && r.location.startsWith(REEL + '/profile?gk_mint='));
  r = await req(jarB, 'GET', r.location);
  t('A2: the mint pass lands the member on the Reel and strips to the clean profile URL',
    r.status === 302 && r.location === '/profile' && !!jarB.cookies.vr_session);
  r = await req(jarB, 'GET', REEL + '/profile');
  t('A2: the relayed member is signed in on the Reel', r.status === 200 && r.text.includes('Gatekeeper standing'));
  st = reelState();
  const memB = st.members[st.memberByEmail[MEMBER.email]];
  const metaB = (st.gkSessionMeta || {})[jarB.cookies.vr_session];
  t('A2: the hub-born session carries the deviceId (session meta) and the record carries it too',
    !!metaB && !!metaB.deviceId && memB.gkDeviceId === metaB.deviceId && memB.id === memA.id);
  const deviceB = metaB.deviceId;

  /* A3 — key relay lands the SAME member */
  const jarC = jar(), hubC = jar();
  await ageIn(jarC);
  r = await req(jarC, 'POST', REEL + '/signin/gk-key', { key: MEMBER.key });
  t('A3: armed key sign-in relays to the hub landing', r.status === 302 && !!r.location && r.location.startsWith(HUB_URL + '/__gk/sso/land?ticket='));
  r = await req(hubC, 'GET', r.location);
  r = await req(jarC, 'GET', r.location);
  st = reelState();
  t('A3: the key relay lands the SAME Reel membership the password relay landed',
    r.status === 302 && !!jarC.cookies.vr_session && st.sessions[jarC.cookies.vr_session] === memB.id &&
    Object.values(st.members).filter(m => m.email === MEMBER.email).length === 1);

  /* A4 — a wrong password is the normal sign-in error */
  const jarD = jar();
  await ageIn(jarD);
  r = await req(jarD, 'POST', REEL + '/signin', { email: MEMBER.email, password: 'wrong-password' });
  t('A4: hub ok:false falls to the normal sign-in error — nobody lands',
    r.status === 200 && r.text.includes('not recognised') && !jarD.cookies.vr_session);

  /* A5 — direct-visit bounce lands a hub-signed-in visitor */
  const jarE = jar(), hubE = jar();
  await req(hubE, 'GET', HUB_URL + '/__test/hub-session?device=dev-bounce');
  await ageIn(jarE);
  r = await req(jarE, 'GET', REEL + '/', null, DOC);
  t('A5: an age-confirmed guest on a member-aware page bounces ONCE to the hub check, gk_checked set first',
    r.status === 302 && !!r.location && r.location.startsWith(HUB_URL + '/__gk/sso/check?house=reel&return=') &&
    r.setCookies.some(c => c.startsWith('gk_checked=1')));
  r = await req(hubE, 'GET', r.location);
  t('A5: the hub answers the check with a mint pass on the return URL',
    r.status === 302 && !!r.location && r.location.includes('gk_mint='));
  r = await req(jarE, 'GET', r.location);
  t('A5: the pass lands the member and strips to the clean URL',
    r.status === 302 && r.location === '/' && !!jarE.cookies.vr_session);
  r = await req(jarE, 'GET', REEL + '/', null, DOC);
  t('A5: the member is home — signed in, no second bounce', r.status === 200 && r.text.includes('Sign out'));

  /* A6 — second visit (signed out, gk_checked standing) does not bounce */
  await req(jarE, 'GET', REEL + '/signout');
  r = await req(jarE, 'GET', REEL + '/', null, DOC);
  t('A6: with gk_checked standing there is no second bounce inside fifteen minutes — the guest page is served',
    r.status === 200 && !r.location);

  /* A7 — the guest path: hub answers guest, house serves a guest */
  const jarF = jar(), hubF = jar();
  await ageIn(jarF);
  r = await req(jarF, 'GET', REEL + '/', null, DOC);
  t('A7: a guest with no hub session bounces to the check', r.status === 302 && !!r.location && r.location.includes('/__gk/sso/check'));
  r = await req(hubF, 'GET', r.location);
  t('A7: the hub answers with a signed guest marker', r.status === 302 && !!r.location && r.location.includes('gk_guest='));
  r = await req(jarF, 'GET', r.location);
  t('A7: the marker is honored — gk_checked set, clean URL, still a guest',
    r.status === 302 && r.location === '/' && !!jarF.cookies.gk_checked && !jarF.cookies.vr_session);
  r = await req(jarF, 'GET', REEL + '/', null, DOC);
  t('A7: the guest is served the house as any guest', r.status === 200 && r.text.includes('The shelves'));

  /* A8/A9/A10 — forged, stale, and replayed passes land nobody */
  const jarG = jar();
  await ageIn(jarG);
  const forged = mintPass('dev-forged', Date.now(), 'wrong-secret');
  r = await req(jarG, 'GET', REEL + '/?gk_mint=' + encodeURIComponent(forged), null, DOC);
  r = await req(jarG, 'GET', REEL + '/profile');
  t('A8: a forged mint pass lands nobody', !jarG.cookies.vr_session && r.status === 302 && r.location === '/signin');
  const jarH = jar();
  await ageIn(jarH);
  const stale = (await (await fetch(HUB_URL + '/__test/mint?iat=' + (Date.now() - 120000))).json()).mint;
  r = await req(jarH, 'GET', REEL + '/?gk_mint=' + encodeURIComponent(stale), null, DOC);
  r = await req(jarH, 'GET', REEL + '/profile');
  t('A9: a stale mint pass (two minutes old) lands nobody', !jarH.cookies.vr_session && r.status === 302 && r.location === '/signin');
  const jarI = jar();
  await ageIn(jarI);
  r = await req(jarI, 'GET', REEL + '/profile?gk_mint=' + encodeURIComponent(mintAge), null, DOC);
  r = await req(jarI, 'GET', REEL + '/profile');
  t('A10: a replayed mint pass (jti already spent in A1) lands nobody', !jarI.cookies.vr_session && r.status === 302 && r.location === '/signin');

  /* A11 — the standing door */
  r = await req(jar(), 'GET', REEL + '/__gk/standing?member=' + MEMBER.id, null, { 'x-gk-house-secret': SECRET });
  let stand = null;
  try { stand = JSON.parse(r.text); } catch { /* asserted below */ }
  t('A11: the standing door answers signed — linked, the house\u2019s own numbers, the free-and-unmetered tile',
    r.status === 200 && !!stand && trusted(stand) && stand.house === 'reel' && stand.member.linked === true &&
    stand.rankSeen === 'PAID' && stand.multiplierApplied === 10 &&
    stand.numbers.some(n => n.label === 'Member since' && /^\d{4}-\d{2}-\d{2}$/.test(n.value)) &&
    stand.numbers.some(n => n.label === 'Standing' && n.value.includes('the Reel is free and unmetered')));
  r = await req(jar(), 'GET', REEL + '/__gk/standing?member=' + MEMBER.id);
  t('A11: the standing door without the house secret is 401', r.status === 401);
  r = await req(jar(), 'GET', REEL + '/__gk/standing?member=ghost-member', null, { 'x-gk-house-secret': SECRET });
  let standG = null;
  try { standG = JSON.parse(r.text); } catch { /* asserted below */ }
  t('A11: an unlinked member reads linked:false with empty numbers, still signed',
    r.status === 200 && !!standG && trusted(standG) && standG.member.linked === false && standG.numbers.length === 0);

  /* A12 — a revoked device dies at the half-life re-check */
  await sleep(800);
  r = await req(jarB, 'GET', REEL + '/profile');
  t('A12: past half-life with the device alive at the hub, the session stands', r.status === 200);
  await fetch(HUB_URL + '/__test/revoke?device=' + encodeURIComponent(deviceB));
  await sleep(800);
  r = await req(jarB, 'GET', REEL + '/profile');
  st = reelState();
  t('A12: past half-life with the device revoked, the hub-born session is ended',
    r.status === 302 && !st.sessions[jarB.cookies.vr_session]);

  /* A13 — the strike guard: two no-answer returns pause checks for 24h */
  await fetch(HUB_URL + '/__test/bare?on=1');
  const jarJ = jar(), hubJ = jar();
  await ageIn(jarJ);
  r = await req(jarJ, 'GET', REEL + '/', null, DOC);
  const checkUrl1 = r.location;
  r = await req(hubJ, 'GET', checkUrl1);
  t('A13: the bare hub answers the check with neither pass nor marker', r.status === 302 && r.location === REEL + '/');
  r = await req(jarJ, 'GET', r.location, null, DOC);
  t('A13: the first no-answer return is served as today and struck once',
    r.status === 200 && r.setCookies.some(c => c.startsWith('gk_strikes=1')));
  delete jarJ.cookies.gk_checked; // the fifteen minutes pass
  r = await req(jarJ, 'GET', REEL + '/', null, DOC);
  t('A13: after the quarter hour the house bounces once more', r.status === 302 && !!r.location && r.location.includes('/__gk/sso/check'));
  r = await req(hubJ, 'GET', r.location);
  r = await req(jarJ, 'GET', r.location, null, DOC);
  t('A13: the second no-answer return sets gk_checked for 24 hours',
    r.setCookies.some(c => c.startsWith('gk_checked=1') && c.includes('Max-Age=86400')));
  r = await req(jarJ, 'GET', REEL + '/', null, DOC);
  t('A13: no third bounce — the house stands on its own feet', r.status === 200 && !r.location);
  await fetch(HUB_URL + '/__test/bare?on=0');

  /* A14 — the passkey/Google door stands on the armed sign-in page */
  const jarK = jar();
  await ageIn(jarK);
  r = await req(jarK, 'GET', REEL + '/signin');
  t('A14: the armed sign-in page carries the hub-hosted passkey/Google door',
    r.status === 200 && r.text.includes('/__gk/sso/begin?house=reel'));
  await stopReel();

  /* ============ group B: hub down = build .41 behavior ============ */
  await startReel({ GK_HUB_URL: DEAD_HUB });
  const jarL = jar();
  r = await req(jarL, 'GET', REEL + '/', null, DOC);
  t('B: hub down — the age gate still stands first', r.status === 200 && r.text.includes('Adults only'));
  await ageIn(jarL);
  r = await req(jarL, 'GET', REEL + '/', null, DOC);
  t('B: hub down — no bounce is offered; the guest home is served exactly as .41', r.status === 200 && !r.location);
  r = await req(jarL, 'POST', REEL + '/join', { name: 'Native Nell', email: 'nell@boot.test', password: 'native-password' });
  t('B: hub down — native join works', r.status === 302 && r.location === '/profile' && !!jarL.cookies.vr_session);
  await req(jarL, 'GET', REEL + '/signout');
  r = await req(jarL, 'POST', REEL + '/signin', { email: 'nell@boot.test', password: 'native-password' });
  t('B: hub down — native sign-in works', r.status === 302 && r.location === '/profile');
  r = await req(jarL, 'GET', REEL + '/signin');
  t('B: hub down — the sign-in page carries no passkey door', r.status === 200 && !r.text.includes('sso/begin'));
  await stopReel();

  /* ============ group C: hub answers but no feature = not armed ============ */
  await fetch(HUB_URL + '/__test/feature?on=0');
  await startReel();
  const jarM = jar();
  await ageIn(jarM);
  r = await req(jarM, 'POST', REEL + '/signin', { email: MEMBER.email, password: MEMBER.password });
  t('C: not armed — the hub member\u2019s password is NOT relayed (no hub redirect; the native door decides and refuses)',
    r.status === 200 && !r.location && r.text.includes('not recognised'));
  const jarN = jar();
  await ageIn(jarN);
  r = await req(jarN, 'GET', REEL + '/', null, DOC);
  t('C: not armed — no bounce; the guest home is served exactly as .41', r.status === 200 && !r.location);
  r = await req(jarN, 'POST', REEL + '/signin/gk-key', { key: MEMBER.key });
  t('C: not armed — the Stage 2 key door stands as the fallback and lands the member directly (no hub landing)',
    r.status === 302 && r.location === '/profile' && !!jarN.cookies.vr_session);
  r = await req(jarN, 'GET', REEL + '/signin');
  t('C: not armed — the sign-in page carries no passkey door', r.status === 200 && !r.text.includes('sso/begin'));
  await stopReel();
  await fetch(HUB_URL + '/__test/feature?on=1');

  hub.close();
  console.log('\nBOOT TESTS: ' + pass + '/' + (pass + fail) + (fail ? ' — FAILURES: ' + failures.join(' | ') : ''));
  process.exit(fail ? 1 : 0);
}

main().catch(async e => { console.error('BOOT TEST CRASH:', e); try { await stopReel(); } catch { /* already down */ } process.exit(1); });
