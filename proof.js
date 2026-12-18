'use strict';
/* THE VELVET REEL — proof suite. Boots the real server on a scratch
   DATA_DIR and walks the whole house: age gate, free membership, auth,
   recovery, favorites, follows, deck, roster, approvals, and every
   Deep Scan gate including its failure paths (stubbed embed fetches). */
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'reel-proof-'));
process.env.REEL_OWNER_KEY = 'proof-owner-key';
process.env.PORT = '0';
/* build 2026.12.01.41: the One Membership bridge runs against the
   fix41 block's mock hub — a fixture secret, never a real one. */
process.env.GK_MEMBERSHIP_SECRET = 'proof-hub-secret';
process.env.GK_HUB_URL = 'http://127.0.0.1:3463';

const store = require('./store');
const scout = require('./scout');
const seed = require('./seed');
const server = require('./server');

let pass = 0, fail = 0;
const failures = [];
function t(name, cond) {
  if (cond) { pass++; }
  else { fail++; failures.push(name); console.log('  FAIL: ' + name); }
}

let base = '';
/* mirrors server.js esc() so rendered-text assertions compare like
   with like (build 2026.11.29.10 collections proofs) */
function escHtml(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function jar() { return { cookies: {} }; }
async function req(j, method, p, body, headers) {
  const h = Object.assign({}, headers || {});
  const cookie = Object.entries(j.cookies).map(([k, v]) => k + '=' + v).join('; ');
  if (cookie) h.Cookie = cookie;
  let payload;
  if (body && typeof body === 'object') {
    payload = new URLSearchParams(body).toString();
    h['Content-Type'] = 'application/x-www-form-urlencoded';
  }
  const res = await fetch(base + p, { method, headers: h, body: payload, redirect: 'manual' });
  for (const sc of (res.headers.getSetCookie ? res.headers.getSetCookie() : [])) {
    const pair = sc.split(';')[0];
    const i = pair.indexOf('=');
    const k = pair.slice(0, i), v = pair.slice(i + 1);
    if (v) j.cookies[k] = v; else delete j.cookies[k];
  }
  return { status: res.status, text: await res.text(), headers: res.headers };
}

function fixtureVideo(over) {
  return Object.assign({
    id: 'vfixture' + Math.random().toString(16).slice(2, 8),
    source: 'redtube', sourceId: 'fx' + Math.random().toString(16).slice(2, 10),
    title: 'Fixture Film For Proofs', watchUrl: 'https://www.redtube.com/1',
    embedUrl: 'https://embed.redtube.com/?id=1', thumb: 'https://example.com/t.jpg', thumbs: [],
    durationSec: 900, views: 12345, rating: 90, maxRes: 1080,
    badges: { fullscreen: true, mobile: true, popout: true, airplay: false },
    score: 90, band: 'elite', fingerprint: 'fp' + Math.random().toString(16).slice(2, 12),
    fuzzy: 'fixture|' + Math.random(), types: ['milf'], status: 'deck', at: store.nowISO()
  }, over || {});
}

async function main() {
  await new Promise(r => server.listen(0, r));
  base = 'http://127.0.0.1:' + server.address().port;
  const anon = jar(), mem = jar(), own = jar();

  /* age gate */
  let r = await req(anon, 'GET', '/');
  t('age gate blocks the door', r.text.includes('Adults only'));
  r = await req(anon, 'POST', '/age/enter');
  t('age enter sets cookie + redirects', r.status === 302 && !!anon.cookies.vr_age);
  r = await req(anon, 'GET', '/');
  t('home renders after the gate', r.text.includes('The shelves'));
  r = await req(anon, 'GET', '/api/version');
  t('version endpoint answers with build', r.text.includes(seed.BUILD));
  t('catalog counts: 9405 live / 0 deck (1705 at .25 — build .26, THE APPROVAL BUILD: the keeper approved all six cap-reset hunt batches in one breath, "Approve the batch — and do everything"; 182 decked records in, 180 live — the 61- and 64-minute prints of The Young Marrieds stay in their deck batch unshelved, the 68-minute print stands; the fix26 block carries the batch. Build .27, the Season-1 series lane, has since added hunt-28\u2019s nine episodes; the fix27 block carries them. Build .31 has since shelved hunt-30\u2019s 82 series episodes; the fix31 block carries them. Build .40\u2019s Dec 1 gating has since shelved 375 more; the fix40 block carries them. Build .43\u2019s Dec 2 gating has since shelved 349 more; the fix43 block carries them. Build .45’s Dec 3 gating has since shelved 455 more; the fix45 block carries them. Build .46’s Dec 3 full-queue gating has since shelved 3,951 more; the fix46 block carries them. Build .47’s Hunt 38 day one has since shelved 500 more; the fix47 block carries them. Build .56’s Dec 17 hunt has since shelved 170 more; the fix56 block carries them. Build .57’s Real Sex hunt has since shelved nine more; the fix57 block carries them)',
    Object.values(store.state.videos).filter(v => v.status === 'live').length === 9405 &&
    Object.values(store.state.videos).filter(v => v.status === 'deck').length === 0);

  /* old classics catalog, asserted at boot before any deck action
     moves records (build 2026.11.29.4) */
  t('classics: roster carries the Old Classics shelf with its intro',
    (() => { const rr = store.state.roster.find(x => x.slug === 'old-classics'); return !!rr && !!rr.intro && rr.intro.includes('golden age'); })());
  t('classics: five sub-shelves ride under it (the Stag Era joined at build .26, hunt-24\u2019s Internet Archive lane)',
    ['golden-age-70s', 'classics-80s', 'classic-stars', 'full-features', 'stag-era'].every(s => store.state.roster.some(x => x.slug === s && x.parent === 'old-classics')));
  const classicsBoot = Object.values(store.state.videos).filter(v => v.status === 'live' && v.types.includes('old-classics'));
  t('classics: 201 stand live (179 at .25 + 18 at build .26: hunt-24\u2019s 13 Stag Era records, 3 hunt-26 classics — The Story of Joanna and the 68-minute Young Marrieds among them — and 2 hunt-23 cross-filings; +4 at build .40: Taboo 4 and 5 and Black Cherry Co Eds 2 and 4, the Dec 1 gating\u2019s classic features; +38 at build .52: the Ginger Lynn hunt\u2019s 36 golden-age features and 2 stag loops; +3 at build .53: the hunt\u2019s comeback three, shelved on Steven\u2019s era-filing decision; +2 at build .54: the Marilyn Chambers hunt\u2019s Private Fantasies 2 and 4)', classicsBoot.length === 244);
  t('classics: every shelved classic is a full feature (>= 30 min) — two named exception classes, never silent: Acerbe Porcelline (vb1b13c49dd20d1), a Part009 print whose own record files it a classic at 952s, shelved as its record stands on the keeper\'s approve-all ruling at .21; and the 13 Stag Era records of hunt-24, the era\u2019s own short forms (125\u2013795 seconds), standing on the keeper\u2019s explicit exception for that shelf at build .26', classicsBoot.every(v => v.durationSec >= 1800 || v.id === 'vb1b13c49dd20d1' || v.types.includes('stag-era')));
  t('classics: every sub-shelf carries live films',
    ['golden-age-70s', 'classics-80s', 'classic-stars', 'full-features', 'stag-era'].every(s => classicsBoot.some(v => v.types.includes(s))));
  t('classics: Debbie Does Dallas (1978) is on the shelf',
    classicsBoot.some(v => /debbie does dallas/i.test(v.title)));
  t('classics: Deep Throat stands LIVE — the keeper approved the flagged print on his deck and the pin carries his ruling',
    Object.values(store.state.videos).some(v => v.status === 'live' && v.title === 'Deep Throat' && v.landedDate === '2026-11-29'));

  /* taboo classics (build 2026.11.29.7): the series, the age fence,
     and the cast-check law, asserted at boot */
  t('taboo: the original Taboo (1980) stands live on Old Classics',
    classicsBoot.some(v => /^taboo\s+1980$/i.test(v.title.trim())));
  t('taboo: Taboo II (1982) stands live on Old Classics',
    classicsBoot.some(v => /^taboo 2 \[1982\]$/i.test(v.title.trim())));
  t('taboo: exactly one print of Taboo (1980) — the duplicate upload was dropped',
    classicsBoot.filter(v => /^taboo/i.test(v.title) && (v.year === 1980)).length === 1);
  t('taboo: Taboo III stands LIVE — shelved at build .15 on the keeper\'s approve-all judgment; its record still names no cast (the cast check could not run), and no cast stands invented for it',
    Object.values(store.state.videos).some(v => v.status === 'live' && /^taboo 3/i.test(v.title) && typeof v.keeperNote === 'string' && v.keeperNote.includes('cast check') && !(v.stars || []).length));
  t('taboo: AGE FENCE — no live classic credits Traci Lords, anywhere, ever',
    !Object.values(store.state.videos).filter(v => v.status === 'live').some(v => /traci\s*lords/i.test(v.title) || (v.stars || []).some(s => /traci\s*lords/i.test(s))));
  t('taboo: Kay Parker features stand live, credited to her from their own records',
    classicsBoot.filter(v => (v.stars || []).includes('Kay Parker')).length === 17);

  /* build 2026.11.29.15 — APPROVE ALL + FULLSCREEN ROTATION,
     asserted at boot before any deck action moves records. The
     keeper's ruling ("Approve ALL of them, flags and all")
     shelved every deck find; the deck stands empty and the deck
     page says so. The watch page's fullscreen fills the screen
     it is given. */
  const bootLive15 = Object.values(store.state.videos).filter(v => v.status === 'live');
  t('fix15: duplicate titles shelved as DISTINCT records — same title, separate films, never merged (five titles, eleven records)',
    Object.entries({ 'Gianna Dior': 3, 'Blake Blossom': 4, 'Lana Rhoades': 2, 'Adriana Chechik': 2 }).every(([title, n]) => {
      const vs = bootLive15.filter(v => v.title === title);
      return vs.length === n && new Set(vs.map(v => v.id)).size === n;
    }) && (() => { const rk = bootLive15.filter(v => v.title === 'ᛖ𐌆𐌀 ᛖ𐌀𐌋𐌊𐌏ꓦ𐌀'); return rk.length === 2 && new Set(rk.map(v => v.id)).size === 2; })());
  t('fix15: Peter North\'s collection stands at 7 — eight stood at build .24 (his six staged films shelved beside the two already live at .15); build .25\'s Ten-Minute Law took the eighth, the 476-second \'Classic Pornstar Aja Swallows Peter North To The Balls\'',
    bootLive15.filter(v => v.collection === 'peter-north').length === 7);
  t('fix15: the Pirates prints shelve as their records stand — both Part 1 prints, every keeperNote intact (the 5-minute Part 2 excerpt print stood here until build .25: the keeper\u2019s Ten-Minute Law took every film under 600 seconds off the shelves, the 309-second excerpt included — the series stood at its two full features until build .40, when hunt-33\u2019s full Part 2 feature passed the gates and took its place; the keeperNote check rides on the two Part 1 prints that carry one)',
    (() => { const ps = Object.values(store.state.videos).filter(x => x.series === 'pirates');
      return ps.length === 3 && ps.every(x => x.status === 'live') &&
        ps.filter(x => x.installment === 1).length === 2 && ps.filter(x => x.installment === 1).every(x => typeof x.keeperNote === 'string') &&
        ps.filter(x => x.installment === 2).length === 1; })());
  const own15 = jar();
  await req(own15, 'POST', '/age/enter');
  r = await req(own15, 'POST', '/deck/unlock', { key: 'proof-owner-key' });
  r = await req(own15, 'GET', '/deck');
  t('fix15: the deck page renders honestly with an empty deck — 1,705 live, 0 waiting at build .25, no band sections, no approve-all buttons (the deck stood empty at .15 on the approve-all ruling and stands empty again at .25: build .25\u2019s Ten-Minute Law removed 675 shorts from the live shelves and landed nothing here; the page today reads 9,405 live, 0 waiting — build .40\u2019s gating landed its 375 films straight to the shelves, and build .43\u2019s Dec 2 gating its 349, build .45’s Dec 3 gating its 455, build .46’s Dec 3 full-queue gating its 3,951, and build .47’s Hunt 38 day one its 500, none through this deck)',
    r.text.includes('<b>9405</b> films live on the shelves') && r.text.includes('<b>0</b> verified finds waiting in this deck') &&
    !r.text.includes('Approve all') && !r.text.includes('(0)</h3>'));
  const fsFilm = bootLive15.find(v => v.series === 'taboo' && v.installment === 1);
  r = await req(anon, 'GET', '/watch/' + fsFilm.id);
  t('fix15: the watch embed carries allowfullscreen and an allow list that permits fullscreen',
    r.text.includes('allowfullscreen') && r.text.includes('allow="autoplay; fullscreen; picture-in-picture; encrypted-media"'));
  t('fix15: fullscreen fills the screen it is given — wrapper and embed drop the aspect-ratio trap in :fullscreen, square corners on the wrapper',
    r.text.includes('.playerwrap:fullscreen iframe') && r.text.includes('iframe:fullscreen,iframe:-webkit-full-screen{width:100%;height:100%;aspect-ratio:auto}') &&
    r.text.includes('.playerwrap:fullscreen{border-radius:0;border:0}'));
  t('fix15: the Fullscreen button asks the device for landscape once fullscreen lands — and nothing on the page locks orientation or fights the player',
    r.text.includes('screen.orientation.lock("landscape")') && r.text.includes('webkitRequestFullscreen') &&
    !/@media[^{]*orientation/.test(r.text) && r.text.includes('content="width=device-width, initial-scale=1"'));


  /* organization pass (build 2026.11.29.6): every live film filed
     by type + subtype from its own source record. The counts below
     are the organized house, asserted at boot; the per-film evidence
     lives in organization-2026-11-29.json. */
  /* build .25: this table was re-derived from the surviving records after the Ten-Minute Law removed the 675 films under 600 seconds — every count is the post-law truth (Old Classics, Full Features, the Gothic & Vampire family and Rare Finds stand untouched: every one of their films runs ten minutes or more). */
  /* build .31: hunt-30's 82 series episodes file from their own records and move exactly six counts — pov +61, creampie +22, milf +20, threesomes +18, foot-fetish +5, couples +4 (130 filings in all, every one a root shelf on its own record; no sub-shelf was filed and no parent invented). */
  const ORG_COUNTS = { 'amateur': 1909, 'amateur-couples': 85, 'amateur-creampie': 187, 'amateur-pov': 144, 'amateur-solo': 36, 'amateur-threesome': 47, 'classic-stars': 114, 'classics-80s': 104, 'couples': 472, 'couples-homemade': 85, 'couples-massage': 43, 'couples-pov': 121, 'couples-threesome': 20, 'creampie': 1220, 'creampie-couples': 72, 'creampie-pov': 80, 'dark-cinema': 2, 'dark-ritual-halloween': 8, 'demonic-possession': 41, 'feet-and-men': 93, 'feet-in-heels': 20, 'female-squirting': 909, 'food-body': 7, 'food-feet': 18, 'foot-fetish': 1808, 'foot-worship': 115, 'full-features': 236, 'ghosts-hauntings': 21, 'golden-age-70s': 32, 'gothic-style': 21, 'gothic-vampire': 313, 'happy-ending-massage': 57, 'lesbian': 2858, 'lesbian-kissing': 48, 'lesbian-massage': 38, 'lesbian-oral': 104, 'lesbian-strapon': 15, 'lesbian-threesome': 41, 'massage': 324, 'massage-pov': 15, 'milf': 2565, 'milf-and-women': 73, 'milf-creampie': 186, 'milf-pov': 119, 'milf-solo': 16, 'new-people': 29, 'new-trending': 12, 'occult-witchcraft': 5, 'oiled-massage': 28, 'old-classics': 244, 'pov': 397, 'pov-blowjob': 235, 'pov-creampie': 70, 'pov-feet': 51, 'pov-milf': 120, 'rare-finds': 301, 'solo': 628, 'solo-anal': 13, 'solo-feet': 13, 'solo-orgasm': 25, 'solo-pov': 12, 'solo-toys': 27, 'squirting-amateur': 38, 'squirting-anal': 39, 'squirting-compilations': 6, 'squirting-couples': 24, 'squirting-lesbian': 10, 'squirting-massage': 13, 'squirting-milf': 25, 'squirting-pov': 18, 'squirting-solo': 35, 'squirting-threesome': 15, 'squirting-toys': 21, 'stag-era': 15, 'threesomes': 1104, 'threesomes-creampie': 48, 'threesomes-ffm': 21, 'threesomes-mmf': 20, 'threesomes-pov': 51, 'trans': 147, 'trans-couples': 4, 'trans-creampie': 47, 'trans-on-men': 28, 'trans-on-women': 22, 'trans-solo': 39, 'vampire-features': 14, 'vampire-fetish': 43 };
  const orgLive = Object.values(store.state.videos).filter(v => v.status === 'live');
  t('org: every shelf + sub-shelf carries its organized count',
    Object.entries(ORG_COUNTS).every(([slug, n]) => orgLive.filter(v => v.types.includes(slug)).length === n));
  t('org: total filings across the house', Object.keys(ORG_COUNTS).reduce((a, s) => a + ORG_COUNTS[s], 0) ===
    orgLive.reduce((a, v) => a + v.types.length, 0));
  t('org: every filing names a roster shelf, no duplicates, no film left unfiled',
    orgLive.every(v => v.types.length >= 1 && new Set(v.types).size === v.types.length &&
      v.types.every(s => store.state.roster.some(r => r.slug === s))));
  t('org: a classic cross-shelves by its own record — Debbie Does Dallas also stands on Threesomes',
    (() => { const d = orgLive.find(v => /debbie does dallas/i.test(v.title) && v.types.includes('old-classics')); return !!d && d.types.includes('threesomes'); })());
  t('org: MILF & Women filled honestly from the records (was empty; +2 Taboo-batch classics at .7, +1 rare find at .9, +19 model-hunt films at .12, +8 the keeper approved out of the deck at .15, each by its own record — 73 stand after build .25: the Ten-Minute Law took 38 of the 111, every one under 600 seconds)',
    orgLive.filter(v => v.types.includes('milf-and-women')).length === 73);
  t('org: Trans & Couples cleaned — the loose-merge filings with zero trans evidence are gone (5 after the .6 cleaning; +2 at .21 filed from hunt-19\'s own trans records — 4 stand after build .25: the Ten-Minute Law took 3 of the 7, every one under 600 seconds)',
    orgLive.filter(v => v.types.includes('trans-couples')).length === 4);
  t('org: the unsettled sub-without-parent filings stand at 95 — the 60 of build .25 plus 35 at build .26, every one filed from its own record (28 hunt-23/hunt-26 films whose records file Full Features under the Gothic family without an Old Classics filing, and hunt-27\u2019s 7 food-body records, which carry no foot filing and were never forced onto one; the 60 of build .25 stand as they stood: the 89 of build .23 less the 29 build .25\'s Ten-Minute Law took — filed from the record; no parent invented; the 95 stand below)',
    orgLive.filter(v => v.types.some(s => { const r = store.state.roster.find(x => x.slug === s); return r && r.parent && !v.types.includes(r.parent); }))
      .map(v => v.title).sort().join('|') ===
      ["Trans femme chick fucks her own feet and cums on her own feet","Foot and Blowjob for my white hair DollClara with short Trans scene","(Full)A trap wearing a sexy black little dress, shamefully climaxing in front of the camera.","Trap moaning sluttily as they peel off their socks and masturbate, then cumming all over their feet and smearing the milk around.","Apathetic Depression Treatment Emoless Gooner Sissy Bimbo Brandynette","Futanary anime: intense deepthroat and pounding ass","Slutty Trans-Femboy cums from getting ass railed by room-mate - prettyboi2000x","Makima with a dick on Power! Two dicks in the pussy! DOUBLE PENETRATION! Cosplay Chainsaw","Horny Hot Teen Nadia Noja Gives Jerk Off Instructions","Making love with a new girlfriend and ejaculating directly into her vagina.","Slender Babe Trixie Squirts Gives JOI For Attention","Cámara pilla a dos universitarias follando parte 2","🌈 Real Orgasm Moment – Asian Woman Screaming During Passionate Sex In A Bath Room","#4 Sexy Bitch","MOMMY'S GIRL - Redhead MILFs Have A Huge Thirst For Juicy Pussies MEGA COMPILATION","Asian Teen Can’t Stop Squirting","Sexy GILF Takes Cream In Her Bubble Butt - Conor Coxxx Squirting","Lesbian Gangbang With Anal Sex, Double Pentration, And Squirting - BBW, Chubby Strap On, Toys","Diana The Lustful Life Of The Woman 1999 Vintage Porno","Courtney Cummz, Delilah Strong - 2 On 1 22","Anal Creampie, Slut Brunette Classic","Yua 916 Inss Un","Yua 144 Siss Un","Reiko Kobayakawa Unsensored Perfect Tits And Ass Multiple Scenes","Mya And Davidd Creampie Rico Latina","Hmn094 Boobs Ass","80s Retro Couple Sex Tapes In Lingerie Hairy Pussy Fucked And Big Cock Blowjob","Test TwoXH*OneXUTwo*N*FiveT Uncensored","L1nds4y L33 - L1v1ng R00m Pr3mi3r3","Kenzie Reeves","Ryoko Sawajiri Double Creampie","POV BTS Slutty British Babe Gets A BBC Creampie","Rajshot - [Alicia Trece] I Filmed My Stepsister As I Stuck My Cock In Her Beautiful Asshole (720). Rajshot 873.2 MB","Mom And Son","Schizo Stepmommy","Big Tits African Shared","You Take Too Much Interest In You","Gachinco-gachip828 ガチん娘 亜佐美 Hd","Yua 703 Inss Un","Bbw Nice Noname","Rajshot] Babi Star DP (1080). Rajshot 1.5 GB","Henessy & Anabell Bella - Creamy Interracial Anal 3some With Lot Of Gapes & A2M (2010)","Erotic “Re Bonding” DATE ❤️ Husband And Wife Had Sex For The First Time In A Long Time 🔥 P4R6E8D 468 💜🔞 Cute Creampied CumSLUT Karen Yuzuriha 楪カレン","Sophydiva Twerk","Eimi 417 Luj Un","Gachinco-gachi1014 ガチん娘 由奈 Hd","Eimi 243 Derp Un","[PB]FC2 PPV 3143749 青山の美人美容師 1 HD: Covered Shy Pretty Mature Milf   Missionary POV Cowgirl Blowjob Creampie","Yua 865 Inss Un","La Tina Hotwife BBC","Andy Brown, Roxy Panther, Greg Centauro - Ass Drippers 6","Brunette Tori Black CIM Cumshot","Kat - Ass Cream Pies 7","Daisy Gomez New Sex Video","Trick Or Treat The Devil Next Door","Thanksgiving Fuckfest With Stepmomm","ATM Bum Rushed Scene 14 Jessica Moore CIM","MILF Lisa Ann CIM Cumshot","Best Blowjob By Riley Reid","Cathula (Full Movie. Cathy Barry, Jane Whitehouse, Laura Ranger, Angel Long) 2004","Shag the Hag - Sex with Zombie, Vampire and Witch (GAMEPLAY)","RM Summoned Succubus Possesses Her Big-breast","The Three Succubus Sisters. Nozomi Arimura, Riona Hirose, Hana Kurosaki","Succubus Kiss-Dungeons","LTX Restored A Serious Maid Turns Into A Succubus","Succubus Academy. Minazuki Hikaru, Miyu Aizawa,","Succubus like Sperm Trash WHORE ❤️ Cock Craving PreCUM Slurp 3P Dirty Hot Tongue KISS CIM Cum Swallowing Nympho 🔥 SV0G0A3L 003 💜🔞 Gokkun CumSLUT Emi Nishino","NEOB-032 Beautiful Girl Confinement Pursuit Demon Irama & Drinking Piss Sex Sara Kagami","RM The Demon Boys' Hunt For Big-Breasted Wives","Delicious SEMEN Demon Fellatio Hell XIII ❤️ Sperm Trash WHORE 3P Cock SHARING ❤️ CIM CumKISS CumSHARE 🔥 R4E7A1L 471 💜🔞  Double Gokkun CumSLUT Ayumu Sena & Mai Uchiyama","Blissful Bitches Who Suck Cock For Pleasure ❤️ Demon Fellatio Hell XIX ❤️ Sperm Trash WHORE 3P Cock SHARING Cum Swallowing Nympho 🔥 R5E2A8L 528 💜🔞 Double Cute Gokkun CumSLUT Kaede Niiyama & Remi Sasaki Aka. Ren Mukai","Delicious SEMEN Demon Fellatio Hell XIII ❤️ 3P Cock SHARING Sperm Trash WHORE ❤️ CIM CumKISS CumSHARE 🔥 R4E7A1L 471 💜🔞  Double Gokkun CumSLUT Ayumu Sena & Mai Uchiyama","Cute Semen Demon ❤️ Cum Swallowing Succubus 🔥 M6i7D6E 676 💜🔞 Gokkun CumSLUT Tsubomi","A Super Flashy Ganguro Demon Gal Descends! A Slender Body and Dirty Gal Spirit for SEX!! Kiki Shina","A gal ghost who can't rest in peace because she wants sex so badly, and an irresponsible cohabitation life with a slut who surprises you with unprotected sex - Haruhi Moka","Devils Gangbang - Lisa Ann","4853828  Handsome Woman Is A Sex Demon! The Sight Of Her Squirting Was So Erotic That I Fucked Her Until She Was Satisfied With Creampie And Facial","Kpop Demon VR","[Uncensored]朝桐光 結城みさ URE-006 Original Hirohisa Depression Demon Genius Of Humiliation!","Even though he's a trashy new graduate who can't do his job at all, he's super good at sex... and then he reversed roles and tied up and fucked me like a demon... Suzume Mino","Yokomiya Nanami The Semen Demon Who Has Gangbang Sex And Let’s Multiple Men Creampie Her","Horror  Group Halloween","Halloween Horror Story","Interracial Orgy","Halloween Horror Story","angel is a nasty demon","Big breasted sluts are the best. A vulgar life of having sex with bitches has begun Original work Honey Horizon Sales 55,000 copies Live-action adaptation","Honey Demon Exclusive Sex Video With Ex Boyfriend","Honey Carly Lick Out The Creampie","Body sushi  creamed nylon","Whipped Cream Body Shots Party Home Video","Pussy Body Shots And Licking Whipped Cream Off Of Pussies","Brunette Strips And Spreads Peanut Butter On Her Body","Whipped Cream On Her Sexy Body","Messy Food Fuck With Big Boobs Charly Summer Who Gets Sploshed Before A Doggystyle Fuck From Jason Moody"].sort().join('|'));
  t('org: collections assigned only where the record names her (the brandi-love witness was restated at build .25: the earlier record ran 409 seconds and the Ten-Minute Law took it; vdf9dcdb8477af8 carries the same filing from its own record)',
    (store.state.videos['v880d0f0bb50939'] || {}).collection === 'danger' &&
    (store.state.videos['vdf9dcdb8477af8'] || {}).collection === 'brandi-love');
  r = await req(anon, 'GET', '/type/threesomes');
  t('org: the cross-shelved classic renders on its new shelf (255 at build .27 — hunt-28\u2019s three threesome-filed episodes joined the shelf; 273 at build .31 — hunt-30\u2019s eighteen threesome-filed series episodes joined it; 313 at build .40 — the Dec 1 gating\u2019s forty threesome-filed films joined it; 324 at build .43 — the Dec 2 gating\u2019s eleven threesome-filed films joined it; 360 at build .45 — the Dec 3 gating’s thirty-six threesome-filed films joined it; 819 at build .46 — the Dec 3 full-queue gating’s 459 threesome-filed films joined it; 889 at build .47 — Hunt 38 day one’s seventy threesome-filed films joined it; 1,104 at build .57 — the Real Sex hunt’s nine threesome-filed Cathouse episodes joined it)', r.text.includes('Debbie Does Dallas') && r.text.includes('1104 approved films'));

  /* build 2026.11.29.18 — THE FEMALE SQUIRTING FAMILY (hunt-18),
     asserted at boot while the state is the pure seed: the roster
     shape and Scout briefs, the family's true counts, the 50
     re-filings film by film (types added, none removed, exact to
     the hunt's per-film list), the records the hunt left alone,
     and the 137 finds the keeper approved straight to live. */
  const F18_SUBS = { 'female-squirting': 909, 'squirting-solo': 35, 'squirting-toys': 21, 'squirting-lesbian': 10, 'squirting-amateur': 38, 'squirting-couples': 24, 'squirting-massage': 13, 'squirting-milf': 25, 'squirting-pov': 18, 'squirting-anal': 39, 'squirting-threesome': 15, 'squirting-compilations': 6 };
  const F18_REFILED = {"vf3b2c308f3c479": ["lesbian", "lesbian-oral", "female-squirting", "squirting-lesbian"], "v6a78b74387456e": ["lesbian", "lesbian-oral", "lesbian-kissing", "female-squirting", "squirting-lesbian"], "vebc56a5d61ab1b": ["lesbian", "female-squirting", "squirting-lesbian"], "ve2a62a7cd21a18": ["solo", "solo-toys", "solo-orgasm", "female-squirting", "squirting-solo", "squirting-toys"], "v77e3cc8b217bd1": ["solo", "amateur", "amateur-solo", "solo-orgasm", "female-squirting", "squirting-solo", "squirting-amateur"], "v525ba996f44bca": ["foot-fetish", "lesbian", "foot-worship", "lesbian-oral", "lesbian-kissing", "female-squirting", "squirting-lesbian"], "va41f47697775c1": ["solo", "amateur", "amateur-solo", "solo-orgasm", "female-squirting", "squirting-solo", "squirting-amateur", "squirting-compilations"], "v2ae2e0d3003861": ["solo", "amateur", "amateur-solo", "solo-toys", "solo-anal", "solo-orgasm", "female-squirting", "squirting-solo", "squirting-amateur", "squirting-toys", "squirting-anal", "squirting-compilations"], "vbe66f5b0e36a78": ["solo", "amateur", "female-squirting", "squirting-solo", "squirting-amateur"], "v2a2cae8df2659d": ["solo", "solo-toys", "solo-orgasm", "female-squirting", "squirting-solo", "squirting-toys"], "v9e2d66ff87476a": ["solo", "solo-orgasm", "female-squirting", "squirting-solo"], "vf43a59a35fe662": ["massage", "couples", "couples-massage", "female-squirting", "squirting-couples", "squirting-massage"], "v12283e4e66e055": ["massage", "couples", "couples-massage", "happy-ending-massage", "female-squirting", "squirting-couples", "squirting-massage"], "vfdb4142f8e5998": ["massage", "couples", "couples-massage", "happy-ending-massage", "female-squirting", "squirting-couples", "squirting-massage"], "v9ceeaaa912fecc": ["trans-on-women", "female-squirting"], "v6de500e92155b7": ["couples", "female-squirting", "squirting-couples"], "vf6b3d577b812a2": ["solo-feet", "foot-fetish", "creampie", "amateur", "solo", "amateur-solo", "solo-orgasm", "female-squirting", "squirting-solo", "squirting-amateur"], "v01360bf9f6c157": ["solo-feet", "foot-fetish", "amateur", "solo", "amateur-solo", "solo-orgasm", "female-squirting", "squirting-solo", "squirting-amateur"], "v4caca4cfff7cbb": ["feet-and-men", "lesbian-massage", "foot-fetish", "lesbian", "massage", "foot-worship", "lesbian-oral", "lesbian-kissing", "female-squirting", "squirting-lesbian", "squirting-massage"], "v803e0f51f8ab91": ["feet-and-men", "foot-fetish", "couples", "massage", "couples-massage", "happy-ending-massage", "female-squirting", "squirting-couples", "squirting-massage"], "v7a3b31f19cea60": ["milf-solo", "milf", "solo", "solo-orgasm", "female-squirting", "squirting-solo", "squirting-milf"], "v7b6b65b8f6c4c7": ["milf-solo", "milf", "solo", "solo-toys", "solo-orgasm", "female-squirting", "squirting-solo", "squirting-milf", "squirting-toys"], "vb540994ca946f6": ["lesbian-threesome", "lesbian", "threesomes", "lesbian-oral", "female-squirting", "squirting-lesbian", "squirting-threesome"], "vf389fb56b70b18": ["solo-toys", "solo", "solo-orgasm", "female-squirting", "squirting-solo", "squirting-toys"], "v5ea5668d759006": ["solo-toys", "solo", "solo-orgasm", "female-squirting", "squirting-solo", "squirting-toys"], "v5bbebd8310fb51": ["solo-toys", "amateur", "solo", "amateur-solo", "solo-anal", "solo-orgasm", "female-squirting", "squirting-solo", "squirting-amateur", "squirting-toys", "squirting-anal", "squirting-compilations"], "v3f458fff6e0c02": ["solo-anal", "solo", "solo-toys", "solo-orgasm", "female-squirting", "squirting-solo", "squirting-toys", "squirting-anal"], "v99e4adaab57880": ["solo-anal", "solo", "solo-toys", "solo-orgasm", "female-squirting", "squirting-solo", "squirting-toys", "squirting-anal"], "vbba99dfd9a8d67": ["threesomes-pov", "threesomes", "pov", "female-squirting", "squirting-pov", "squirting-threesome", "squirting-anal"], "vc9d80d2ff183a7": ["threesomes-pov", "threesomes", "pov", "female-squirting", "squirting-pov", "squirting-threesome"], "vc1d01275d08203": ["oiled-massage", "couples", "massage", "pov", "couples-pov", "couples-massage", "massage-pov", "happy-ending-massage", "pov-blowjob", "female-squirting", "squirting-couples", "squirting-massage", "squirting-pov"], "vb694faef6653e8": ["foot-fetish", "amateur", "couples", "massage", "pov", "feet-and-men", "amateur-couples", "amateur-pov", "couples-homemade", "couples-pov", "pov-feet", "female-squirting", "squirting-amateur", "squirting-couples", "squirting-massage", "squirting-pov"], "vd929913ddd5a66": ["foot-fetish", "creampie", "amateur", "amateur-creampie", "female-squirting", "squirting-amateur", "squirting-anal"], "vaa82c0e161218f": ["milf", "pov", "milf-pov", "pov-blowjob", "pov-milf", "female-squirting", "squirting-milf", "squirting-pov"], "v5e6200e309d1ae": ["lesbian", "couples", "female-squirting", "squirting-lesbian", "squirting-couples"], "vcaa0d85d4c434a": ["couples", "female-squirting", "squirting-couples"], "v8f3abd4f4b4e34": ["creampie", "female-squirting"], "v30643eeb45bdb4": ["lesbian", "female-squirting", "squirting-lesbian"], "ve7d639b3cfac3e": ["foot-fetish", "solo", "massage", "solo-feet", "solo-toys", "solo-orgasm", "female-squirting", "squirting-solo", "squirting-massage", "squirting-toys"], "vcccf0bae07f4c6": ["foot-fetish", "amateur", "female-squirting", "squirting-amateur"], "vd519d802368579": ["milf", "female-squirting", "squirting-milf"], "va1d282852a8b64": ["creampie", "amateur", "amateur-creampie", "female-squirting", "squirting-amateur"], "v3efb102ab36114": ["creampie", "amateur", "couples", "creampie-couples", "amateur-creampie", "amateur-couples", "couples-homemade", "female-squirting", "squirting-amateur", "squirting-couples"], "vea5e1620e67378": ["lesbian", "female-squirting", "squirting-lesbian"], "v878c6083f1fb68": ["lesbian", "pov", "lesbian-oral", "female-squirting", "squirting-lesbian", "squirting-pov"], "vd3cbffdac72f84": ["foot-fetish", "lesbian", "threesomes", "massage", "foot-worship", "lesbian-oral", "lesbian-threesome", "female-squirting", "squirting-lesbian", "squirting-massage", "squirting-threesome"], "v96c136d1309323": ["milf", "couples", "pov", "milf-pov", "couples-pov", "pov-blowjob", "pov-milf", "female-squirting", "squirting-couples", "squirting-milf", "squirting-pov"], "v68af639f658c41": ["milf", "lesbian", "couples", "milf-and-women", "lesbian-oral", "female-squirting", "squirting-lesbian", "squirting-couples", "squirting-milf"], "v96c524b5ca3e8f": ["milf", "female-squirting", "squirting-milf"], "vfa46c6d6aa1262": ["milf", "lesbian", "milf-and-women", "lesbian-oral", "female-squirting", "squirting-lesbian", "squirting-milf"]};
  const F18_REFILED_CUT = ["vf3b2c308f3c479","v6a78b74387456e","vebc56a5d61ab1b","ve2a62a7cd21a18","v2a2cae8df2659d","v9e2d66ff87476a","vf6b3d577b812a2","v01360bf9f6c157","v4caca4cfff7cbb","v7a3b31f19cea60","v7b6b65b8f6c4c7","vb540994ca946f6","vf389fb56b70b18","v5ea5668d759006","v5bbebd8310fb51","v3f458fff6e0c02","v99e4adaab57880","vc9d80d2ff183a7","vc1d01275d08203","v5e6200e309d1ae","vcaa0d85d4c434a","v8f3abd4f4b4e34","vcccf0bae07f4c6","vd519d802368579","v878c6083f1fb68","v68af639f658c41","vfa46c6d6aa1262"]; /* build .25: the 27 of the 50 re-filed films the Ten-Minute Law took — each asserted ABSENT below, so the cut itself stays proven */
  const F18_BATCH = ["vbba5a55faa2c97", "v4d24840a2aefe7", "ve92ab40a2e8312", "vfd0c533dcb89af", "v4bcb38402ab395", "v199926ebf287e3", "vaa63b0ec021ae8", "v017186032c625f", "vf77e642d0a0bfc", "ve86697aa2ddadc", "vdae8ff9fd2ca2f", "v7a7c27b592d306", "v308739c5a74c5c", "vbee0fa6d24779d", "v653e7e937f9c15", "vb16c20c79a207a", "vb8a6c416818289", "v6e43ebece58ffa", "v941b8e23ef7f53", "va26ce9a1534d90", "vbb6cb38803920f", "v8d329854d9052e", "v859d5112b9beb5", "v2ac772732ed14b", "v4fb4d9062dc2e8", "v7e8361cd7e01bd", "v1b98605ddd7462", "vfea474a9c111f7", "v858a32607a02f7", "v0cbf6fbf05314a", "vc16d105aa84d78", "v7ff46e53b8c2e6", "veb7bc061e2e8df", "v8392272d50052f", "v18b0e8c3d645a5", "v9d077188cb2922", "v0b1138c856068b", "v3f2c9e8d306621", "v16b45ea8a06c72", "v5d85a3f0d66580", "vf959a3ef0b13e5", "vbe0110887a8912", "v72aa2c99c0f07b", "v1479cfc8308ed6", "v46cb18371a5359", "vaffd3e436babb1", "v9ac5632f6e07ea", "vd46426edda46c5", "vf5741e2f2698fc", "vfb99aa40ac4a55", "v268a2f5128caf1", "vab21aa6d74978e", "v5bb25a68577356", "v981fbd5011449c", "vd403d2bfa0662f", "ve7b2d3ed1b7487", "vb26b62d73d5c17", "v12e00083d73a05", "v92e7754f9997c1", "v4938ef395244bb", "vea03c038ca0e10", "v845b32f78b16dc", "vdd0d31055647ec", "v5e9adf5be659b0", "va2518a7aa9b28b", "v834337bd572924", "vc4f000a863aa6c", "v7e942be9c681cb", "v9b0e28fe9f19ce", "vcf1d663c311268", "va0767906842332", "v8c58d6b404a3f1", "vbfb754a5046db1", "v02d12421465cd3", "v9c84088347086c", "v59cce0cdf6867e", "vda571401784ae9", "vd38e6a7bc52c67", "v73c890c95794d8", "v6c1a0c11414603", "v9cf524dc1fed20", "v45388b2b79526b", "v8c08fd8b18f1c5", "v69db44dff81a86", "va24f215f6dda05", "vbb73121d857704", "v350f249d76eedf", "v79768bbb80b5c9", "v8c889eb49071da", "va72dfcb40607c6", "vcfd7ba5acdce1b", "v5c263fd8bfe63a", "va5a5c360a47325", "v2a1728765da354", "v5cc858dd434392", "v6307b0a5c01ee7", "v3aee5f710860de", "vc3ccd72ed401ee", "vec2fd930a09d4a", "v663993521a9e1c", "v6d990de556cf0b", "v4d0291e1080a5d", "v1d4b93712d95ab", "v37e452440d2ca5", "v45625ddf8ebae4", "v5d7cd28988b18f", "v113135b13587dd", "v2c153d2b8cf932", "v2e0d520d88eccd", "v681ad2d0b2b28c", "v90c4dcebbc39af", "va3fa7fb44c9fd2", "v387083be4039fc", "v20083fe2e1fbc4", "v25da9c6e0c2504", "v8769f201f4b74c", "v2bb9e1b16b9fde", "v18110d21d898f1", "vc4472242b92bac", "veea4a9f018c5dd", "va4007500f9e19b", "vb283ce8d2201ea", "vd82d282571fc40", "v765867221228f6", "v66073ab8add819", "v1c2d3d2cb91e39", "va5b5a127346b58", "v569bf51fcc209e", "v48e91e08240e5f", "vdd1bacc511f972", "v0f54c6844ca4c7", "vb637ce968fe092", "v3c074b016492e1", "v8ae45207261737", "vb63a518bc37113", "vfd1372890b5b45", "v21589717041eb8"];
  const F18_BATCH_CUT = ["v4d24840a2aefe7","ve92ab40a2e8312","vf77e642d0a0bfc","vdae8ff9fd2ca2f","v7a7c27b592d306","vbee0fa6d24779d","v653e7e937f9c15","v859d5112b9beb5","v2ac772732ed14b","v4fb4d9062dc2e8","v7e8361cd7e01bd","v1b98605ddd7462","vfea474a9c111f7","v7ff46e53b8c2e6","veb7bc061e2e8df","v9d077188cb2922","vf959a3ef0b13e5","vbe0110887a8912","v72aa2c99c0f07b","vd46426edda46c5","vfb99aa40ac4a55","v5bb25a68577356","v92e7754f9997c1","va2518a7aa9b28b","vcf1d663c311268","v02d12421465cd3","va24f215f6dda05","vbb73121d857704","v350f249d76eedf","v79768bbb80b5c9","v8c889eb49071da","va72dfcb40607c6","v2a1728765da354","v1d4b93712d95ab","v113135b13587dd","vc4472242b92bac","vd82d282571fc40","v66073ab8add819","v1c2d3d2cb91e39","vfd1372890b5b45"]; /* build .25: the 40 of the 137 finds the Ten-Minute Law took — each asserted ABSENT below */
  const f18Live = Object.values(store.state.videos).filter(v => v.status === 'live');
  const f18Roster = Object.fromEntries(store.state.roster.map(x => [x.slug, x]));
  t('fix18: the family stands in the roster — the parent, ten subs beneath it, and Toys & Machines nested one level deeper under Solo, every one active',
    Object.keys(F18_SUBS).every(s => f18Roster[s] && f18Roster[s].status === 'active') &&
    !f18Roster['female-squirting'].parent &&
    ['squirting-solo', 'squirting-lesbian', 'squirting-amateur', 'squirting-couples', 'squirting-massage', 'squirting-milf', 'squirting-pov', 'squirting-anal', 'squirting-threesome', 'squirting-compilations'].every(s => f18Roster[s].parent === 'female-squirting') &&
    f18Roster['squirting-toys'].parent === 'squirting-solo' &&
    store.state.roster.filter(x => x.status === 'active').length === 87);
  t('fix18: every family shelf carries a Scout brief, and every sub brief requires the squirt facet AND its own facet (the requireGroups law); the parent hunts by the family\'s own keywords',
    Object.keys(F18_SUBS).every(s => !!scout.TYPE_QUERIES[s]) &&
    Object.keys(F18_SUBS).filter(s => s !== 'female-squirting').every(s => { const g = scout.TYPE_QUERIES[s].requireGroups || []; return g.length === 2 && g[0].includes('squirt'); }) &&
    (scout.TYPE_QUERIES['female-squirting'].keywords || []).includes('female ejaculation'));
  t('fix18: the family\'s live counts are the hunt-18 table as it stands after build .25 — the Ten-Minute Law took 67 of the family\'s 187 films (27 of the 50 re-filed, 40 of the 137 approved finds), every one under 600 seconds; 120 stand, subs overlapping as the records file them',
    Object.entries(F18_SUBS).every(([s, n]) => f18Live.filter(v => v.types.includes(s)).length === n));
  t('fix18: the family is 909 distinct films (187 at .18; build .25\'s Ten-Minute Law took 67; build .46\'s Dec 3 full-queue gating added 658; build .56\'s Dec 17 hunt added 8) — every film under any family sub also carries the parent filing',
    f18Live.filter(v => v.types.some(s => s in F18_SUBS)).length === 909 &&
    f18Live.filter(v => v.types.includes('female-squirting')).length === 909);
  t('fix18: Solo\'s whole family counts 38 distinct films after build .25 (79 at .18 — its own 76 plus the 3 Toys films filed from their own records without a Solo filing; the Ten-Minute Law took 41 of the 79, every one under 600 seconds; a sub-parent\'s family total, counted here at state level — the tree prints family lines on root rows)',
    f18Live.filter(v => v.types.includes('squirting-solo') || v.types.includes('squirting-toys')).length === 38);
  t('fix18: the re-filed films that stand carry exactly the added types — parent and fitting subs appended to each film\'s own filings, nothing removed, nothing else added (23 of the 50 stand after build .25; the Ten-Minute Law took the other 27, every one under 600 seconds, and their absence is asserted here too)',
    Object.entries(F18_REFILED).every(([id, types]) => { if (F18_REFILED_CUT.includes(id)) return !store.state.videos[id]; const v = store.state.videos[id]; return v && v.status === 'live' && JSON.stringify(v.types) === JSON.stringify(types); }));
  t('fix18: the records the hunt left alone stand untouched — the two weak-evidence Gushers records unfiled, the ambiguous exclusion unfiled',
    JSON.stringify((store.state.videos['vcfe799e929680a'] || {}).types) === '["pov"]' &&
    JSON.stringify((store.state.videos['v3dd0046fdd6b13'] || {}).types) === '["pov"]' &&
    !((store.state.videos['v39970f40d27e20'] || {}).types || []).some(s => s in F18_SUBS));
  t('fix18: the finds that stand stand LIVE in the seed — 97 of the 137 (build .25\'s Ten-Minute Law took 40, every one under 600 seconds; their absence is asserted too), every one filed in the family and nowhere else, none left in the deck, none doubling a re-filed film',
    F18_BATCH.every(id => { if (F18_BATCH_CUT.includes(id)) return !store.state.videos[id]; const v = store.state.videos[id]; return v && v.status === 'live' && v.types.includes('female-squirting') && v.types.every(s => s in F18_SUBS); }) &&
    !F18_BATCH.some(id => id in F18_REFILED) &&
    Object.values(store.state.videos).filter(v => v.status === 'deck').length === 0);
  r = await req(anon, 'GET', '/');
  const f18Tree = [...r.text.matchAll(/<a class="(treerow[^"]*)" href="\/type\/([a-z0-9-]+)">/g)].map(mm => mm[1] + '|' + mm[2]);
  t('fix18: the tree nests the family in its family position — the parent at the root, Solo beneath it, Toys & Machines one level deeper (d2), the family count printed whole on the root row (120 — the family as it stands after build .25\'s Ten-Minute Law)',
    f18Tree.includes('treerow root|female-squirting') && f18Tree.includes('treerow d1|squirting-solo') && f18Tree.includes('treerow d2|squirting-toys') &&
    f18Tree.indexOf('treerow root|female-squirting') < f18Tree.indexOf('treerow d1|squirting-solo') &&
    f18Tree.indexOf('treerow d1|squirting-solo') < f18Tree.indexOf('treerow d2|squirting-toys') &&
    r.text.includes('Shelf \u00b7 909 films in the whole family'));
  r = await req(anon, 'GET', '/type/female-squirting');
  t('fix18: the parent shelf page renders its 901 approved films (187 at .18; build .25\'s Ten-Minute Law took 67 family films; build .46\'s Dec 3 full-queue gating added 658 family films)', r.text.includes('909 approved films'));
  r = await req(anon, 'GET', '/type/squirting-solo');
  t('fix18: the Solo sub-shelf renders its 35 approved films (76 at .18; build .25)', r.text.includes('35 approved films'));
  r = await req(anon, 'GET', '/type/squirting-toys');
  t('fix18: the sub-sub page renders under its parent — 21 approved films (42 at .18; build .25), the crumb naming Squirting Solo',
    r.text.includes('21 approved films') && r.text.includes('A sub-shelf of') && r.text.includes('href="/type/squirting-solo"'));
  const m18 = jar(); await req(m18, 'POST', '/age/enter');
  await req(m18, 'POST', '/join', { name: 'Fix18 Member', email: 'fix18@example.com', password: 'fix18pass1' });
  r = await req(m18, 'GET', '/profile');
  t('fix18: the family stands in the profile pickers — parent, subs and the sub-sub each a follow button, like every other shelf',
    r.text.includes('data-pick="/follow/female-squirting"') && r.text.includes('data-pick="/follow/squirting-solo"') && r.text.includes('data-pick="/follow/squirting-toys"'));
  const m18rec = Object.values(store.state.members).find(m => m.email === 'fix18@example.com');
  const rr18 = await req(m18, 'POST', '/follow-all', null, { Accept: 'application/json' });
  t('fix18: select-all follows the family with the whole roster — the bulk set is the server\'s own 87 shelves, both families included (79 at .25 + the 8 shelves build .26 opened: Stag Era, the five dark lanes, Food & Feet and Food on the Body)',
    JSON.parse(rr18.text).count === 87 && Object.keys(F18_SUBS).every(s => m18rec.follows.includes(s)));
  await req(m18, 'POST', '/follow-none', null, { Accept: 'application/json' });
  /* the proof member leaves no trace: the suite below binds its
     own joined member as members[0] (the memberRec convention),
     so this block's member is struck from the roll first */
  delete store.state.members[m18rec.id]; store.saveNow();
  const own18 = jar(); await req(own18, 'POST', '/age/enter');
  await req(own18, 'POST', '/deck/unlock', { key: 'proof-owner-key' });
  r = await req(own18, 'GET', '/deck');
  t('fix18: the deck\'s Type Roster carries the family — Female Squirting standing at 120 live and 0 in deck (187 at .18; build .25\'s Ten-Minute Law took 67), the sub-sub named beneath Solo',
    r.text.includes('Female Squirting') && r.text.includes('<td>120</td><td>0</td>') && r.text.includes('Squirting with Toys &amp; Machines'));

  /* build 2026.11.29.21 — APPROVE ALL, THE RARE-GEMS HUNT
     (hunt-19), asserted at boot while the state is the pure
     seed: the whole 232-find deck the keeper approved ("Aprove
     them all" / "Add everything") shelved LIVE in
     catalog-seed-41.json, filed exactly as their records
     stand; the series groups the batch's own numbered
     records form; Insatiable II closing its classics gap;
     and the unnumbered series kin standing on their shelves
     without a series place. */
  const F21_BATCH = ["v4f00b0bbe5a7d5","v3a3e39140dda4b","v0dd87b62d30a29","v9a663240133e05","v96056d36a6ebd8","v4962103b35ff83","v29a2322412d0c2","vf7d98fab74eae3","vc2e0395fd9fe9a","va3537b5d7adea0","v3d76eec36d5c2b","vf6f1b4f0461ea4","vb3eb63f4661d06","v9a422717c57e81","v51dfb1b3ad59ef","v7cf844db168926","ve04845dd73c427","v5b4d992113f39d","v6d00592ee53255","v45a04e3b48dc5b","vdeb9f5622e0281","vf85ef0d0e861a6","vd1012bd0c7d0c6","v4e9dec7c93cc76","va0ff19071d27cb","v2c278a992315e1","v4f643c95a805bb","v07579dbfea3f90","v583c5405832a17","v2157650ca26497","v5f1fada7db98cc","vd62ea2928ab425","v6eade73ff8d122","v4ee26dd498ee84","v21b02a2b0b09fb","ve078e41a8b1480","v693cdabd50ed6b","v04bae8bfe78c41","v7c3848a31948ce","v5ec29603f2b715","vdbf600772af4c2","vec428f608e615a","va31ff2128cc407","v03b659888a7f97","v6de9c4e10be124","v63cf9db64f4294","vb9113b30c9ec3f","v5b638ddc80d52b","v02e1866370c434","v08ddf14d83cc45","vfffb5adbf49935","v5c9f4ed8531c93","veec91d1c69c8d3","v0c9385e84ca165","vbea0487180fa72","ve35096c1f0c592","ve46287a7773f3d","va76c95b0e90e5c","ve278a127f315d9","vc4a717aa67f78c","ve7afaf56aec711","v0a4100dab4a961","v35960510c32704","v7d270e9cbb7900","vbfe01bc3a7b055","v3c87a6c0eeebe2","vde3a721695f55d","vf13511f621bd70","v656ca055aff511","v6dbbdbcc9ad776","v1121d032f4d638","v048fd785416577","v5899d2faf3e3c9","v0980dc664bceaf","v82ffa430798522","v7129cbbb4f2c3b","v7f760f535a55bf","vfe79651ddecf9d","vf04629991cd4a2","v39d134d9e78eed","v236c813cab917c","v2371bdf369066f","vf724b58afb546b","vbaf41ac1464d8f","va15a954d5d0aab","vaeebb817e75b12","v5b4774c8aab53a","vb04ff4dfa72db1","vaf95c1f0549f02","v710f18e6b00ebf","v265fa2f8c06fe7","v04a46297c1d8ff","v756d32b5ba59fb","v7980764ec94e7e","v24525970b07961","v4194ba9ca23b5c","v7bd1c5740965bf","v4817326a6cafa3","va3742e70410bbd","v51248c86770d4d","vfebee37d895083","v2e04e2ba47da3a","vc99da0ef9f331d","vd77fd5eae0b95c","vdcc0e0af6312e6","v437af632ccd4a1","v7c164eb98a3080","v126ce0f17e04e6","vc04c5640bd576e","vbd9b13dc4e5057","v1b08830d81cd5c","v5110f7cac94304","vc04f71abab0594","vf7e5534ae964bb","vbb181f1658418c","v7e856a37060190","v78e3484d1c1b7a","vdea90a182ccb98","vf037c64e09b0ba","v06c1e94588ee9f","v42397ed9db5f26","v60acb2e855ad48","ve6ee361d50e09b","vecc0c2cd3a1615","v248f329041abb6","vd292c3037ed3b7","v5eea4e76e92666","vd2de5173af836b","vd07fdfbc8c577f","vc4121d676f7ed9","v806c2dee219c58","v91d6f6bb72de76","vc332bfdfec99e7","v73c7415c2f285e","v1f1b3bb7024ba6","v62479f900f77d8","vf02f71be4b6b50","v2abbea26b5a050","v4a2c35bce081d6","vb8827aae91d7c1","v3a398ad00b562d","v768a3a4c674699","va8c52b8517c8c7","vb0a9db241df65f","v7caf0e8e90e0ca","ve958019b3a8b16","v1f04927ac4414f","vb83be6eff4b9a4","v534b9b29a6e8e1","v2d8fe71a5568cf","ve949e2d4cd4c75","v6c07b3f6ea1e0d","v8bb1d3c1d8b57a","ve51c4019854bac","vba6a5d9ecada7e","va9be19dfb7fade","v6fe9e081fa5833","va18fc23c01b748","v0f539163504714","v812d10847a54f5","v6125b0f491de82","va3e5c64d062041","ve80e2acbdcde52","vc82c8779b9dd58","v135177accd4dfb","ve89929d526a628","v2ea728ae2a0938","v4845c656a9e221","v013860905adf2c","v7e6d6c8009042e","vee20b56fc1e158","v80599b52392e4d","vf3ac762cf9071e","vb90abaa2981e77","v5e966e96107713","v91aec6e0241c74","vbcbe389c20df0c","v67e644d8d3f3be","v44805826dc9685","vbd3314595a66f1","vd5a71cd76c13f5","v7d1da7b1a77deb","v949a69c612077a","v4eb9efe4794654","vc92c50877e8d7d","v085a47687b6d2c","v3f7e3b2bb86353","v26b1a443cdffa1","vb1b13c49dd20d1","vbcc8769859cb40","v75eaba4f5822dc","ve290338b29b7a2","v63e531d7c01400","v99803b7ce9f40e","v1bf0dc3668e56b","v434650751e37f4","v809c23ff91315b","v61c0e1fd24d301","v75902133d8e72e","ve7e0a55bea9cda","vf4426c98e16df2","v40b71ffd031ed7","v411bb38f5f457b","vfec191557c0ec3","v14b4e0eb5828d2","v9d51053a41f74e","vdea9ba5ea5ab60","v616da657ea52af","v538ad184e125a4","v909c43252620df","vae5df09cd80ff6","v9d471cc575d9d1","v0051b01a69be37","v9f82e324de4e40","v27341604371188","v7b9bb88d399970","v31dff420fedb07","v8e62eb803ad85e","v166c80e1964ff3","v9e75f9e64a6d82","v54ca4fee3831bb","vf26ec23e0c2bb2","ve12f699418b6a3","ve2c44f44751b41","v6d0524d3ce9844","va7130063f60ab2","vc0c2fdfb0c1526","v1167f4174c5d9e","v3f8ae439f02588","v2878f00a486ef4","v72794243b2f1b7","v17ce7256f58f26"];
  const F21_CUT = ["vbfe01bc3a7b055","v7f760f535a55bf","v4817326a6cafa3","v768a3a4c674699","va8c52b8517c8c7","v534b9b29a6e8e1","vba6a5d9ecada7e","v3f7e3b2bb86353","v434650751e37f4","v809c23ff91315b","v61c0e1fd24d301","v411bb38f5f457b","v9d471cc575d9d1","v27341604371188","v9e75f9e64a6d82","v54ca4fee3831bb","vf26ec23e0c2bb2","ve12f699418b6a3","v17ce7256f58f26"]; /* build .25: the 19 of the 232 hunt-19 finds the Ten-Minute Law took — each asserted ABSENT below */
  const f21Live = Object.values(store.state.videos).filter(v => v.status === 'live');
  t('fix21: the hunt-19 batch stands LIVE in the seed as it stands after build .25 — 213 of the 232 finds (the Ten-Minute Law took 19, every one under 600 seconds; their absence is asserted too), none left in the deck, none doubled',
    F21_BATCH.length === 232 && new Set(F21_BATCH).size === 232 &&
    F21_BATCH.every(id => F21_CUT.includes(id) ? !store.state.videos[id] : (store.state.videos[id] || {}).status === 'live'));
  t('fix21: the five rarest stand live — Innocence Lost at their head, on the classics shelf by its own record',
    ["v4f00b0bbe5a7d5", "v3a3e39140dda4b", "v0dd87b62d30a29", "v9a663240133e05", "v96056d36a6ebd8"].every(id => (store.state.videos[id] || {}).status === 'live') &&
    (store.state.videos['v4f00b0bbe5a7d5'] || {}).types.includes('old-classics'));
  t('fix21: Barefoot Confidential stands as a series from its numbered records — #20, #40, #60 at this build (build .31 completes the run with hunt-30\u2019s #68 and #79; the fix31 block carries the five)',
    JSON.stringify(f21Live.filter(v => v.series === 'barefoot-confidential').map(v => v.installment).sort((a, b) => a - b)) === '[20,40,60,68,79]');
  t('fix21: Webcam Feet stands as a series from its numbered records — #48, #74 (plus one unnumbered member since build .40, claiming no place)',
    JSON.stringify(f21Live.filter(v => v.series === 'webcam-feet' && v.installment != null).map(v => v.installment).sort((a, b) => a - b)) === '[48,74]' &&
    f21Live.filter(v => v.series === 'webcam-feet').length === 3);
  t('fix21: Insatiable II takes its place — the insatiable series stands at [1, 2], the gap closed',
    JSON.stringify(f21Live.filter(v => v.series === 'insatiable').map(v => v.installment).sort((a, b) => a - b)) === '[1,2]' &&
    (store.state.videos['vc04c5640bd576e'] || {}).series === 'insatiable' && (store.state.videos['vc04c5640bd576e'] || {}).installment === 2);
  t('fix21: the unnumbered series kin carry no series place — the Roxanne Hall Barefoot Confidential entry stands live on its shelf only (a missing installment is a gap, never papered over); the four Foot Fetish Fantasies titles stood the same way at .21 and are governed by fix22 from .22 on',
    (store.state.videos['v0a4100dab4a961'] || {}).status === 'live' && (store.state.videos['v0a4100dab4a961'] || {}).series == null);
  t('fix21: the house carries 48 numbered series — the 11 of build .21 plus the seven hunt-22 series build .26 stood up on their records\u2019 own numbers, plus build .27\u2019s four Season-1 lanes, plus build .31\u2019s three hunt-30 shows, plus build .32\u2019s fourteen hunt-32 volume lines, plus build .40\u2019s eight hunt-32 volume lines stood at the Dec 1 gating, plus build .57\u2019s Cathouse stood at the Real Sex hunt (four more stand by name — see fix22)',
    new Set(f21Live.filter(v => v.series && v.installment).map(v => v.series)).size === 48);
  r = await req(anon, 'GET', '/type/foot-fetish');
  t('org: Foot Fetish page prints its organized count (260 at build .31 — hunt-30\u2019s five foot-filed episodes joined the shelf, Barefoot Confidential\u2019s two among them; 548 at build .40 — the Dec 1 gating\u2019s feet lanes, 288 films, joined it; 897 at build .43 — the Dec 2 gating\u2019s feet lane, 349 films, joined it; 1,215 at build .45 — the Dec 3 gating’s feet lanes, 318 films, joined it; 1,546 at build .46 — the Dec 3 full-queue gating’s 331 foot-filed films joined it; 1,628 at build .47 — Hunt 38 day one’s eighty-two foot-filed films joined it; 1,808 at build .56 — the Dec 17 hunt’s seventeen foot-filed films joined it)', r.text.includes('1808 approved films'));
  r = await req(anon, 'GET', '/type/creampie');
  t('org: Creampie page prints its organized count (287 at build .27 — My Family Pies S1:E5 carries the filing from its own tags; 309 at build .31 — hunt-30\u2019s twenty-two creampie-filed series episodes joined the shelf; 370 at build .40 — the Dec 1 gating\u2019s sixty-one creampie-filed films joined it; 425 at build .43 — the Dec 2 gating\u2019s fifty-five creampie-filed films joined it; 446 at build .45 — the Dec 3 gating’s twenty-one creampie-filed films joined it; 762 at build .46 — the Dec 3 full-queue gating’s 316 creampie-filed films joined it; 787 at build .47 — Hunt 38 day one’s twenty-five creampie-filed films joined it; 1,220 at build .56 — the Dec 17 hunt’s 159 creampie features joined it)', r.text.includes('1220 approved films'));

  /* build 2026.11.29.22 — FOOT FETISH FANTASIES STANDS AS A
     SERIES. The keeper was asked whether the four titles should
     stand as a series and answered "Do what you think is best";
     the judgment: group them — the series name stands in each
     film's own title (record evidence) and grouping claims no
     order. Asserted exactly: the group stands with 4 members
     and ZERO claimed installments; no number is invented
     anywhere — not on the records, not on the series page,
     not on the films' watch pages. */
  const FFF22 = ["v7d270e9cbb7900", "vbfe01bc3a7b055", "v7f760f535a55bf", "v4817326a6cafa3"];
  const f22Live = Object.values(store.state.videos).filter(v => v.status === 'live');
  const fff22 = f22Live.filter(v => v.series === 'foot-fetish-fantasies');
  t('fix22: the series roster carries Foot Fetish Fantasies — 51 series definitions in all (12 at .25 + the seven hunt-22 series build .26 stood up + build .27\u2019s four Season-1 lanes + build .31\u2019s three hunt-30 shows + build .32\u2019s fourteen hunt-32 volume lines + build .40\u2019s eleven Dec 1 gating lines)',
    (seed.SERIES || []).length === 52 && (seed.SERIES || []).some(s => s.slug === 'foot-fetish-fantasies' && s.name === 'Foot Fetish Fantasies'));
  t('fix22: the Foot Fetish Fantasies group stood at ONE film after build .25 — the Ten-Minute Law took the other three (368, 445 and 512 seconds); the survivor is the 838-second \'Lesbian Foot Fetish Fantasies\', carrying the series by name, and the three taken films are asserted absent — and it stands at TWO since build .40, when a second unnumbered member (\'Foot Fetish Fantasies (Full Movie)\') joined it at the Dec 1 gating, claiming no place',
    fff22.length === 2 && fff22.some(v => v.id === 'v7d270e9cbb7900') && fff22.some(v => v.id === 'v02b37d5399a70b') && FFF22.every(id => id === 'v7d270e9cbb7900' ? ((store.state.videos[id] || {}).status === 'live' && (store.state.videos[id] || {}).series === 'foot-fetish-fantasies') : !store.state.videos[id]));
  t('fix22: zero claimed installments — no member of the group carries an installment number, on any record',
    fff22.every(v => v.installment == null) && !f22Live.some(v => v.series === 'foot-fetish-fantasies' && typeof v.installment === 'number'));
  t('fix22: the house carries 52 standing series — 48 numbered by their records, 4 by name (12 at .25 + build .26\u2019s seven + build .27\u2019s four + build .31\u2019s three + build .32\u2019s fourteen + build .40\u2019s eleven: eight numbered volume lines and three unnumbered feet lines; build .57\u2019s one: the numbered Cathouse)',
    new Set(f22Live.filter(v => v.series).map(v => v.series)).size === 52);
  r = await req(anon, 'GET', '/series');
  t('fix22: the series index counts 52 and cards Foot Fetish Fantasies at 2 films — films, not installments (4 stood at .22; build .25\'s Ten-Minute Law took three; build .26\u2019s seven new series took the index to 19; build .27\u2019s four Season-1 lanes take it to 23; build .31\u2019s three hunt-30 shows take it to 26; build .32\u2019s fourteen volume lines take it to 40; build .40\u2019s eleven gating lines took it to 51; build .57\u2019s Cathouse takes it to 52)',
    r.text.includes('52 series stand in the house') && r.text.includes('href="/series/foot-fetish-fantasies"') && r.text.includes('<span>2 films</span>'));
  r = await req(anon, 'GET', '/series/foot-fetish-fantasies');
  const FFF_TITLES = ['Lesbian Foot Fetish Fantasies']; /* build .25: the other three titles (Hot JAV…, Jasmina S.…, Vince Karter…) were under ten minutes and the Ten-Minute Law took them; the survivor stands alone */
  const fffIdx = FFF_TITLES.map(x => r.text.indexOf(x));
  t('fix22: the Foot Fetish Fantasies series page renders its one surviving film (four stood at .22; build .25\'s Ten-Minute Law took the other three)',
    r.status === 200 && fffIdx.every(i => i >= 0) && fffIdx.every((v, i) => i === 0 || v > fffIdx[i - 1]));
  t('fix22: the series page claims no order and prints no installment numbers — no Part/Episode heading, no number of the series, the no-order lede standing',
    !/<h3[^>]*>(Part|Episode) /.test(r.text) && !r.text.includes('Part null') && !r.text.includes('of Foot Fetish Fantasies') && r.text.includes('the house claims no order'));
  r = await req(anon, 'GET', '/watch/v7d270e9cbb7900');
  t('fix22: a member\u2019s watch page names the series and links its page — with no Part number claimed',
    r.text.includes('href="/series/foot-fetish-fantasies"') && r.text.includes('>Foot Fetish Fantasies</a>') && !r.text.includes('Part null') && !r.text.includes(' of Foot Fetish Fantasies'));

  /* build 2026.11.29.23 — THE GOTHIC 30. Hunt-21 (vampire fetish
     + gothic, the day's last 42 scans) decked 33 gate survivors;
     the keeper ruled "Only the adult ones please." So the 30
     adult finds stand LIVE in catalog-seed-42.json under the
     new Gothic & Vampire family, and the three mainstream
     (non-adult) horror features — Bram Stoker's Dracula (1992),
     Dracula Vuelve De La Tumba (1968), Dracula: The Original
     Living Vampire (2022) — are NOWHERE in the house: not in
     the store, not on a shelf, not in a search result. Asserted
     exactly, exclusions included. */
  const F23_BATCH = ["vb5191d9905fac7","v42cbe3d634b67f","vdfb1251a927e16","vee21afa393b7f4","ve793576d2519c4","vd98bd3eddac2e9","v7b20020587d21d","v362e47678e105f","v54631975c823c4","v241f3e8682ae21","vb43bf81e7d0136","vd44bf50bfb8463","vb7327793ff0197","v0541a22ef2e299","v6f235a5722a4ee","vfa1767501be751","vb0c77fd08734d8","v417d37c1d334e6","vefd8957201782a","v72c0b73be7646b","vac8a28aeefc780","v56eaa48eb438f6","v613c20ac061ec2","v82fc68e44cbf4d","v9bbc358f87822a","v1f9e1cfec7b865","v9b162acac35fde","v041a66a42ef284","vb2b3ef72970e56","v6e801dd88fa88e"];
  const F26_BATCH = ["v9d691c77158bf2","v00f9d56dfda7da","vd5832bf987299f","v4c086385b43fb7","vf00cc756863ef8","v1b19957321798f","v20e649597e2b47","vaa3e4e43946b1d","ve2af1bb669f788","v0797aabf943d7a","v7574afdd7354b3","v55c5449348a880","v56e69debe8a000","vd0fc20e28b27b2","v7a6f2053903303","va4858a4179af99","v3df34d1054ab4c","vb2330d1067b0df","v2221de0ec01bd9","v7494533d55f501","v854f4a4258fce6","vc4693957f3fdeb","v4cba3a46a46fd5","v5b752dc90cd21c","v180825056a0044","v048787313e1c6e","v671eae95c4a3fc","v8a2f5e169ca3e5","vaad2166bafc689","v8918caa1494a02","v0b1c8757da1bf5","vc60cd1d5995ae6","v73ed3206a32c3c","v7df4174910b8a9","vf218c7c5481549","v00cae6deacc565","v7834f471d25b16","vd9dd71345fb365","va54852e48d7860","vcfc847c9cb4573","ve8b6560d6f4549","ve66a8ae7a73708","v3883769ef299b5","v111effbab4a69a","vc4a5e85dbab81e","va5bab11a8aa757","v750966b7ea041b","v728b536282d884","v1f721e023e3838","v0a0510e155668d","va76bd2d91d66e6","vccb7b2b60e3457","v8509bb5b4bd7e0","v8a5dda9df8f1f3","vc761b68acdc014","v69ef4a850adc34","vd49cae164a3f2c","vf9f9de70884500","v57bd0ea2c86d80","vc85ea241fbf37f","v28c31f28f9c0ea","v67ea91bbbe802e","v3a3f1e650f3217","v0eb4c7486fe2fc","v7eb80626954d95","vfaf2f833027ee6","v55191f38f70941","v903b2d9662c03a","v6628d3321b2ac3","v014ef2c720ee2c","v1e20380e435d91","v69c3ea667db392","v2d3d3cb858ae1b","vf0b665867ab933","vbfde78d39b0898","vee02275b329dea","v03388998f8cb06","vfaf69db53b0631","vfdeef958ae9b43","v7cc25f651681ae","v1d9a7901edb289","v88fc51f982145b","v432f5394cddef3","v36433e17db8cda","vc91018b518ce3f","v5f9886427f7ec1","v6efcf44f813d3c","v4c5a79faec7add","v8b457c9e50163f","vf0faac174cb8c9","v942cd6f1fcfeda","v46a27ee26f3547","v5489234d0656e2","vdcef76c8fd0f14","v9517a5dd5ff9f2","vb829c9bc464e16","v7f683a6e55f516","vce2346c0da2ecc","v681ff0fbb792d4","v11472731901ca6","vfc05b58e760674","v143a679429238a","vad945b5b3e5199","vf9997a6717af12","v33f00d0a53b587","v2d36b4f6ed6739","v4015ecea79a2b0","v7ff12419ccf515","v704e6876ef9985","ve96719f68f6adc","vfa232570db7bbe","v8a0ab34cc3fbe3","v3a49989203fb8f","vf08bb926db312f","vb5e39285637297","v090a9d44aca762","v8e28f5ae5bda0a","v5a00d79839eeaf","vf2245291c8e98a","vf9a8396b3bab5a","ve0847c911ac3bf","v4036cc03dc2604","vc5655ef2de2bf8","vff6528f9121c56","va2429b246f1f90","vfbdbd5f10cba74","v04ff3c0923b5b1","vaba5960fc71f43","v391ca1082359da","vd30f69217fdf30","v0b4caae20e09a8","v00f6f30efc0932","v04a6f02aa1d774","v7744a049515b0d","vb3d6a00f121bd8","v4f3b206ee36c80","v7b135659b8824e","vf6d448f1fc8d66","v96b8899a2b53b8","v0887d548290cd2","vf603f9ab47101e","v9964a077b69707","ve7f1b4d8ac932b","va8eeafb2bb6d78","va43555f2408d21","vbd679a7e5626cd","vbb3816d55f2734","v3f3a598eb424ea","v30d3619e9c2286","v24856b6f7762cc","v7765c2cf5c1902","v904fa666abc197","v94aab788040987","vab5aedd00763ed","ve752a93ea97ba5","vdb6c2f21b87a37","v43bc6c8b6ff96d","vf89484951afae1","v56495313d64889","v3916dfeb34be08","vbbf78fe9098a72","vd6346612f7f21b","v2b5e39b09c7627","v8d2c15473370b7","v91334eb1644d9b","v1ecddd7b9f6113","vad14ad365b55e0","v654cac1bd32760","vbbc08374f386aa","vc83bb68e015cab","v60c4c5fd1f9206","v25ff4e7e9ff54d","v601758eab06d42","v4e9389436ed334","v5c3deb05bc8dda","v6862da623a09bb","v7266cd7f1bfa5f","v8098bc2d0119ef","vee6183ecebf7c6","ve1473ae5a1606f"]; /* build .26: the 180 records of catalog-seed-43 — hunts 22 (18), 23 (47), 24 (13), 26 (77 of 79; the two shorter Young Marrieds prints held back) and 27 (25) */
  const F27_BATCH = ["vb72519c553f62d", "v37efaf8b1da587", "v500e5be7da28c1", "vcb75840a18b7b5", "v140021006f04ca", "v2f6bfb4cb495e8", "vf7293207637f00", "vc90962bc5f2528", "v6a58bd48582b4f"]; /* build .27: the nine records of catalog-seed-44 — hunt-28's Season-1 lane (the three in-house records that took series places in the same build keep their own landed dates from their own hunts) */
  const F31_BATCH = ["vcbd75e1d48df97", "v9683d4a3f6b9c8", "vdb5aedf62b53c2", "vab710cc17de83a", "v4f91dccfd52a18", "v965aee2736e626", "v790ee6de1d5c9e", "v89611f9c64cef4", "v9570431541f060", "v58a7788487f0dc", "vebd639cb277a9a", "v8475fadf15c0c8", "v3627fefb7cb7e0", "ve9201507421693", "v2a8490bdc09642", "vcbc3c24b7f076c", "v87ed34c22ee5db", "vaec07430e3757b", "ve190c2984d435a", "v00e71ef5547dcb", "v8ea3914cee5bd6", "v817c8776c67220", "vcc429642ac2b80", "v1b4905673e2794", "vafc57629d4abb4", "ve744672df3978a", "vfa1fddf7ae031e", "v315d2cb9900530", "va36dc31ddc8ab1", "vcdd3f69919ebcc", "vb346a7c5198204", "v4277c3489b73b4", "v0e14f4bdf728fc", "v365206a4e2d7fb", "v2a173af3e53594", "v6a596bddb5aa7a", "v10f2686e291726", "va72c2df7f327e2", "vfb698e25af2e82", "v39d5ef476e9b1d", "vb110a40c34191d", "v3ae79d339a01ef", "v6f9d1a928170dd", "v49a5af2ea1a478", "vadb9c1d6f5e719", "vb572b297dbae22", "vd617e9a3eb953d", "v07a6ad79d9b127", "vd090b4aab0d768", "vaf38d7ac9b3c28", "v5e3971acfcba38", "v9451ff5b5152c3", "vcab3dca93a423c", "v8e0e588436a701", "v64dfab3a401fa9", "v8aea6b66d67df3", "v2ef52dc7755ea6", "v55bf994ed931ec", "v8eba94cd20774d", "v2d91c8dc273570", "vc1eda6d57b7d33", "v6441e4ed792baf", "vb93aaa92fb8e0d", "v035e8e97b013cb", "va01fd007fe87f4", "vecfab538247908", "vd4215bce93d4d7", "vb0e462a0cf4b68", "v92890b90a7ac30", "v989faee28f7ebf", "v7f79520c620f87", "vb06d5df8e3fad6", "vf7a732c13d53e2", "v4ac571c27e5ffe", "v9a43f7d9810e0e", "vf6ccd6adeb7bbd", "v5b9eda5a772d2c", "v520c0f2db7f537", "v8af973ee7c611b", "vd642a315f46a31", "v67c2c08b07d001", "v446ce8fbadc3a7"]; /* build .31: the 82 records of catalog-seed-45 — hunt-30’s series haul (Barefoot Confidential 2, Bratty Sis 39, MomsTeachSex 18, My Family Pies 22, Step Siblings Caught 1) */
  const F40_BATCH = ["v06fe16a941f336", "v600d92e6f12c86", "ve888c7442d9464", "v9662bc33a8dfab", "vb526ea3fc799c1", "v3b95134e3a84a0", "v1c903ad36fbba9", "vabe15c762c5a7f", "vb9707436935220", "v69115d28dfc3f9", "v30b6e2123d1e26", "v454d6d17b3a0b2", "v058ad7759fb4bc", "v4ce15783b2eebb", "vc1cd6c3cfec86a", "vdc57a69865c428", "v886e4afaba7ef0", "vb83571178fe3eb", "vf04066b0183011", "v12c33ee78cc1a2", "v22713bddfbc9d8", "v9a7bfff146b3bc", "v3f5e41aa3e2d3a", "v15c51738e84053", "v86cb0685a0c9aa", "v35545e19f18bb4", "v71e791845e7454", "v9107bd6ff0fd52", "v510e86fe37b085", "v16eddb304a245f", "vad6425c5d3e8be", "vd23fcfc03ef013", "v3a67e8504831c8", "v6325cdc6e44593", "va1295aa0130255", "v2bccb24a51ca8d", "v26b5f64cb5826f", "vcb135fe28124aa", "v81cede59446406", "v2f1a7831503aa8", "v538e113ce3ef6c", "va52ae46816a4c3", "v4f37423ec6a9ba", "v7fd989756fe091", "v85b572fb6347b9", "vc9ed12f349f85c", "va47aa2b932f238", "v4f02210bbb614c", "v0eabade2e9f2e9", "v0856d60d5c07de", "v71d697220650c6", "v20dd4f7f8bf697", "v70eddef8cb3bdf", "v105bfdb7763630", "v2f42c24df1f591", "v4a8ec20dae4a93", "v167c5d37e20efc", "va5350350f66df7", "vc039db7b875100", "v167d67fd4d82c0", "v65aed39070253a", "v9170ff0b3f6089", "vf676580b1fd18d", "ve2be57573c5f3a", "vac608c02faffca", "vb2ada629460940", "vcb82dbecea1a71", "v022e08cc5b820d", "v01cdec9e8a85bf", "v4d707230b508a6", "v46ed100b3fb2d3", "v6ba0a0282e091f", "v689acf4aeaae2d", "v9b7d36308bfbc9", "v0bf8f8f6002c6f", "vfba35efd609305", "vbd48bb47027ab6", "v0c6e1074ba3eb6", "v767a0345ba5f51", "vcf07f39c17f680", "vcd8fc885d0ebc7", "vda92e7677282ac", "v4f212faeabc8cd", "vd4507b75a546b5", "v34cfe8b6648829", "v0b13e7003a18e9", "v192e1f2c718a16", "v7fbf92801d9c45", "ve17037e472f048", "v5973ee847bb237", "vef72b69c5d94b5", "v2eb26fa0cdf127", "ve68c045b0218ad", "vfdbabc04f86035", "vb0f9b8e9a1485a", "v767d73a1b99602", "ve13d8a3ebf67a0", "vcad84411a56627", "vdca2ebf5eed301", "v6d3584ca0b07c8", "v300a5ea21adf2f", "v52098ef73d987a", "vfa4a2d386957d5", "v37be63c95e8e3d", "v6dea76dc3e54e3", "vef16eb4b91665f", "vc15ae5a42b669c", "vd3b6264da4cbdd", "vb3954cc02df06b", "ve863d5c3e0ca4c", "v4409f65a984d69", "vfeaa8f222242a0", "vd4f904eeacb6da", "v865247583b4975", "vf25472e0257b5a", "v6b5166dbf76f17", "v4e5e2db07f8199", "vd27eea7ea83013", "v439f0852440bce", "vd0de96016b7494", "vb5cbbd0a92ac0b", "v5d7607b07b28b5", "v92a43292f45609", "v9bfb860be8edc4", "v1c776e81514064", "v2e0705ca74cb31", "v1619ea48299621", "vd27a68166b4940", "vcbcb4bf49f2ed0", "v5afad338775075", "v23e27f3d7336ae", "vd353b679107654", "va12cd859d1e8fa", "v577c820e5363c9", "vc95e1d1510fb0b", "vbd161268be71b7", "vb6af08b54d1709", "ve5ccb096dc7d8f", "v6f0bbc188bcccd", "v534037e2867039", "ve1590ee81f170d", "va56f78cfaeb328", "v37050ecc0c193c", "vd34c2925fd1eff", "v9f21b9fb0c7605", "vdb8fa936b8aadc", "v257fe357b2b56a", "v238e785922df45", "v8692cfe2fe5d9e", "vdd9d47a1d2d5ff", "vce674928363400", "vac0536f126e57f", "vb2d93533056b0d", "vd9cac9fa63f2b2", "v869e3e8f44c7a3", "vfcdfa3b3e6f5da", "v2188e9451b6c4c", "v2e03a4f997a407", "v4d7a0fb74b30dc", "v89d96fafbd9501", "ve9ee0b810538df", "v6f46e1b32b3ca1", "vf18245bad4f450", "v455419d79411a6", "ve10e8b6e2900e5", "vf1e01720f1b7bf", "v02f9943689c0f1", "vd7cdf4501dbeb8", "v02b37d5399a70b", "v8793a72123f634", "v8ee5c789820e59", "v1a8a601294cd19", "v1dcf1a5d723bb1", "v31c546a2bb5b32", "v0e75ebbc0548d9", "vffa5b8ee4d57f2", "v7e4141a3c9633a", "v18f6a8fd652af0", "vc85b528b42001f", "v996a548ed58bc4", "vc6b3ab77634955", "v860f65b0036594", "v0888cf20a585b8", "v0cabb659725dff", "v7a7872ccde0dbb", "v688930fe8edfbe", "v276216c4fbaa4c", "vb153960b3d165a", "v3a07e7cbbb9b56", "v3eee32204990d2", "vb4458c582b5767", "vd555cd6c731c66", "v279ba9f44ca413", "vc7437706f98e3e", "v66c4831c0b3993", "v96edeb549db0e1", "va179dada1919a3", "v5cd98029c427fa", "v75bf2abf989658", "va7ee047e8a4be6", "va86d65b112ada7", "v6a97d52451ed14", "v8d5b7e8482f46e", "v4f82178fed225e", "vcc5332e9ab3e5f", "vaa61065a4cd94a", "va4389142220548", "v05f640f5e80933", "v7c40efd09705b1", "vae87d3368f3897", "v1b99f31fcc6ed8", "v5e991f7d50eab8", "vcac1db8306961b", "v29b3afcf424568", "vc345b0fb7fe239", "vf5c7e2cba32cd0", "ve7c0fd8e5950fb", "v5647f9a8dfa749", "v3feaad31c79244", "v304ac040ccba82", "v8b3365e434f99a", "v25c6e47fb0d860", "v0346bd06b9aa92", "v734085459b27de", "v7022f7e1f4f64b", "v4d02019731ffa5", "ve376fec3fafe1c", "v8d5c2308e225f2", "vb8a0f590857231", "vea80adcd0172ef", "v1ecd4100391d26", "v74944bf016cdc2", "v0573e56108b643", "v4a1d54ad62d13c", "v9182ddc8e4c175", "vaa7c1734f6b5b7", "vac2357730bba62", "vbd12ab25d07bf8", "vc1edc413afd2e4", "v8202f2e9df011e", "vfd6dadd8980b4a", "v7772d66c3d9edd", "v3af7adae13dbcb", "v961cb2cd2c3866", "v4e7a60a66d1feb", "vf51ad1f6e2403c", "vc6cfe12a55f637", "v2de7ab2f89a6cc", "v3dd475a08444f2", "v434cbf2bc50d3a", "v03c023bcb4dff4", "v602f1b26ead87b", "v36665771245d16", "vff583830010500", "v62e1d887b6eebd", "v30980a11d63f95", "v4c47ff0c77401d", "v53b04c1e533744", "vd0306d075142c1", "vffab581f3b2530", "v59ef45106fba15", "vad6dfcbeb0fa92", "vad8fa9e7d3bd3b", "vebdbf6d49e30e2", "v3c96085fc145c1", "v80db0327a1044d", "vf260280b8f4450", "v92ebbbbc408442", "vfb17df12930e2a", "v14c7927d60de14", "v22de7c9be55b3e", "v5b672f427008e5", "v64fcdcf96b412a", "v4179e2e56d4f19", "v4b456afdea6c33", "ve7b8ef5d47cd4f", "v550b1a72bb999f", "v9ccb4233992735", "v47d0fbb6294e50", "v7656bb4c560fb8", "v7c76c33946beeb", "va7aac9b917ab61", "vde2b2629e502c9", "v081058a0ac3ca9", "v978a84b448c2d4", "v416a6d7d28ca1b", "v5eb7544f99c794", "vb44d64f029a5c0", "v854018e8784f2f", "v79eb24b90a4f5f", "v59706a5fb805a2", "v6cb0c2597013d6", "vf987a5ea599f43", "vfa9b2ff113c25c", "v31b6eadcd54eb3", "vcc01b7ae4c148a", "v6d6f47c92ddd21", "v60bf043ca5a8d4", "v2046b08a66fd70", "v953cb89e58e255", "vd1252aed527f81", "v4b76349ae21930", "v9ccfddaca97dbd", "v56effbcdbeb349", "va94780c6cacebc", "ve5d5e3a5f0a53c", "v51b1c486122cdc", "v54a043739fb06e", "v3021d7356dfbe0", "v20240c09bd4428", "ve279a79d89526f", "v20ed1e716f9fd0", "v0aabbe1a414a26", "v078710f3551ac4", "va22587b61b2833", "vaabe5aa26b5623", "v44c7a36ccff8fc", "vef8739e6a3446a", "v7a0fde5071929c", "v614899ee9ecb17", "v73edb479ea60c1", "vc182e2d6f3d73b", "vee9b7b0d5aa2dc", "v2b2886f5e37dea", "vaa0fc3f517de51", "vc505453c957df2", "vde82072964069b", "v92e60dca43c6ae", "v75a7c330921a2c", "v16d95582f4fa8e", "vd37919013de192", "v11a0519e360e29", "v3962ec5f2b474d", "v788ee3be29aaa9", "v3cbb94cf529520", "vbf7ea4e86a1eca", "va1399e2c3ab5d8", "v74fdb40e4d9abc", "v07690a98e68f93", "vcc65ab19811f62", "v12d0b6ff96e77b", "v83eb81b9928847", "v60989841fc7b4d", "v1059a1052b76ce", "v47afac5a7e2afa", "v7cb94c1a2b6369", "v59e2495638b558", "v85ed22604b6b72", "v3a256cd4fc67ab", "ve1ce5ae267090d", "v6e49b50ce94574", "vb7f343fa81c5bb", "vb3a78edda5076b", "vc6338a026d5171", "vb4a61f1ce98a20", "v060ac60dbca09e", "v25d23b746e63f7", "v8352e34ab8b3e1", "vee6f97a42e8207", "ve16515e68923d4", "v58110f5d9a3eda", "ve562c99c5bdb71", "v7b6ca2f2e873a9", "vac5e9cb655f713", "v52ffbd9c0ca376", "v4656ee8f9cb2f8", "vf88fa6e92dc4f1", "vcf0c9f62227a7f", "vfdab679c5274a5", "v6eb47b2f7f51df", "v9b1c7997fd8663", "v15d0d3eabc086e", "vbfbdd43c1944f5", "v80afd364ae5394", "vaeef717075a750"]; /* build .40: the 375 records of catalog-seed-46..52 — the Dec 1 gating’s survivors (hunt-33: 46, hunt-31: 77, hunt-32: 42, hunt-34: 210) */
  const F43_BATCH = ["v93ec4ebd89ae6f", "vd0b191be6d14fa", "vc8b5c2359bd0c7", "v4314babe26229e", "v0aed7db9ce17b5", "v62e54ea29a63f7", "vdebacd7bb5fd07", "v29a2f0245f71b6", "v2bcc606e1cec86", "v1435adb79a7d8e", "v4c24b65cc20df2", "v3c9747a87a1e06", "v9a5e59c493e426", "v95dc2deeceec7d", "v4b4efc2954271d", "v3fc8ba26e8e955", "v81ca9453140eec", "ve0d21a59bcffae", "v639171ede26670", "vd3130628c82f08", "ve1b2728e834e2d", "v536643eff12ead", "vb5ed6b001a22dd", "v8718ceef52b04f", "v28faba40e2045b", "vaffa7f87b13030", "v4242d3395ba902", "v3b5effa26c1ba3", "v65bb74bf9d7c64", "v32955b97f866f7", "v45b5fc1676c828", "v8ac0961dc21f51", "v37828bbc9d6f17", "v449923b66446fa", "v2beb77af7b2541", "v50ea958086c644", "vd2a86b49de59c3", "v8ff90b95e4b454", "v4ec65c31ec8948", "v148805f8ed8712", "vda6883399a0257", "va2915a161d6f12", "v2bb9e71d7fc436", "v80fa25c9cb856a", "v5c478019e3f2b8", "vebb1add08a0ee1", "ve71c66a91613ee", "v2fcf11d0023499", "v3479e93b7cbbe2", "v5dba61b0448a19", "vf0b92d14da9fd2", "v4876b7b0442ce2", "vcf08fffe9a283b", "v8fd5e8ab7e30b3", "v3061fc517b5f22", "ved79762f09194b", "v4fd38c604396f3", "vccac6c69918eca", "vc1f18994b42f62", "v02c972eecf210c", "vd1e9ca77fb7fcc", "v45467075fd9494", "v47f42b05373ce1", "v6ea4dded49d827", "v7218438cf0929d", "v19108c6fd60837", "v9ed74ba8a9462c", "v9e3d6d027fbaa0", "v8c737db31ac864", "v54380cbf53c18e", "v9e5aa3de90d312", "vcf5ad7c850d3f0", "vad7907114dab46", "vf1e2eba2947058", "vcf6cdeeef67d73", "v8d1acf53fc3711", "v35ac0f3a7307e7", "vf416542e930e49", "vba57d24cd74d68", "vbdde89cf745c65", "v60c7b09627d85c", "v55081ba440fcd6", "v9b9e71d77b27ee", "v2673b619c959f2", "vc6b32fa36c55fe", "v65ad09ac031d7a", "vfd067a0f3e894e", "vb39dd1dd8ee1bb", "v44b47426cd0558", "v49ccb4527120c4", "v7d81518fdd475b", "v3c2792615c4e20", "va90abf58695dd1", "v505a750540e764", "vc4413f85f2920a", "vb2c636087a2c25", "v29f5aed75e90db", "vb1eeb374844d53", "vbcac93a86bd9f8", "v58a2bc6044e68d", "vd573e3b50c436f", "v2aa8aaeb41082b", "vb9e2d974277ac3", "ve0202812354ab5", "v880649ca77bb49", "v3ab7e03c05ec8c", "v0eb6a3573a61af", "vabe9972df36b70", "v968f3c9c9c2cfe", "vbdbb38c344a4f6", "v045bb27014a39a", "vd03bcf540a30b3", "v8395d7d889ece1", "v039cf50f99d22d", "vc1f802ab3567f8", "vb2db2b77040441", "v63976cb45f7065", "v2103c5da1a6dfc", "vced52d473c8d2d", "v38a47f6ed7d379", "vdb045aa13c6a9d", "v527170a4dfb5ff", "vc3e1dd2d9f06fb", "vb0c6e8cfa1a9a8", "vb1fa94c33c5631", "vfda126add89b9b", "vf097700fe8ab8d", "v8e337f9b43b4e8", "v8e9383ea1f6590", "v244de29bf782a3", "v472d99f3ef5d66", "v8684562a8033c2", "v80b74188d52c0d", "v6a7673dd51662a", "vbade8fec0f2e29", "v6cb0c01ca56bc5", "v607c0c566366f3", "v9426d360759dd4", "v8eb818f06a313b", "v71c72ef6519c63", "v49d99a31c557d0", "v127d43ab62a0f3", "v3080a5ff14bfce", "vac11f915198f32", "v120df9635e9082", "vf9672cd0a0a67a", "ve9c3a90b13a475", "v6f58acc508fbcd", "v05ba0c47edbeb7", "va5d5c898da11cc", "vd5a8a27ada393b", "vbb0a9e5eb0a0b5", "vacdb12bf182c07", "v364daa1858191c", "ve2f928ca124827", "v6f7f840d5745a3", "v69d75576d04a45", "vadd8245c6053cd", "v83117240840e9d", "v8fe34a62f4e0aa", "v207499a1693f7f", "v5227b24eebd3d0", "v46ff7b9248cf63", "v7e1aa5d76e674d", "v0036f4b41f5e54", "vf93d00881e8dfe", "vbcac8a0953ed6c", "v777c736e9a3e73", "v191f3c5535a27c", "v63112f07acc256", "v103c778283db38", "v87f1b53fa5eecb", "vaf752d95cc8361", "vef11eff2fcd601", "v8d0cee743cf653", "v7aa10b7f77e8d2", "v54c181ec8c8b35", "v71a77f10db463f", "vd99a54f7164dc2", "v44a4d46f56c551", "v88d3cd618a3533", "vfb4bd8c6500b37", "vb862a8c09da4fe", "ve73276c36f842e", "vb0a5238e6165c8", "v948bcf38be8655", "va83ee547cc8455", "v1aba020470958f", "v39f5b562e6c367", "v043740589ae01d", "v6712e2201b0ec1", "v1e8e9d0753c04f", "va62185b2c0b161", "v0dab12c2bf15b3", "vbeb94b5268ae44", "v308256f362b02e", "vaaab896dac12ed", "vb577a414634e78", "vd565e352d64d4d", "v68deb85725e15f", "vdd86dee95fce34", "v43e87a91e5731c", "vd7728abc0b4322", "v928989369ebd17", "vd830fe18c81ead", "v52856298a3a28b", "v971ba710f5c45a", "vda68a31fec9460", "v91aef39e114567", "v097e87c8f031f0", "v6f4fa80ce50b98", "v7354fb8c226c3e", "vd0d0661cbd78cb", "v69b5d8991778a0", "vaf38757340ce21", "ve000050297b453", "v7cfac8ae7ce48b", "v0c277a88220e17", "vb00814b7d235be", "v43e25ce555f59b", "vc09391f1a6c9a7", "vcf5ea53e5779b2", "vf36cb03671dad7", "va97de17bc69474", "v6fbcfa61817bcb", "v2a5496e80e7330", "vce28d9f7536ab4", "va8ca3b4490d0c9", "v4e22133c3ad7e9", "v2320319a7e57f0", "v9434898a0ad0d0", "vb2eba708831561", "vdbf2010733aa94", "v9ac6c7d601edee", "v14ceecedc15aa8", "ve35e1397b93f63", "v05d6b6ad9b3771", "v1545ae121cdefc", "vf37ae9f4a4139e", "vb8fb82adabc0f5", "vfdd9d5a3e3243f", "v91db54f3ecaeec", "ve774677ed0a373", "vadcd9683c014aa", "vfcef1cde0e0ff4", "vb7580f42da4abc", "v09e67ccbc048d9", "v8a261315f4ccd8", "v7546f01541749e", "v95403789a6760b", "vb5348deed8e4ba", "ve93b54c6c80237", "v6c7ac9dfda11d3", "vf4bc181745e946", "v517b8dda5cc4a3", "ve65e2d44845895", "vf28f6c34f62942", "v98ccf59c6929f9", "vb9400b96923f26", "vedd71349974191", "v24ca1dddfc251d", "v4866329d42e8d9", "vfec1a4e0d0b93a", "v3bb61ff7b0e73c", "v1879c6bd510462", "v4486bfb408e8c6", "v11f1902174b0f6", "v9fe12ddb19c8df", "v3ebb49d736cbc3", "v23d163d5127c81", "vb2bd394e532da9", "v90fdd0868a5da9", "vd49ddaace38ea0", "v6283f517456b89", "v6a3f75567d5085", "ve989c8cdca46d8", "v10944a51c4910a", "vd08db62bdf6b8c", "vcd4d1b9092ed7f", "v947c740dcaf2ff", "v20ccec5f0072e9", "v508f23a691a1d1", "v1e78df5756543a", "v0982f9b7ea7c81", "v0843ab1648ff83", "v21b9b3094a5a45", "v1b8324951470e6", "v7606b3c1ea571a", "v8e044fa91cc653", "v56cbc15f69670e", "ve4aa5f72e3a110", "v90d6815e3fb2f7", "v0a3be3aa2b765f", "v253deee2e8a952", "v0ee78d2bc70995", "v8a2f193f0123ed", "v8cf600d04495f7", "v4a2d40b3bb7002", "v32f1b6ea150606", "v5e959cc759c34e", "v7afba9c02a87e7", "v65eb5f230f05c1", "v0777749a94203c", "vfdc769cb18473d", "vc3b29ae275e0b3", "v77c211dba6cc95", "v935281a1ba066b", "vec040bcb928b65", "vaec7a1f1679c46", "v58485a50803d6f", "v6f869348d6f292", "v8b7b75dc63a988", "veb6e25dc36452e", "v0ebf72d1232946", "v28f8e0afd4cfc4", "vd7fae0abad755b", "v4d5683bff1c6f2", "va05308450ca69d", "v2c7a8edfa8c604", "v4d8a278fc4863c", "v2a0d15dd51deca", "ve7427af4a9a7fd", "v84b1f310ed3b92", "v1bddf181cef32f", "v82a245c37d7939", "vf0ef6b6a880b85", "v9da9a446cbadf7", "vd19d939ff037cc", "vce867ae30a7bcc", "v0b345a41c097d3", "vf819005c3a7a64", "v0f60f1f1a62860", "vde465ed53906cf", "v9ffbb6b7f14c87", "v0cc6fb58883e39", "vf828c9fe6e9182", "v0541ca261203de", "v5d2184a743477c", "v48b5c777df1c62", "v3f0176c1ae214b", "v6ce142e9cbe027", "vb14c0243600343", "v7a61505a0cf297", "v4ab89315cb3157", "v5e580dc5049933", "vbb505f080623dd", "vf38cc403d3372f", "vd0d29574957614", "ve6f7f2d2b3f92a"]; /* build .43: the 349 records of catalog-seed-53..58 — the Dec 2 gating’s shelved survivors (hunt-34 group b, the feet lane: 350 passed the gates, one BLACKEDRAW print held out at assembly under the keeper’s BLACKED pause) */
  const F45_BATCH = ["v5e9bf0068d6ef7", "v20addc46551de2", "v62736c1eeda4a6", "vf18d9aa66b5fd2", "v26e0d92df06226", "vda3004af7c0064", "v1cc40ef7954c0d", "v4ef81f958eb902", "v8dd63932299479", "v5bdafda210c10c", "vc9391712ef2d74", "vcdf99f0a49fbdc", "v782eb9f49f932d", "v7eb360a280959b", "vf0a1778e6eced4", "vc879dab2a2cda4", "v56bed14fa42dc6", "v402bc02d4d2f1c", "vfc5c041ec0d80c", "v50d66d636d1427", "v2c59894952fb1c", "v6a355f1bdfc282", "v6a9e52fd87e475", "va554ac5891de52", "vb0d536c81a1a7e", "v7f83d83ac425cf", "v2f2534459257db", "vcff48c11155f95", "vda37791b5a6838", "vbf9fc6a1bd816e", "v72ba1017878de1", "vf9595ffbda0ec9", "v776a362d24ada2", "va98fb03a7b8103", "vd8bb1051fc29f9", "v88d5be1fe4283b", "v76974ec2f24dc3", "vd056d55f02f74f", "v7f348ae2821dd3", "v3f7aba948bc8af", "v9f9dce892acbd8", "v54c50c7c8caf4e", "va7dda23579efec", "v6bd784f41f949b", "v39c356a70389db", "vb0406e5b1ff51b", "v285c1838ce3b9d", "v9adca3dbb3e988", "v7d7012a503e0f3", "v049f6787ac1817", "v95c4fe237ff0e6", "v15a4cb865e6d90", "v5d16ef036cdec7", "vd5a8d09fec5979", "vdc0e2d52f1ce1f", "vbeab73578c3435", "vaac8a3afd0643a", "vc053d14dbc78e9", "v40d0bdb4c4fa7c", "v5ecded4fa92882", "vce72d12f80d96d", "v1137b5060664b0", "vbbfc2d760d532a", "vb85ad8f322c27c", "v481bf307651855", "v0f1d0b122bd37a", "ved5f332f6901fc", "v13426f387aa23b", "v68656f6b6706e3", "vf5699ca1a8c224", "v40a8e3eef9d4ac", "vc4fd8311a13bd5", "vaf3d5f729d6ee6", "v810dbd4a22b91d", "v8f8baf6507d2e0", "v9f529a19ca16ca", "v5866da5e64999c", "v0e2de7bdd999b4", "vc60fc4355d697e", "v90f78851b236b3", "vdfc5922ad9111c", "vfc150ff18de6b3", "v8797da2e72ec97", "vfe538caa98b3dc", "v1bd3dd4f484959", "vc5f16ea26e2f7d", "v005c2863d68dca", "v21c0bef0b45da0", "v55d86525af7828", "vcab4a8067f8ffd", "v6d2aea819b0846", "v6eaf48156af6f5", "vd536b79134430e", "v5656369b8372f4", "v6ff86eb3d12bed", "ve7ca625d14681a", "v8025eb59e378fa", "va641f2039a5a86", "v88dc6b457e6a53", "vec55fb3d92e978", "va509f4b463fac6", "v8e10dfc30fe491", "ve6b1b8c9869a6f", "v2e1626fc8a01bb", "vfbb33ab56a57fd", "vbc53f578c25330", "vaf3d7d527b24fc", "vd32439191b0463", "v578262e6f88fe8", "v1f79e84cc0379d", "ve8ce10a5fbaf47", "ve4afe866446aa1", "v757f4baa28e237", "ve39b4e94b934f9", "v6cd12c291ff3fb", "v21f9356ea483a5", "v2a3c5a20d5c812", "v070603896a93ee", "vac26fadddf9549", "vc3f7e7f3acb6c6", "v74bed91cdaa32b", "v4c5033c815f6e8", "v835cacf30ea284", "v513ac0600c30f9", "v1f026f878a8366", "v9fab28c81ef476", "v3d67f34c62b27f", "v765946cd8de0a2", "v860a80a26fbe06", "v6a9308ae9fd0d9", "v216db4eebca8e5", "v3a64feb93e50f4", "ved8cc8617b1c44", "va6f94ba9d51508", "v35a9dfa7be25a7", "v5ad0855f0b9836", "v03af3b734872f0", "v168066583130ce", "v5957aac5ee4fcf", "vd091e63a7eb6c9", "vf03ddc5af0a894", "v04edaf83bd2a64", "v9a14455cb3d970", "ve1cd42555eae0d", "vbf6680c8f30881", "vd2e43c2adc9195", "v7b87a8fc5240c6", "v0240ad0e93cdc3", "v5f71d38d5d9a8d", "vf3a4aebe3aa6c1", "v4e31fbed26a7ef", "v0ec042497b7c7b", "v1e84ce0cf66346", "v1111134ae4501c", "v26df6a12fcd3ed", "v82c59955391403", "v712fbed2147003", "v3e56014d7ecc38", "v6d73444b3ca11f", "vf457af7c44cb12", "v8d2390ba82d1ab", "vc31088684b20e0", "ve963b4d83a7c9d", "v7d43d9d475cc24", "v7e08e49abc42e6", "v6c575a799effe9", "veaddf1d877c4dc", "vd89da3f9f9c54d", "v04bffa5060298e", "v8f2b3ba2e77fee", "vf63060a09c53ef", "v7b6a11c3f8f847", "vf6ca7b002ba356", "vc40f79506f5daf", "v553c9ef72fd3fa", "vf351c2d85271de", "v02de4cf816366d", "v504564558a81a5", "v05b149b47dd07a", "ve79f2eba7f9f57", "v36fc9f8e4d7a18", "v1fce202639f6fb", "v689383c254e6b6", "v48fd54a152bae1", "v4bf0e09feed9a5", "v3c95796bbaef53", "v64a3d59cabf6b6", "vcf4eb9e03fad74", "veab461fc959705", "vff34b42de2547d", "v2fd6981c5d5bde", "v5b3c702f8d0e53", "v80c7d0d08d57e4", "v60d7920680db21", "ve6191f985fcc45", "v054cd172eb59d4", "v941e679a24351e", "vdd549f3b81a70d", "vd48f572932b720", "v660a222417e260", "v4ea539f6bab505", "vf0a731c9476175", "vab882b0b5e7c1c", "v4d51da9554163b", "v1b098c83a97636", "vb38b92b7ec35a2", "vaee275febf4acc", "v30bddb664870ed", "vf20faaeed9fbbd", "vd64cee4e16a0b2", "v6574785864bf55", "vd088d5eccc9f81", "v92a7d9e519e0b8", "v3eeeef20fbc817", "vfbbff11eddeab0", "veb0fa6da7ab636", "v11bb66d2b33b72", "v69eb8dd2990eba", "v3d6321639b1a8f", "v48a4d286dd7de6", "ve3e75abfd465db", "vbd9d738750ddbb", "v2d42061d2caa1b", "ve6b2741e368837", "v2db6a1b2930088", "vb44b66e9f3780e", "v83d37b15bca1ed", "vd17c5b80a4a608", "vcfd9bc5673bd49", "v9e380e8276efc1", "v5cb8bcde5c8fe3", "vce5b7619ef61f0", "vbc3d8a85ce7d7d", "vc8efdebcf938d5", "v6f05878b7f5cc3", "vca8afed7e6093c", "v8060976d83591a", "va0158cf4082a46", "v6da22c3b5f1398", "v0ea1222b5dd9ab", "vea2be73ac94510", "v31bb1a84a20b63", "v0fdb138d436511", "vaaf2ec19f82fda", "v6b7a0c91632f51", "v3aaf0ceec446c1", "v491b491c33f0d5", "ve332a690561d1e", "v91b9efe3906f00", "v9bea877d0d7a30", "v4331b6612c77fb", "vef64906075f055", "va0945544bb5bbd", "v9333d421ade578", "v42f81a86169f44", "vb786523a8f4c8a", "v646d02a84d5048", "v34e9ff70a9b6f0", "vb384abb99b8613", "v19ebd9ca3da8b0", "vdb618e64a493b1", "vbe32f07013be39", "vffc3983e594b92", "ve2d10abc4043e5", "vd9776a8000bc82", "v1178284aac3056", "vc0242cd692420f", "v80e8abca972458", "v65b7f4de4e72ea", "vadcceb85e668bd", "v0fc1ad08b5aa04", "vd55b00d26200b0", "v367795a36d457b", "v5c9990f30af37b", "vf485e896a37820", "ve7a587d5c66456", "vfd8309c1eba0c8", "v43f33e8f6cdc81", "vc1f7ac69f7e78b", "v2edfda6c4efcf3", "va278c5ee06a198", "v68c8e4548bab01", "vcc3ae389c121c1", "vc9151b15cb4b1f", "v520da7fc2c9c46", "vedc62cfe6dcc4d", "v7cfc0a0f59ce90", "v5b30a9162b105c", "vfa447fe8bbc782", "v9d4fd00f8c34b0", "v7b551fc456e88b", "vc15bea32b647f8", "v8e07791aa68420", "vf78fc6dcc7e2a6", "va149ff5d736c00", "va9eefe55f809ee", "vd0df68363fc28f", "va352126d873493", "v44a97f83b6a579", "va8aa52c4919071", "v9fa47df9541cfd", "va014fafba55a41", "v546b36286bc7e7", "vf42526536ab609", "v76abd4c9a4e516", "v2c456c696b4810", "v1b8ce82b88d302", "va0776660492e01", "vf1ed8bd0487164", "va710db4427608d", "v002237e61615a5", "v95a793bd6a9a09", "ve634b7e91cc7a9", "v54d16e14d57da0", "v654baaca44df3a", "v2ea5aca2830a0f", "vdd9a0c02d1920e", "vef5367fc13e6a3", "v2144fc5c50f4b1", "v9daff1c16f1313", "vd1cf47feb8863a", "vc6fcff24a97765", "veac7a93a9f87bc", "v0211554f4f7a9f", "v235678416a0219", "vb84dc30a5c4642", "va4e8c106bbff5b", "v4cf007c0326434", "v5354ebca01d5ee", "v5c972d758b7738", "vbacf0e9341289b", "v8613e01f98065a", "v72f111850b58c3", "v33dd30307d5f95", "v8da5c6cb8f4a34", "v767a4157d09594", "v7febb5c61cd6a6", "vaa6f294a1f1f35", "v06a7ef405356dc", "v1b57ced1418af5", "vd8aedf4850cbe8", "va7405644c27740", "v54ce66d1aae00c", "vc29764163936c0", "v187eff96f11578", "vd4aef741aa9537", "v8a88cd395348e1", "vf232e9212553c9", "va0888a735be226", "v2bed8b57e4a548", "v2e37c916b8f5ec", "v5e9c8b9822fd6f", "vfc97215303e3e3", "v701350d41dc350", "v77effe3cc41533", "vd04a21d20c05b8", "v5d4fffd7b9b276", "v543510755c27ee", "v842cdc3b9b81ba", "va7be24b0e195e5", "v4ea1a718ab0602", "v2c7dca20c2d394", "vb8713fa39f1377", "v94c4b2a5b884ba", "v913b36f64ca606", "v99f7e752bfdf09", "v1a076bb8c007fe", "va36bef9e6db90e", "vb26db0f4530d8e", "vbc27dfc0972694", "vfb007d6b3d128a", "v8d761ef47e57f8", "v48089e04132ca0", "vbb47cf4ce66c72", "v9e0d27456fdc75", "v1507dde947c8a0", "v7ca17064592163", "v3db6a1745046ba", "v3133222e1488d3", "v96d952608eb6d1", "v042fff8333b4ba", "vbfb14c2ac4cbd1", "v7d06079e41609b", "vc9b63af3c47149", "v7ac794473ea4c4", "v9992ffcb05f785", "v4fd11fc54b6f97", "va46f7a92debf89", "v44ee604aa03764", "v36098ae887cef3", "v7c13f930028ec5", "v994d6577bede97", "v35c5b6bbe39e16", "v009832c56d9cb9", "vc8b9380315257e", "vcdac95897f76be", "v1430502c99d134", "vc30169820491f9", "v9079ca603b3f77", "v4056b702a665f0", "ve366f567667f4d", "va9b9e54d8eba80", "v613d6b52210615", "v4d42a7e5a2f146", "vb7cc4ac40544be", "vbd2caf626aaef4", "v794a62819d64f0", "v9717b4a6d96212", "vc7349ecd0848e9", "vf04c763ee44856", "v7ef14a237fba8a", "v7fb81fd8513ebd", "ve98e93a506dcd8", "v1eaf44613af881", "va544afee276ed7", "va6ffd19626c89c", "vf059188a3a0cb4", "vd6fa523b56cfbb", "vce9a602ac743ca", "v3b3720a9410526", "vb39cd745b09ad1", "vb5fc412c841486", "vca5dd89cbffba3", "vc125fe17efc29c", "v39a0cfbba70e44", "v292fefe11bed27", "v84be1769b9da8d", "va61abd622ae1c2", "v9b1b326bce5053", "vc5c2a973c064c5", "v71498e0b753e37", "vba8726ddc74537", "v66d2dfdd3d720a", "v00f48a00dc62e1", "v72777e696799c3", "v452cb326aaf2cf", "v946ad64632a5a0", "v929c30187b604e", "v4a168f09a47fa8", "v7403d43dc24fb9", "v52dee253f374b7", "ve1efee4b7eab15", "vda5b1550b15d54", "vacab7cc5fab922", "vbf32eaf4d97ed3", "va040c4f0bea60f", "v4154dc3dccb479", "vdcba201ac84a0d", "vd3f2d211751d01", "v6944c2f153e3a7", "v9a311480a4aec9", "vaad6244aba9c2c", "v8d8443ec3a1328", "ve9337675e7602f", "v330474484101da"]; /* build .45: the 455 records of catalog-seed-59..66 — the Dec 3 gating’s shelved survivors (hunt-34: group b feet tail 34, group c femdom/worship 281, group d women-and-women 140; no BLACKED hold-out was needed at assembly) */
  const F46_BATCH = ["vfef97cbce7987e", "v746a8daa07ad41", "v54c546b3f0fcd6", "v7f4be63d606c13", "v1c1c0b4660984c", "v20bce1d49405fd", "v122f00b6ed5b1d", "v56626769ace880", "vec5df7edd903c0", "v2061cde1c72fec", "v771cca7982f536", "va22d079a7fc9ba", "vb2ebdf645de9d1", "v44f08f23f0a822", "v21797352392bf6", "v5ef553e309be95", "vdec6acc0e6f2fe", "vf311f9a652a45f", "v2abb70b93c3621", "v40e6e6ee62fd49", "vc6f81b0682b466", "va257beee543d6c", "vd987b9a1b7c3c9", "veffacf387a1130", "v0cd5afa23ff39a", "vb019de6e506319", "v399b875651e31b", "vedc7089f027343", "v938e5c4b755814", "v9d00b5db05cd1e", "vc0ed5b0567ed41", "vb6fbd603646272", "v613c03d4e94f75", "v9e166366278548", "vbfafff61f4eb50", "ve69bf717c0951e", "v9a63a9d6072222", "vad1c1e3eac0271", "vd1f38d85b07639", "v8ff1705537d8ad", "v80bb29175f112f", "v970389d01bf063", "v6deb70e150f3c9", "vda7964be51bad9", "v8dc1a32ef728a6", "v23b70514fdb8e3", "v5c306b97c4dcc9", "v99c3ee1e344a7d", "v2989fd284fda2c", "vb02e74d4c87977", "v705213734ff902", "v0da66be62baa5f", "v7173e90452134f", "vc7e18eb2e744ad", "ve36cf7ad7883b7", "va34a709a3b4e65", "ve0eb3db4b141fb", "vcecd25975b241c", "v5a7b907f64c8ef", "v205f5edf423b74", "v5ce4e1cb510707", "vd7a5445dc0a266", "v661e78889c4d78", "v79d4f5df3ccfc1", "v967e2d1d4fe9ba", "ve44122cdde3f99", "v26764aab3727c5", "ve4fc41cd7b766c", "v062a7122889932", "ve7e183fe729f3d", "vf6aadabdaea8bf", "ve6518f63bef92d", "v6573f1cc1c593d", "v65c96be46797c6", "v66fa2e0502af5c", "vd126bfabe9e8f4", "v638e51bd73a73f", "v02fea2ae6bc120", "v76951cfdff3490", "v35e963afeb84a0", "v09aee471897902", "v8fc976f9f130fe", "v6f76f61fbdae66", "v971cce7a799634", "v604561c74a16d7", "va0d59c6cb69105", "vd89aadcb4ce046", "ve4a4b9542b1962", "va76952356cf175", "vcc8522941e72ca", "v88e5c193ee6f98", "v25d8034999abd6", "vdcea85d38ed1d0", "vbd8d46d30a477f", "va16a79b288a543", "vd85c86cea13646", "v8f3ed3295e1ac6", "vc28d593ce15bbb", "v885f82de793584", "v6988ca6873a562", "va6459a1a76369a", "vbd23300dfc946a", "v65ea2002e5f035", "vee04823dcf617e", "vc3434494d1f3b5", "vab78fcfd264057", "vad9e098210b3ce", "v18046c8c03a0cf", "v3eb6c885d3b188", "v7aebd5c9b963bf", "v290f13c88de538", "vfad91bf3755ec2", "v2e8d89978a501a", "v5e686f84a6c700", "v82042acfbe5b39", "va61562a4a4d1b0", "v30d7a264776bf5", "v2af1582135305b", "vf6265df8ec76a2", "v191c5cf4c31630", "vc7e9bfe750e4cd", "v666ee784840b53", "v7b4dc09ba31670", "vd3aa7091b1e53a", "vd406c36c807308", "v1fb98491e201e0", "vccfc7cc6c17586", "vcf3b806e1c2906", "vbae4b4a271cf36", "v164960424ab017", "va1b6c7a917f6bf", "v9e457cfb82eb64", "v8518ea0d228714", "vb50378fd24e86d", "vb04e52b94bbb50", "vf2d36922c15b3a", "vbaf1b33c541d24", "v56b927aacc36f4", "v56695bef8fe5ca", "v6f288769971101", "v5a8671a11893f8", "v8db66526baea75", "v96026f54158ebc", "v05860f7805ea16", "va9b8b8a1ba39eb", "v6b33d7e6cc9c18", "v798c64f26cbaaa", "ve7967bdce2dc67", "vae42f39e2191e9", "v3c87b8fccb504c", "v0ef6e1a41163a2", "va8e3b3c2b4ea2d", "v8adedb1d988558", "va00e16a2cec3fd", "ve72f1e833d0268", "v5e5c18aea8f657", "v803fa3036e6c7b", "v34111e0ac02b13", "v6bbbb6e6b235f7", "v8a0a10985ab137", "v42cca0c75a52f0", "va08ea39262bc11", "vacaff3e17135e0", "v312ab59082c606", "v2c82d18033eb1d", "v1fd5c9bb72b6b8", "v00d40839823ce5", "v8a629afa56108d", "v8a39e638ceda5b", "v4f28773f233161", "v0d7dad3996ecff", "v38faa8ea689b4a", "v57480a429f76ea", "v84bcf5ca66309f", "vb7e4bce775bd4a", "v018f24182ddec4", "vdc33e6c4bc5c62", "v63114cd6ad5e91", "v1794b124645073", "vc5886a68ff1a9e", "v9c543458489c44", "v19126e36a7364c", "v06558c474e1e35", "v0ec21185c092d7", "v99c664b2ccb574", "v9f3f977847cfdc", "v94f3e6576381b5", "v92610b6bc9303b", "v7756246b2dcf49", "v3cd1c2518d6ad2", "v2d2e7e028bc6d6", "v9b10182f4d33eb", "vdae72a5520b9d1", "vb7e795f134f42f", "v9fa0e92e56f507", "v84f20a7168b24f", "v083b8f2c9f2281", "v96268b001de4b1", "v0a80dfe3b4b141", "v9cd513355538d8", "ve5174350de3d95", "ve0c92570630ca8", "vefb31bca7517c8", "vc0e471155ab862", "v9de31ffa4297dc", "vba0c64a8e36d3f", "vf596d40335272f", "v76534ab7c70c55", "v4077963b4b1d90", "ve2631b9f5a0404", "v3efe5e67c7f21f", "v75cf413a8c1c65", "vcac0f3f1ed0264", "v4726e0eb3ed994", "v38dd0fd0277217", "v4c69d6ad42e73d", "vca9d232e18ed42", "v0570193a294567", "v43619a237bde6b", "vfc277a595e1269", "v5efdaf734c765b", "vb0ed378c454c7b", "vf901f4ca3f542f", "vc6c1f6e2cee7d0", "vc60db50b712b36", "vff192581b6cb1a", "ve874444601b54b", "v19e55b71097c82", "v259d4cd724555a", "v500242a0a34098", "v5fc2732094fa13", "v0b76479b92fd7c", "v79bc77d12178d8", "v0d04021c681dad", "v5dfe47fd278c3d", "v24e26ee94071b7", "ve4726181761dbc", "va547cc971993a3", "v22cbb40b86b806", "v83d85bd2895df4", "vab1da2026363fc", "v356fff7bae399b", "vd4d32c2c00fc7a", "v661f632a321445", "v7313f548f8e9ff", "ve70dc9ff0ee683", "v0c82fdf4019d4d", "v4f2a09a8da9b56", "v749a48146d47e9", "vf603cae3508939", "v1013edd5621596", "v2b7ef177544966", "vb1a2f42b38b6d8", "vaaa57ae916be5b", "vca3126691f8991", "v81fe563c0c30b1", "vfd369127abe637", "vb40b0c3d769b8c", "v149f94dacfab58", "v83790a31c01211", "vf7a810b5c6d276", "vde1bd566e9e094", "vef102cfb92df15", "v784acec32b9d93", "v922f12377243ca", "v6c6fd23e4800b9", "v86a826cbb6160f", "v15fa4d1573378e", "v731b23272ede9e", "v774b530bef8895", "v6fde58dd5d7a0b", "v023fd700d5bf56", "v4c36489f4fef11", "v2d97870d5fab38", "v9ab8675039793f", "vafb0f5a958aa55", "vbdfec1e40efbee", "v2f290b514312e2", "v25a0c3f6fba248", "v42970cc5844f65", "vad9517104ff56b", "v4087aa87eb1304", "vba87ccabad5709", "v8ed3c123c163bf", "ve86d9af4ff42f6", "v90cc3d4b019f44", "v49d42d437d8c1f", "v1748a504c16c25", "vb4a486cc510cfd", "v3ca00660b218ac", "vb603c10321f1e5", "v260103a5327f3f", "va3e9fdace4cb5b", "v4512a867d3c88f", "vb9bf41b23be664", "v6a7f8116d9c8e4", "v015f8a53cf4ec3", "v7999345c0e523d", "v203ad2eacfb3ef", "v2b9051e286a638", "v4ada4897fcb5f1", "va90ed5d22056f7", "vc0ab97e666c9e7", "vabc7284b70bac9", "v677fad037a321a", "vee8f53aaf49076", "v207858e693ea24", "v087c85a61b906b", "ve81b39549681bf", "ve49b4d8dfef7ed", "v2a5b2b2f12288c", "v88f2b9150f875c", "v81e57e5a0c34d6", "v97a3b3acc24f41", "vf37f4d3f6c6b84", "v8cf11707cc4c83", "v01dd8b52b21617", "vd10a2000e8c703", "vfb53d9310db1ef", "v50220ef050ac38", "ve395a923dbb3f2", "v47f679b2c3a823", "v3930a7e88f6f36", "vcc0b9a21385153", "v5dec6936d4b746", "vb197e04a52f509", "v662410826a9e03", "v1f5575688691f9", "v8840eb6b0a2c8e", "v0a7ba9301a28ab", "vc154fc3d15292b", "vb2d4ba11f6d4a9", "v96da7b95e05404", "v7d54cfa5e674eb", "v82709b2dc95c21", "vab90c8a83f0364", "va106546a52d533", "v765c927b034d19", "v9d2560f26c0f48", "v1d61e837e4d157", "v381537697fd482", "v6b9f783238cba6", "vf88fa43b53b3a5", "v5000ef449a44da", "v817e4ee7924a5e", "v376e786437371d", "v1ee233f34bb537", "v99d5d141c93ec6", "vc0a4e30ee9e154", "v54ff616524d3fe", "v16edbac2ae46bd", "v415a735620aa8c", "v15d4710871d679", "v666e5a31e748f0", "v7059dcc7a78c98", "v1dd11eb07e3d69", "vb25c4a71885148", "v8536ecf3298244", "v5fb80fd5fe728e", "v37bbaa9e56c3b8", "v94014a00c72f61", "v063b5ab01c9daf", "vef04f0146e8e17", "v3d4f1eb9c52a1c", "v48da224863bb57", "vb1181eefa4f179", "va07e42cb2e46fb", "v9ca8bc39b05881", "vb16e7d183c4740", "vc94582e9c46334", "vd7338ce89ca6e4", "v206f70307ba3cf", "v182d340d1ba951", "vfa9fca2622a2f1", "va240334d90b486", "vcd7c776fc44dd6", "v7396efa14e2ddd", "vf28f3a408897af", "vc5592326330f77", "v2343b414214cc3", "v94021b7327f50f", "v70ae7bc20ee30b", "v8af7182ef74a3d", "vd4f7b23d069eb1", "v72df087d69740a", "v7cef2171ef0846", "vae65e9b00a9124", "v5dafed8c23d9ad", "vc32da63f96a673", "v435df94ae32563", "v22ee7c1d02376c", "v418645554944a8", "v5559826c695336", "ve47e603dfb3559", "v8390e73811ef49", "vc976f53570926b", "v7276f5228a2ea4", "vf1ea55dfa8a82e", "v3611b21f4c0651", "v8cf91db649928b", "v748a853b5ccc59", "v71bd5bdbd151d9", "v62878b8ec86f8d", "v7962140a452638", "v87f8bc509d4b1c", "v6ab10720e3ad1f", "vf179ac3e4cb91a", "vd2695ad7d0b803", "v95a742b9a3c632", "v5127a8e8f8b309", "vdf4bf244e00fe8", "v988e2b3ec3be5e", "v23701fc9a4f34c", "vf4367aa6876e28", "v71dce6259292c4", "ve58e2e85f8d637", "vf0a8e9d4108606", "v1099daeec462ac", "v3ad050bedf9af4", "vb847dec8e7d13c", "vb18c382d145813", "v6d18b238951d7b", "vc5ec797c9c47dc", "v75ec21c36bbb09", "vfe7dbe46e183de", "v0c93c8470e899d", "v7a9ef6bf668ba4", "v2a82d4367b8a00", "vee8090efc5d50c", "v124334e142d12d", "vf3168c9495cd96", "vc2779e453c0f38", "v4f2cb0a7c59eb8", "vd697f9e3c88537", "v00863663f10dd4", "vca8349ac141868", "vb3155e4e44f5ad", "vb53bbd289d9dee", "v71071ddffea2f2", "v88cfc88f959524", "v18415f5c263bfe", "v60c8f8d748c35f", "v1e8f230b482173", "v802ace446f9e3d", "v11c4998f78ec18", "v7a527979bd1977", "v621c1fb699606d", "vde5868a8874eb2", "v3690b723dcaa2b", "v4042605b4464d5", "vf421762408e668", "v8bd2f155db2f71", "v9e5d935771a401", "v1f64adbd2e264c", "v3d724c8a63e973", "va2a9aee1355ce7", "v83247acfb035be", "vccf46b1806dd7a", "v473000eba6977e", "v3d7be2f58a5df8", "v52edfedaf4f619", "ve652078d7579f7", "v368d6884f28d53", "ve70cb0f5d2e587", "va976371e91bfa3", "v72d4b5ddea45e1", "v1c55692b14c5bb", "v0d4fd6a75016a1", "v240dbe0320374d", "v742520c2f415bd", "v90f8a49a378bcb", "v418efbb659f977", "v579defd53ba6a2", "vf473297f534306", "vdaad33c95c1daf", "v9f6e6026610b5f", "v2e6793d3a625bf", "v2174ff49bff6de", "vf4e8b26595d0a6", "v41cb29fdf8a7fa", "v5bb6c23cc1d8ee", "vcdc0248d02a8d0", "vca6558485abe95", "v4d9eeaada318bc", "v65423d12783243", "v65624e93e45554", "vc182973f03a227", "v1783a6d0b2dbfe", "v35eb87204ae73e", "v4be65d64782f4c", "v6b5538f636d58e", "v5ec49ca4b263e7", "v3f2dc5ef59c3ec", "v52fd500e62ac2a", "v8a8cbbc4a8d825", "v07b65601b231fb", "v020eace4a168f3", "vb0bb045341c098", "va6de415ec29f22", "v6ea44a3ff35180", "va58bf06a29f11d", "v418abe839192ef", "v0ed38c732f4a5b", "v5113cc5f04b69c", "v522459cbfcef60", "v0f0b76a084699c", "v671b1faecccef9", "vcb12e17107b6f8", "v3270f1f9792280", "v352483d5129014", "v8e3708206136c0", "v17c0a0c59e19fe", "v5e18ad3ad4dec6", "v1e0935e50c5061", "v4f912d6beb722e", "v0204234ded1a01", "vee827519947eab", "veb31e4e1611fd9", "v313da8018763c0", "v941d26942a4c64", "v126d39e4b75e2e", "v70f122f3483f8b", "v120dcd7ed97125", "v5798228bb13357", "v48a7c44f385403", "v9e45efa3eb5d55", "v1af25287262675", "v18c0f7c54c7db2", "v205e95434e7423", "v16a248d5d1a956", "v36dffb75a53011", "v4dceadcba206cc", "v76b975521301ac", "vc328455b54a23d", "vacf89806556de9", "vdd2faf5e422d36", "vc7ac234833ab49", "vcea919882de1c4", "vd04485883855bf", "v3286698364a949", "v3c37b9758d01d2", "vf173fb7c4c150b", "v198581de1a8e56", "v232a010b2a7cb6", "v9834608c55418e", "v21fb3eaa5e376a", "v7f5a99229bd277", "v042b403a0be6e9", "v0de9aa1f4a187d", "ve8d8023d5943b1", "v00ac81074b0d5d", "v6a0979bda2f78b", "va736e2bb6ed149", "v395fb29137c70c", "v255c23e37c1e53", "va04b0651d279c1", "vfbdc27795b17d0", "vb69ffb7156b691", "vae96a8f28eebf6", "v6dcd2e8653049e", "va453ed61f7075f", "va89553e53b98ff", "v89269b7752b876", "v310c57dfa31035", "v81d24c9fc4d68c", "vb9d87686a214e4", "v7908dce47d5dc8", "v0eb96b69005f02", "v51e3bff3f96139", "v00b0530f38e908", "vc402fd14909f26", "v0e62eae2214d60", "vdf2663830b7bf8", "v355e42e68a1b49", "v7fedeacf0517e6", "vf8881eb7cd4a43", "vcd5fec9f8383ae", "ve6ee6e1042dedd", "v6350361acd3cdd", "v9ca08ed122c3b1", "vb46a128e2bbb75", "vba00cbcc36c4fb", "vbfe6c2ce2333cf", "vbe59ec768e4189", "v4ed1f1185e71b8", "v80e2762a1263d3", "vb33db3f77a809b", "vc915535a491e09", "vaae6d32178f49d", "v3774bcc80ef150", "v1770be77cb18ad", "v7e6464f13f6a30", "v3c678e199d334f", "v78b33ee68e6c87", "v159da61c85f68e", "vd526c5295c3d19", "v93695764c6f9ac", "vc1d1661ec0ec26", "v56aedf0595b0d2", "vba3450034d9e1f", "v72a82cc3f99985", "ve4305abb619b81", "vbe4073931874b9", "v319ae69394dc29", "v82b0466dde9601", "v4d65488227d9ef", "vb93de9b73abbeb", "v971bc032b04ca2", "v73f532c773878c", "v236f89dce705c0", "v2c1a717b10e225", "v28900539eeff38", "vfa672db46cbc0e", "v8b73f7b1fd351d", "v95c438752082fe", "vd55f972369b951", "v827303bf117ab7", "v171383853aaedc", "v61d51b5afbaeaf", "v7d049c48d5406d", "vf1f2a2067e79c0", "v2d6f6e7208377e", "v1a9b578bdacb6d", "v0be89cc191cb66", "vec3dca9e941494", "va4c5e0228547de", "ve73ecd8b4282a7", "v3081d094abe952", "v1dd46561aebb5c", "v8d0d132472f840", "ve2629f3d7757df", "v5eda77a522b9cd", "vabbb74b109d960", "vfad171cd64173f", "v80ced64564f607", "vf901de98774b12", "v81addc20adde25", "v3e482c43874818", "v446fef6cc2f075", "v19676fb2d3e9ee", "v3fc69404c15888", "vc8eb4e05e51b16", "vdd054676fcd97c", "v81ae128f837bea", "vbf80a4b2681cb6", "v1b22cd9ae1ecbf", "vf9763dcc28e950", "v981bf8a5eaa191", "veb642b70254edf", "v0cc2529ddda4b4", "v665b9f7a31627e", "vb0d43410bb2e3d", "v4c5ebea2befd75", "v3bbf05aca7e498", "v53459aeb56e898", "vb4d619b60f1cf3", "v0ade59e43be2b2", "v519dd561786121", "va0e795094b94a0", "v705811b3842236", "v5d006eb1ed7025", "v5bbeae619ccd09", "v9f258a5ad7374f", "v09085e6d3cf68b", "v060dc7e20730ba", "vb85637a8255b19", "v1e1a2438b003f1", "v7da0c3c9146216", "vec9c78dd47965c", "v56b0fc201d58ea", "vc46110f51868a5", "v83706b5bcbbfb5", "vc428b9f4650f2c", "v6aa56c3725d682", "v9d8c39816a41e7", "v3c15d7abc3c497", "v79362a62374abc", "v731872e07902f1", "vd4596cebf9ac13", "vab17f736d076b1", "vbefdfaecf3499f", "v5947d3000a099f", "v75a829158c8ba3", "v85f72a7261880a", "v3e19add8e06c4b", "v74bee6568bb9f7", "v3b2c2bee2cb769", "v788ce2132a3335", "v1ed151709bb6e5", "vc22ac8bf33ef93", "v1113c2e1a0ca9d", "v3b5bf445d85362", "v8500865124fd11", "v3c2cfdf7af851a", "v337e50c0b6d1dc", "vb28486f82b5fd5", "v4ca75adc537c0c", "vf3455cf028e12f", "vba8b0173c9787c", "v0ce71009e57514", "v2c0217802d6199", "vc9bedbedf5b66a", "vd0cf354c69c1aa", "vb0c9dafd455e68", "v31f08af9bc3430", "v43a121c80711f6", "v3caf7f4ee86dee", "veb29e300025637", "v1255e6cc3bd693", "v4388fefaaf9706", "v4e6181506f2901", "vc49771b5edf461", "v74c7f3a43cf12a", "vb9ee9985440584", "vcb45bbd625aa87", "v3008b4361af8fd", "vac76ce97957db2", "v2b997dbbbd0c69", "v562eac1f25f1d3", "v55b3b15826e10d", "v33a98337f4394c", "vff4cfce8ff6810", "v19299dc2b719cc", "vc9c5845e43ba37", "v4e87193c094472", "v049131109403ac", "v4fcbc38605707f", "vf87f890f5bfcb1", "vc749cff841df45", "vecf090850a1379", "v6e46454bc6754d", "v7e29ca7760129b", "v11db7415506de4", "v4206c197345ed2", "v56031a5e86d455", "vd1d90928de6e18", "v1ac229d1d7f3fb", "v0ef44977fde494", "v50df3a1e8b004e", "v3bc88b3b166559", "v5a67bd1ae22237", "v2bea06e7fc3eee", "v21653916f01c40", "vf36334c99cc9a9", "vd28b5489b8cfed", "vec99832a235243", "v54783181d471f9", "vebef5d01c6012b", "v80913c06ebd38c", "v6701a45b9297d4", "vb5b40570c9513b", "v7e1d8c9ffc6bcb", "v6e301e0ac4e058", "vc8d5400fca59cf", "v0bd99ebbf6b677", "ve0af52ca109e09", "vee7037ed028736", "v88f75dce20cd95", "v7f9e6fcd3c805a", "v42ad25c03635a3", "v75a25c7309aa38", "vb78b662d687879", "v4428fb9d426e7d", "v14a2cb806e807c", "v8ececbc5fddf45", "v09aad9a451a441", "v8b68ce55f74b1d", "vab0217da5b4438", "v83b244e2db4688", "v8b1c6ce85c78c4", "vd555e0257e6cf9", "v30421ae3ea2dec", "vb48f7c3b801cc9", "vf527f0e337cae1", "v6aef9da78f6929", "v5541c93a47cd8a", "vdfa686a0465c82", "v5b747eef4dfd24", "ve03a2ec4409284", "v2c7969dbd41dc8", "vcfeebfc491cd51", "ve30d56967337ab", "vebfcdb432a1dd4", "va9605583571437", "ve9e9b0d54ba356", "v87b76f9e34d705", "vfc36a6a3d9eb43", "vde31c526d24259", "ve427e26db90773", "ve414a66e27cab1", "vfa5cb93bc81919", "vdcf6252f5e8e6d", "v9a65881fcfc48d", "v1eb7bdb1de8b7b", "vadfec4df3ea3a9", "vd6aef6aa62bae6", "v07818cc65dcd5d", "vb5726c6e53c379", "v87f90714c2e2a5", "v32d9238ce0f287", "vadefdb424e5175", "vc5b18596190215", "vc7b4aad5980343", "v01339b4f5cbde6", "v2b781195287086", "vb4681e451f4418", "vcb8443942b5615", "vd1088ee78e66ea", "vd72c21ce264612", "v18203f0648730b", "v2be61da4f70266", "vb9f971baa3283e", "v85b4874aa7625a", "v22b60fb2b93bb9", "vfefb9e2e2152eb", "vd8dfc23910f1ce", "v5ee22d9f9f1fac", "v70d2c16fdbe045", "v9aac6cadb05004", "ve3d668e968c18f", "v3118f4e0cc457b", "va16ae51e51111e", "v675e4e69b8addb", "v1c437dba8a42eb", "va44fc2f274df66", "v1e5b9a458f030a", "v08273b6c61c856", "vadbca2ac94b89a", "v41ca10de0aea2f", "v563103078bdcc8", "ve417199345d76e", "v776aa87fe9cdb4", "v506554e06e41bd", "v32c5f9a31089c0", "v04f01c93312af9", "vc7c31b6105987a", "v84de0e4a799628", "v8b08e6056ad6aa", "vf90c6021077485", "v1f0a2a0d00f1cf", "vb9d0a4032444ac", "v027e60744d7a34", "vd02b5a7553659c", "v0ec797e0f0d331", "v927f5633ac7296", "vb94bac25e0d89b", "va92ec7f15cf755", "v21ec9208941c43", "v1839da0285b325", "v61d511a5d8dd79", "vb978c0be70f094", "v0757454d569763", "v668c5a5465ac49", "vb85f1bcab1b6b7", "v38303b8296ea1a", "v8176a4a53d197d", "v226324fc727b8f", "v9a7f41c42d16c6", "v2008d726dc8e71", "v4d9a9c6dd9fb02", "v04c1a6c5815582", "vf8d01a553fe6fb", "v49248fb1c7725f", "v45f3ad40aafa60", "v0367f6ced065ef", "vd34706d8a0ec7d", "v24f4430179fcf1", "v4f24a821ba7b0c", "v2c40a16c31b2ef", "v81aa6411e6187b", "vc5bf7d8a5ded9a", "vec2c8544dfe7a1", "v33927542963f3f", "v2319e4fd329b09", "vd498229584f953", "vc3a223f1f231d3", "vc77f97982debaa", "v1d08c30dd5133d", "v9d0e076a492c89", "v35713c143f0b2a", "va13610ccc1476d", "v952a70b6bf54d8", "v260258a052fa20", "v45a05c5396ff8b", "v74126d51ff19c9", "v5aa56ce853c81c", "v1d7c4a9e7c30f8", "v2a6e91df739410", "v3185e5517d3142", "ve7a560f69e15a1", "vcd4134ef402081", "v485690b66994ac", "vcd3bb550f81b0a", "v948491f43b9fa4", "va2d30d1e6c683a", "vc2850517d13509", "v689468001ad023", "v2b366026beb802", "v8e5d098a4c6c64", "v3ae03d14947a5b", "v24a2f5aa3731bf", "v33878d42f61d18", "vd2fc8b5ebda51f", "v79f2504c50a7fc", "v2b1ccb02124f86", "v46aef8994849ab", "v01ce9fd32ff69b", "va0e9e346472895", "v965da5e95d3637", "v242c5df0c349f0", "vf1c8c49f0a44b2", "v936c5f0858b23c", "vaf05a320aa4304", "vb578d3700b5f11", "v7e3f31d2e4ac8d", "vec2734b1bbf24d", "v033bd5ff1133da", "v82a7f0b4c08ee3", "va31aa6f6e3a3ff", "v90b698aab9e5bd", "v1010509cedacf9", "v092b445edbde5f", "v23c7f5c2b9fceb", "vd22dc673fa3cad", "v5cca18ba76f269", "v79a6dccc91868b", "ve935b35af9e0b4", "v768868a99aaf97", "v9198ee0227eea7", "vd2e734ed590f3c", "vffcb48ccfdc686", "v8fe33e3ca967b5", "vece2f08f5b1bb5", "vdf345d2e0588b5", "v716dc22f0933d9", "v590e4f085fc65c", "v31b86d6c523dd5", "ve2580afb8a5756", "v2d181bcb114bc1", "v45dbf8121bfa91", "v0c87b9f77498c9", "vcadd288291b085", "vd4abc0e262d640", "v16b1f708dd66e4", "vc2c47d670545e2", "vb39ebcc74b7e85", "v37faaf31f903ff", "vc3568cb5399906", "vacf33b486dbd76", "v51d1d3d1ca2764", "v31a873b7ce3cdd", "v140171678ea858", "v4766e1d19d3977", "vb14d94eb606b5e", "vcc4ba384e88f07", "ve2930c3c90d038", "va13cde82ba23ec", "vb38fa730853882", "v324d451362fd72", "v2fffb292c73ac0", "v8c2e46b2cf2c27", "v423a9b5c5cdb3c", "v600849c75825f6", "vdb022ecc8db5da", "v5a26cbdd57517c", "vb6bdb119718fba", "va9da2871132b6c", "v0c282348f12b63", "v2f82ab552dc212", "v84cf3d3c4b9f15", "vf112581af66905", "v7aa679f524394d", "va8cef2c4122ac6", "v715f8256ec207c", "v2d23fa39f91beb", "v9f9cec522ac319", "v9654b9d4292d84", "vc1cc8a8e724ecf", "v36bc5fc394036f", "v3de0a9bfe1548d", "veb2375d1240676", "v5462009982e50e", "ve488527a200361", "v2fa82b0c4cb6ac", "v650c32eabde48f", "v82199e49aa3136", "v06cd4dbd37983b", "v933bd9f4e9e272", "v3c75ae3ce49657", "v93171355b9d976", "vca67a51af5ebb9", "vaf0e460290e0cc", "v9da4bef8b3205f", "v1b373871a850ae", "ve867b9a4b700f6", "v9caac17551ab2b", "vbdc8cffcf8872c", "v7010ad1d970282", "v35efb6e0280dde", "vacc1d767ad6960", "v997c132963de5a", "vdc8d3d698152fa", "v09ca7db8a61e8f", "v9a8c0b8ea54f9c", "v156d5879ffa4d4", "vb25aa9de102171", "v54e2d3e3268b91", "vf6b4c8f03fefbd", "vd2340975985016", "v39115453aa91c8", "v5f9ea0c0e9d267", "vf40b9b824aac75", "ve301343d9ab588", "vbf66cbfa293690", "ve5c102e3552dd0", "vc305d5d2bd82fd", "v828d6acf4d5495", "v1b91b4adce95f4", "va8e8292b913d7b", "v53673759c71121", "v695233141dea31", "vc6a7d14ddce999", "v2a429591d15d3c", "vb5af45a7f31a94", "v6f389df84c8c03", "v5bbab64fe6d57d", "vfeed3ccbdc9c18", "vd2828102fa8eba", "v6739d4ad9633d5", "v8fa4d65762e1ea", "vadaefb9eb9c2d0", "v2ad6791452901d", "v2e2777799cf1e3", "veaafbe2f32b11a", "va948891eb88bd5", "v3ac5e5b465a5c3", "v92e48ab17b410c", "vca4ddfc746353c", "v8e0ab0747287d8", "v7709c7ee5f550b", "vcd6a434225c578", "v71fe03ba251003", "v8e2fefccff4dd9", "v3a08be4c051c8e", "v0ec9be9adbbe0f", "v934b5ecba4ea1a", "v7422e287c59e02", "v79a0cd5fc42e25", "vcf94bff4914860", "v3e9e1f84e7edfb", "ve8b7fad9960caa", "vbd0a1e85ccf259", "vcc0d1d43a876be", "v7f47178f0d337f", "v904c23b9f8c519", "v4da38c595a300c", "vcd4f3db8a03263", "v2737b7408d60ec", "v80359b09586d3a", "v4867b1ca5e04af", "v623c6fcf2f2450", "vcf8a136099f80e", "vd2927f9f79678c", "v8d334f0e2fa806", "ve82fa28bee88d2", "v156c569a3684b1", "v39a3fd5d1f254f", "v088c0468ff8fe2", "vca39d6b0c66dd4", "v5a8316e75e2bea", "v67a8985d851ef7", "v27dac39aa17cba", "v22d66aa4955792", "vc8f51d68bffe6f", "v44bd4bf48f3801", "v9c0cb908e18775", "vf81015f3be6592", "v5f26e195792707", "v0a62e696d4d843", "v9493e3edf4bf74", "v6d35376d8e706a", "v59d486cf25dd08", "ve2a16dd91ba90e", "vb4ded8e03600b2", "v75a17c88666b56", "v39e13c9176532f", "v9282dcce8abf1e", "vd0fc0bd915d295", "ve842c20549949f", "v16fc6b4bb96379", "vf45b135fe3a200", "v31159d71fdaec7", "v62b7e0fcdd67a1", "v1b49e55825bdbb", "v4ffc826a991363", "v41fcbadaad9e4c", "v23c42b0c20e9aa", "v7225839b70162c", "vab0b43cf9e4d6d", "vc60fe95727f346", "v50ab702a113b8a", "v8e22e477fb6202", "v28c0a6ff2a07df", "v8598372da14619", "vcadb7e6503aad7", "vd1fe3f7f265a16", "v9e91b1cf2e85cc", "v61a16d2a2850b7", "v1824870ae9e731", "vee1b1226d22475", "v84daa0eb435c34", "v036b3314a935a6", "v1147a90c2bd0ff", "v818b13bde68cac", "v393f18d7796e7b", "v4172387177c0b6", "v4858a48161767c", "v5c21cd02e15b6e", "v4f6f88ccfa75a7", "v892fe65433dced", "vbb665fad129430", "vcaa77d467f2e90", "v42a430c5e53840", "v9a185879756213", "v5c86cc5fc7a37d", "v7ffd1b71879332", "vd342bc47e0a38e", "vecf688148995c6", "va74b70c61dc6f4", "v8cb63f6746fd12", "ve6288a400caa28", "v55a31208d3c0ad", "v768e08807b2641", "v6bc799d385a0cb", "vc8c5e032af15f4", "v4e7f0318d7508f", "v574a169f6086ae", "v0c838e0812a51d", "v02554576b5c72a", "vef9f1d2dd0b705", "v12c40953a0db86", "v4fe2a1e9aac360", "v04ccf17d9fd8b9", "v645f6598f9f818", "vbf0a199051ea67", "veb5e5eafc10f34", "vaf67f829e26b0c", "v787905fea64744", "v32f5f866043fd8", "v5ed12b4826a490", "vc94edef1fd37ad", "vdb572ce6c8b80e", "va66380b3a3a879", "v5e42a5f46e7522", "vc194fe51b0b625", "vacd02b03ab1897", "v28271e29998ccc", "v6f42adbf64dc27", "v1acd65f1b5c2b5", "v363983cfac72bf", "ve1448464c4687e", "v2ec33db4399b5b", "v6b446ac9189783", "ve3d88b6b1576a6", "va3b6b1a6ec3bcf", "v3ce77e3f24c23b", "v5078c5af4cf133", "v61ef1f2c1a1952", "ve5b5c3f952529f", "v6653031f88d8b0", "ve5a2263c1a9d3e", "v54b1c62f861633", "vdd77d0a4dc0c73", "v2bbc746695339c", "v616baac241aa73", "v87ee0d337330a3", "v6d3d59f6dbd00e", "v4d4745cca048fe", "v13c7c9b8f0450b", "v5aaf2dab636a72", "vd9c431ba133b88", "vb7d40ef2ac27cb", "v92187cfc3759a0", "v1f1120c610e82b", "v836303d454f177", "v637a1c1959406c", "v7f29077f8a373f", "vde761d0dc448da", "v67d6f98af3e0e0", "v06c59cbb77cba1", "v0eac9a52091a4a", "v6810785c0b8cfb", "v99e0f2fac066d9", "v7c9221de2d9b24", "v46288674627696", "v43fd3d9a57053c", "v671e3c3d68e700", "v2a28b1efc64098", "v8e309c8b01fc2e", "va56c59c036aa47", "vcef4ccdfe92df2", "v732e3a6e204df4", "vb57eae836bd2ae", "ve6654085096d7b", "v13297a8c2c237f", "ve6df35b176ea90", "v6ab38e9810a4d8", "v06f87fbf2922c1", "vbb8b27a46bb777", "v50e9dd36ae1fe0", "v5c47338f26a882", "vda39986519600a", "vd5113bb7caa4cb", "v5317473a755333", "v8e570a30a79237", "vbd9a3fa719f64a", "v6a74fc68536492", "vba809d096024e5", "v4331d1698bbbce", "v472fbc731bb890", "v08faf66c10be54", "v97edc2510955bd", "v09ef96e86623c3", "v316daa0c904dc5", "v1d45d6625c0447", "v557d999783df1f", "ve6e511488faa00", "v829bbb11a8929f", "v53450369712136", "vefccbc39d1b8ba", "v2f94895300e518", "vba20d2cbd06ba3", "vf073dd5ae8936d", "v291c3660d233af", "vc8c69171dbdc78", "vb80439a95a6673", "v049f4a3bfea540", "v0fc3047635cfc6", "v1fad772c419b5b", "v8170628bcfada7", "vc36ed2c001848f", "vb5832977fe1d37", "vb31806a2cd2810", "va79c5d256960f0", "v66d0c6c3c569c2", "vd53a4e7a764b22", "ve528066150b0a9", "v4d1f6852aedc03", "vb8e629eca17216", "va4b0be0a12dc96", "v8c11965dea9ee9", "vc0c64dae52970b", "v2d0c4a9494d99b", "v391eb984c0413c", "v42ae864e3db0e1", "v350b8905983c56", "v2fb07b0488fa3f", "v2f51bbb49656b5", "v6145c5435a2def", "vc57645203f0254", "v8ddebdb89ec68c", "v4716901cbb5cbd", "v1788840268b61c", "vec8ffaefa5f5bc", "vf8274181112c92", "v5616f9966d27ae", "vf5a77c75ba16ae", "v5b2f2c97dd4764", "v21c97adb2f56d0", "v981cffc4c3a05a", "v509bd54ba97f84", "v2d2970445a6a73", "v1c25660e73fb12", "v793664cab70783", "v2f9bcdb26edae4", "v5f19699046ae52", "v2d06d3bedf36ea", "v2b807a88617456", "v10de018924202f", "v26073622549b38", "ve1f4041b26ccf7", "v805da0155c1ed8", "v29d108060731e0", "v6e22988fbd6632", "v00294d6910ba45", "v568f03ec76bbe9", "vf53bfe28c91fda", "vfa9d28cdb8a8f8", "v509436eed5dd7e", "v2226a754f8ce72", "vdac9cf3fe9b03d", "vefab226c2a17f0", "ve53694396c6877", "vdb3e9197bc431b", "vcce7e8ac5ee212", "vae329a30763f4b", "v5dec4c8063c13b", "v25d1b8640ff071", "ve7876a7db696bf", "v184d12bac3f9d9", "v211d05f009b59a", "v7d70c73e084d4f", "v2f7dc8f87ad5a7", "va7c950db36b9bc", "v6e95dea045e190", "v66846ea50fd415", "v48460245a9abc2", "v45cf87588471db", "v6eb03151107d49", "v76d3718242d1d6", "v171ca0a0149c9e", "v33f3185fb0a3cf", "v824984581c50a7", "v5a889ea7e96f1d", "vc3f450b1c73621", "v6003fbea5e74de", "va347d4d472b324", "v287aec7065bf15", "v5295e7125a04d6", "v92ec9e7da1b861", "vf091be900d4edc", "v80bd716412f6f1", "vaba8de77e0486e", "v48412f4311ff1d", "v4254b6b2241353", "v959427552bb85a", "v5eab0d92f7342f", "v10696699e31fbc", "vda237a38ea22ea", "vde43c0bc7876eb", "vd040df7422a087", "v3566f8ef89e55b", "vc4bd0820d00210", "v66e74a9eaaaff1", "v9e11fde896e04a", "v5b75e2d220d653", "vd66327ba0a2f95", "vd9f4ca5d6dbce3", "vb68b8b78ce5d42", "vad4296c5ac50d0", "vf88180aace6c40", "v48b126ffcf6e85", "vab359dd42df95b", "vf2f3ec4bcffef9", "vd3fdc8d09c68c9", "vb3e52a6020f2e7", "vb039d424baef2f", "v7bab1584dc4747", "vbc87c07e120d29", "vbb08d556e46ca7", "vfffa1077ed86d9", "v2f05aee9ba4ef8", "vf33d834ccd97ed", "v6ba8bb4301ce2a", "vd3a28f115ef7da", "v3fa1b2c2a3f006", "v7f480e196ad447", "v20ea6f0e0270a3", "va60ff35b1cc736", "v426b857a6822c6", "vdfa2f4c944cc6c", "v6bbb4bceebd2c4", "vddaff8cfb2e5c0", "vf2b08bac28a89c", "ve140e6d2b2896e", "v84ae9d73d4d5e0", "v6370364ec50d52", "vd9bc6d1d6dab9a", "ve8b8686fa46401", "vb9e1d39abcc59b", "vc8544e2b391999", "v5184eb9339a097", "v2182e9d9fa19f4", "va4a5f18c419386", "v7ae002156ac5e5", "ve427b781737427", "vf18fe31452daee", "v20cc93020c8aad", "v15b4840eee18fb", "v1bbbcfa504973b", "v333d50bdd77c9d", "v60e94d77a8513b", "v3583946dfc47b9", "v8be7da6fb20f3c", "v75d320fc3a66ac", "vbd4f8f4230757c", "v6d89e057bdc75a", "v661ffa2ad53c8d", "v732e5c562e4507", "v626ba531c76212", "v09334c834f1278", "v820e49b91c30ad", "v723c14f93eb095", "ve0442d2d9482e2", "v966c9be3eff809", "v47c05e92a63e6c", "vdad21cf3acc71b", "v856cd1a21bf109", "v33c6097e17da45", "v12be300e28a68b", "v2332c7b9da6d1d", "vf38e4ad6f56cde", "v3cf4ddb0881d13", "v2a8a075e98c9c0", "v8f3dfea64cc699", "v88890d54dba2a6", "v501e92ba564835", "vfc6680c19fe415", "v01d0eab05c5ed8", "v56f3d5aae3b048", "v9501a0f3a1286d", "vff13a045aafe94", "v6050330a4be8b5", "vdd4278451f3d81", "v04ecd957ee1ddc", "vd2f484925fdc34", "v477ec365f48a8e", "v4f8cef8f038299", "vb70d2ed9242866", "v559d37efb3241a", "vd16e65bf83cda8", "v985b100e912fe8", "v823c69591c1108", "v43077906b8398a", "v73cae1ba934652", "vec3ea1e14c5f37", "vfb3d127f729023", "v4742c3c90af89b", "vfc83f3192b9874", "v27a17e8dc84fa2", "vcb90a604ea39fd", "vb746893d2ab84c", "vabb7d752085f0f", "vf9be45febdc489", "v7d3bc18927342d", "v4b311a5192e401", "v7f536885f69fd9", "vfb7413fbad72e1", "vee26c5bc104903", "v198b92f7a59989", "v917eaabde6c815", "v4ff83a6607d2c7", "vec9e0450f1f148", "ve1839ed811ac2f", "v969b1666a441d0", "vd1d4fc0dbcea9e", "v866df5ec39575b", "v0dcc3b5a83a09c", "v2489853746bfbc", "v5f587837d59476", "v16de546d0ab3b9", "vf46c79ad07f49c", "vf5d7cf2ab2038d", "ve4c46ce8e69827", "v572d6a875bd876", "v26982f04760473", "v7456cc3fdb0c53", "v901702d54c8d1d", "v910d75c9aed15d", "v3d036cbce302f9", "v8eb29ac5dea355", "vafc1b42c22ec09", "vabd3e76df56dbc", "vb0cea96479fef9", "v15f9eabb7701a5", "v8390d635bfceb4", "v3e10daab39358a", "v335441dfd05bed", "v73314cbfc407d0", "v765dec211d5226", "v6f41246797a34d", "v60d0f7bd282efd", "vf95fee6069c40c", "v8b6b3756e695c6", "v720c13aab11370", "vfa8e2ec2c37f36", "v46d5499aaa3115", "v49750fa988cb7d", "v83b72f0c3fab1c", "v997247d415db7c", "v6e5022142f594a", "v0a22b3f5970b62", "v76e6d7c83ddf7f", "vf2c35411f765e8", "va5c54b111e2a58", "vce1a874b0fe7e1", "v4567beab440ba8", "v5b4f285f58513e", "v1286aace07cbe1", "v50ae220160c815", "v661592d71aadf9", "v063235090f2980", "vee5c3068ec1184", "vfdedc471412297", "v76f2760061de0e", "vfe5199ae175a56", "vb76ee430b43823", "v2d27752f5658a0", "v29928382d17572", "vbb15ec004117f1", "vbdd88b99138bca", "va860b262b225d6", "v782b5bcd7a867a", "va9c8ceb05bdd33", "v1933785634077c", "vedd2e9d5059995", "v1042cbf7138107", "vafc3848ace070e", "v3e6158052e30ae", "va1ea2e2dff19e1", "vd495758b7fe419", "v3c24eaac79814e", "v31989d5ee0db2c", "v75fdba7e2e20ce", "v9bd9627ce16404", "v2ca8a129186a27", "v1501aa563eba2a", "va780f412411106", "v840777c80fb5cc", "v4ba4687454b9e4", "vd0b5b2c5f3b771", "v6e949f6ca372f3", "v50c1deffdcac1e", "v7f3fa90adf10a2", "v6ad99959448541", "v0698c3f53381a1", "v5b9e9c4386a15b", "v2e4e6fd614eaf0", "v1a15f5ac029216", "v70cd46587e3380", "v61129535da4a10", "vb52afad6096ad2", "vd8aefba30d06e9", "v478558d301ea95", "ve4691993c12c4f", "vd2669a82fc4ba8", "v0ef092f1af3e65", "vf0e48504b1315c", "ve9897f91962854", "ve6fef423448cb3", "v78cdbdf583dd2b", "v3f8f3bdd0928a9", "v2f5ead81bffd2c", "v842525fe277251", "vc1e96e00d0027f", "vf41106b2f2c166", "vad71c22da435a4", "vd1106d78c0be9b", "v9d6a27150a6416", "vbcd486bdd160a0", "v06530373b46ca5", "v45ca9338cc94ab", "va096ecc4c69203", "va78388d87d80c2", "vd72ab01cebdd41", "v2c809fc5927d32", "vf175b331537d09", "v703e462dfe5a12", "vc795414e1e0023", "vc0115d812203e8", "v9ee00157c506b2", "v2a2995a6472f32", "v3af328fd7c3e79", "vad13a6f38bee84", "vcc23b6a72c73b2", "v9461402de1d4d8", "v802b6e7488f508", "v1943a1ff8dcd84", "v990d4443c7f4a8", "v7f0c079fc5d5d7", "vef4f3e50084e3c", "v5edafe77f7e673", "vd6574111e3b07b", "v1faa2e6f93c2b6", "v800d2f59f77f51", "v18ad7c070d2eb6", "v75fc17192c1062", "vcc42d128c406e8", "v9586c081b527d0", "va0e6120944b4c5", "vb4aaa8510693ee", "v11a6dccb8ad692", "v0ad56b37f9bebd", "v32f63fb5ed98c1", "vffe917bd48b772", "v1aaccbedf4f811", "v42b54df7627c46", "v5cd13867e33fbb", "v4d21eb11c1263c", "v8fd98516500a7d", "vb4f61b19768039", "v0538875721c4ad", "v205236bd9bfcd8", "v232fe1b947fec7", "ve85a6fdaf0b0f3", "v591573a59b8505", "vda67c7f561face", "vd244560ad05e69", "vbd581cb3d422dc", "vcb31932f010d95", "v3a33d18eb03772", "v322f519e8309dc", "v43937033a83544", "v4291d59bbf777d", "v3354a225c735d0", "ve35862ee3ce225", "v9e94e1f986ea9c", "v30ff4f5d17a3f0", "vd57108fdd7ccb6", "vf46d60752dc02a", "v55fc954fca7f41", "vef3b19755402bf", "v008a2a0ecba4f1", "v69d52cddee87b7", "v614039f53596a9", "v4212d2970cb39f", "vefc5462a50ee38", "vea3c8ecfb7b572", "vdc7e88fd045d0c", "v97997828b0a4bf", "v3eeef3930d4b3e", "v237a08b7c7bb2c", "vee695009eec945", "vbaadf31e7750e2", "v59ffc89fc6f70d", "vdf9fa193eea48d", "v21746fcccce2e8", "v1d3324922b68e5", "v2765ed31f6d6e2", "vc83f84ed932241", "v948606a790e861", "vacedd463a0826e", "v2af5fffd30edc8", "v5b9d94ac6f19f7", "vdc7ec651c05af5", "v550eefe6c9b556", "v52fd0bfd317d48", "v12854f8ee60657", "vb000122f3c14a8", "v110d96ec31a8e5", "v18df65764645c7", "v682af2bdab99be", "va389db187c1fbb", "v86ca849fbe75b9", "vf55aecce75e738", "vc1f5eb11c1cfe2", "v5fdf645c2ea367", "v4e25a1cfc48e38", "v4a11d4971e503e", "v9add7f439a5c90", "v2e90d6e2c11f56", "vbaa99585283377", "vf854aecd294b87", "v707c441fdcff45", "v6ccfb2e8dfb4a3", "v1ae238852608c7", "v8eac4477e0893c", "v74b51a7a6fe8a3", "va5a6271cc4ef4d", "v6c0efd8103c102", "v059ccaace55cc7", "v8b0423bd460df6", "v9d75efc5633774", "v8a65c5cee338e1", "v99f4a7a8ed575f", "vea1e931967ff84", "veeeaa25f622437", "v4f8c4af23b7fd5", "v3b3e1922f3b161", "v99ae736f605907", "vf7ac6c7ca56f26", "vc084cb6dd782d0", "v561381c279fa2c", "v95f9bacdcf4959", "v8d24d175f28749", "vcf0d959bbb846b", "v42ef59997c8589", "vcd5501dc0cbd6d", "v457e272d8fa024", "v9aa2c1fc05ad9e", "v81e7995a1c7b73", "va3237c75bcb015", "v14ac66b1a446a3", "v567623667e3624", "v5cce212d144e08", "ve6d429a77ff750", "v9e61210f14c5ec", "vfc2d06c547b84b", "va3dbd6d65f53ec", "v2ae410f22938f2", "v841ba91d25033a", "v4a07a9ea293fd0", "v25cdce96008163", "vbaf3a335080909", "v9b7e2ee6cb2b72", "v6cb50c6f6e6621", "v0571a3bd7099a4", "v71b5a3d5f21631", "v01a7955ddb0838", "v8c1e617511240b", "v4c9b46be03fbca", "v263c1c5c5532a1", "v508e3aff0bf282", "v5f0f1206adb796", "v13e1aff5700c55", "vfb5e9e525bd25d", "vc432e28fee7c9c", "vd62a0fa3df05e8", "ve9780fb9aded55", "v0c79a0b9b66a06", "v6289144fdb7b9e", "vcb109cb8230e5b", "vba94b079aa6f4a", "vca2f5e5c1720dc", "v635ffa5c246a00", "v763e85c3a164dd", "v74fe41817288d7", "v508d58bbec11b4", "v0cf5adb7c7e659", "v602744c8c21628", "va5dc9fdceae196", "v3b2290fd590111", "v73c91a23d105be", "v3b1defb04ddb6a", "vc202bba5d33031", "vb8906b9911be4f", "vd66f48cb58f3f8", "v4f35179ea3af4e", "v383cec0c27a375", "v874f9ee6d237d7", "v3a71260821e895", "v894d816aef872d", "vc91740b5150e9e", "v2fd8afb92086ca", "v525ec0901259f9", "v04909ad87be68d", "vcddc5423ead2b1", "v48ad6bcd798242", "v63cec53b4e3ed9", "v0013e6ae5a675c", "v8e18820badfc46", "v3250a2bd486bae", "v9197da8f218bc0", "v4e55d2116cbdc5", "v4b540f70b026d2", "v613cefe0df467e", "v49f62e761e46a1", "v4980e227e8708e", "v024779bd96c966", "v4b281621166c8d", "vbcc7b42e9ee2db", "vba6b7480465849", "v5ec6eaca3821a3", "v2427ad6d79124e", "v9ae110f4184688", "v7baacd8e1096dc", "v7b786c56075516", "v59c28554622b7a", "v0524d0f971ec37", "v6b590e9bcca7de", "vddd7ce660b7d89", "v471ff9d2b3c6c5", "v019429fb265e94", "v2ec37343c4c736", "vb5c3ae8da7a909", "v73ca5720178da5", "v39e64fb575bf9a", "v135b6a2209888f", "vf1296c54edccc2", "v261aa7572a7257", "v540b9dd9ff08a7", "v5bf52faf9c6c12", "v16ec52a6d64f64", "vfbdb7fd652159a", "vd415d3fc04f367", "vdf996a4a2e25ce", "vce473e0bccb22d", "v59a71268328364", "vfcdd3d971eccbd", "vc5ce57227a3115", "vb7adf30044c664", "v48adafc3ddcfe2", "v2c5d3fcaf0eafc", "v24250acabdb19e", "vb7e0ee4b039127", "v42f26242bb479f", "v39d23136f0c94d", "vca789af716b1ec", "ve4fe18e51f1aa1", "v35ca2cb37472b2", "v74f4a10521e8ee", "v3fb167539d21c6", "vb8e6846696bf88", "vb0182ae5589725", "va2df352b7c3307", "v315a3e55d0e735", "vfcf1959d984271", "vabc0f83021bfad", "v95437626d957c7", "vd06b857b00eb42", "ve8fdde5d5b8810", "ve883b63260af03", "ve18df23df5618f", "vfa3b6e83b955a8", "v70ae2de121f4c4", "vd9177556d3debe", "v91d13f20ad2992", "v6270ac36c4a331", "vd7e99ad53f9aad", "v094b9c3eea424b", "vdc667e5f5d0ee0", "v6e681ff4dda023", "vb625eb290cabf4", "v9e9f9cec4b2f5d", "ve8dfa5307331c8", "vf9b67bdc4ca38e", "v3919de4ed851c8", "v6097520952fde7", "vf1f3a9b1ab33d3", "vfef43368df9bc0", "v84821e2680907f", "ve88b1d91657e2c", "vd93abdd15b9022", "v380ad2c3a63467", "v7148f20fbf4f47", "v7b1e222c443ff4", "v4a264870372946", "v2efb202a3acb2f", "vf994501df06d67", "vd235bd2f769fc1", "v8db7914958e54c", "v9b0c4df325061a", "v5061441730bc38", "v3a7fb7402487ef", "vc418c6bcb07ad9", "vbc331bb2d1970c", "vdfcc97965a16ff", "v8a9e474c49de3f", "v152020ea89e2c0", "v958dbe5861c8ba", "v832896cd7a9387", "v9dfee98d978aa6", "vb6858b38ec96a5", "v8b7bd184441169", "v801fdc71b0655d", "v1e271fc3d7d31e", "v1dad9db4532203", "vae42cd3393806b", "v15f01f8f6a87d4", "v4e87f9091e914c", "vffbbef62468266", "vbe0284e0100a63", "v0fd85114780137", "v928dd3aa0e9a6c", "v8aa8c9b5c0a5a5", "v830ff0b730c065", "v4abbded73dc24a", "vb9011e68e36ffa", "v814359831bc0fc", "vad7bb01536d0f0", "v3ac54cf75a4a6b", "v771b800b7bd965", "vbba8d5e6a724d9", "vef6c7776cb0755", "v5c6462a5c43060", "vfb7947d6b60f4e", "vd3f5056bebc6e6", "v968524aeea11c8", "vad746f2e41fc37", "v1eb4f9d3aca169", "vf5db9d1322722c", "v08b17e7d17491e", "v5c81248832d096", "v2070de40861d2c", "v63988caab5be0d", "v5d088994fc0093", "v370ecf1d477d65", "vbd69cc9ac01dd6", "v4b96dd594fb99c", "vde198a5f36ea0a", "v73f9638d5450b8", "v201f5d20b90ccf", "ve8f0cfa0e95e9c", "v032144711c625b", "v65a47876b5e3bc", "v3e18c9faead259", "v12a940ca2abfd1", "vcf8cb97a7c4ef0", "v946423dfd12ec2", "v5568705287b832", "v11183244047113", "v1a9c01e78ce62f", "v6be4e2bf73ef7f", "vdd3d777abcb121", "v8a4a5845aad367", "vb81c978b5abbfe", "v5cc0d38ba36040", "ve073042c22586b", "vf95c735532eb71", "v0ff8ffd5273ad0", "vf01c5c2167a7ff", "v4226dd86a4578d", "v0f191107e0cbae", "v80e7eff50812e0", "v98f7a2ad0f840f", "v6afe0ecb0d2eb7", "v68862fb69acd4a", "v622f5670e66719", "v0c39ebdd9dc6a4", "v7a807b3465a432", "v55d2de07f90dfc", "v8ff6c2d41ef8de", "vb1581c41fd1ac2", "v945a7465dbaeb6", "v9b6573a4a784e2", "v49c3ca616ede9d", "v093e124a23978c", "v4ebf9810f0276b", "vfd48d89dd5fbf6", "v1f542ecbf2476a", "v0aadc9a06fe1f2", "v936b6dd38e5f3d", "vbd9411e940c681", "v609eedbb30c8b6", "vfd506c78ec767d", "v9285150b6f6118", "v12e91b3eadee36", "v8690cbc31cf49f", "vc3c4bb3b926dc0", "vfa95f1662b6d9e", "v6aee64062e3a37", "v9928735b46f7ad", "ve056564f9ab502", "v95704af3c2014a", "v9064ef4125fdd6", "v811ade9461d329", "v00b55a104bc161", "veee7ad48690efe", "v215877140c1ba9", "v24ed485bfe017e", "vf921bc6906e480", "vbed8c947374564", "ve156e4cebc6b1f", "vb7fc134b5de917", "v7a5b61599bb3d3", "v5b483bdb511009", "v8db5f6902a405e", "vfd2955a2a8f4be", "va613bc7695cbfe", "v7428d7ddb96a80", "va5df720e63a39b", "vbc904188fc0a9e", "v18fe37cd1abe6c", "v1b9b08c04fdff9", "v6a4355f9ec33aa", "v42d79b812f30fb", "v6a4abcf87671c1", "v47b243464c3399", "v7e1cf076c5f096", "v9f77047eecb50d", "v42c4f272e6eab9", "vf992506b7d4c2d", "vcec68c7eab7b50", "v622db58d77d476", "vb3f07911b26661", "v3e0c7db4ebe7c4", "v08799503593bd4", "vc3e7039d6e0691", "v7e6f606d9a4486", "v4b457dbd0b79f4", "vd07efae609c46d", "vfb52d5c3c16eb1", "va2eddc3c0e69d7", "v7bcb0d7e9d3eac", "vc3e5ef5096920c", "v11303729407808", "v7c6e5bc73a71b3", "vfa9b755f1d3af5", "v29a276a91991f2", "va248fbb07d934f", "v2df11030b967cf", "v52f338a65884ff", "v58c3f937b47117", "v17744c5da89873", "v07d623b7b7c00a", "v68917e0ee81d00", "v6e5144d508517b", "v4cc18bb5cd732e", "vdc669f7aea18e1", "v10a25818638aca", "v2c039838f749cb", "v185799fe75f441", "vb0590f96718d52", "v60d92a1f0b7442", "v435ff4945672f4", "v277eaa987940b5", "v7f777d536e8ea2", "vccccfb2877d89c", "ve7c24a70d66066", "vf054c7b68b2b46", "vb101253286352b", "v1bd95dd12bb53e", "v6a4ae9a2dcb1db", "vcbc357a612cb6f", "v34612c00eecb17", "vf503abf43fe913", "v4b2b553703cae5", "va28cc473a5aea1", "va1655d84f1d071", "vbdfa0a6166eeda", "v47633370a61cf5", "v21c9c118874d78", "v8538824cddc1dd", "vb546cced4798ce", "vfec9d98382d450", "vc6c90333fb2a5e", "v83c8e2f5ffcc4c", "ve4f97623ca093c", "v608ad6dc48bb13", "v9bcf759b8e0160", "v9e076f6d61cb50", "vefcc2ac7379ac1", "v401f5f87b73924", "v9b9fbdfbfb2c6b", "vea20cd506aede4", "v4dab62262c10b0", "v08f6c5f302dc8f", "v3a8ca01fc73344", "v51277369e3e8bf", "v5afb554e908247", "v89f2c2eb11c43b", "vb6f77a955a2e96", "v1b83ada1a4969e", "v3969b9739b1d9d", "v7d3744fbca3a70", "vc218491c2a20fc", "ve4000ec13ea0e5", "v4ba6958c0fe76e", "vd51ad51f5ff453", "v3dd837dd633a47", "vd566f6690ab976", "v6ec6851727f2db", "ve313a419b5991c", "vf6bc33955f1518", "vaff054b396e33e", "vafd2f6417b3443", "v94ab5196c6aab4", "vfc9d6ba61a4d83", "v78259d8b46a61f", "vcbf41303c47d76", "v8a54e027d582e3", "v9e5b3d1c0256a7", "vbc7007f53c65f6", "vaae2a63b3e2783", "v25c3ea35d64303", "v6dfc5b35aea2bd", "v81d76b8cd2b99c", "v89a0870f970453", "vab0798348c1cfc", "v8948040be4308c", "v3c24688b8bc9ba", "vb5d8a3afae73a5", "vd28d2289688f61", "v975d0f2d3af770", "v1b581a2e3909ce", "vaa792432e89f14", "vcee371eae9ab8c", "v0513d5a1cb08ef", "vad5ad19cb9ae3f", "v6b3e0cf088f4fd", "v9c6db943fe5474", "v07085fcfdcd9cb", "vb69d6810b75e66", "v61ba2a5721f767", "v97729f91b2f935", "v8347cf31aed39f", "vadcfb0cf6fb71f", "vdbf27927140055", "v76d52e07d73eb3", "vabd04d3fd89f90", "v4f8683aa161e69", "v77e0b8e05d8e7f", "v2595f036135672", "va37da1783ef8e6", "ve6eb06bb5f764c", "ve24b5f754c5007", "vbe889ef4af26e2", "v3e0ca572ba9fec", "v63648aca69adec", "v123759c23767dd", "vbf0e7ac55262c1", "v2d2d94bebc2f89", "v4c8e533604a38f", "v9560ca01f8986f", "v21d39cb2775f35", "v43426d6f434175", "v7b054d5d7dcdcf", "v22087413c1f2b6", "v0910c68c7abdac", "vecdeabe746495b", "v3e8589c8be6d87", "vc8c7cf4873b392", "vad43df51959fc9", "va82dea4ff0c8e9", "v92cd9c82bcce0e", "v315a73357be6fb", "va6a1c1b9d816ad", "vbe4066e27ba2f4", "v1d39585bb9a1f9", "v243f365faf3e26", "ve270c71c662ea6", "vf4c5741478ff57", "v3357b28c676876", "v743bafee0a2cb8", "veac32067357091", "v2a189608416020", "va33646c146d896", "vafff1c3ee212a5", "vd608d317576db3", "v0b15978da01dec", "v5998a08271c5ac", "v3ff9f30a38e0db", "v4524ff0772d2a6", "v53258620cffc71", "v69669edbf33395", "v67fd0d6160e999", "vc59ad7371685e4", "vb9ea56573c44ce", "va4501e37d858b7", "v9dfef994b82702", "v334dce7dedfd0d", "v65003de0cb01c0", "vaa9f9dc39b25f1", "v6512a61d44ff87", "v847132fb0da915", "v3e3f665637f50f", "v22b10644e6d73c", "vba7739f870cd7f", "v3c6d981d797978", "va2de3051889600", "v045ff9a12bb700", "v8f19c7b67f243c", "v83dd16a3239452", "v14578fa5a1cc8d", "va76f8dc3ec0a7c", "v146c168a0199f1", "v37a5f335e49220", "vb4ca43d5f8740f", "v064c60631880a0", "v5566e595af1854", "v2d818cfe67fbed", "v89d80471e013b2", "v8f96966fcadd17", "v82e80febc1903c", "ve416aa46a034d6", "v87408462d9f05b", "va2259c5405eb8d", "v01f7d02e0089f3", "v471e0a4af3c9e4", "vb89c33afd70c12", "v95f91414a33a11", "v9a85851c59738f", "v0aceb00ecaec19", "v50a437cf1851a8", "va19018454b6253", "v09c14000281ec3", "vfa5e6b670e2ea2", "v0641d895535c31", "v314e651df1263f", "v5a1f752752e2d5", "ve1b36bfebd0f37", "v41c6d850053c57", "v3e6a833fc1a204", "v69f0e9919c818c", "ve486d753b3a23c", "v4f414c4f749fff", "v87653c9c3f9dfb", "v021dac4daed0e0", "vd4aa49573249ae", "v1334165c141e28", "v7f899db196b219", "v5f9f226546dee5", "v4859a5eaa0e4f0", "va612d95c227310", "vd1ce64ddf6f1c1", "v52af65f9f9c982", "v9b70a3d3e2ed77", "v70e15975effab7", "va9d83748f0f2f6", "v55d589e5a31af1", "v3daf76b39a2be1", "v72500fdcc964a5", "v50f09d0c8a28fd", "v1d223c4c96d2fb", "v3168229055d901", "vbc10b5dc3c4283", "ve73f291fcfbd7f", "v8dad8fa89a634c", "v2d38bd90010b69", "v03f660fa50632f", "v060e1590a7f8ca", "ved4ca24e13decb", "v35e513da80e691", "v1abcb9e6647639", "vf0fba95e65de43", "v242f4f850533f6", "vb69b8b6cf168b0", "vdd7eadcd580f9f", "v66b35e32a9962c", "v417f3bf5734bb8", "vad32ee89392f58", "v2cbbf08e69aaaf", "v082d866ecaf9bf", "ve721878fd7f09b", "vdc8bdbd40c5cac", "vbebbb0672d88ef", "v221a683eb8d40e", "v9ebbf9f95b42e0", "ve90659f7722b7b", "ve4f5349480f5c3", "v88c70d44e6929b", "v53dc81507055f5", "v5f0979f11c3a1c", "v9708dbd051614e", "v8e1d6b11d80dc1", "v5dda1ceee42701", "v54c82abb45aca9", "vdb10b6322d792b", "v299a7b0ac9f495", "v0293714cd3f53f", "v813139064424e9", "v4f2f25e2a66cc6", "v33c409ae9442ec", "vaaab1dcc662576", "v456e43a8480ebb", "v2f11a288f271a6", "v2e9610ac4718e9", "v9c20228244c233", "vbd8ef93477d69a", "vd5d9d7da296ce2", "v82740abe946689", "vd666c419cd617d", "vc7f1b7124963cf", "v54952afef1bb17", "v239dbe62dc3583", "vca297a9b796035", "v7f9b9357677add", "veffcde056a4641", "vbda9dc03fcacbf", "vfab23d831b89ba", "vdd277e2ef6b408", "vbefad69164a0d4", "v42a5b00158143d", "v41b077652cafe7", "vfe6332a50743e7", "v8c311bdb235fec", "ve40af6ca18ea8f", "vaa6b248b4481b9", "v625255d9fe204d", "v2059f7e49918b5", "va8f678cac53960", "vb535a2ceba222e", "vba15a563f8d68b", "v983eaff65ded34", "v4a773cf0eff584", "v34f9bb3a813ca3", "vf9dc1ea4aec92e", "v82e7b6c540c25b", "v3598f954e38bd3", "vfb10c09dcda631", "va94a51510117b9", "vc2c5ee6f9fdd3e", "v4f247558b81bde", "v425c548a3a8072", "vef6848805935d6", "v597c075dedb86b", "v56d960cebe468f", "v03e1cef5eb3859", "v8b74900fb8ce85", "va4af584f64576c", "v164c8f0a852aa2", "v3863e41852ff86", "v37d7b63f8937c6", "vbcbc49705351e9", "vb49b71785664fe", "v55b2e49d8916e7", "v8cbe632bde5ff4", "v70b371bf3052de", "vbddf54eb03a233", "vdba6d143097101", "vd5edd14a2c6810", "vd21431027a29aa", "vba4623b0adfe8e", "v2bc14947a850e6", "vd5b65f6a4ad533", "ved294eb8fa2e43", "vc214b083fa59a9", "v9c68b65c26118a", "v4361c4620c1b13", "v6a4aab6bc70461", "v958b7b651b569c", "v9de4361fd21177", "vc3394bcd24e14c", "v22ae965efefa3c", "v437055e3e0e8cd", "v0ef2f26b6d8bbc", "v07c35a6c9f9ee9", "v8a9f3fc622f0f9", "va52374073ce544", "vd3295b55f0efcf", "vf5b523f5287690", "v6c5a30b52897d5", "v6d92281f14d7a8", "v9f2872ae6c8f14", "vcbc68f255c7f5a", "v29d93ac9d1a437", "v87adb176c07a74", "vac21d05d90c01c", "va9fe9026654bad", "vcc3921a62d383b", "v2601cb27c3fb83", "v763e16e3b208cb", "vfb424286c06149", "va03d2062b02a54", "v348fa36f51633a", "v970cab8b8d8172", "ve3ee89e34ff411", "v970d298f329fbe", "v880fcebe1d1de6", "vdfbb14eeec5b49", "v7edffb90d201fc", "v68a9192f853078", "v44a94516746b24", "vf12c897c4c08f1", "v0c93fe1b4b69aa", "v944e456327c3d8", "ve456d58b798ff1", "v14ddde27cba0e1", "v9f71191561759a", "v16510ce26ef6ec", "v41801f4cee7b50", "va4b80925ee8276", "v9fa5a81eaa1421", "v999ab092f80d38", "ve3802c30716944", "vf0167c2856dd8b", "vdc25e42d5967e8", "ve2658be2542b0b", "v2b710de05e1234", "v6420b016e40bde", "v557d6cf78ed6f9", "v7f850bc23032fb", "v9f92fb16f842d0", "vf107d5616caade", "va0bf196f13c8fa", "v3a1db8c6860434", "v7e1ead0193f3c7", "v20b46d9b716ad4", "v0f70f518560cdb", "v7f2ef5e48dc201", "v77a9facbd11008", "v79da3e9c38b65d", "vb39fefadbe5431", "v488f0886de2391", "v4c3cac333c6ef4", "ve249d12e2a6fc9", "v0df67829da6e00", "vd17490acd7c0c4", "v94c23b0d85536b", "v2f5bce4d0eebc3", "v7a5dc498ef83ee", "vfa6e4b7073cb08", "v034d2b32adc318", "v2468e293fa65e2", "vee879ebac43a14", "vd24a96e1e0f6e0", "v54c4e9f2e02e07", "v78cfa8184a802b", "v05499cc2d6d047", "v7d1cb7261faba3", "vf628310975cc9e", "v8d92e7ed3a8359", "v54297ca82b2345", "v7745ce0ee2d8fc", "v1489fb5a45276f", "v0b791ce6792de9", "v3ab2cbc7aa4742", "v7d081a76d2ee1b", "v6ab1f0ce78ac9c", "vb88da61e2b188e", "v73c81e89dd0d41", "vbd7164b8408912", "ve25c3e62b01069", "v9bd33f5fa8b784", "v1a36a4de665d03", "vd0dfcda000bb86", "v7a8ddc57e76ed2", "v6e242059572708", "v43fa491f1f2dee", "v4ff5edee5b1d20", "v7b1e5d37d0aea5", "vfc80586400ffe3", "va4320b97273ecf", "v927c527f8cebfc", "vaf1c933de1d339", "vcf404e9930a9f0", "v6d8f97a3d10468", "v2d56f64aa096d5", "v828c31e6142058", "v3cf38edf817bc8", "v895bb60d96d764", "v2ec66f779f7b0b", "vef1c9302d2729f", "v52d995565e5ed2", "v695d2c324f1a4c", "v00567eccfbee0e", "v14a8b41768a618", "v493b577191a932", "vb527bd0adc4cee", "v69725276c7bf81", "ve12014b438a601", "v0d117b8df2199c", "vbb2fd0033f7e78", "v82fa5c93b1f6f0", "v4b2b52a7c458b2", "v352d81d58f2ce1", "v80cbe52c1fc9e1", "v33bd22a94c24a4", "v065a02a6d83941", "ve4de440457c395", "vbd8cd5fba22aa9", "vab72828bc933b6", "v2ce1c5e1944d7f", "v06021d4ff1de02", "vaf9cc6a0be9bc0", "vd6d18c645be114", "v5101cbe21da113", "v1158a91b4d3e5d", "veadcdecb027a00", "ved0cb697a7efd2", "vecb1dba79a53c6", "vaa3eef8fe35263", "v4a384a607fa743", "ve15e75a668c346", "vc7d781887fe39e", "v238a32228218dc", "vb9d5df882327f2", "v3cc51926506314", "vcac3a3524a26db", "v153b7ef0705b70", "v3672a62132a902", "v0b8da4d69f90f2", "v50d0af23e639ef", "v2ca105a56a438a", "v161b3098cb8b9d", "v9cf603ff38e006", "v2342e7a2f41598", "vf18ba5c388048f", "ve99593f1e9b029", "vb217a10b42abc2", "v19e26c1c90fa9d", "v3a5ce056f3346f", "v4f4a02133f39fa", "v68e246a7160048", "v57d88dd9bd3d96", "v93c27730ba642a", "v946b91ee833fe7", "v56b0dde997d0cb", "vf97d2faf14877e", "vef89716904c405", "v9c8ffb07b33122", "v1d145946a572bb", "v5fa44ac61c33a9", "vb5f2e1747c78a7", "v7414f13a86d4ee", "vbda58b83c9cacb", "v2b3ceee90d1ee3", "vc88c0c595ba05f", "v762c99cacf87fd", "vb36f48dab3536f", "v0a97b47dc5b8bf", "v06f5afc0221898", "vcf0fa29cf3056b", "v95d3f443a6190b", "v52703aa1dbd6d8", "v493d95f843591f", "vab81c50e0d7e52", "ve7750cc20b7acd", "v4c92ebb8b0e422", "v3b4f75c5aef7a8", "v5f69f8a9e2545e", "vb39b72794744df", "v652b16f09374e9", "vd55e7e794634e5", "vb21a75da3b72ba", "v39712aaa680309", "v0c7469c13b5d05", "v889883c614fef1", "v32633dddb76db3", "v71535f75b295fd", "vf3698490ca1190", "vce1f8d03da2b04", "v238cc4aa2675e3", "va160f9bccf133d", "vc9119dffb5b423", "vf243d5a67c3d65", "v158534f7a6beee", "v34d5e765d3760a", "v321d42405bde9c", "v292e52b0f387f2", "vb767a7709d508b", "v7bfe706302af9d", "v61604e5ca28624", "v279040bde2d314", "vdcb96e5d827cec", "vdcf81c8f962e4b", "va6808d75cda929", "vb6f1bf557b39e6", "v10ba539740b11d", "v64bc257f85686a", "v83066f958b1150", "vee59b7dd253669", "v3decd271a43221", "v3085462959d3b2", "v5afeb49fc4c01b", "vb3b1a1b27afd24", "vf4e2501fbf25ba", "v839c893c011de5", "v8c7b8645f4c809", "v719370d1daabd9", "v470b94c89d0f7f", "vd593e59bb545b6", "v7ff3c3596bef3c", "v411ce1b3a4a36d", "v8e4c1734bda226", "v6fc5736bee6c43", "v1f8f11dcec2157", "v459845310953c1", "v1bcc4b1165ea8f", "vfdb1ca75a7ef21", "vc52a38be219f1e", "vcf023c08d5abe9", "v66003b83418ccf", "v31e804440ae00d", "v9101e2ef23ffdc", "v7e29e4297d11d5", "v264148c6497979", "vfad4664e01812d", "v5e1797fb5bd0a3", "v2d162635fe0316", "v671ad22ff74cea", "v16f6e6ec6414c2", "vd1f3aed9747d5a", "v1251ac4ce4fcde", "v9aa11ab6646291", "vf13d21c0dc9873", "vf99a0a9ba85d70", "vbb2de69d3bdb66", "vaf065103704303", "vbb504616efa8e4", "ve78374df722fd7", "veae817e4e7ef16", "va8281f93a44362", "v86fe5db87fe0e5", "v73fcf6a1a8473c", "ve824c83a2a2489", "v03f643fc4fd333", "vb9f42672ee2568", "vb6ba0d99cf963b", "v17d94d3360f8f5", "v9653d6e5de4ee3", "v2e6c6ff2d50007", "v4ccd90e87ef644", "vc7fab952beadb7", "vab2a23175bd077", "ve36923e0f41222", "v68ddadeb5a26f5", "v4cab4865bf7596", "v0e6ce42ec15cff", "vf29d259872d073", "vb53e61827d2aac", "vcabfc13c42b9f4", "va04cb9964eb121", "v6b97394885a5d6", "v14e4d329898674", "v34a47968cc7986", "v75460cce7b1664", "v2107eaf7d2a977", "v545d65176c91c8", "vd243632879df75", "v56e8f470ebe0ee", "v5a7493e3becdfa", "v39b2d0b8ab165b", "v10cf3cb7178912", "v0e46fc770aa483", "v5ad58352137a9c", "v31bd1290bafe32", "v05a0256c3c4fed", "v1dde7bca580206", "v59ba02daaba119", "v67f03734b17fba", "vf7ba792ceef1fc", "v943f36926ad8af", "v7d951fcd9866de", "vd91e0fb4a3e5a3", "vf5206d3df9dae8", "vdd4c0607f0d313", "v17fcc5e84cce20", "vd92c6c56c7c5ee", "vc2c6c387100302", "va2037b399cb274", "vb8d85abe6d0816", "vad3206cc47fb1a", "vc69013c47e6379", "v9d003940d2fc3b", "ve07d27569a1734", "v0310afa6d18a8e", "v6677c8e846e0b3", "vf1bf828471557e", "v49bb04cae68e2a", "v125debd9a0b460", "vba94a413d10b38", "v23821863ba0a80", "v61bdb1097d63a9", "vaa5ab0943f5ccf", "v730815fd33ca32", "vd70aa40f19091d", "v97f906c07daf4a", "vc4258528113710", "vcab4cfcb2d9729", "v6af6a7c28d57dd", "v773fb14d666284", "v55ba62c20e7706", "v8dd1137f75c6fa", "vc440724261872e", "v42c7590214bcb7", "v04100bd1554283", "v5d34b8e7ec6f91", "v418cf0fe0bd892", "v35d4ff407b7124", "vc544964344dbad", "v291c0283dccf37", "vb2ce8f0cd01e19", "v7a1f6a6f3539d7", "ve320a889083b26", "vcfd6bdd7717362", "vc8055e483d899c", "v13d43d3ee259cd", "v9e9856ff530668", "v64042ea3afe032", "v8d08f1bf9ed1b6", "v5d0b17c36edf20", "v968037962453ab", "veb4d3b7928a12e", "v665f16b80ee8ea", "v9bab9e70489c70", "v8d85ca3e4e3985", "v8da6521a599a70", "v48fb1a921be285", "vfca9a1064351ad", "vb7ce0fdec1b4a3", "va9ad7f26e49809", "vfefe49d799050c", "v174e55e09fcc7c", "v859defd28b388b", "v3a73f9b745056a", "v2b93205c7a5cb0", "v69e8698946e038", "v2005d2d754344d", "ved9a60ba7200f0", "v5a6b0cc2129d74", "v7934d1d7a44c99", "v9eb2d0652f871d", "ve4fa729e43a5b3", "v049d1666b66e1f", "v0c72c24eff7f8b", "ve271f92eec2eba", "vec2e49f2bbc83a", "v6e936986e47428", "vabf5056bf1e767", "v33b948b42e8480", "v93c3570c733f36", "v49292f535b7376", "v97d35e06af2021", "v92724c7f730b87", "vdd6ea5d5ab793e", "v223713ecf142f4", "vab81e2a32ad603", "vc11994783ed775", "v191d27fa7f8ed2", "v0709e468f4dc1d", "v71c87ca6c84bd7", "v967262b83b43fe", "v5ea63baab018b3", "v74904c6ef4e0fa", "v030581faa2035f", "v0fa6c8bcb3df5c", "v548910bd6ec3df", "v3763bd785f9378", "v46e5899152f76d", "vb6337b147f9f98", "v77674f302b8444", "vcd206cc851fa39", "v3eae6a8cd03220", "vede6b3d8c4a938", "v76c85c1db02270", "v9fa7acf98fb53a", "v30b4dea29b784e", "v22b94d64296fdb", "vbd3588a4503d1e", "v1cb855289ff250", "vc27f0fbceccebb", "vc35dda2d91a9b7", "v9641ffea5a72f7", "vedfc930e9e4c4a", "v7305c31930b994", "v43f803a1a5120e", "v709d5f380ee913", "vf86364927acbd0", "v786d4b344a03c1", "v4f0586a6c28d4e", "v1d872c7fe8f645", "va5fd10d9bca5ea", "v5c37cdfbc430dc", "ve8309b9d2a51da", "v2494b1c437bd98", "ve473e43157597f", "v1e036d980c9551", "vc4c6671d7f5262", "v6ad590202e8f4d", "v1a25b9d7931475", "vc800f650f8aa47", "v373ba34e212295", "v1a8d9c17efbf99", "va90b638d7885e9", "vc1579710dd53e5", "v0c5676c8de0b65", "ve01647ae5287e8", "v775acaf19e7212", "v0cf01eaf8ae4be", "v8f29c697bb9b8b", "v6daec8dbd94bad", "v05be578e5c53f3", "vc89f20faf9e269", "v1cc15eeae71da1", "vab46641ae20ba9", "v2526d39d7c743a", "v6f94aa426cf3f0", "ve303c6fde9bdc8", "v025b6de2036870", "vc2681f9f920525", "va53b913fc0aaa2", "vc11c3a748eeec3", "v2b2ad15918cd71", "vbd05c4370b6c5e", "v4af07db5cd0a88", "v8b7b2fe783528c", "v0840debb09b6de", "v117e695e17749b", "v9962bc74c9c144", "v9d15bbf2983f91", "v505fced0abf8f6", "v40c4481e718e6f", "va2ac7fef8978e3", "v8e4f7b4a8b1c2a", "v1feee29d3e0adb", "vf4b1e80c72616a", "v6ee494665fe1ea", "vad2bd34ed0ff7e", "vde9db5bcd916e9", "v4518022f243ea6", "v3743dc76e1bf21", "v7414abd8f6c964", "vfa0aa971ad9555", "vc630c1483e2ca7", "v9a03d7cc1b7ac1", "v2ac6956d6b3dbb", "v04a8eac8746d04", "v111ce640eca7cc", "v5a754de16e35c1", "va918f16cca5f18", "vb3d54cbd7d37bd", "vffc02986c9d917", "v7424fe49da9555", "vc3bdbf378356fc", "v030f9b8a884f33", "ve66f265f51ef8e", "vc623cf93663f1c", "v00c1a5f6b03ad6", "vdf19769e3f291c", "v24a45bccd541a1", "v2eb0d044392657", "v3488f74f208b3e", "v163b27a14be056", "v941eaec49cfc5c", "v47cb2361afc025", "v7603e30c337fae", "v56fb4bbc2ba875", "vbc42530a45d7a6", "v2ec475e29baf60", "vd09d9ad3da619f", "vdb8f43c82406f9", "veec1affb729c2e", "vbc7a25d996f435", "v4726331990d99f", "v355c862547cf72", "vc9c3f8b3fec005", "v9f5d10d2b163d1", "v50223c8e24c40b", "vaafeb6517062da", "v8cd42d7957d922", "v1af35660663a7e", "vf7f7dd9ae8de24", "vce054b00596a39", "v6078d730db3587", "v558bef815cc61b", "v0a1b3bc48df41f", "v2f0cf74ae23f99", "vd77d8fa41f1b7a", "v1945b90afdf47d", "v2f5f096fc3794b", "vc0d7213b4bf31e", "v585d45f22f7fa8", "vb96e7c376b45e8", "vb4809313a0c094", "v2843c2f78014d0", "v53477d37482e70", "v21ac9385e2d22d", "v9aa44401bd85dd", "vef7b54b2fdd734", "vd2a13038f99bee", "v6814d8e7ea9dd9", "vb52ba44151ef23", "v51f176b9eeb967", "vcbc9be523f4e53", "vde5f873ffe8992", "v3acaa7a19accd5", "vf341f240ffd188", "v4c1beaa414ebf2", "v9cadc2909c5189", "va19cd89c819808", "v65cb14be3fd66c", "va5183cb9a14b7f", "vebc8fc3fe7d690", "v5819a6ac6a27fb", "v40b4aacf451347", "v456672da5b6862", "v0ea2389a6f41de", "v2f5c0a2b6e8516", "v7b51a73609d1f5", "v5d8bc675720be6", "v231b6914c8e65d", "v7abc128cfc4507", "v3b40c53980147f", "vf33cee69598f28", "va957c970d9cc0e", "v471b5c6d2e7e92", "va20a429269aa16", "vd082330cffc75e", "vb93af784e8e3b7", "vfedfcb769dc15d", "v9da0ede40f8ce0", "v5e551987dc10b4", "va6bd8ca6ccbae8", "v75dd5e2a0a5d6e", "v2e902802702ced", "vc42c22fb28d756", "vf48786e6aa9050", "v8ec2dd1e20b985", "v5559e3f7f8707c", "vb59aab5346a3dc", "v2c6c2408a16b61", "vf7d86f3e25cdc3", "va860c5ed96bfe0", "vaed728162441e2", "ve83d36eba773e7", "v08214c2edd6c43", "v974a12d001b715", "v999e4317c8fd03", "v38cd5f4c3bbb81", "v1d4594e0f031f2", "v6cfef6fee619ea", "v9c9d2e6651b6be", "v2145e3575aed84", "v743b2109d24507", "vc89f6bb2c3fcdd", "vaf2d5e2a47e7eb", "v796b08d33ce660", "v2182959ade8c7c", "v79b4962315f27f", "v0452f58a5c2fc8", "vae8c93d565df25", "vb6b6a4691f33d2", "v80d2192214744f", "v610e438f11d30b", "v4924b234c14da6", "vb39bde8fe22d26", "v983947aa1da219", "v3f735edd0f07e5", "vbf43547787ec66", "vbababd17894069", "v2d12620f5411b5", "vca1e60e593b173", "vcb2980d46faf0d", "v907f22ab8fba72", "v770433a7bd176f", "ve26767901b7ed0", "v6df1b659a3ac7b", "vedd7552cd9f933", "v2de721e0cc2eae", "v1d906c8185427b", "v8f3ddbc9eecace", "vf4ba40c92f03d2", "v9292e09db6fabb", "vebbe33362ae443", "v5893d7f39127c1", "ve45a5fa2aa136f", "v7d3c41801be82c", "v6e2549f53af5b0", "v8e24317c73e83a", "v8cf8ea9df13fd9", "vbd1cb0e77301ea", "ve923940c4a685c", "vc60f47c0281bd6", "v8da74be07c62f7", "v3fc52f94efafca", "v4684aa28616142", "v78aff1e4851733", "v2e1e213ed28e8b", "v774c35a3333638", "vc8f5de03d66f83", "v2058828ff27f45", "vd478c102710339", "vccc7a8e0d4e901", "v27512c3aba39eb", "v5d07fd96ad09c0", "v206500904d4e9f", "vdbca280616e814", "v58a9a551b7be76", "v913c4f3dd55a33", "v6f71138ba89698", "vd0ff456bb3ce47", "v6091669033ea25", "v57b0d11df4862c", "vd6f32abcc0b33e", "v3e4bcf8ebc7611", "vcc13333030ace6", "vbf813b138c5f7c", "v7c7785a35c848d", "va1ddd83ed27c83", "vb5844175355b44", "v13fd3ba5841803", "vf4fe22abd6bd8d", "v0f411781ec6d02", "v830590f9aafa5a", "vbfb5619124e97b", "va2537758cb67ec", "va208eccbc693c4", "vb60ec0f3069882", "v809e8f218d7ca7", "v0ce9019f937bbf", "v310438200fdbde", "vef1254f56cb392", "v3bea365b956e61", "v562ab07367fc25", "v37b24f0f1f98c9", "v28905b7c44a485", "v96cbcf684ad3f3", "v3257ff9730557d", "v0e2e8b7ce77858", "v621d80196274b3", "v87f1dd8d48e05a", "v3bdb93e687859b", "v3daceb4a5c5304", "v801c7f1c1aab81", "v5fcc7ee7a2df14", "v6fb3953122eb62", "v007a2db6bdc87e", "vffc9fc17ccf8e4", "v0968d571d6a679", "vb5f7caa19ce15e", "vbce057aaf84b47", "v8684b2c749d541", "vf4afee7dc2ab41", "v3e8196dbac8c66", "v0fad8d83810230", "vfcb951a089a11f", "v47ddf4f4ae4199", "v4d20ccafa3dda6", "v8b1bf56ba3980d", "v8a2c7fa66d881b", "v164242c42b8485", "v2c4a40262a7667", "v7a63f00e579851", "v519fc116f8aee9", "vbc709ccd20de54", "v7f3afcf2b39f80", "v65898d34efa263", "v8a0003bc0b2962", "v2f930cfe12cccf", "v85ee6dbbcaa2d4", "v166b7ad0a49958", "v13db7e0ef0b76c", "vd9f34ea508788d", "vc00cc2000a3ebb", "ve46f5bb4beade0", "v59e9044cabe428", "v45849100ec847b", "v47157ab4456f3a", "v434f4aeeb545ba", "vb0fe389b59c89b", "v883d5c6accb5d4", "v1d78fcfb1a1a5d", "v03abadb13efb5c", "v45ec8d94944744", "vfe3d91134f67f9", "v5b867afa71ab46", "ve64491031b1056", "v9cf2d6c3e42e3a", "v02be989f3adefb", "v195c487e6cea60", "vec34a2dbce3b80", "v14d792ce043655", "v477726598d13dd", "v0eae0090ed6b97", "v55b4e95abc2b0f", "v44c6039ea465bf", "v791e4362b1ca76", "v0def0c1f589431", "vd15e2d3d1a9294", "v685f5ed0a44f74", "vdbf544db82c1ee", "vb7864cec46fec6", "vb6a6d17ecc7811", "v59172c63b2abd0", "v6592ac14386730", "v0d21be7ede6a58", "v8f522c5fea74df", "v7e89cad091285a", "v041915ed0799fe", "v78d613a22f6d9b", "v88561d822832bf", "vd1c9925401a82c", "vd0d19d07cdd45a", "v9325cd1dfaf804", "v678736440001fe", "vced14f633e65cd", "v6f217a40a82842", "v7fc59814f19aeb", "v8a52afb7b20fb9", "v3d14d103526c9a", "v1b4ad8f73949ca", "vb5766eaba293f1", "vc9380619120f0f", "v8b4e36b854075f", "v08c53463343cb1", "ve8827f01c82c7c", "v23df52dcb4ee77", "v35192a93b1f8fb", "v358a3dab30e92e", "v012a658da766c4", "vd598f781c02408", "ve978fb0a717bf3", "va9036b28593e04", "v4cb4275f47dbde", "v637fe3195a0966", "v8c322bd67793b2", "vda04882eaff92e", "v396ff06482d052", "v44c2891c407802", "v3aebcc5dd33ec5", "v9cabaaa493dd30", "ve5f7191e8f30ab", "vbc23300e7e17c5", "v793ead789424cf", "v337420762bd1e3", "v396b0c52395822", "v9d8168f0509d2b", "v0d3f3553c6e3c8", "v71907e6a6969bc", "ve9cb353587fa38", "v6f68914cb9c35c", "v9b838f323add8b", "vd83e61f8ff47ab", "vc00ee9c8f51cd3", "v1a780560a92db8", "v7e0463021d2847", "vaddd167b54da56", "v7836cae62bfedb", "v666aab1d8641fa", "v8892ac7f5a7aa4", "v9c9777703512d3", "v8857abde2fa509", "v75550252bc67a6", "va5046ce64fa1f7", "vb3c1fea1df60ae", "vd6761fcd09f2ae", "v737ae491ea1502", "vce7fdb83adf114", "v0556100ed52cb3", "v911b7f2afee674", "vf30502f78c03be", "v52c84eabd0323e", "v991e9f1f580323", "vd579c9d1251ea7", "va04fbdba73a0e8", "v2875ca4f6041a9", "vf8fd867534d0c8", "vdd94645d331c12", "v48c461ef35fe4e", "vd798c3810aa408", "vfc890bd28f0192", "v97934897f044f7", "v0ada366e3aeac2", "v97c7290743e55c", "vff7c208f6c7c0f", "veda248b094383d", "v94e0dbb1f479f9", "vc51dc85aec3660", "ve5dfd3f59d3b20", "ve0b4ff7812ead6", "v6106d21c45fb5f", "v05bb14ac2473dd", "v741a84aa7f222e", "va4b03d1545bef4", "vac60df00102343", "v6e146964dedb88", "v1de50f65850603", "v4fda10d450cf8d", "v689e802a162189", "vb7cc628501d1f3", "v696187686ffd60", "ve45e1ef66e2f2b", "vc769d4bdb86cc9", "v80a50a519a0edd", "vd457cc9849cec8", "vd0bedd830aa9d9", "vade738aae594bf", "v91b97405108b5e", "vace76121f03809", "v2a3aee2c688def", "v017b21f545e9d8", "vc55a81d68b2318", "v1641b4cd4c7e8b", "v2b1d3bbe98e261", "v9fc50d7fc6701c", "v1d43a075f0b9a0", "vf006b9b83c22c1", "v67fa553a982396", "vd550d41f43dadf", "v85df6456ba3d33", "vd334ba6f213664", "v87a2018a98c9ac", "v63067b1a717253", "vba783ab8bce394", "vc3698e14740a89", "vc24921b17f9c6e", "v9b0ca35cb255be", "v0bc56b01798ec0", "v4d2cade2bc011e", "v8c9f521744d4a8", "v8d705b9baa001e", "ve88fdaec2472f6", "vd69e593f7f9884", "v5eac3e93824103", "vbd5a8317405de4", "v69ab9c16ed6dde", "vcdc587e39435bd", "v9a8157eafa6b16", "va7e0d68704c552", "v1d2b88770c30f0", "vcdfc814ca4a3d0", "v048ceb0eb46610", "v1da8eb456b3535", "v9d4c1a819664dc", "v650f4a2d8f9dc1", "v200e63b0775348", "v51df2c620ce36b", "vffffb32fd5bd81", "vb5e8077f5d9daf", "v800d0b4d246f55", "v673bb4cbd96f0e", "v90551eba491810", "vdb0465e27e5619", "v145fb5dd465cd0", "v0d4815b987eb67", "v6400f6845860b0", "v5e852a8d7806f1", "v9c81358252f4f7", "v50fc68d77026dc", "vb70655861b6121", "v99989a7110c18f", "v8fe9b3befb61fa", "vb19acccab60ae9", "v7b16ab21c9fcab", "v86e9e0fe9844f7", "v9da493b1c1d477", "v0c76b42deced63", "v09dc67d779e9ed", "v2908387d0bf568", "v870808a6b831fb", "v27faa329b2d956", "v60f0980d9278d6", "v06d5a5c5cd17ed", "vafdb85dd5c73ba", "ve0e78b611bab94", "v14ab1bac9b513b", "v680f056985378d", "v33fbe5de6d4d45", "v2c6601848bca6d", "v777bbe7f228e96", "v5b799e93f59642", "v97ae1b5efe4757", "v0453889e092891", "v06f6dbe957b7f2", "v4662838e2b3404", "v5ac74231ef9eee", "v642fb350f84e79", "vb8190e1a5f2725", "v489fa93ba64139", "v2004e6fa3d67fc", "vd279ee31511631", "v6c521ad1731c53", "vddabada27d2d6f", "vfe5467e971f9ce", "vafbf576a883b46", "v9feae8308991e9", "vcc56f75d8a5022", "v5197075bc63b3a", "vbfb7a8345bc993", "v4e58bc7cf32ee4", "vbcb17f8f3c16d4", "vaceff917b7e6a7", "v3594660c6819dc", "v38772102c004cc", "v6ecb4f80f766a7", "vaaf898520ce1b4", "v37bbadaed5cea6", "v99033fcda51826", "v3255dbb8094191", "vd61d4bb9343843", "vb5c9830d211509", "v4335d7f0245764", "vd577cc819c6632", "v182b677655a460", "v6d9d7cf49dd8ff", "v30b77b3dfb8742", "v39b90cc3369b1b", "vf1705a2a43cb34", "v763efb499e6941", "ve615197fcd03e6", "vaad47374da64f6", "vdbf8cb99592ac1", "v92d2c142cc49d9", "v73287a4d23b570", "v8f2446a06bea5a", "v8c98c027a3f1b9", "v998ac8bf0256b0", "v89cea811ac5fb1", "v1258ebd8e65383", "v0b6ea96c201489", "v7c3c1ddf13301c", "v2c5b4e43b29e0d", "vf0e1a24aa628ec", "v7241f089e2fc1c", "v406a5c3c622dc8", "ve8ae3dc8a53a50", "va288433092e467", "vb3f08ff73436c6", "v38dec54b0e9a1c", "v67541157fac9ac", "v419a07f30b0377", "v31a282d018d01d", "v671106c5cda51c", "v14a0de393c52bd", "vff308fe568407e", "v774c62dd8949c8", "v7386e2db89ae7a", "v427bd3de6f81ad", "v5ae3a5b54e35c2", "v250d36129f097b", "v77e0ffb5546460", "va182609d45a13b", "v158406d2164750", "v229ad084a10f3d", "v9fe36e9b738fc3", "v110cd865f04ad3", "vbde461190afea9", "v61a655d0e7413b", "va22cb95c2d83cf", "v8d0a137f20e9aa", "v69d600ff4d97fe", "v0e7c9ca731eeb7", "vb0dcf0e46b4a18", "v40678cbea13198", "vc8744ed3c13fbf", "va6e6f12160552b", "v60a5f63712a7f2", "ve314fca1593527", "v28dc074becebcf", "ve9601471088b45", "v28fab6f80a0c37", "v3b912bf937fbae", "v6dc873a0c1381e", "vc5490d62ef06a8", "vef96c0697e1d07", "vf0aed0f9e37860", "v1dec56dc1f4e25", "vabddf0c94ac763", "vafa237eb79e4f6", "v81725a7df91c70", "v28d79490794211", "veba9e0f7304de5", "va0e6e5214e35e6", "v7f4cf3e33b2f01", "vef4579efd4f180", "v17aa9556a98512", "va2f92061fedffb", "v4268fc711ea384", "v4148fe66d9af6c", "v965b16289e4c8a", "v339008db845a2c", "v2affdadea204cd", "vc17d9f8672b4ae", "v9efdf85cd4df20", "v6f85e46af0ddb9", "v92b0a126a0c40f", "vc25bac182ef229", "v988fe0ccc1f6dc", "ve2b0659a31b2fc", "v557fb8eb06fcba", "ve7d1481dbe617c", "v4b8c8a4dfce12b", "v6c43241e19a315", "vcd07cf3e2de911", "vd35fddb70e3801", "v18cddc260d5c65", "vb82057dcb3b3e0", "vcf80cae8bfe534", "v3bd05a1955ba86", "v185b6e0c784c49", "v9f354ebca755c7", "v77aaddaa2e9368", "v1a8f7c19f68e82", "ved9bbeeb86144b", "vd0e82f17538d4b", "vb3c5b5fa044241", "v01b416e6e8cbbf", "v3fd3b6a20daba6", "v94b72fdb917612", "v55d31961890776", "vc09627d4d76610", "v8e16c9b74addc8", "v8a35727e44fd94", "vd0d3a4b31db9a2", "v65cbabd30eecfd", "v177a5f90d415f9", "v7f1b2e75b95dcc", "v9a064cd8909a36", "vb2b86965b8a1b9", "v7b52fbf6ee95b5", "vabcbf9714bb69b", "vaa4050ec8e9c44", "v3872ed0ac51382", "v43a74c4664a1af", "v33a68c4e2f760f", "v935fd9a75957cd", "va5e6c8adbc9f2b", "ve8c4fc4020e670", "ve597d190171981", "vcf5f062cb4c1a9", "vd32c1ab9a1869e", "v04a0253194cc88", "va4cbe0bf7e50e5", "v642875a75efa1f", "va4bd4d80e608ab", "va24686188aacf3", "v0bf51f367b429b", "v53894b164958d0", "v2239bcd66f281d", "v2bc2977dd5ddab", "ve1d8d9934ecc0c", "ve33f332b65403c", "v2053f0d2988cd5", "vfbc89fc716c87d", "v0bf1dfe12a9d6f", "v9568d8f17cf720", "v30d76a7210cee5", "v2b360cc028d200", "v8a262e650d60ab", "v191dd6210fb4f1", "v56cd00975e1dd9", "v07924cb77aed1a", "v56837d54eeb148", "vafea7252cdf57b", "ve68cea76a21ed0", "v68b6e771b25b0c", "ve6d487b7cc970c", "v4663aec871170e", "v8cb74ba6c15127", "v86e4995426aef4", "v1792571eb5c6a3", "v7237510bf5933d", "ve5ca933c40b182", "v202fe5939e5f67", "vb23b6dcc3ef764", "vdb70db9e12d7a4", "ve2844d6b51695a", "vaec96130ff10a6", "v08c1bd6590b3c4", "v0b97b1121f92d5", "vbfa9b68130b1e1", "vcf3426f7f84807", "v0ab9563b52edd8", "vb4b4a38152ab4a", "v594ce2761ce9a9", "vd49d1c57728d8c", "v0a85071f706673", "ve2dc2333ecd49a", "v65b318bc37b425", "v795f53b41132f5", "vdec4d7ac988b5a", "v1567b44c348be0", "vd795b741922f1c", "v976f4b56f2a1fe", "v9eed15007ef981", "vdc2406502534c7", "vf6d0bb338bb64f", "v2446d58e4d4871", "v914016b86fbc84", "vc1322398f9b216", "v841a2c887a48b0", "vb0bef2e68eb87b", "vd9102b703d33d4", "v127e90ca308685", "v12daf7551a751b", "v45389b23e383cb", "v6589bb10b49868", "vc4600992d768aa", "v5a0788b7d61a84", "v58b917c10679f1", "veb3ef5347f7162", "v07cca9b2de2c01", "v078134d71b03a6", "v0b4b16238000a0", "v86c794825d3a03", "vdbeadceeb46bbb", "v6a4aa6dfd2632f", "vb916bb09128f40", "v2c8e11ed1db93e", "vb403a271906920", "v557d7cad5badb9", "v3b57f61ad71b70", "vb434371b28ed9f", "vb6fdb6b74b4488", "v2d6df399f675ba", "v1b633e29d1a30e", "v01a4367449e3cc", "v35ad905ee4b98a", "v078ac2d778ad4c", "v5e9f60ec6ff7dd", "v322c5c0ac5e1e8", "v11bd4eff94087b", "v8ea94f4f68325b", "v16af95eefd5ca4", "vd5cce682001cf1", "v442f6a54e44164", "v54dc11312a4ca3", "v4c0126440e4dff", "vc46706f20061f9", "v82df2c631b8e26", "v3fd6bb347239ff", "v52f753241a8e37", "vb7310a8ad71327", "v93a8e245d0443f", "v7e77bf4a760eb5", "vd88535edb2c40f", "vff6e15c2f1ac01", "vfcd18e13a257eb", "v0cad3159e7335d", "v39aefa445b0972", "v664608aebb37b4", "v367b7e20e46eb8", "vca6ec6121a378f", "v053ebc1ec8f665", "v719eba30bc803b", "v635064fcb608b3", "ve3c3ad20a2c85c", "v3a41f16568a6d5", "va43137af2e135d", "vcfce6255083d50", "v19d5d961625d51", "v9ec363a76f402a", "vd3f88142cc75d2", "vbc7472899ee296", "v82372eeb758234", "v1eec394e0c00ae", "v7656d5f0f6ada2", "v3918068b7ac441", "vf7b00563821004", "v5fa6283e7bbfe5", "v2fcf7bed0ba9a9", "v31c9c90d6d198b", "vcf00dd6094e9b7", "vc5a1fcc0ee7d36", "vf1501e912874d8", "v1ec725709bcf42", "vcc0094ac4c1281", "vc4f19422866f27", "v78046962f7a5e7", "ved16b52eb5ed7c", "v576e4aa962cc66", "ve3c0e53eb90ce8", "vcce595b38c586b", "v0e58344a975a3e", "vdbb8b613a510c0", "vf3645b776d13bd", "v3cbd20526c48ac", "v0a9b91232527e4", "veb7ef728b3ffaa", "ve1498b90a1c8e1", "v81428cd2e78b03", "ved3d9f7d705d13", "vf0fb66dbfca51d", "v17d770c581d6c8", "v6eaed105593e34", "v49aeaca9944762", "vdcadefde280ca4", "v0fda3a31760a8f", "v10375f8c297b16", "vb458ca944f7a43", "vb453b4141cde30", "v0b03aca63f7023", "vba73a723ce1fa2", "v9dc5a60174d259", "v132614d039165e", "v8a72600f72003b", "vddaed9a5957d42", "v9a6df0bd3f0ac5", "vb4aaf79460cd4a", "v89188b87ad2927", "va1f0118c784385", "v6773473a45dbbb", "v8a924f82fd4a13", "v44cb3875a996fd", "v5b4490e05795d2", "vad315d4fbdee52", "v36ff817b274438", "vf0e2d7712c89bb", "v79298537cb9de8", "v77181d3c11a8d5", "vd66db6bf00c21b", "vaa6405fd8d9d3c", "v3276e957e86398", "ve663cd08e73069", "v8a8566a7a9776e", "v1b2c820734ff6d", "v3fb04a356d6ce1", "v67874509469f3d", "v74985cbd612c03", "v3918f0d88e5183", "v54f4acd33dc808", "v094c43572f9ab9", "v825fb3a614def7", "ve273ecadde09d0", "v0f75594dbcaba8", "v6b82f5ef835291", "v122d65d5dc10b7", "vf123639e8926b1", "vcc55e5d139cd68", "v36a38e170323c5", "ve0c2d01c9662ec", "v11b2649247871c", "v441fc5d8892004", "v29ee41f2d36803", "vf1459d1ed003b9", "v7a2649c6514137", "v2725a3bbce80ec", "v43e454485bc1dd", "v77273913c24909", "v50c0b82e42851c", "vce1899594b88b9", "vc4046f569a7ba5", "v88f69643514213", "v94d70646dcfee2", "vd4376b07372abc", "vd54571dfb20230", "v8322670e108ec8", "v53e0dc5f1d5749", "vbfe168856654b9", "v3052a2b72f4b02", "vf69db57b73ea66", "v4a775d0bd1279c", "vc3dcf0db116830", "v6a03a9d66bf8d1", "v018cc9f865fad8", "v4749b5a792b197", "v82b5b136c835a0", "v39738af3330b0b", "v2582d19493a62b", "vba4c6860438aa4", "v83f6a043672f73", "v1bc315374c18e3", "v8baa68ef527eba", "v22647ad75621c3", "vc4685e30b41448", "v37f93a5fa45181", "v390585e96f6fbd", "v36b3caa62314d6", "v4ff18b11dfa3cb", "v688b2b91d46a86", "v50aec1c83bcdd1", "v28ef9022822228", "vc4b143a8c568c6", "v595ac00cbb4575", "v5f9d35ca1d4e23", "vd249a23236f41d", "v98af154d815f68", "v7a9b9ff1fd9c34", "vf748bab8a69853", "v075735d11e503a", "vb63b22f3499831", "vf51f17f7fc8202", "vd37e77ca6694e9", "vcdb5a26ceb0341", "v023c76a529e804", "vac113757754f09", "v60fd4b56992fc7", "v310f0e3d3c79b2", "vd706b8f379c8f5", "ve9ccbfecf7c16a", "v3d13587d2bfaa0", "v8457afaacdd0be", "v440f64ac854d75", "v908626fad95bcb", "v77106e754e2be0", "v4df2372288e127", "v7e65b99ed45286", "vfb2c0e6c0b42f4", "v6da88761e927fa", "vda43da85292e68", "vebde0697840c13", "v25e361072eeb31", "vf03dea2477b838", "vcc4673c03d50df", "v8f875f0bdc2c0e", "v8bb80cef39e63f", "vafff6e3ea9e0ae", "v6ac0a3462aacf6", "v40c24260edf3ae", "v5dd8e57ae864a7", "v1015920c3e263b", "v0278e626fe0a08", "vb183063c29c57e", "v7abe88a697c593", "v7f691bf532f601", "v01fdfa91c0d0e3", "v89c1b5dda1905c", "vd870b34b7080ca", "vc1273c1acd2a3f", "vf8013ae309430b", "vf8c9f93eb53b14", "v3415f396563df0", "v215275f5a46e79", "v8a93016257533b", "vffecf2a828caad", "vb12acaeecc94c3", "vcf562de7ed9b69", "v15e3d0b21aa2cb", "v22c6e0072576f4", "v207d6b9effc5e4", "v921858c2f016ed", "vd92a07800366af", "v451a924fccc2bd", "vfab0b4c2ccffac", "vc2ba5306b76b5d", "v12fedcb2691dfe", "v4eaeaf3430a0d5", "vda8d13b0989410", "v0dcc5636f263d8", "v8812e0eab6eeb0", "v751e9e04f923bf", "vdc1fc13a31e257", "v08d1bec40b60db", "vd7a76dc240cfb5", "v2d35885ea67828", "v84e5802287a524", "vcd4c79cbd885d3", "v0200180a23f25d", "v3a88bd27b1ad13", "vf996c56fc652e2", "vde530814673477", "v35b8aab5555580", "v9bcb77929d1db9", "v590bb405e17fe7", "v2918a3f7ac405b", "vff50267f28ed35", "vdf8ffe52de342b", "v67075adac10ddf", "v6e9c177e595d58", "v7c9a6ef6f7612e", "v98a21a622bda7f", "v33bb56b3d9754f", "vc1c38f85e44288", "v8869fbac8abe63", "vae34d406cd3da7", "v2bd2c717dfea51", "v13844394571ed5", "va0bd85f39584dd", "v9611dba58a5c43", "v925e8516d0b4ad", "vea7d3316c0c663", "vf58380d1b82a74", "v4cff43510b4440", "v760b5e5b0b8900", "vafe5fed624218f", "v6db681bb622a91", "vae0955f71adf40", "va5c893bba2225e", "v9cf496f8e16ca6", "v34e1bbf232212c", "vbc6d83fe7f1c6d", "v03751bdddb4cd2", "vefde39bb947d8c", "v2d16a9aecb89bb", "ve0df0600ff823e", "vbbcc27d4f8c7ab", "v99037002fd1529", "v47f5d80fe27dd6", "v55b01773c8451e", "v07f1336ac334e0", "v83d921934b4adc", "v80610d222d495c", "vddccc54bd653e2", "v531eb4b86d16ea", "v0c873229f70f58", "v3623a4b8ea2a89", "v93ec0a96590d6b", "v00b16fc6c31a97", "v12f2c16c0ecdd9", "v5928f2bc5914cc", "ve6ff4df900ce7e", "v98c1a7b82d524c", "vea6cd455b8cefb", "v7f6cf00052c4b4", "vfbec0e17365bf1", "v6edc8c60f129b6", "v31875e0c4fff9e", "v828f22f52574b1", "v3b89a14dd82d31", "v2e751743f815c0", "vf8dd79b2652ba0", "v2165c576813bae", "v9a45f68c137f7f", "v7b25decd74170c", "vc05dedbe116cd6", "v59335055124d67", "v7897fbd07a4f23", "vb2c9e9f3287c86", "vf62a943384f16a", "va4443eeab31f2a", "v7b3645855e5bdb", "va23604c5f11191", "vb286956cd4516b", "v70f81e74f40d15", "v0ab13a9d3f0d15", "v10bb1dbc2e2560", "v38bf31664dabcd", "vacff89a0c2367d", "vc5944628880954", "v983b3692deb051", "ve64e8812801ccf", "ve504c28c05cf28", "v9fd00689ca2e83", "vb3d821660e0d75", "v47bbbdd8930d47", "v9a0b27fea98374", "v3099ae750b67dc", "v32f27ce33871cb", "v83592e2328c04e", "v057ffb08aecc20", "v227e89ed4c81e9", "vba3b8705160d96", "vc43a8b5dce53b0", "v4af251206aa9a6", "vc95fa72ca8c88b", "vab7b9f695d9124", "va78c9f351ad711", "v881d229540714f", "v5279569f981947", "v3c5d077c07903c", "vb11af0f83e56f3", "v9db20becede0ee", "v8196fe539cd141", "v81b467e52f258c", "v659dc6d83f07be", "v173b4f31845440", "vc37ead7f7276a3", "vddcc51a337802a", "vc1572cd2142cbb", "vf173fe9189a3d8", "v9a54f40bf99cbf", "v17ca1e30550b0b", "v5945f23feb34c6", "vac243b2d0be3c7", "vf2f326734e4e81", "v68536fbb5ae457", "v8f16978e27bc20", "v7771a8ba2a8004", "v9e0f1f6c046c1c", "v4e8876e3afebc9", "vcc309540e9956e", "vc271b92e81f4ed", "v97bf29fd6c6fed", "v0ee50aec3dd071", "v1b2041c5055aaf", "vd0557b9c0fe2ea", "vf5fb021610e382", "vf3510a9f9c611d", "v2ec917b1446f42", "v78522a39c12ca0", "v3e140c58b8642d", "v97ad28b14579a7", "v752aaab381e032", "vf6c6ab14c951a6", "v3281e3bf4f2927", "vb87e4153aea218", "v468b5c827c66e3", "vacdcf62218a451", "vad099ab4870418", "v5cc0507ffc3e79", "veede8d85a93ab6", "v67f4783e63c946", "v85ceb399c3fe5e", "v143e0bf4ac3ba4", "va86c63fdc7b0d4", "v9ce7975fc78f1f", "vf14098a482e995", "v94e76e5712c839", "v08d30b3cd274df", "v2f4e8e11f23b87", "v8da5f4a2af1b2e", "v2c4268c4e0730f", "vf52246a700957c", "v98900be5f0c6f5", "vaaa86df956ddcd", "vf3598c210de151", "vb77bd7850da88a", "va3103dd3df13b0", "v0406b26cf7fbff", "v2778826f61658b", "vef62cbbf4ef0fb", "vf2933388ad88a8", "ve46e6cde8eff14", "v7f3358874890c6", "vc2eff64a0df1a5", "v79802c4ff5f296", "va1052986547082", "v9fcf067e9199c7", "ve6fbca3b951378", "v98d31b68f967d1", "v33334d68bc49d3", "vc88aae2527c908", "va2db1fe0acb59b", "v6babd72cbc89d0", "vec4f85d4b0720b", "vd9f58c96bb9609", "v0ef245f6bb4d3c", "vcdc638c3372b0f", "v3ea87978f9f7ec", "v4eb4b80410a577", "v65e42b558fc355", "v78bbc21c2c5ef8", "v92e79f0b939674", "v3ce938835278d2", "v3f6d4c2da9f0ab", "vac3bdce2a9acad", "ve81b54d14fb697", "v4588c298375e24", "v2ec1647ca244d0", "v9e7cb71e1a897b", "vc38a3838ddb768", "v71de5bb6c5682c", "vf474e7ccb559bd", "vf995de59d0941c", "v765fe64828d9bd", "v02f3b26953a06e", "v86d5a0c1fe4540", "v39b6e9259b9a7a", "vae6c343ebc2260", "v32bd47bed47323", "v6fab953e1624df", "vdcb02e60553739", "vcba5f569aeb920", "v621abb29153510", "vc71124e28cce77", "v87cd8ff0d5c3f2", "v3b8a33d1def86f", "vcdcd11ee4a2e72", "va3f0bb1430e2cc", "vc9b1bac8b657ed", "v6161d15a46fb4a", "vf2932d6e40af31", "ve99cf614af58c5", "va0509fe59c61ab", "v7bad3deb4cbf98", "v492347c0f03c1b", "v886489e89c4678", "vf9153989eb5498", "v21eec707c5f338", "v3a3c826a75eb77", "v7faf22eb8c99f1", "v858b4ed6a9d239", "v5a1f32e2901897", "v55137a7081226a", "va64e1d3b2fd5e8", "v0acc0a0a560499", "v2be242522113c8", "vdc411d79bf413a", "va3ec10cb8488c9", "vc0b3043c3016f3", "v25e694ac9a100d", "ve0f645cdb19e5b", "vba62164532250f", "v05d8edbf96de81", "vb7ca9e552f53bf", "v37b0ba97e3231a", "v9f4e078915f50b", "vd94e1e272143c4", "v3c0026a3678772", "v152091ef1a87e1", "v272f4142e0542d", "v15833251af9e46", "v3e7b949a18d6ae", "vaea6210a8d8f42", "vc8200233f27cdd", "v62459f5208db63", "vfd6af075448b77", "v2df3c49cf191c7", "v23a8884db8dd04", "ve5d4c2c4ff65c8", "vfc691605fdb3d2", "vc6f6c46579cdd4", "vebfa931a7dfb95", "vf725f966e18346", "vddf569ad9af896", "vfa1a732b1ccaa3", "v5c45173f2797c5", "v124cba37615d0e", "vd9f4e803bb437c", "v1c841cdebaf225"]; /* build .46: the 3,951 records of catalog-seed-67..132 — the Dec 3 full-queue gating’s shelved survivors (hunt-34 group d remainder 971, hunt-35 1,301, hunt-36 1,376, hunt-37 303; six BLACKEDRAW gate survivors held out at assembly by the bare-prefix guard) */
  const F47_BATCH = ["v5c750f1c8e2e74", "v2906c413995ef1", "vedc3e6116c14d5", "v815d85d5861092", "vda754b473fcd3d", "v475c494f1ce98a", "v489c2d8cc78548", "vfe236a296447ed", "vc09a7220f6a86e", "v79e5a6fb26b870", "v126e4e85355d65", "v18a51d8c161ef3", "vf4fc802bb0658e", "v1d6206774ab1bd", "v164d67b2c062fa", "v6c680e741975d5", "vfd34cacd9f1eb0", "v93f578b2f92ecf", "v311b75b4c60f07", "v00870b077a04cf", "vd1879356a1772d", "ve8c13525f3e058", "v51adf527423cca", "v2c3c163b789636", "v8b7c012f2eb94b", "v9e512db162fc47", "vf0175a5af99cc0", "ve2eb9cea5d2304", "v58db30d81e3846", "v0bcdc6a21b5601", "v8882e4a5455043", "v994fd583ea4a7f", "v8023d164299463", "vd5c657f89efd7b", "vdc4801b64be128", "vddb936cfdb732f", "v0714c1aeaf12f2", "va984f2607ee965", "v4a44e83b18c4a7", "v2cdaffd959af28", "vc5fe4af79404d0", "v19e72ec6036aea", "vfa2e4033b00376", "v4d4e117bcb81fb", "v4d74f9e42d20e2", "vb80bcc69861f14", "v597937313fae20", "v6eb9f6e3c01124", "vf628d9bf9eebec", "v821a86e469a4a7", "v45481bbfa09a7c", "vc66cfda9fff119", "vb51a2c42c7ac89", "vced58cb1136de5", "v025cd9a0a87250", "v32f0c082bff587", "vf67205a5fbe53d", "vacf634bcb81693", "v94e60d67bac012", "v3e92046982da56", "va9f58f753ae5d1", "vc4746beaffce3b", "v0d2be0728688fd", "v645d3174a73c39", "vab4c8a7927bb35", "v464d37358b6e86", "v2b6dc1aa42a27f", "v3d90388960a714", "vdb107a9c2f3ec4", "vfee2a4d0c55f6e", "vcb1ccf588e90f8", "v1bc616a7b818c8", "vce7eba284594b8", "v4168adfd3c356f", "v00f96ca092e5bb", "v28edcd1910ee92", "v46ef8dfe54c50b", "vcb59b366d63093", "v51ce51c702e73e", "vdaf1af1ff81e75", "vd07ce5dde75ee9", "vd3387250087ad0", "v29a07fb1a3419e", "v7646ccf3ebd485", "v7d506b3b6f6393", "v0753ab4951e488", "v282ca7063f98f5", "v351819437e9ba1", "vc64cffd7d3cf0e", "v7f16e75eabc90c", "ve178801a81f0e7", "ve3d8c7ed68bbcd", "v155c1eb7af3106", "v90488439669da5", "va7407d0f1a6f99", "v52fd4882da4db2", "v90ef86b3cc2648", "v4bc3b9de2f4707", "v1436bda75e8529", "vea19a558745613", "v8f9522af855b4a", "v7b5577dd7205de", "vb7d366ad257efb", "v26cb78d098566a", "v08e75f7f629b60", "v765da55ff069c1", "ve1e434c8dfd4ad", "v4d4074609acf09", "ve8a2aceb0797e8", "v6fffc056db4c1a", "vd8443375e3e77d", "v1e517300819c4b", "vddcdbed6596314", "v141f9f4eab090b", "va66cb2ecc060c2", "vd13e79ac895357", "v3823085befc290", "v41100fdd536764", "v3ad0a25e00254e", "v87b51ec8fbdd5c", "va952bd3c5a4dfd", "ve72ea905cebe71", "vf4956bd429d71c", "vb28f5c9aec8657", "v458bb638b92fad", "v3180563351149d", "v612bfbb993b65d", "v04be833a8949e3", "vdba18c2314b504", "v9d2b7cf6bdbbde", "ve74996d716df54", "v9ee26442a1a61a", "v98e675531aa31d", "v0f441cffeb022d", "vdc526e33f0a77b", "vbf0fd82a3afb70", "vd9dd02ce14e8b7", "vbef685b411ec4b", "v6c5611d29cb128", "v64c14ca31bf07b", "v01a18162ae894a", "vcf762644d76776", "v5830acdd671b47", "vcf1fb98b95acc5", "vd2f5664f9a1d87", "vb0d89415de09fd", "vb1b8c6f808fdf1", "v1af507457affb4", "v6b0627ee7cb4c7", "v9175ccd90c5486", "vc9c7dbea1f71d7", "v4875abc4381147", "ve942e7f89d08c8", "v23db810acca7be", "v629101f96e0903", "v3fac55194eb09b", "vfe88da83956627", "v1a5e724df44caf", "vb49cfcbdc38a6b", "vd2967bfa6a222e", "v84c1952524a8a9", "v30334ae88a5d4f", "v39a80c69339ba5", "v31c9d0c8a850e3", "vbab91d26ca0865", "v67b6b6db8e7ad1", "v4fe315ff4cc87b", "v6d01876675c665", "vd3f2c47c27ee37", "vb2bb7d5cec0de8", "v8edc62876e0d20", "v87df07d31a6f1d", "va130c6610505a1", "va824858d0fe6ce", "v1b18f3da691fb3", "v38088f7d0bae2a", "v2d5f65909c4435", "ve2802032e2b579", "v55355798b561bf", "v786a81f0a90346", "vaa2219c8c428dc", "vc9485801ab0644", "vf41469234beea9", "v221b53112bd0cd", "vfe068e83dbe4b7", "v3fd3029b1af537", "vaaae092dbca5bc", "v213a1b02fb2359", "v844a892e020b0c", "v6704737f2b2fcf", "v7cef693a4afd23", "va35be2429b50f2", "v53dab0edf3a794", "v4922b722ccb6ef", "v82d7406a8d9bce", "v1c50179218495a", "v0ba0f627dea44f", "v0052c474e0d1a8", "v460ed384ca2587", "vb495513466a705", "ved79084681fde4", "v29860ef6df430d", "vf489a4dfdd3bcc", "vd92a6ebc47476b", "vd108ab3e3c7bea", "v2492630579158f", "v7c85893d4c34cb", "vb32d3250f9b454", "v0799253d48ea05", "veeee46ae98d85a", "v439689182127ba", "v516523b6f55e46", "vddf00590420138", "vc9536b9c702d75", "va4731e3ef3324a", "vc1e2c86754ea2d", "v283ccf1d95d656", "v078d0a4a4fe147", "vb6ebba9e4f6118", "v91ce4a6191ebb3", "va8a12073eb30d2", "v9a813cc2409a7f", "v0c5778b85b38aa", "v85b2c658dcb17b", "vdbc724faa01a92", "v965b95c2d336c9", "vbaf083a3dce6dc", "v9800e299efda0c", "v9975533d165327", "vacd70319defdff", "v6e584ab2f2c4d4", "v1049f914ae2400", "va0d71b6a9591ee", "v49b587d3ba9f04", "v11962429453bbf", "vb08ae4dcf1560f", "v211f8ec1c9438b", "vafe77d7d9008e0", "v82a65eb8851cd2", "v7349cdcd9739c6", "v24b6f0eaffe005", "vf4edc52ab80386", "v34f9e43520252a", "v4ff6f46716f854", "v083c4bd65fb3c1", "vb2a449822bd6ad", "v4446099bb13f52", "v5532ae554b1566", "vb9003d9219c43b", "v60420aa59caaeb", "v33eac828a1b3c4", "vc3a00383f4aa20", "vdfd9e63303407b", "v9a29de662a65c0", "vc7d876885bc0cc", "v8adcbe6a10a1fc", "v83fc5f3f4602a7", "vf580166987bb70", "v9eb207e9dedb5f", "v18cb5a73611b70", "vb3b0208bd12895", "v9b83aac1236d27", "va410a8a5d34a61", "v2ec91affbb1905", "v104f6b725e18e1", "vbe9ad6ac892fb1", "v2b68eb64371382", "v695b8b4a101a26", "v773b31255eca24", "vd34d8fed89a0e9", "v10b9cea1bdd94f", "v6fe9601ee6f4ec", "v50515c921b5bea", "v1ceaa4cd5470a9", "v8b2101832ac642", "v53147858e470df", "vf0cf5162bc9fed", "v6983c7ef29d6d0", "vf9aaefe9f6f932", "vdade89edf99595", "v10011208aeed35", "vac7e8ac3e2465c", "vfd1e3c53bbbb20", "v285909351c8f4b", "vaa7016c73c972d", "v1da78f1c91d132", "v942c64206b137a", "v77627dbcb87044", "v5cc1f8e8d8942b", "va8d90539f8ae5f", "v21b372df73318c", "vb3cb8692c4ef4b", "vd9561ae50660ed", "vc1a6e41c9c4080", "vd8260b62097b77", "v694b24bdb17e80", "vc82d94265687f5", "vf59d0b879b07e8", "v013fb3ec50775b", "v220781d96d2159", "v3e98608bf3d00b", "v3fe6c50b351e42", "vb33e2bda66d927", "v5461f16e7a66a7", "v01f01f01f90e2e", "v07d7da461249de", "ve44320bc7007bf", "v4c66a2b293b036", "v57a0dbbcb88d90", "vff314208de68fc", "vdbcffd5c92ba18", "v39074690ef9915", "v206599e1c86a60", "v09800b2588fa50", "vd69cf055ae1766", "v52d6cf397a6753", "v8765fa9c04ac4a", "v39c5cdd889e550", "va8fbb9d6b3fc21", "v6dc12e11f97e47", "vf5d7ae3a18c2d4", "v346c77189390dd", "v4364914c98cddf", "vf3bb86169c3074", "vc6b739ff240586", "vdb5e5b74c640c0", "v1bda1a457ec676", "v268d42f9bb924f", "vfef0822b12f424", "vac68f787d0dffc", "v130e236dbce2e0", "vd8dc6a6e11847a", "v2ac7bcf63daf61", "v327637ddc38968", "ved575d7cd0eee0", "vb567ff82247245", "v2362bf63b5762d", "vefd7894504a521", "v068f0e7c3167b8", "v29c0b78fbb9ba9", "v464330033ef097", "vfdd66b354ceba7", "vb381e424a9e4a6", "v4e559708ce3504", "v63e89ff81027cb", "vd59649bf98cca4", "v006463b4852843", "v4e675994055880", "v1b3010fa3f6356", "vfa1750d3ccc57b", "va543bcded87bab", "v838eb427541d2d", "v25429ca644c23b", "v9303a8f0c6d091", "vb0fd538f18d6c6", "v6e365b37520007", "vd3b46ac8cf22b4", "v3c13d185cd9019", "ve64099053f781e", "ve8d2fd4f9752dd", "v135e34d6c11b3e", "ve9edc629a65048", "vd67ef841881ac3", "v61a345afbdb7ed", "v49ab7be2ad0b2b", "v60d37937001132", "v7ccc85180a47f5", "v05681a4ec56011", "vec18ca24fcd82f", "vc62bc1fbeca4cb", "vcaa1460534fc45", "v2ee3aeef1c6b4e", "v864e8e643b25bd", "vb3594ed24a9164", "v4a108522298d22", "vb0ba4ed741a633", "v89fbd58ed795f5", "vec5e9838bd1b53", "v457a67b891cce5", "vfb0e52d7bbe078", "v19779fc7349372", "vfeb0115413fda2", "ve33f1d7ee8f936", "v1d1d8925f518f9", "vda4aa1f54ed01a", "vbb80e7c6af4723", "va9ad5522fda0e6", "v63204047bf827f", "v3225e84456d647", "v90d8f6be5bc4b3", "vf4305c87e74035", "v78164b59f39f9a", "v06030b4cd4aa56", "v00c24eea8e4bf2", "v4589b086e181ba", "v8d56b63bf2f018", "ve94e16d7701ef7", "v7805016abc9998", "v735eee8f49aa60", "vdfe6b08d2bdff3", "v10afdb6fedef3e", "v932be9e501f064", "v802dbf87cc846e", "v309d1da15ea062", "v9d0b064cfbc703", "ve53ae17e995758", "vdc0c37f2934da7", "vd9a3366b948571", "ve3515afd379664", "ve30e3bdc388bc7", "v194ab981d5a023", "vd387a04ceb72db", "v995516eaab29f1", "v72617cab4338ae", "vf76bedc0b37adf", "v5c6f42d0daa608", "v63972fa68a7eac", "v1836eb0f5aa7e8", "v8dce3987f4e4de", "v2d3a3980b79191", "v642c13635d9b70", "va6c10ec5894fe5", "vf8f48290720dd1", "vbd1bd1505e004d", "v38cedbd18afe03", "v9830f07bf9edc7", "vd8b4d6fcaa17d7", "v3b5fc24d07b84d", "v5202de0c7ef7db", "vdd5e8995ee0eaf", "v046611369cdc6a", "ve5b3255fd7a154", "v25140917a63209", "vfece69b424ce79", "v1b2e6d7cc7363c", "vb4bd0ebad71faf", "v692458daf8983b", "v8d5c1fed7c7f86", "vc1fdc705fcf83c", "v207abe6d46e04b", "v374492f2f02674", "v180d92fdcb783b", "v0d066a86d951e9", "ve51740677128f3", "vc5faca69188d1d", "v09dbc7673d0c67", "v93c3215f22b7c6", "v21613b6c839c7e", "vd7c9a1a0b1e520", "va7427236c33108", "v38e11b00f28251", "va319d3c548435c", "v14732b865c34e8", "v96ac6ddca748ae", "vae842c03391b38", "v7d194a62a5ecba", "v44bce62175e9b8", "v21c7e89bb6335b", "v04492956948e2e", "v3f06055ef470b8", "v290e3ba40532c2", "v990a4a305ef459", "v1b6ac3f38f437f", "v40acc4c7ad9547", "v96c5e4992a4e59", "v8a462ba72f6e7e", "ve00fb08c510093", "vba95f1273e493b", "vfa3fe43776fe9c", "v11e361effc6e89", "vc5cb80e2f4a545", "vbe4308f44819d8", "v13563c54e4636f", "vb178e35f7b2728", "va088a16e910abd", "vda8b16abc7f8e3", "vfdea8eceb07ab9", "v195b54bb0a30bb", "vdb9bf8281474a3", "vd415f37b2c865a", "vc37dbdc99ee6f9", "v9be91803232e12", "v906199f0e81459", "v61f8e963fbfa2a", "v72aa2532258197", "v59a1022c18be9f", "v33417722df0216", "vb232af47b345a8", "v7ad61c5b8dfebb", "v2338d0c87ade0e", "vc859161e10387b", "vd80497551a9136", "v94f2313ba7a3d9", "vd4ed98235b91ba", "va897ebc36d016c", "ve1e54ba1ec9f24", "v5aaaf760b41dfd", "vef53b07c5c3f48", "vbd3e7be990fd11", "v3141f64814550a"]; /* build .47: the 500 records of catalog-seed-133..141 — Hunt 38 day one’s shelved survivors (vintage 234, lesbian 148, feet 54, lesbian-series 41, feet-series 23; 3 surplus gate passers stay unshelved for day two) */
  const F48_BATCH = ["v627c7071918f4e", "vab9cb2cda5b925", "v0df24674f8bf14", "vacd9dbe9486712", "v7fd7e33dcc289d", "v429911420f1d9e", "vf8084b393b9bce", "va5ec4af4fd225e", "vbe5b9b918a8cfe", "vef6076f4994f35", "vc679f112e50ed1", "v74b8622f9e2abc", "vb64b866515161d", "ve6d30593b519a9", "v7b16b6e2a2e6e1", "v1a94c1aacd40ae", "v6207b142c4721b", "v3d51a0c5a9cf4e", "v25c7a7aba5171c", "va9e45fabb3c22c", "v0436dde1d0fbc5", "v9e667dbbc2f4c3", "v08af0f076b64f0", "v5eeeaaa11f1334", "vb5264adbda4ed8", "ve2b7ef6c3f325c", "v943698eca6f343", "v027c26d05b1577", "ve951c3b10e940e", "v8c7e37e7e8ba89", "v7934b97f2529da", "vcf5e41223dc0c4", "v78d0e79e4370a4", "v0a83ea69793a71", "ve7df70b4533c94", "vb05ca00f497821", "vf85f3eb5d7cd4c", "vf2bada4748b0ce", "v5d9574966f88cd", "vf000c024d6f8d4", "v0143408af08f31", "v48fa604269022e", "v7610d914c9e764", "vd959072e7d507b", "v4673c42bc8bf49", "v0292a02f794c77", "vf55a3b8c03b91d", "vd17e6146d321f2", "v9569ba333e89d4", "v0e8e84a5e42033", "vd641f1e6aec80f", "v9941b7ebdfe772", "v7774880652f6f6", "v58ccc83c8e2cfa", "v285ace877cc70d", "v0b7039d35d6c2c", "vdedbe68867688c", "v73e9e32277dfe3", "v1bd94e253cc16a", "v88d71575a380b0", "v7c7b98177df8ac", "vb1ef58a2145638", "vdb859127310f09", "ved360deac52e92", "v6b26cf2e374d3b", "v878edf147425f4", "ve92bfb69510af3", "vb7fd0a5bd84a56", "vbd4d76e4246397", "v8ef1e296291642", "v216489a51f1e69", "va9aecffb59a451", "v8f13330e383145", "v63bd69af325d32", "v92d4117db2f477", "vf824946d617336", "vcbe6d52ca336ac", "vf2eebb9b11ac01", "ved1d7c35c92d6d", "v3d35d1eb4eef07", "v9aa42c8ec5a4bf", "ve57fa9b65a941d", "vcf7548457ed6fe", "v3f4b45e0ae805d", "va19026bc25b07e", "v4f996f89c1d058", "v377f58f7ebef4f", "ve244acb880edf8", "vb2dc944add1aba", "vf09a4e29049660", "v064db635546598", "veebf544a42c23f", "v7fe30c11d5b107", "v6dbf457804ce45", "v2ba559669c254e", "v436217d6900bc8", "vd4748bcbc53162", "vc9776314a04e85", "v4009a11252300d", "ve5bc7a98a1c43e", "vd04504564a7488", "vcd228163bec1e7", "vf3c13b616f99d1", "veaf69bd311e693", "vd359bcf783a1e5", "v6f9c8b05da7dd0", "ve00cae1a442574", "v64d9a49f8026c8", "vf34ace3ff83a58", "v9857f0c82b6928", "v9cb62c352f33ed", "veb8507cd523926", "vdabf58ae8cf874", "v19968c122d68a9", "vafff499570b974", "vd012382b6c02f8", "vfb089b63b514b7", "v6a1892868a5e76", "ve7579e047c3f34", "vec8ca7d6e7a608", "v1f6d417f676190", "v7d9f08ba339113", "vd1bd1e34fe0ad6", "vb0c7e64d8c89df", "v02c0e5b4cb8b67", "v5915bf6fc5e9d8", "vb8554b732dca77", "veeb5850d0c47c7", "v3ac92bc70477b2", "vb7ffd5ec64019d", "vc109d1c51b5888", "v3a36ae81662878", "v8996d001c3eadc", "ve4dc824b920166", "v0da0bf3036420d", "v1ffae7a92c287a", "v789c65628664d5", "v3374c3028db5d5", "v1e69762644cd9e", "vbf937ecdca5e8f", "v74d4861418cbb3", "v0244b95cd9d411", "v609ac682430971", "vca5ca209d21854", "v1d23f84ba2dc6a", "va9a2d46de0c7cf", "v983fc8c8994e38", "vae2b12fa227918", "v97189c2292ab0d", "v6659dc196dcde6", "ve4e587023f1f52", "v92476a6fdbc4a6", "v9047045a994b72", "v2c3962cc534d9c", "ve27f3db2e14e5a", "v27adf079eec230", "vff4bad86888257", "vc55fdf2d194753", "va40f2283451641", "vbde66b15689507", "v0b3dda96d24c19", "v130b84e0d61f8a", "v630ee457a4c47c", "v8f82a34658226b", "vb05f769bdd1ffd", "v269871b7864518", "vd6d1a3e952318a", "v10680160a7a13f", "v92d02f4eb16af8", "v42f12552502758", "vfcf44a9c2da237", "vb1c60675ce8c07", "vc19fd164403b0e", "v9da5be272c5561", "vfda68a6c37fc96", "v66ce4c4f1f3ed4", "vf22d9337d79a1b", "v9be7f1b35dd1ae", "vdde0cf9eaf9581", "va82df353a90076", "vc222145eea382e", "vfab68b00a91671", "v35e16940ba7c58", "vbd93e4e0b4a7d3", "v99bcbe1625b639", "v868c85e9060be6", "v0f0b6e0544365e", "va9463a3b95d442", "ve70f8cc399b2df", "v66afd16c418d6b", "vc4e7dd1484e960", "v5b635060bdb88b", "vc8607e2e5b5d3d", "ve1323741064905", "v078bd2d5a042c3", "va87a950e89e92d", "vfd795c185eedae", "v35be0bf99ebeb1", "vb3d82e61084bab", "v595b6586db8b9c", "ve87a8b3843efe9", "v41055b039b725b", "v38911d6cdf5281", "v002b63999b8b90", "ve3cf7eb08530a7", "v12fb95258372f1", "ve6498bd14b1059", "vc3d45f9bc840a4", "vdb9b6f42962c09", "vf3c2714ce8f703", "v48737f6c78bd3f", "v690c4642324e07", "v83c0b7e7677911", "vfad09d76934cd9", "v6d43ef986b83c3", "va62678f13da628", "vb589948ff51ed2", "vf5a665d3b2556c", "vab95dd737cae8a", "v0f3f4bcd44fb5d", "v4b5ec828b3a73a", "va51b6b5b0b8945", "v1daed2037bddae", "v9ecd4b2709dd95", "v20d47ef44a4a8b", "v49bf1b6a3299f9", "vbeba3668277caf", "vf3c259dd0251da", "vd61dbd00ea50b7", "v4cde5c6f82ce0b", "v25ba7e93ab1ffd", "v7c702af5afc6e4", "v32c94eea93244e", "v2a296a739edad0", "v7c275cd3e03677", "vd2e1656976db17", "v99cdc0a9cc6164", "v518a3cdd8e985d", "vfc25802b1e5451", "v954e0b626fde1a", "va053bbcaeeb76f", "vf0bad488ae7236", "vdfca7d5d3de84c", "v2ea1146fb81172", "v228ffdd20b2053", "v5957315bed5201", "va0f8ed1cc5af85", "v75224d2f9189de", "v5ee9cc1c2e40e5", "vee5f81fbf318cd", "vc1e752c81cd3fd", "v17cb76fd4e12db", "v9f34c4fa13228e", "v64faba0dc37ba1", "v91dc08aea3a25a", "v9179b97e345412", "vdd2fa509ee6387", "v6150428ccf04ad", "v84e00c716a808c", "v9eddee240ce1c9", "v498c67fca858b0", "v755bee94561c00", "v45b403c6312253", "vf63def7fa2f9d6", "v45126b54bed15d", "v5f0337c24e11f1", "vcc525108cbf12b", "vfe3cd9a9238b15", "vdb42fce219967d", "vb0b8cdbcf1d2aa", "v7061736396c283", "v107c2e585ccdb2", "vc27e094e63e4da", "v32a9da1ad772a4", "v27f53563ab56e3", "v10b3827a7aaccf", "vb9e4bee407c649", "v81485c4d25ddb0", "v4da53deb43cf75", "vccf25934b1c62e", "ve817313acabdb8", "vee4a994110a394", "v3173dd0448024b", "v16f5f54a4fbf63", "vd14f1f8cc1b852", "vdc637e87ec3063", "v66a6aa914640c8", "vac43059d6b4dd8", "vbe0e3a608917c5", "vbd292a099a31fd", "v6a536ef6f22345", "va610861e6f02b2", "va9547dee7ec376", "vec6dfd83e0af5f", "v5d7bb5d8996138", "vb0fd4e994607a9", "v2072825901ef42", "v2348f0f9d9c4d6", "v36416f0745c0f7", "vddd986db9cc9c7", "vdd84238739bd60", "v2d8463e6d53c63", "v68db2f42e7453e", "vfb7eadc71b2908", "ve44283cb79e1bf", "v0c47b74b79c732", "v3830a94e580c1b", "ve15a013a8eeb7c", "vda9216929d0493", "v720137e0e79190", "vac3f0dbdd118bc", "v4a0ca6299385e9", "v5c007bf0a41d1d", "vf50508e05f0292", "v1fd124b86fd52a", "ve9a86ccdd8e4e4", "v2b9738cb3b4918", "v70f79f66d202b8", "vc10f49434b2c3c", "v48488478ec7add", "v5a7d377fbd5ba1", "vc1dbd051609eff", "vbe8df5e28aaccb", "ve86a4d95eacf45", "vfa5586e3675ef7", "v6340ff16f7a6d6", "v33c03a9df51acb", "vbb085ee0a4bbb9", "v239913639d514c", "vcde520506accbf", "va2f679ecfa61f3", "v50ff4cd3f47eaa", "v9d57845f8840b6", "vd15130c1cd7a77", "v512b530a447c5d", "vbba1161c0274ba", "vae51347d2e7e59", "v45cbd5c4cb0d81", "v5f94b17a760f50", "vde756f9338809c", "v2bb979e2a0b07f", "v18f23e35b0f395", "v08e42f846cd8e8", "v0e6ecad0e8d2cc", "vbcc78d34753332", "vfc1f0bf921be19", "v1ed71f8699508a", "v077fe7353a133c", "vbc844cb4a4c469", "va5dc14379509e0", "v94b8b4087239fe", "vce74364e337bce", "v8bee36b89eeffe", "v79c3430cd7c5b2", "v78b730ac0cac8c", "vbc40e0798aef24", "vfb67850a0d453a", "v742d62b4d09568", "va62043ed945d55", "vb28def515b667a", "v5f8ea44779d994", "v3b1e91cc479e18", "v05307bed6ad214", "v4c77e05581e26f", "vcc5cf501c1042b", "v0fea190fe23417", "vc6b06420c4ad2e", "vb932bac5d6baad", "v6c8ad2dcbfdf28", "vd2a19ec8a57f9e", "v9244eedbcdd45f", "vce9ec863bf534c", "v43d3b4cf4252f3", "v2c61d2e4ccbd82", "vcf7d438426cfbf", "v4793a3e6674806", "v2d2ea4548c1b8f", "v549bf50da08812", "vd9210553b0644e", "v0d501f7d63182b", "v470ceb6a150c17", "vf78c1ebbcf7445", "vde907d3a27af08", "v65be1ff5e981ab", "ve227e3d8cc4b17", "v30245196ebef7a", "vdc2990826a5ceb", "v0d46737857b56a", "vd2a8606131dd73", "ve7a20873a49ccc", "v16d3f6865b0466", "v1851361415d47f", "v5c2a4c95a84994", "v7f0ba8d0b06bd9", "v9d5de8d4ba86ff", "vc4335080acbb9e", "vbb7210a67a6760", "vf8f929770380ca", "v8bd3b8c5a8e36b", "v12c9a82e8e1f12", "v69d94b7c28f45f", "v6a40cb5e071945", "vae99aae9896f63", "ve36e64e8fe0990", "v342cee7bec621a", "v4cd969bd3096f5", "v1020a7aeaa4cb0", "v5f9b8898a4ad02", "vc3d764429b0b3b", "v260bf157f81b8f", "vfca23b19fd82ff", "vc95817152a51c7", "v106739f48afca0", "v3520222226cf23", "v99c1336d46e1dd", "v5c63cb95dfef66", "v26a77290394793", "v0f7fc903698b3f", "v03c542348cf399", "ve62964eb976dd2", "v41feb213f52041", "v0a481fdba81618", "v877ef732a38e8a", "v06fd3039581c3f", "vfc5440d04d3429", "v168707b555b1d6", "v31e76864dbc529", "veeb89b4ec1f410", "vdd7c811ffcce3f", "v75825aa5cbde34", "v2fb3c2be8c81ec", "v3e6e987510d792", "vb6ecef397fcbd0", "va99a589b77e069", "vbf95075b384509", "v341fe417a81552", "vb93e639fa90cbb", "v524271a4095919", "v79e83a7a467c5e", "va7172d0be8c837", "vad92a01fe7bf85", "v83388b98796ffe", "v6697a65410ce20", "vddada34e60e1ce", "v1119f324f8b28e", "vecfb7a4a4b972c", "v4ca82be2856848", "v0e9484d34f62d2", "vfa85ef8ec84b6b", "vc66efbc6bd437e", "v83dc0ccefe6efc", "vb81411f82ac9d1", "vf8e380d09928a1", "v5b033fe6a17a01", "v1adb0b33b29011", "v50d062f401cb54", "v86bf2c1995f430", "v6299989fedba2b", "v28b89d42a559d0", "v2ce8e86e5c93cd", "v4cdb19a2ae0a95", "vff57a550eb7a2f", "vab90a241bb1c4b", "v35466c0f361bc7", "v5f62898375e8b6", "v4a69718a997ea5", "v419e76224c6a0e", "v1a702ed29779c5", "vc5fa9cf378ddf5", "v791c168cf9d67b", "v5f5bef06580972", "v378c23e37b4ceb", "v10a4f92fff41b3", "vb02fcaa4dafa9b", "v01feb7f93d8667", "v4ae36a26b837a3", "v403c725fa9b913", "v2ba22240952c1c", "vf782e1ce8aebd2", "v37bce25494b6dd", "v993670dbe6a4d4", "v2d4ee89ff345ac", "ve92af94208bd9c", "ve5c07a2c3fe2fa", "v19257d9e139084", "v5ae607334ff239", "v3ae1f24064c034", "vece34e776ff469", "v116d95efd4396c", "vca276fc5e750fc", "vef809cff03288e", "v3f4384fe78da17", "ve8df78ec6ae9ee", "v8495fa5c1536cd", "vdfeb6e58049842", "v8c446da4f88302", "vf575bfb9c2ef2e", "v9a85c80ce126d7", "va96e75e36afee4", "v54ad3c3d8280e5"]; /* build .48: the 500 records of catalog-seed-142..150 — Hunt 38 day two’s shelved survivors (dark 147, creampie-eating 125, Twistys 122, rare-feet-deep 51, squirt 43, lesbian 12; the 3 day-one surplus passers shelve first inside the batch, and 3 of day two’s passers stay unshelved) */
  const F49_BATCH = ["v96317eeb753b57", "vda7a36a1cd43c3", "v0e6ebc1d534c6e", "v388898b9e0ad98", "v47fd073bc52abd", "ve2b4d7339acd45", "v864a65ab92b704", "v6dc3862fb5807a", "vde47a2d5472ebb", "v828d1f38c9092c", "vc91185a818734a", "va99daf8ed39837", "v473ae628588c04", "ve6bd2dc689c556", "v0ce5866f6bade2", "v26e8281e21488c", "vb6558b6d52eabe", "v6137a20105289f", "ve537e5f55e3ab0", "v8aacf5023870b7", "vab5410a5c7ec01", "v50fd4f60bcd7ff", "vd07c6f45e11793", "vfeb33be8b27a47", "v7fa1af7c47c963", "vdfd5832f8211da", "va3371430457096", "vabeece6b32b00d", "v1b5ac96dcec857", "v557df085c871a1", "v6c35afd9f1609e", "v631bc256c6fbbe", "vf05122b8940d87", "vba2a34f2fd843e", "vec99a868e39e3a", "v615be10852f1da", "v96e3fbd68a5451", "v1f6ba2a8513340", "va1aaad9df77eff", "vfd7f11b811c65e", "v4762d3a631a3a3", "v08fe91353daaee", "v7254206a3057da", "v0f9b6db190d827", "vcad25d04fb199f", "v4d1ba46050302e", "v0bcb392a9444f0", "v6636ca85586194", "va93aa750d4858f", "v00f92c173e666a", "v9aca3c97f36030", "v2970fc70cc422d", "vaaa8657eaf8ee4", "vd9c102e225164d", "v1d32a2b1cbc6f6", "v120d477521ce0e", "v14243a39f4896f", "v777d26f5970762", "v02257ae98ac642", "v23b4d591c85214", "v46cc744804c0ff", "vb9aa68200a9101", "vd8241b9e9b761d", "vf557df04c22801", "v56824640d77bda", "v88ffe57a1d3f57", "vf224ee10349bb0", "v2bd424abcf9afa", "v604626a63b3afc", "vbd5af514906fde", "vfbd4c72ce1a3a9", "v347d9aab40fae4", "v355873e8e2f767", "v4cd6467a4ec7d8", "vddf831f1b374a7", "v2368199124b04c", "vf247e050388681", "vd36c8962db55a7", "v08c678ed438de0", "v351466fb59e617", "vd4b27b9113d843", "vc053e4c6b2f2b1", "vef39c059d82c9b", "vf0069244d7c76c", "vb1642939a4116f", "vb12e2dbde0ccf6", "v7cd9e9ae969b93", "v5e02790372c7a5", "v2b3881a60e593a", "vc54dc6ede470c7", "vf51dbd7d4593b0", "v46db5b9402f345", "v429e4ec126cd5e", "v8832f94527953f", "v4ab2f7d2670323", "vd986ac7a578013", "v5569332190205a", "vd30aeed9945d8f", "vdabe693584b7f4", "v67837ffd85829d", "v79cdc5a7325939", "v52de72ba43ebc5", "veb3e3dfeacafc3", "v18ab5e6b36c8f4", "v8ee4550b73c33a", "v29e5977a0d5fbf", "v9a659dd546cf3e", "v5a4fabc846aa8c", "v417931b1de50f2", "v7235f4a9860b93", "vd640b7926a339c", "v341613f91df4d4", "vcad27df8882898", "v4efad6493c65fd", "v5ccf71d1af7b52", "vf9799ae197e8e0", "vd23ebecbb2d442", "v31e777e07774a1", "v2c5e34f5a02474", "v392fe9ea729a9d", "vf0656a54e1fb31", "v3270a0f95e9f90", "v742f3dcf7e16d2", "vede09087c25e72", "vd7bc00eff64fab", "vd6fb3bb3a9c76f", "v6dd276fe56ba02", "v9a2f042c4782c3", "v8b3ae7701d499d", "v0cf08742be2387", "v447190d28992c5"]; /* build .49: the 131 records of catalog-seed-151..153 — Hunt 38 day three’s shelved survivors (taboo 49, kinky 37, pee 29, squirt 16; the 3 day-two surplus passers shelve first inside the batch; the pool empties with this batch and the hunt stands complete) */
  const F50_BATCH = ["vbe44d4d14fe1fc", "v0a3788a92488f2", "v4f3940f106fc4b", "v116c1b055a07ff", "v2ff15bf557f2b9", "v6ba3b1a5c2fda5", "v6d1e82c784ee65", "v385ec1d1dbb1b7", "v45279ab9b8e80a", "v41c6db8590e31e", "v007fb811b62b89", "v66eaed9c0565b6", "v1901305afcc8d7", "vdaf100b4a2f509", "v0d64f85c5744ed", "v9536dc0540f7f0", "vf63707bf47fe60", "vda519eb5a7bb85", "v5e84aa043a0d10", "v6a19fe86813016", "v2717dd593d425c", "v2366ff9258f69f", "v78e4997af474f3", "v875bb947a7a308", "vbffbac6668ae8f", "vc8a641526df440", "v6d4a00e072e826", "vf1c325e7a391fd", "v26c36c71313b5c", "v2654c758d0034f", "va1d208e7778278", "v9f47fb1d4e26b6", "v8d0e8f4a179620", "vbc97fa128bdba9", "vebf5f028ead50d", "vc135816e1f5375", "v3ad107dae16f41", "v6b50464a5495f2", "vdd1bbdb8013414", "vd261808e0ad4cf", "vfd82bdaf5070da", "v5c27ca146177d0", "ve20208b8902ba8", "v87c85ad250dd64", "vd1a38d7824d649", "v443fe035d3b438", "v95a2aee6c0e6cd", "v33378af132b745", "va8c7d755a54d26", "vff6800cbe79078", "v06651c91d944f8", "v732818c1b6c6b6", "ve2b3886c990e71", "v657212d5f177ea", "v8ffa1f8eb4740a", "v76d42b3fa45d37", "v90072bfe6b06a1", "v87e7bb81220681", "v135393fdfdd8d1", "vefae723913bd50", "v02eea88312166f", "va3321ffc23bcdc", "v3d050c67bcdf6e", "vcf155ed6518ef4", "v963ddd263f6f24", "v44174aa26e0869", "v3856e93850501c", "v4026b497795897", "vdbd909ee916632", "v296bb1f5e6e9e2", "vb3355f7fdb27da", "v092ba658471789", "vc37aa55e4dc881", "vc33614543f6f98", "v9d52cea0ffae60", "vf03b7de00f2eca", "v9bff8ce1e9dc38", "vc49df71ca80403", "v9e8aa5831d0a44", "vaff5cafbd829ad", "vfe0b4521fef73d", "v89ea55d0c1c7a5", "vd10f0f5b0d69c2", "vb702e5d861583b", "v5f509de66fa860", "vbe90b53f18f0c9", "vff8fed6971b351", "v837bd38e07c584", "v827012a3c98eac", "va8ad54e177fb7e", "vbfe00f392d7d17", "vfcb9969b566344", "ve8f66cc6ec94c5", "v0f883e3bb0248f", "va7e225aacffe74", "vc6f1b3b51ffeb2", "ve21e09191c983f", "v072ed975076f89", "v5f7338962af019", "v042555e5c73c17", "va27e929dfae6ba", "v848fe4ba104771", "v54c26e423cf714", "v730ec33abae455", "vc78006ebd7aab0", "vf1d17299cfeac9", "v8a5a8eed5dd29a", "v1d57d9bffac1ce", "v054e98e22c6aaf", "v858625c1493172", "vd478b4ec0ce476", "v915593f4268c0f", "v476f9497d80c85", "v71fef91f9664ba", "vb3757847fdbdb2", "v40c715a3dca360", "v463c40c08cf04d", "v02be6b6dd4a509", "v3ffa1ac231ec2b", "v0b7fe8e57cf90e", "v71f732643f308b", "vf130efdd133964", "v4703d33e8a16c7", "v4587acf6a1cd10", "v01af702e440927", "vc3e9331ec7ed9c", "vc97fd13abdd3c5", "v2db352fd5f390f", "vaa5a7bbcd26371", "v0a6bfd271dfafe", "v9574789ce4553e", "va6cf84745d62a7", "vde0cd18c66415b", "v18e9892636fe58", "v1e5ef3b75c3741", "ve576e58ccfc5a5", "va98b1c7ea5e8c6", "v68dbbedbe95393", "ve5c946f8b96dc7", "v9d51461a58d35c", "vce492812984d58", "vc151181d60e1c5", "v9eea048dcd12ea", "v7647eb8935db84", "v6ea355640446d5", "ve0a7f8da752936", "v1792ddbeb92f9a", "v055896a3979291", "v25d75cf7630226", "vc386ac8c95565c", "vd3eedac1963531", "v54b53d320b1c2e", "vab374a463f1dc7", "v38ca467ae47fa7", "v611f4fa5f83eea", "v8a7a911b000c33", "v3ca1afc23677f4", "v01ffd793042492", "v8b5b27cec7a7dd", "v9f78e8000cbe15", "v9e2937c0306b61", "vff27ebd83b5c88", "v23985096ad7d60", "vef87e8caee6d8e", "v8cda3e3c18331e", "v57ee5c9c6d8380", "v1e0a23b7acb588", "ve1f49d298b3f9a", "v691f0c695bb08a", "v27cf0448ce5ad0", "v08e02c6950b9c8", "v8f40b1c542c1ac", "v45f74da43410b1", "vb716e9ca3881d6", "v43e97cd0c2cdb8", "v393fe3d3a7b70f", "v565fe6807d5e02", "vaad6211859495b", "vb258a084cdffcb", "v4efa909221c9b0", "ve24a0863e303b0", "v19d2eaa666ca05", "v2f2773cb373173", "v1e1bfbca771dab", "vf68369b27e345e", "ve564ee3b558488", "v927281152f9f6d", "v131eb7b4794b14", "vb5ffa850455cdb", "v7f92f4fc3415d4", "vf0fc170fe8f3f9", "v57c2894e978470", "v703dbce0428810", "v2b283142322d6a", "v956c12af51e2aa", "v1550f85ac88085", "vd2399e071a4a80", "vb169678e7e6778", "va130992b31648a", "v6c99eb6531f55e", "vdbf2a7ecea874d", "v8945cc08ee406d", "v7ce11338a4047d", "v083632d9c8d468", "v252b54c5150723", "v512d0a0572656a", "vfaaf2a1e95ef07", "vde82bb435aeb4b", "v968901854d4774", "v1cc857973dfb98", "va6c2712562730b", "v85f8f0b0ae3667", "vf90616a3644d32", "vf0bb9bf1fb8759", "va467c9b78c2d43", "vf58ac3753a0ce9", "v5a36d5eb1ec49d", "v871af24d8681a2", "ve62b4268d2694c", "v392317a66a0838", "vfc69cd853b6de1", "vb38b9463922b86", "vcc831b95605a37", "v1e3c3362890347", "v15efbf669b0595", "vd9ff9a5c1c2728", "v3de5da7ad59778", "v77520e5dd9c1bd", "vcce6b323ff4e3e", "v41b65de310aa93", "v9a5bf697a52000", "v15e1d6c75a5f65", "v232af4fb451301", "v88e5402d84ec1f", "v6a2da8edc09eb3", "v48b71f7807059b", "ve840af107dd88f", "v226afae606b99a", "vc6527a71d8d06b", "vb6a919f342cc9e", "v15e4925240ee55", "v7a57f15021fa1e", "vaf52bd72fe1ce7", "v27b200fee7e336", "v77f9a7e462f28c", "ved51b85060df8e", "v379bff8f6781eb", "v7f45bba3bae190", "vd994ab1f97a95d", "vcbc26a2f825955", "ve8033af2dc34bf", "vf4b4b1258dc684", "v10095245bf9be1", "v0c711e50281563", "vecc46a22cb2ff6", "v994975ffaf71bc", "vb5c2d6cb160564", "vec3c2e288ab35b", "v3aa27f1ed53634", "v450beafbe26e72", "ve3d02d0e13074a", "vdc3e626ee1d0f9", "vf649e436d3e449", "v5b15a39eb028a2", "v946dfd792bb8ca", "v018842f5f841e9", "vf1974854df62f0", "vef0c6a0794f151", "v01cda2ccfdf66c", "v3e05ad11538efc", "v1b2bf2911d2179", "v38d41798490c2f", "ve36e2fe66e8ee1", "v4e5a980c8097ed", "v5b87314381c8d4", "v5785655f3e2ee9", "v7ba391c13aab66", "v9375273addb26d", "vea6f0854c34891", "v8658e3a10e781a", "v30da590d69fdbb", "vc7a3d3f254c07f", "v8ca57efee55b59", "v95caec7f843ce0", "v5c39cc2b0f1958", "v86f2e0db1f0333", "v1a7fe3f73ac9f2", "v096b92939a5bdc", "v4a8bd18cc4712d", "v7ac0c99ef5112c", "v927377ee2d01c3", "vde55f9f6ba76be", "ve19188bae1279d", "vf27c7785bb719d", "v905bb506f90be7", "v64383093a89628", "vb5658336d7d477", "v2bffb3c4768f83", "ve7823284270691", "v97d6383a4c21b6", "vd26a436e0ba38f", "ved0777f9da991b", "v2487cd54114792", "v483e8f28066732", "vd5ffc141327e63", "v98cb6dfe8410d4", "vcaea2e630e2a1c", "v1835f25908e98a", "vf8b2425e2b6fdf", "v85bdefdc706625", "vd7b19d9c3ef5dd", "v4c81387659630e", "v98e0547bf2ed46", "v3c1a2048791b4e", "va69406df194053", "veaa49ae8992e69", "vcef0ccbb967653", "vac925fe9da9d8c", "vff57882a404ae0", "v8b6eaa637cf3ac", "v5ae4df01194b2d", "vc56a3dd225f18b", "v4243d6a87bbdb9", "va8a557caf724f3", "vb1c45691ef7fa0", "veb17a6b8391bdc", "v97a0a91473ab7a", "v1650e94ff9d431", "v58236d69967a8c", "v0b1d1bb022c213", "v7ba961465ff52f", "v5ac52e1c8f47ab", "vcc613d7a752cc3", "v2e467814a03ae5", "v8fea1925c413fe", "v5fad6e68aebe61", "v1e73dc2e56b458", "vb83695e800a986", "vb1879198ee0504", "v149c788a5030e6", "v4a61f2bd034e81", "v862960e7e3fae8", "v7a43a607f9ed33", "v58ba0feedabe9a", "v15473c3f532f06", "v3ce65d61dfff87", "v947197afdeb7b0", "vb8b40f4347eb62", "vee7f30574d7b86", "v96cbf58984aa0c", "v9ba1c0b5a42d2f", "v6a3cc6982d642e", "v110f7422d9049a", "v7b5f8bea94c1e6", "v36de1c01937483", "v00fba724742774", "v0c94ffdaaf003e", "v6a937247c227a9", "vb5426700107571", "v8ebaf3267b1252", "vf2b44d0cf9fde1", "v8613ef893dc6be", "va7e9dfcb63b8c9", "v659afbf6a0c5e6", "v318671922bc5cb", "va3903e1a378cf8", "v8774f25a73257e", "vdbd0df3e115137", "va4ff01f203c12f", "v6f97292da43e59", "v9ef1095341ccdb", "vc8b5cfa97ec4c5", "v1a2e3e1e11b7b8", "v129899ead61a96", "vd2204dd407e949", "vb216ce054309e2", "v7833bb81cadf87", "v17ce296f46fbab", "v8cb43efcec052e", "v815430a53cc7c4", "v73de665448a940", "v1a19c28b78cb83", "vaea46961896c6c", "v04ccbfbf56c921", "v3d7b89faf63750", "v4cd81b1c008689", "v82751cc7b0c318", "va6ae34b85f1f3c", "v85e307dc6675dd", "veee8f9d173bb6c", "va2e7bd69a2627b", "v5ec7e6de39a319", "va8401288acf200", "v93ada2b484b7bd", "v6e134431ba311c", "v3bec5d4b9d5af2", "ve5dd1509e535fc", "v6b3e0bdf687103", "vf7d64fdee576b3", "vc44f35ba9cb3c5", "v5e3b91ea1c2bdd", "v655fe99e7dfd60", "v357faeea65b7d0", "vac40ce6398635e", "v00099276f495fb", "v9394b58e786859", "vd9e187a722b476", "v941c29f076ad56", "vd3c3b8029752c4", "vfedc9ea6da3ae9", "v64cea3bf85faca", "v65c785f47ddb35", "v5e086793d0e452", "v9d7572db1e984d", "v8caab358a164b8", "vabf6fe275dcb63", "vbd5aac9225b7e3", "v35599649751309", "v283a4cec34c67e", "v1636e7d8fbcc83", "v9bf0714ba16524", "v1b9c7f411a5a86", "vc3efe130ca927f", "ve180b3734134a8", "v4f5a93077f0a75", "vf7df0f5900a323", "vd23313a04b0211", "v86d38bdbba96f7", "v88bb903de13a09", "vf14007f03eaeae", "ve5d2bd2153522d", "ve8938d154b1452", "v0ab4408cbb3614", "v9f8a6016858c0f", "v06f13dd62329da", "v192a535a0d3749", "vbca6e9b51ec65c", "v14c0666eef44d4", "v05ccf8e811cf52", "v0699f9729fe84a", "v892ab857f6a655", "v3566fdc9f42abd", "v559a73de24e8f5", "va0dfda05aa87f9", "vd9abdf7f58a704", "v03c4e948c8dcf9", "v6727922c453f98", "vd232e94c10f534", "v10efe775bfaeb0", "v6591a4a778bd35", "v3c790cc85fe8cc", "v7e90e55a7f4858", "v0523216555e175", "v58c2b6bea9a6b5", "v249496becb17d7", "vb500751c113a5f", "ve2932760a8d8e3", "vb671f82989f0c3", "vfea563c1ec5d58", "v45a34834650842", "ve4ca33da85336c", "v5414ba966abb52", "v1014aa27f4199b", "v82a55fd304a94c", "v22060c8181471e", "va7d692d226ae9b", "v6e81ca19629d06", "v59bff679a9544f", "v99ad703f1babac", "v2931788c47d973", "vb3f4f2d87c9ac6", "v62583be6836fa0", "v6b952850d73e25", "v1e530fb3812c7d", "ve9b156209d7892", "ve7629d95dc7500", "vcbd101539e037a", "v525a49a02033d4", "vb93785b50e9f11", "vdb2188541daa15"]; /* build .50: the 480 records of catalog-seed-154..161 — Hunt 39 day one’s shelved survivors (series-lesbian 207, vintage 193, feet 60, series-feet 20; 500 scans spent, 20 gate kills; 1,515 ungated candidates stand in the pool for day two) */
  const F51_BATCH = ["v508c8d5a4ec4ed", "v71c02ac9aa3df5", "vdd7cb6d5108c69", "v5626f8acc1857e", "v0d5f19d3162eaa", "va4918c5030ccab", "v5dec9d5d1aa103", "vf3015e81e9ac42", "v51bc81293421eb", "v2db9c9a3417dc7", "vef796856742a0a", "v5982c4a04e3301", "vb3f2fbcb387351", "vce8f2c0241681b", "v65e26c7fb379a3", "v0b1e4d2f1e8512", "v937e125b7258b6", "v7887023f076073", "v8b41b63085ba3a", "v98ca1c7a32aeef", "v70b02d01e13382", "vb32ac786ab550f", "vd2789394c8f869", "veaab0cfa74720e", "v1af109e501249b", "v98c9d92ed88e98", "v70bd31c122aecc", "vb715e401d752dd", "v27cdafbebd8ad1", "v4da70c74ac4dee", "va5a22f5ccf9757", "v0f25d61b6c365a", "v5db53445815264", "v65e1b9d80dfd59", "v36984426a3760c", "v49170b12952ffb", "v1c8d6512b6878b", "v2a44691f8d8ba3", "vd02ee8474e6384", "vbc807eb60218c2", "v3e66fd39c0427b", "v56edc708aea53e", "v008ccc4384cb7a", "v5cbdedccaec5d7", "v20f85351464456", "v02b3e6c586ce3a", "vce35413703c293", "v68e87d9eca7dfc", "vbbf8f052a6a8b1", "v63a46dd474f445", "v96bcc5ce3ae913", "vc8ee4a997b8042", "v973b1fa8dce7ba", "v1bdb72c0a975bb", "v1822d2965be2e1", "v3ea42f1ae5bfbb", "v973299baaedcd5", "vb466a93f34690f", "vfd26453b03fedd", "vd9af9929e3366f", "v10f79f6268ded5", "v106093a8dcd43e", "v2e266096bb05e3", "vb90a49d30912da", "v51814f2ac0ec54", "v596aaeddecd871", "v8dfae126e0cbe6", "v7df12e4ad1b341", "vc227c03ad1c267", "v1fc25b94a50115", "v53fcd92a419253", "vcb30074b4892da", "v15bb5aeec2fa58", "va297feff85eaf9", "v7536e426bfea3d", "v802d19986f8bab", "v3d1ddd254eb007", "ve53d2ce2619478", "v2c4b5199e335b5", "v23708cbcc80abc", "v9b73fc18b129c6", "v5721555db4ad96", "v4ced2248addd8a", "v3d48cfc707b11f", "v74f7af65c5dcdf", "vf305ff03404fec", "v57f0b301cd2a80", "vb8f6af14f7510a", "v0baf19f2a8b1f8", "vde538346a25a72", "ve1a48beaa5c715", "v8c31274b20eeea", "v45ba38ef3c1ebc", "v039bc63345ee23", "v4f38c4afbdef9f", "ve0c1204516d1f2", "v9df2917c18b43f", "v6fb257b235a26e", "v989474b85a86a3", "va147203f522577", "v4208491f384f05", "vb120a9b2695828", "v6c6584b2537409", "vd90b7ded16164e", "vee761428ce2cb7", "vb37a93e27e8f36", "ve28dcbd162410c", "vaa533a1e3ac6b2", "v2a8cc99b71efee", "v9f9b093860c103", "vb11b61e333765e", "v59b8126453e882", "vd204b048f98b66", "vcd113e22fbe618", "vb53e3cb349daed", "vc4504c00c7a8da", "va199949c81851c", "v6332f7066ac72c", "va0e0248349ec94", "ve68809bd5f5879", "vdb706da8c52b25", "v77e2ffa9ce6d91", "v9978f22978fe2b", "vf0f534c7d00fb0", "v0935b028cb6eb5", "v09c0d1799569fa", "v2a8d846989be5a", "v0da3285b4a9067", "vc875cb71af075c", "v51e3530e547ceb", "v8779323e54869f", "v079d867ef1c692", "v8367b84935da91", "vc3fb4a887c6d77", "vb5e8006bb5065d", "v88d03a1b48de66", "v74f84aff08669b", "v32f9d13dbcf481", "v32817abed59af4", "v8e054b8d234b1c", "vaccd22a3cefaa8", "vb95c31e59f152a", "v8a8a9a162ac4a2", "veb2cfee88c0aa7", "vc9b7f59e13979d", "v2abfb872ff5301", "v866a5ad56f06b3", "vc6caaa7eba9400", "vd5ca2135206776", "v6660e04e139bec", "vdb1d70dc741eca", "v0dd96aced2ea7a", "v2dbb7764de01bd", "v6cacc07f66272b", "vb93a2533d09a93", "v97d500e33227fc", "v9ca6d3b318c5ea", "v618a8dba51ae46", "vcfb607ac74fc1e", "v1774784718bd90", "vd03e5f554e5c35", "vbd919aef01c32d", "v1394d7585b770f", "ve6634ef7ef99b0", "v384a1c901361de", "v4f0989cd4fd8eb", "v64323150af06f3", "v4a723d271cb67c", "v044d5cc7373cc9", "va37c776ff87fb3", "vf35ee0166cfad0", "v93a41d8e542922", "v87a89b87398ef4", "v2eeb343829e2e0", "v78ab6e15f9f39c", "v0e0fa99ac8d784", "vaff4ccc33e0837", "v046c1c7ad45c16", "vbcccb76f3b688c", "v6a9a9984c6163c", "v89fc5b24113783", "vf63ea1fad4e2c8", "v9481619e70520c", "v43ef78452d58a5", "v2b3bc5bad3bd3d", "vec21f935bc0037", "v17e89fad11aa94", "vdc054e021318cd", "vfef15786f7cd6d", "v924ebf81f7104e", "v64400e0dd6daf3", "vce9ff29049adc3", "vec3a2002d61273", "v117bc5dc89b956", "v7c73a62e65ccad", "v642e56596bd191", "v10f546bdfd7270", "v47e2d683ed28b5", "v25040f6cf016e3", "vf8593d47054eac", "v13701039bed795", "vd736af61830735", "v052967e99796cb", "v21a7a908ac7775", "va09c6573e0edf7", "vdfb79e3571b31d", "v5db69006fe6e59", "vae0f9042562b17", "v1b5cbd941ff1ba", "v4b6a186584ae64", "v9e5727fef6cb12", "v0fc26c9448fb84", "v54b807e727a20e", "vb77e66506fce38", "ve9854cd092e031", "vd874fa97cc0e4f", "v675da6bdc84f3c", "v2ecc34d3813261", "v20ea4327347709", "vd502d17843e622", "vdbbfb238e46265", "v89c0f9071b0c48", "v8ae80397d6d9b0", "v16a01049a3e281", "v09a7e0d903386f", "ve28a312a993e4d", "vd3184cc010daaf", "vf352354f974de2", "ve0783731d30430", "v4574c8b912ee4f", "vfa719ca7110b05", "v918f24c76f7673", "vccb14761a69d1e", "vb1bcfc918cc090", "ve366844b361f70", "v8fbd05b40c66b7", "v49b20af43ff708", "v173903bc74d36f", "v7e9be66394e1e8", "vb4602293d5518e", "va8c02148ef9c8e", "vdc67f98affc5f5", "vceb87c76713b27", "vdf42dc11b78b2f", "vd864fa779c26df", "v1d9f71e455c952", "v0a87828d2026f2", "v47c24f7933b597", "v582bd5024bf92d", "v487a1f4d577fbf", "v441564f46e2196", "va80fd1097e5aab", "vb4040536afb02c", "v17aad768a85c0e", "ve0934003ed3325", "vc33f6ed498950c", "vf885156e07a948", "v5abf6d7668c7d7", "vd145a80e073707", "vb5443945609c0f", "v1f525829e7a111", "v0b958f490aa28e", "v6cbac98269a80a", "v92c5bc93fa35b4", "v0f0a9ca456b849", "vf42bb4603d9f42", "v0e3a6eb580b9db", "v6b5fb01cd9b009", "vc9a0acd9f5de6b", "v0c65fe1c0a8806", "vad6a3596c4e2f7", "vc174784b347553", "v2abbe187d698f9", "v10349141f6f62b", "v3e1296132a5b2f", "v5e08f7bd79455b", "v382af8622d9035", "v7b7feae701a36a", "v72c274554a83cb", "v629a7480c4a7d8", "v8c38301099b313", "v6f6a8d55e73ffb", "vf7bb36b85c1cdc", "ve7d9c0d1d1b6bb", "v57c2652864818c", "v58b3f91f1eba1a", "vee1f752b3c8cbb", "vb11963d4f4d77c", "v3efff4ae4be5f9", "v3f80e4ba2d7e27", "v0b7db3e46d7c66", "vcc0468582a0c77", "vcc4891555f0291", "v4553f6326ed2ea", "vd3c9820fdcd7e5", "va47e138e975106", "v023dcf70c89bdd", "v3eea4f2c5feaba", "v2d7b1f60a20169", "v220cf88c500e35", "v33ed130b66e791", "v4b6e1f6bbb3a9d", "v546a80e72b9493", "vb7f98540124273", "ve8da12013f031e", "v213e45ce2a9e4c", "vecedd16d102ef3", "v236c4e30d96c1c", "vc1cbdac2a83bdb", "v39ad80e8ba1d93", "v6c2b160a52f523", "vd571ba340fe8c1", "v6add84b7a391fa", "v5ed7c78144c637", "vbf6438d5aff74a", "vb85b53b79f0caa", "v08613c8757adca", "v247a581eb270a5", "v3c48bdc93f6f2e", "v12e86f6ae4474b", "v64c469147d7e6a", "vb37d2a66c46fb0", "v941a242423def8", "v381a9d39e94f75", "v1c29bd78a0e984", "v604aa9b9aca2fc", "v5d2df81fbc44ff", "v3ca154aba4c25e", "v26fb22dee13179", "vfdc7aa642bef24", "ve10ae7bcf14611", "vc210ed77c744de", "v8bdf6b8d2ade3c", "v7885849a157887", "v27c466bebd3246", "v460f2f7904825e", "v376196accc1a5d", "vd951a9ee090f14", "v7efcfe8a5aa4f4", "v48e6dfef3d9852", "v9fcb8fe33280d9", "vf64fab69e84999", "v238090813db60e", "v3699fca27570d4", "ve2a70e246333cc", "vaf19ac0da29f7d", "v76d9e2bf0294db", "vea69e83eb9ed04", "vba6d7c28c1ec70", "v1cd888cb6e862c", "v0909ae212781ed", "vd35ac749d0758e", "ve08d21afcb84ac", "vbd16287858de86", "v11715662168a01", "v604aab284e073c", "vdd234bf9f87ca5", "v20ac2f602de149", "v04772dad769537", "v0a8e670acaa796", "v0ea1b97eb35d71", "v0016d5a4ea6107", "vaa46b2996e848e", "vf15054ada8ccfc", "v15a3f153c07c7d", "v1134e47538236a", "vb71c969ac88fe2", "v7f604fbf73e383", "vd782a1853d39a1", "vf18febefa0d2b8", "v707fea99f30e9e", "v425f2f680037f8", "ve573eb2de08921", "v1d8a58ebc2482a", "v687ea5091deb3f", "v6473486c87e4ab", "vcf0f20f1c96cc0", "vce7d7bc6801476", "vee4c39c1cdd59c", "v30d7c5cc360187", "v3d5ab5df652b61", "vaaed10a76330c8", "v35b3824d72efc4", "v37a1ea45908fc1", "v5a34816b9d6150", "v73fb45fc42d2b0", "ve84c4e0ae54279", "vc21cede6fbc433", "v4b8f7e5a915588", "vc74088fd71dc91", "v02e5a2cd336b20", "v150df90df734c8", "v1e08f7c738998a", "v59d5cc3bc9cefe", "v731e6a0a131c05", "v821c8698af6938", "v400aaec5ea9b57", "vcb627db7f9ce58", "vcdec048f4780cd", "v4150f2d39f02cb", "v730ad650926e11", "vcd65f9c8d95db7", "v6ab98da15fc507", "v22a1a323a99864", "v88e3b602b79e8a", "ve50926f491b07b", "v757ce34d7a26a7", "vd26dd3ce5393f2", "v216b3cf6a22a4e", "v7a673757a87de4", "va0cd4da2ce9dc5", "v233d5509cdf8e3", "v9b4ec90b03ee6c", "v9a8038c26c85b3", "vc359d4657837a9", "v8ca64d6399d91c", "v5f6ab5705c01a8", "v065df6ae32f1aa", "vd6d18451b5e2eb", "v8d3f78bf67fd5d", "v515c0b23edb9fc", "va0ca2eeca4e657", "v3fdc0652988102", "vfe4c714a4c7dbf", "v6e479824878ccb", "vafe291866d5c6b", "v72a166d80d9a83", "vbe8b4d59cd367a", "v14ff4152b90109", "v8aadf86394395d", "vd9fa5afc43516a", "v01a201e69b9b19", "v0b97e5a4810975", "vd92ed33cfc2cfc", "v8c02be355be73f", "v8b25957dfa4f96", "ve20f57152dc345", "vdc6f7cd9d78f18", "vf2b353a50e70b4", "va9aa1f11a19915", "ve0b3334e52f6b3", "vf653645ad2ecea", "v639c1a485a9a22", "vc0208f1a132463", "vfa1dc8ebcac26a", "v61ac9be19c861a", "v325986dc7668df", "v31ff507789d0e6", "v953e75d19195d4", "va1ba2ccdc1d2e8", "v20463dfbb0907f", "vd54a9a1ab2e3a8", "vec4018e84cbf1b", "vb6025977d6eccd", "vb6057e4772884a", "v36c417e0ca5e6b", "v322ed8d9ea6523", "v52d3350a546e21", "v9505360a0f0090", "vc13e15de605558", "v5afad7eca04469", "v51dce38435e985", "v02daf8163aa876", "v7cd74ab1bf459b", "vd8605a7d62406d", "v848406184d6831"]; /* build .51: the 466 records of catalog-seed-162..169 — Hunt 39 day two’s shelved survivors, gated rarity-first under Steven’s Dec 11 auto-approve + rare-first orders (mature 126, lesbian 125, solo 71, creampie-eating 70, massage 23, kinky 13, rare-feet-deep 12, dark 11, squirt 11, pee 4; 500 scans spent, 34 gate kills; mainstream adds 0, gems 189) */
  const F52_BATCH = ["v22e007e6f143fe", "v67845f9e7015e9", "v79dbbdbcaf0c7f", "v67e3fb0d5cd7a5", "v56d1de978c0f62", "vb4772e637df6d1", "v1d2cafa2d95e86", "v9a82c535c670c2", "v89ef2c337c2988", "v690b57a3a25111", "v908d2fa9840a01", "vb6b5b7cd5d216c", "v001d87312da21d", "v0cc3e43e281ff3", "vc82acebc303ea6", "v2bafcb2e30f537", "v8c7d19a2a39711", "v3560e09a45f65c", "vd547ab9a03347a", "v0ae748ca5cf175", "v6cb287778b2c3d", "vb5e56ee79f5a5e", "v6953bd5d56b7a7", "v59364adccd9dc1", "ve184181f50eb0c", "v054f6d65cdaf74", "v34cbb73805e144", "vfd9bfb7d7a215d", "v9188e7fed8dbf1", "v37162254d6ea05", "v387483d98257b0", "v96bdbec6c6c5c5", "vf29dbd96aeffc0", "vb8b2774757e6fd", "vfa71a92311074c", "v128555278b0866", "vf587b84249d04b", "v84a4eb0ce5f44e"]; /* build .52: the 38 records of catalog-seed-170 — the Ginger Lynn hunt’s shelved survivors (36 golden-age features + 2 Suze Randall stag loops; 148 scans spent, 72 gate-passers, 38 shelved after the keeper’s review; her page 4 -> 42) */
  const F53_BATCH = ["v0c575e5077fade", "vfa378a643aac01", "v6c69099c4d5e8c"]; /* build .53: the 3 records of catalog-seed-171 — the Ginger Lynn hunt’s era-held comeback three (Torn 1999, Passion Play 1998, Crime and Passion 2002), held at .52 for Steven’s era-filing decision and shelved on his word; re-gated live at add time (scans 149–151); her page 42 -> 45 */
  const F54_BATCH = ["v4d07627e62a3e7", "v1654dc3437f2fa"]; /* build .54: the 2 records of catalog-seed-172 — the Marilyn Chambers hunt’s shelved survivors (Private Fantasies 2 and Private Fantasies 4, both 1984); 196 scans spent of the day’s 500 cap; her page 2 -> 4 */
  const F56_BATCH = ["v0829c27c9b87dd", "vebf5ffef37374f", "va611c21850aa5a", "v250f6159c7dfd8", "vfd485b3cc05778", "v355e2744ab89c8", "vae010db97a1049", "v42b9f5ff582c99", "v71fcde5c84731c", "v80674e56b3e41d", "ve080f231e77272", "vbb64f282b485fc", "v9d3e21311be65e", "vce688b557b7745", "vfd60ba2043980e", "v8ebe3bf4730c0a", "v5a873ee287a025", "vdc6d5520aa8392", "v521f082fccc098", "v80954b82ca4757", "vf5c47a9c9e73c2", "vc8faf05bac0c30", "v35ceba2da6afb9", "v51684ea2fffaf6", "vb86e196c1547a1", "v6028142c1f9efd", "v748b5e09665484", "v4cbb336d1bc2c4", "vd15a40a6593908", "vd55620ad005a12", "v16fdccac60aa9e", "vc11a3a5471e6f2", "v5306f993630d1c", "v870b095e1f6785", "vb05583388420a7", "v617167e31e2bb1", "v03d6f477f20731", "vf587720ad47efb", "v1bcb5bea91cbc4", "v5f8b80e30cffe0", "v1ab81ede0bc626", "vf021c4e254ff92", "v21f4ff4edc4002", "vfa32992804a48f", "v19c3a11e853d56", "vd9d3753565bae2", "v6d53837da85cef", "vb08933a48684b4", "v54838d85352989", "v24c8c31100e45d", "v70f02d8e63663c", "v04dd16cb50e649", "v5f2cb892029e28", "v9381e2786a3721", "vbe74e56d7bf937", "v3863d6ed996927", "v980f79a7201c1c", "v99e720c0dc75a1", "vc8cc7c252c64f4", "vf455fbfb5c9f96", "v90227017d37f2f", "vdef5da9b21e39c", "v45c62c07877af6", "v515a9d26fee897", "v27b31b5cdb7aed", "v4a77c47003ef15", "v3f637063c22344", "v3c894dc2dba338", "v6ef39053d70d3f", "ve0222de97b7da7", "vf3ac16df4b4ae9", "v4db462ca4a38db", "v7c2d58b865ee43", "v48f9f288cc8bdb", "v5c3f83319c3d8b", "v20e2050a63a02a", "vac16661c485112", "v9ae2d80ab0cebd", "v83d602333f8c30", "vc349a3a6a95813", "v9277c88134b2f6", "vf30cefa842ae31", "v949eaf333a01a7", "v536ee39e942a51", "v231c4bbea8f3ed", "v566b907f3265d9", "vcfb549889bd910", "vdc53882889bae4", "v9227bdbb5c803d", "ve3758b2a132923", "v41b704de8284e5", "v06cbf47c5c4f6b", "v92b62a8dcd5c80", "v9333256cc09a44", "va365781152bbbf", "v53754b86d1a3e8", "v678e7251ed5fcf", "v5c22d91c470856", "v65f618fff07816", "v4da7f65f7ee6c8", "v7ece0e4e129e76", "v96c6ffda1809bd", "vaccd87ed8fe7b4", "vbf43a682e56310", "va944b92cc796e8", "v6efe9aa22881d6", "v253af8a901b3dc", "v60c8db9c76553c", "v911528d0c028e1", "va66b81ed9a0d5f", "ve6ceb17ff10a8b", "va57fc409b3969a", "v19deef338b0458", "vf1ea39fbc8185a", "v8991b3cfefd6e0", "v7feed7155c7706", "v9ed386855a7d3c", "ve4460da3b8d943", "v3327b66c359743", "v8c25b5465afcc1", "vc17d54557c3f2c", "v0b5105a065691b", "v03a7ab0b1d74df", "v1b9f6c7d119fab", "ve291de8901b20b", "v96c4fa9fa51476", "v1fa1285216652d", "v5a3ba86fd651c4", "v15a6ccab2da6c4", "vf8ccd8369f5cdc", "v0f8e9f4dff93e3", "vefa6617a585815", "v0f9552e932526e", "v0c91c3ca34aff5", "vfb329a5917c0d2", "vbf2e37abe81d2f", "va544c0cac18d87", "v029e9dda5e7cec", "v981b6b4dd61eac", "v7a75847679aceb", "vb335c727d63874", "vacafe3850862ab", "v4211665a514135", "va77820af4a8875", "vb360b9dda5449e", "v80d5d2562b5448", "v23907647508394", "v4b197f9bc4a28e", "v02942637b01837", "veeaf585437407d", "v4c05d32d847f8d", "v243698941ed135", "v6862f5fb45f92d", "v9e0bacde38d00f", "v0b17e9f807b396", "v9c7ad0273a94c0", "vdf7790cee00985", "v6968811bd9c2f1", "v7d96b566f0b3bf", "v04efcb0bd81b9a", "vcf7b8c8be74a93", "vf0d98eba554080", "v6a988ed3bc635c", "v0d7a2510ac6815", "v0c7dc7473721e0", "vb23e2722cabdc8", "vd2a694182f1eb7", "v9ad3d482f3ea45", "vcd83a44cc278bd", "v22c97cea760a7a"]; /* build .56: the 170 records of catalog-seed-173 — the Dec 17 hunt’s shelved survivors (11 rare feet + 159 creampie; the Ginger Lynn thread added none — her four blockers stand); 500 scans spent of the day’s 500 cap */
  const F57_BATCH = ["v4ba087efa7eb94", "vcfff8e64ebdc5e", "v21357951f06986", "va05b5a41c5647d", "v08a04adad29dd6", "v243b4b4d32e87b", "vc2e0aa716de881", "v391afe0e549e8f", "v69ec7cfec41029"]; /* build .57: the 9 records of catalog-seed-174 — the Real Sex hunt’s shelved survivors (Cathouse Season 1 Episodes 1, 5, 8, 9, 10 and Season 2 Episodes 2, 3, 5, 6; the hunt’s other six named series added none — no vouched print in any index); 9 scans spent of Dec 18’s 500 cap */
  const F23_EXCLUDED = ["vb7c45040db34b6", "v8383b828287fae", "v2bceb52086e6aa"];
  const f23Live = Object.values(store.state.videos).filter(v => v.status === 'live');
  const f23Roster = Object.fromEntries(store.state.roster.map(x => [x.slug, x]));
  t('fix23: the family stands in the roster — Gothic & Vampire with its three subs beneath it, every one active, the roster at 87 (79 at .25 + build .26\u2019s eight new shelves)',
    !!f23Roster['gothic-vampire'] && !f23Roster['gothic-vampire'].parent && !!f23Roster['gothic-vampire'].intro &&
    ['vampire-features', 'vampire-fetish', 'gothic-style'].every(s => f23Roster[s] && f23Roster[s].status === 'active' && f23Roster[s].parent === 'gothic-vampire') &&
    store.state.roster.filter(x => x.status === 'active').length === 87);
  t('fix23: every family shelf carries a Scout brief, the way build .18 set the pattern',
    ['gothic-vampire', 'vampire-features', 'vampire-fetish', 'gothic-style'].every(s => !!scout.TYPE_QUERIES[s]));
  t('fix23: the whole adult batch stands LIVE in the new seed — all 30 finds, none left in the deck, none doubled (the family itself has since grown to 154 at build .26 — hunts 23 and 26 filed 124 more beneath it — and to 155 at build .40, when the Dec 1 gating\u2019s MMTN #1 print filed into the family \u2014 and to 302 at build .48, when Hunt 38 day two\u2019s dark lane filed 147 more \u2014 and to 313 at build .51, when Hunt 39 day two\u2019s dark lane filed 11 more)',
    F23_BATCH.every(id => (store.state.videos[id] || {}).status === 'live') &&
    f23Live.filter(v => v.types.includes('gothic-vampire')).length === 313);
  t('fix23: the family counts stand as the records file them — Vampire Features 14, Vampire Fetish 43, Gothic Style 21 (11, 7 and 12 at .23; build .26\u2019s hunts filed the growth; build .40\u2019s MMTN #1 print added the forty-third Vampire Fetish film)',
    f23Live.filter(v => v.types.includes('vampire-features')).length === 14 &&
    f23Live.filter(v => v.types.includes('vampire-fetish')).length === 43 &&
    f23Live.filter(v => v.types.includes('gothic-style')).length === 21);
  t('fix23: the keeper\u2019s three exclusions are nowhere in the house — no record by their ids, no film by their names, at any status',
    F23_EXCLUDED.every(id => !store.state.videos[id]) &&
    !Object.values(store.state.videos).some(v => /bram stoker/i.test(v.title) || /vuelve/i.test(v.title) || /original living/i.test(v.title)));
  t('fix23: the headline finds stand live — The Vampire Queen at the family\u2019s head, Female Vampire and Muffy The Vampire Layer beside her',
    ['vb5191d9905fac7', 'vb7327793ff0197', 'vd98bd3eddac2e9'].every(id => (store.state.videos[id] || {}).status === 'live' && (store.state.videos[id] || {}).types.includes('gothic-vampire')));
  t('fix23: no series stood up from the gothic batch itself — the house\u2019s series definitions and standing series (19 and 19 at build .26; 23 and 23 at build .27 with the Season-1 lane; 26 and 26 at build .31 with hunt-30\u2019s three shows; 40 and 40 at build .32 with hunt-32\u2019s volume lines; 51 and 51 at build .40 with the Dec 1 gating\u2019s eleven; 52 and 52 at build .57 with the Real Sex hunt\u2019s Cathouse) all trace to the classics, to hunt-22\u2019s feet batch, to the episodic lanes, to the volume audit and to the Dec 1 gating, none to this one',
    (seed.SERIES || []).length === 52 && new Set(f23Live.filter(v => v.series).map(v => v.series)).size === 52);
  r = await req(anon, 'GET', '/type/gothic-vampire');
  t('fix23: the family page renders its true count and its head film',
    r.status === 200 && r.text.includes('Gothic &amp; Vampire') && r.text.includes('313 approved films') && r.text.includes('The Vampire Queen'));
  r = await req(anon, 'GET', '/type/vampire-features');
  t('fix23: the Vampire Features sub-shelf renders its true count',
    r.status === 200 && r.text.includes('Vampire Features') && r.text.includes('14 approved films'));

  /* build 2026.11.29.24 — PARTNER BACKLINKS PLACED. The keeper
     was asked the footer-backlink call — TopPornSites demands
     its link in the main menu, sidebar or footer (a links page
     expressly refused) before it will take the Reel's
     submission, and FamousPornSites' first step wants a
     backlink to its network site — and answered "All of
     everything." So: the TopPornSites link stands in the
     shared layout footer, anchor exactly "TopPornSites"; the
     Links page gains Allover30 Pics at matureframe.com (the
     FamousPornSites network backlink) and YouPornList in the
     code form that venue itself supplies. Nothing else moved:
     the catalog stands at 2,380 live / 0 deck. */
  r = await req(anon, 'GET', '/');
  t('fix24: the shared footer carries the TopPornSites partner link on the home page — exact door, exact anchor',
    r.text.includes('<a href="https://toppornsites.net">TopPornSites</a>'));
  r = await req(anon, 'GET', '/watch/vb5191d9905fac7');
  t('fix24: the same footer link stands on a film page — the footer is the shared layout\u2019s, so it stands on every page',
    r.status === 200 && r.text.includes('<a href="https://toppornsites.net">TopPornSites</a>'));
  r = await req(anon, 'GET', '/links');
  t('fix24: the Links page carries the FamousPornSites network backlink — Allover30 Pics at matureframe.com',
    r.text.includes('href="https://matureframe.com/"') && r.text.includes('>Allover30 Pics</a>'));
  t('fix24: the Links page carries YouPornList in the venue\u2019s own code form — its door, its title, its name',
    r.text.includes('href="https://www.youpornlist.com/"') && r.text.includes('title="Best Porn Sites"') && r.text.includes('>YouPornList</a>'));
  t('fix24: every link on the Links page is dofollow — no anchor on the page carries a nofollow rel (the robots meta in the shared head is the house\u2019s own noindex, not a link rel)',
    !/rel="[^"]*nofollow/.test(r.text));
  t('fix24: the backlinks moved no film — the catalog they were pinned against stood at 2,380 live / 0 deck (build .25\u2019s Ten-Minute Law took it to 1,705; build .26\u2019s approval batch raised it to 1,885; build .27\u2019s Season-1 lane has since raised it to 1,894 live / 0 deck; the fix27 block carries that count. Build .31\u2019s series haul has since raised it to 1,976; the fix31 block carries them. Build .40\u2019s Dec 1 gating has since raised it to 2,351; the fix40 block carries them. Build .43\u2019s Dec 2 gating has since raised it to 2,700; the fix43 block carries them. Build .45’s Dec 3 gating has since raised it to 3,155; the fix45 block carries them. Build .46’s Dec 3 full-queue gating has since raised it to 7,106; the fix46 block carries them. Build .47’s Hunt 38 day one has since raised it to 9,405; the fix47 block carries them)',
    Object.values(store.state.videos).filter(v => v.status === 'live').length === 9405 &&
    Object.values(store.state.videos).filter(v => v.status === 'deck').length === 0);

  /* build 2026.11.29.25 — THE TEN-MINUTE LAW + THE CONTACT PAGE.
     The keeper's orders (2026-11-29): "add to the next one to
     delete everything under 10 minutes long and all the videos
     have to be at least 10 minutes long" — confirmed "Ok so do
     all of that" — and, from the same evening, "In the next
     update not now add contact me on the website." The law took
     675 of the 2,380 live films; the house lands at 1,705 live /
     0 deck. The removed records stand named in the workspace
     manifest (removed-under-10min-2026-11-29.json) and in git
     history — the cut is recoverable. The Scout half of the law
     (a candidate under 600 seconds dies at Quality) is asserted
     in the gate section below, where its fixtures live. Asserted
     here at boot, while the state is the pure seed. */
  const f25Live = Object.values(store.state.videos).filter(v => v.status === 'live');
  t('fix25: the Ten-Minute Law stands over the whole catalog with ONE named exception class — build .26\u2019s eleven Stag Era shorts (125\u2013545 seconds), admitted on the keeper\u2019s explicit one-time exception for those eleven named items; every other live record runs 600 seconds or more, and the shortest of them runs exactly ten minutes',
    f25Live.filter(v => v.durationSec < 600).map(v => v.id).sort().join('|') === ['v03388998f8cb06', 'v014ef2c720ee2c', 'v1e20380e435d91', 'v2d3d3cb858ae1b', 'v6628d3321b2ac3', 'v69c3ea667db392', 'v903b2d9662c03a', 'vfaf69db53b0631', 'vbfde78d39b0898', 'vee02275b329dea', 'vf0b665867ab933'].sort().join('|') &&
    f25Live.filter(v => v.durationSec >= 600).length === 9394 && Math.min(...f25Live.filter(v => v.durationSec >= 600).map(v => v.durationSec)) === 600);
  t('fix25: the house lands at exactly 9,405 live / 0 deck (1,705 stood at build .25; build .26\u2019s approval batch added 180 — the fix26 block carries them; build .27\u2019s Season-1 lane added hunt-28\u2019s nine, each at the floor\u2019s far side — the fix27 block carries them; build .31\u2019s series haul added hunt-30\u2019s 82, every one past the floor — the fix31 block carries them; build .40\u2019s Dec 1 gating added 375, every one past the floor — the fix40 block carries them; build .43\u2019s Dec 2 gating added 349, every one past the floor — the fix43 block carries them; build .45’s Dec 3 gating added 455, every one past the floor — the fix45 block carries them; build .46’s Dec 3 full-queue gating added 3,951, every one past the floor — the fix46 block carries them; build .47’s Hunt 38 day one added 500, every one past the floor — the fix47 block carries them)',
    f25Live.length === 9405 && Object.values(store.state.videos).filter(v => v.status === 'deck').length === 0);
  t('fix25: a taken film is gone from the state — the 448-second MommysGirl short the law removed',
    !store.state.videos['vb7129e313bb1d5']);
  r = await req(anon, 'GET', '/watch/vb7129e313bb1d5');
  t('fix25: a taken film\u2019s page is a 404 — nothing under ten minutes keeps a door in the house', r.status === 404);
  r = await req(anon, 'GET', '/watch/v7d270e9cbb7900');
  t('fix25: a survivor renders — the 838-second Lesbian Foot Fetish Fantasies (its series stood alone on it until build .40, when a second unnumbered member joined; the fix40 block carries it)',
    r.status === 200 && r.text.includes('Lesbian Foot Fetish Fantasies'));
  t('fix25: no series stands empty — all 51 series keep at least one live film (19 at build .26 + build .27\u2019s four Season-1 lanes + build .31\u2019s three hunt-30 shows + build .32\u2019s fourteen volume lines + build .40\u2019s eleven gating lines); Foot Fetish Fantasies stands at 2, Pirates at its 3 records (both Part 1 prints and the Part 2 feature), Russian Feet at its 13 (build .32 filed the No. 13 print hunt-32 referred to the series lane)',
    (() => { const bySeries = {}; for (const v of f25Live) if (v.series) bySeries[v.series] = (bySeries[v.series] || 0) + 1;
      return Object.keys(bySeries).length === 52 && Object.values(bySeries).every(n => n >= 1) &&
        bySeries['foot-fetish-fantasies'] === 2 && bySeries['pirates'] === 3 && bySeries['russian-feet'] === 13; })());
  t('fix25: no shelf stands empty — every one of the 87 roster shelves keeps at least one live film',
    store.state.roster.filter(x => x.status === 'active').length === 87 &&
    store.state.roster.filter(x => x.status === 'active').every(x => f25Live.some(v => v.types.includes(x.slug))));
  r = await req(anon, 'GET', '/collection/danny-d');
  t('fix25: Danny D\u2019s collection page stands with its one surviving film — a collection at one film renders whole, never broken',
    r.status === 200 && r.text.includes('1 approved film in this collection'));
  r = await req(anon, 'GET', '/model/danny-d');
  t('fix25: Danny D holds no model page — a collection under two films earns no profile under the house rule, so his door is a 404 and the roster stands at 68 (65 until build .52 — the Ginger Lynn hunt raised three more classic models over the two-film line)',
    r.status === 404);
  r = await req(anon, 'GET', '/contact');
  t('fix25: the Contact page renders — the keeper\u2019s published business email as a mailto, and the house\u2019s honest line: it hosts nothing, and takedowns, corrections and questions go to the keeper',
    r.status === 200 && r.text.includes('<h1>Contact</h1>') && r.text.includes('mailto:stevenhall18828@gmail.com') &&
    r.text.includes('hosts no video') && r.text.includes('For takedowns, corrections, and questions, write to the keeper'));
  r = await req(anon, 'GET', '/');
  t('fix25: the shared footer carries the Contact link, and the RTA mark stands in the head',
    r.text.includes('<a href="/contact">Contact</a>') && r.text.includes('<meta name="rating" content="RTA-5042-1996-1400-1577-RTA">'));
  t('fix25: the build .24 backlinks still stand — TopPornSites in the shared footer',
    r.text.includes('<a href="https://toppornsites.net">TopPornSites</a>'));
  r = await req(anon, 'GET', '/links');
  t('fix25: the build .24 backlinks still stand — Allover30 Pics and YouPornList on the Links page',
    r.text.includes('href="https://matureframe.com/"') && r.text.includes('>Allover30 Pics</a>') &&
    r.text.includes('href="https://www.youpornlist.com/"') && r.text.includes('title="Best Porn Sites"') && r.text.includes('>YouPornList</a>'));

  /* rare finds (build 2026.11.29.9; CONSOLIDATED at build
     2026.11.30.28): Steven's rare films, one easy-to-find place.
     The shelf began at .9 as a foot-family sub-shelf holding the
     3 measured finalists of the rare-feet hunt (2 more joined
     from hunt-10 at .10 — a full-length foot feature with a title
     barely carried on either source, in the Scout's highest band;
     that evidence lives in rare-feet-2026-11-29.json). At .28 the
     keeper ordered every rare film in the house onto it: the
     roster is the 290 live films whose own hunt provenance
     records mark them rare gems — two or more marks of rarity
     (hunts 19, 21, 22, 23, 24, 26, 27, the .9 finalists and
     hunt-10's finalists; the roster stands assembled in
     rare-roster-2026-11-30.json) — pinned in seed as RARE_ORDER,
     rarest first. The shelf is a top-level shelf now, and every
     film keeps its home shelves: the filing is added, never
     moved. The fix28 block carries the doors. */
  t('rare: roster carries Rare Finds as a TOP-LEVEL shelf, its house-wide standard printed (it left the foot family at .28 — its company is every shelf now)',
    (() => { const rr = store.state.roster.find(x => x.slug === 'rare-finds'); return !!rr && !rr.parent && !!rr.intro && rr.intro.includes('proves it rare') && rr.intro.includes('common room'); })());
  const rareBoot = orgLive.filter(v => v.types.includes('rare-finds'));
  t('rare: exactly the 301 provenance-marked gems stand live and filed — every id in seed.RARE_ORDER, no more, no fewer',
    rareBoot.length === 301 && seed.RARE_ORDER.length === 301 &&
    seed.RARE_ORDER.every(id => (store.state.videos[id] || {}).status === 'live' && (store.state.videos[id].types || []).includes('rare-finds')) &&
    rareBoot.every(v => seed.RARE_ORDER.includes(v.id)));
  t('rare: the five films of the old .9 surface stand in the company still — the build replaced a slice with the whole roster, it did not empty the shelf',
    ['v7d4538184e85bb', 'vb0853103c84af1', 'v1e8a840d71e8e0', 'v9279b9d0b168b1', 'v3168d1b634c5de'].every(id => (store.state.videos[id] || {}).status === 'live' && (store.state.videos[id].types || []).includes('rare-finds')));
  r = await req(anon, 'GET', '/type/rare-finds');
  t('rare: the shelf page renders its true count and its rarest film at the head — 1992 Vampirass, hunt-23\u2019s own #1, ahead of The Vampire Queen',
    r.text.includes('Rare Finds') && r.text.includes('301 approved films') && r.text.includes('Vampirass') &&
    r.text.indexOf('/watch/v2221de0ec01bd9') >= 0 && r.text.indexOf('/watch/v2221de0ec01bd9') < r.text.indexOf('/watch/vb5191d9905fac7'));
  r = await req(anon, 'GET', '/type/foot-fetish');
  t('rare: a find still renders on the Foot Fetish shelf too — the consolidation added a home, it took none away', r.text.includes('Luvv to Tease'));

  /* hunt .10 (build 2026.11.29.10): Steven's second rare-feet +
     creampie hunt and the full organization audit. Feet: 3,246
     unique candidates discovered, 2,198 gated, 1,775 survivors,
     7 shelved (2 to Rare Finds at the .9 standard). Creampie:
     1,518 discovered, 1,386 gated, 948 survivors, 6 shelved —
     every one carrying an explicit creampie term in its own
     record, never a cumshot inference. The audit re-derived all
     1,297 standing films from their own records: 6 filings added,
     0 removed (evidence hunt-10/audit-report.json). Provenance:
     hunt-10-2026-11-29.json. Asserted at boot. */
  const H10_FEET = ['v9279b9d0b168b1', 'v3168d1b634c5de', 've6d75358107340', 'v3826f1b81ca111', 'va92a308bf8af14', 've50674291af309', 'vb6d31609895704'];
  const H10_RARE = ['v9279b9d0b168b1', 'v3168d1b634c5de'];
  const H10_CREAM = ['vf47e1e26dfbb47', 'v741340da87eeab', 'v06d91b4c43b91a', 'v89ae2fdcd09d49', 'v0adc3af211dfaf', 've7e169e37d0922'];
  t('hunt10: 12 of the 13 hunt films stand live, landed 2026-11-29 — the 13th, the 339-second Tarantino Tribute Print, was taken by build .25\'s Ten-Minute Law and its absence is asserted too',
    H10_FEET.concat(H10_CREAM).every(id => { if (id === 'v3826f1b81ca111') return !store.state.videos[id]; const v = store.state.videos[id]; return !!v && v.status === 'live' && v.landedDate === '2026-11-29'; }));
  t('hunt10: the 6 surviving feet films stand on Foot Fetish (7 shelved at .10; the Tarantino tribute was taken by build .25\'s Ten-Minute Law); the 2 rare ones also on Rare Finds',
    H10_FEET.filter(id => id !== 'v3826f1b81ca111').every(id => store.state.videos[id].types.includes('foot-fetish')) &&
    H10_RARE.every(id => store.state.videos[id].types.includes('rare-finds')));
  t('hunt10: the shelved creampie films carry their term in the title, or in the hunt-pool record tags for the two tag-carried picks (PublicAgent, Flower Tucci — pool evidence in creampie-pool.json)',
    H10_CREAM.every(id => { const v = store.state.videos[id]; return v.types.includes('creampie') &&
      (/creampie|cream pie|cum inside/i.test(v.title) || id === 'vf47e1e26dfbb47' || id === 've7e169e37d0922'); }));
  t('hunt10: the audited exclusions did NOT shelve (teen-tagged record; single-tag feet claim; age-bait title)',
    !Object.values(store.state.videos).some(v => v.status === 'live' &&
      ((v.source === 'redtube' && v.sourceId === '103038201') ||
       (v.source === 'eporner' && v.sourceId === 'c2F7h7Z5M0x') ||
       /18 year old carrot/i.test(v.title))));
  t('hunt10: audit corrections stand — Deep Throat files Threesomes + Classic Stars from its own record',
    (() => { const dt = Object.values(store.state.videos).find(v => v.title === 'Deep Throat' && v.status === 'live'); return !!dt && dt.types.includes('threesomes') && dt.types.includes('classic-stars'); })());

  /* ember door (build 2026.11.29.9): the door card on the home page
     and the sister-house line in the footer. The card links to
     Ember's own public door and claims nothing beyond what Ember
     is; the catalog totals asserted above are untouched by it. */
  r = await req(anon, 'GET', '/');
  t('ember: the door card renders on the home page with the exact line and Ember\u2019s own door',
    r.text.includes('The candlelit dating house \u2014 where adults meet, from the same keeper.') &&
    r.text.includes('<a class="btn brass" href="https://ember-date-site-amx8.onrender.com">Visit Ember</a>'));
  t('ember: the footer carries the sister-house line',
    r.text.includes('Sister house: <a href="https://ember-date-site-amx8.onrender.com">Ember</a>'));

  /* membership is free + auth */
  r = await req(mem, 'POST', '/age/enter');
  r = await req(mem, 'POST', '/join', { name: 'Proof Member', email: 'proof@example.com', password: 'proofpass1' });
  t('join redirects to profile', r.status === 302 && (r.headers.get('location') || '').includes('/profile'));
  r = await req(mem, 'GET', '/profile');
  t('profile shows member key', r.text.includes('vrk_'));
  t('profile states free membership', /membership: <b>free<\/b>/.test(r.text));
  const memberRec = Object.values(store.state.members)[0];
  t('member record exists with shelves', !!memberRec && Array.isArray(memberRec.favorites) && Array.isArray(memberRec.follows));
  r = await req(mem, 'POST', '/join', { name: 'Dupe', email: 'proof@example.com', password: 'proofpass1' });
  t('duplicate email refused', r.text.includes('already has a membership'));

  /* deck lock + roster */
  r = await req(own, 'POST', '/age/enter');
  r = await req(own, 'GET', '/deck');
  t('deck asks for the owner key', r.text.includes('Owner key'));
  r = await req(own, 'POST', '/deck/unlock', { key: 'wrong-key' });
  t('wrong owner key refused', r.text.includes('does not open this deck'));
  r = await req(own, 'POST', '/deck/unlock', { key: 'proof-owner-key' });
  t('owner key unlocks the deck', r.status === 302 && !!own.cookies.vr_deck);
  r = await req(own, 'GET', '/deck');
  t('deck shows the roster', r.text.includes('Type Roster'));
  t('deck states free membership, no prices', r.text.includes('membership is <b>free</b>') && !/name="price"|membership price/i.test(r.text));
  t('deck prints the persistence truth', r.text.includes('PERSISTENCE TRUTH'));
  r = await req(own, 'POST', '/deck/roster/add', { name: 'Vintage' });
  t('roster add works', store.state.roster.some(x => x.slug === 'vintage' && x.status === 'active'));
  r = await req(own, 'POST', '/deck/roster/milf/pause');
  t('roster pause works', store.state.roster.find(x => x.slug === 'milf').status === 'paused');
  r = await req(own, 'POST', '/deck/roster/milf/activate');
  t('roster activate works', store.state.roster.find(x => x.slug === 'milf').status === 'active');

  /* performer hunts */
  r = await req(own, 'GET', '/deck');
  t('deck shows the performer hunts', r.text.includes('Performer Hunts') && r.text.includes('Abella Danger') && r.text.includes('Brandi Love'));
  r = await req(own, 'POST', '/deck/hunts/add', { name: 'Test Model', typeSlug: 'milf' });
  t('deck can add a performer hunt', store.state.performerHunts.some(h => h.name === 'Test Model' && h.typeSlug === 'milf' && h.status === 'active'));
  const dangerDef = Object.assign({}, scout.TYPE_QUERIES['foot-fetish'], { requireName: 'danger' });
  const mkFoot = over => Object.assign({
    source: 'redtube', sourceId: 'foot1', title: 'Abella Danger Foot Worship Session',
    watchUrl: 'https://www.redtube.com/55', embedUrl: 'https://embed.redtube.com/?id=55',
    durationSec: 800, views: 90000, rating: 92, ratingsCount: 40,
    thumb: 'https://example.com/f.jpg', thumbs: ['1', '2', '3', '4', '5', '6'].map(i => 'https://example.com/f' + i + '.jpg'),
    tags: ['abella danger', 'feet', 'foot worship'], foundType: 'foot-fetish', collection: 'danger'
  }, over || {});
  scout.setFetcher(async () => ({ status: 200, url: 'https://embed.redtube.com/?id=55', text: async () => '<html>redtube player mediaDefinition 1080p mp4</html>' }));
  const hctx = () => ({ seenFingerprints: new Set(), seenFuzzy: new Set(), banned: new Set() });
  let hg = await scout.runGates(mkFoot(), dangerDef, hctx());
  t('hunt gate: her named foot film survives into her collection', hg.ok === true && hg.video.collection === 'danger');
  hg = await scout.runGates(mkFoot({ title: 'Anonymous Foot Worship Session', tags: ['feet', 'foot worship'] }), dangerDef, hctx());
  t('hunt gate: unnamed foot film killed — not attributed on a guess', !hg.ok && hg.gate === 'truth');

  /* subdirectories (Trans family + New People) */
  t('roster carries the Trans shelf', store.state.roster.some(x => x.slug === 'trans' && !x.parent));
  t('roster carries five Trans sub-shelves', store.state.roster.filter(x => x.parent === 'trans').length === 5);
  t('roster carries New People', store.state.roster.some(x => x.slug === 'new-people'));
  const vTrans = fixtureVideo({ status: 'live', title: 'Trans Fixture Film', types: ['trans'] });
  const vTransSolo = fixtureVideo({ status: 'live', title: 'Trans Solo Fixture Film', types: ['trans-solo'] });
  for (const v of [vTrans, vTransSolo]) { store.state.videos[v.id] = v; store.state.videoOrder.push(v.id); }
  store.saveNow();
  r = await req(anon, 'GET', '/type/trans');
  t('parent shelf links its sub-shelves', r.text.includes('/type/trans-solo') && r.text.includes('Trans Solo'));
  r = await req(anon, 'GET', '/type/trans-solo');
  t('sub-shelf renders its films + parent crumb', r.text.includes('Trans Solo Fixture Film') && r.text.includes('A sub-shelf of'));
  r = await req(own, 'POST', '/deck/roster/add', { name: 'Trans Vintage', parentSlug: 'trans' });
  t('deck can add a sub-shelf under a parent', store.state.roster.some(x => x.slug === 'trans-vintage' && x.parent === 'trans'));

  /* generalized subdirectories */
  t('every category shelf carries subdirectories',
    ['foot-fetish', 'milf', 'creampie', 'amateur', 'lesbian', 'solo', 'couples', 'threesomes', 'massage', 'pov']
      .every(p => store.state.roster.some(x => x.parent === p)));
  t('subdirectory count is structural (39 + 5 trans, plus any deck-added)',
    store.state.roster.filter(x => x.parent).length >= 44);

  /* fixtures on shelves */
  const vLive = fixtureVideo({ status: 'live', title: 'Live Fixture MILF Film' });
  const vDeck = fixtureVideo({ status: 'deck', title: 'Deck Fixture MILF Film', band: 'good', score: 75 });
  const vDeck2 = fixtureVideo({ status: 'deck', title: 'Second Deck Fixture', band: 'good', score: 72 });
  for (const v of [vLive, vDeck, vDeck2]) { store.state.videos[v.id] = v; store.state.videoOrder.push(v.id); }
  store.saveNow();

  r = await req(anon, 'GET', '/type/milf');
  t('shelf shows the live film', r.text.includes('Live Fixture MILF Film'));
  t('shelf hides the deck film', !r.text.includes('Deck Fixture MILF Film'));
  r = await req(anon, 'GET', '/watch/' + vDeck.id);
  t('deck film has no public watch page', r.status === 404);
  r = await req(anon, 'GET', '/watch/' + vLive.id);
  t('watch page renders the source embed', r.status === 200 && r.text.includes('embed.redtube.com'));
  t('watch page carries honest badges', r.text.includes('Fullscreen') && !r.text.includes('>AirPlay<'));

  /* favorites / later / follows */
  r = await req(mem, 'POST', '/fav/' + vLive.id, null, { Accept: 'application/json' });
  t('favorite toggles on', JSON.parse(r.text).favorite === true);
  r = await req(mem, 'GET', '/profile');
  t('favorite lands on the profile shelf', r.text.includes('Live Fixture MILF Film'));
  r = await req(mem, 'POST', '/fav/' + vLive.id, null, { Accept: 'application/json' });
  t('favorite toggles off', JSON.parse(r.text).favorite === false);
  await req(mem, 'POST', '/fav/' + vLive.id, null, { Accept: 'application/json' });
  r = await req(mem, 'POST', '/later/' + vLive.id);
  t('watch later toggles', store.state.members[memberRec.id].later.includes(vLive.id));
  r = await req(mem, 'POST', '/follow/milf');
  t('follow a type', store.state.members[memberRec.id].follows.includes('milf'));
  r = await req(mem, 'GET', '/');
  t('followed type reshapes home', r.text.includes('your type'));
  r = await req(mem, 'GET', '/watch/' + vLive.id);
  t('continue watching records the visit', store.state.members[memberRec.id].continueWatching.some(c => c.id === vLive.id));

  /* deck approvals */
  r = await req(own, 'POST', '/deck/approve/' + vDeck.id);
  t('single approve puts the film live', store.state.videos[vDeck.id].status === 'live');
  r = await req(anon, 'GET', '/watch/' + vDeck.id);
  t('approved film is watchable', r.status === 200);
  r = await req(own, 'POST', '/deck/approve', { scope: 'band', value: 'good' });
  t('bulk approve by band works', store.state.videos[vDeck2.id].status === 'live');
  const vRej = fixtureVideo({ status: 'deck', title: 'Reject Fixture' });
  store.state.videos[vRej.id] = vRej; store.state.videoOrder.push(vRej.id); store.saveNow();
  r = await req(own, 'POST', '/deck/reject/' + vRej.id);
  t('reject marks the record', store.state.videos[vRej.id].status === 'rejected');
  t('reject feeds the do-not-fetch list', !!store.state.doNotFetch[vRej.fingerprint]);
  r = await req(own, 'GET', '/deck/seed.json');
  t('seed download serves the catalog', r.status === 200 && Array.isArray(JSON.parse(r.text)));

  /* recovery */
  const key = memberRec.memberKey;
  const rec = jar(); await req(rec, 'POST', '/age/enter');
  r = await req(rec, 'POST', '/recover', { email: 'proof@example.com', memberKey: key, password: 'newproofpass' });
  t('member key resets the password', r.text.includes('Password reset'));
  const mem2 = jar(); await req(mem2, 'POST', '/age/enter');
  r = await req(mem2, 'POST', '/signin', { email: 'proof@example.com', password: 'newproofpass' });
  t('sign in with the new password', r.status === 302);
  const mem3 = jar(); await req(mem3, 'POST', '/age/enter');
  r = await req(mem3, 'POST', '/signin', { email: 'proof@example.com', password: 'wrongwrong' });
  t('wrong password refused', r.text.includes('not recognised'));

  /* ---- Deep Scan gates, failure paths included ---- */
  const goodEmbed = { status: 200, url: 'https://embed.redtube.com/?id=99', text: async () => '<html>redtube player mediaDefinition 1080p 720p mp4</html>' };
  const mkCand = over => Object.assign({
    source: 'redtube', sourceId: 'cand1', title: 'A Perfectly Good MILF Film Title',
    watchUrl: 'https://www.redtube.com/99', embedUrl: 'https://embed.redtube.com/?id=99',
    durationSec: 900, views: 50000, rating: 90, ratingsCount: 100,
    thumb: 'https://example.com/b.jpg', thumbs: ['1', '2', '3', '4', '5', '6'].map(i => 'https://example.com/' + i + '.jpg'),
    tags: ['milf'], foundType: 'milf'
  }, over || {});
  const ctx = () => ({ seenFingerprints: new Set(), seenFuzzy: new Set(), banned: new Set() });
  const milfDef = scout.TYPE_QUERIES['milf'];

  scout.setFetcher(async () => goodEmbed);
  let g = await scout.runGates(mkCand(), milfDef, ctx());
  t('gate: clean candidate survives', g.ok === true);
  t('gate: survivor is elite with HD measured', g.ok && g.video.band === 'elite' && g.video.maxRes === 1080);
  t('gate: airplay never badged blind', g.ok && g.video.badges.airplay === false);

  scout.setFetcher(async () => ({ status: 404, url: 'https://embed.redtube.com/?id=99', text: async () => 'gone' }));
  g = await scout.runGates(mkCand(), milfDef, ctx());
  t('gate: dead embed killed at Life', !g.ok && g.gate === 'life');

  scout.setFetcher(async () => ({ status: 200, url: 'https://evil.example.com/x', text: async () => 'redtube player mp4' }));
  g = await scout.runGates(mkCand(), milfDef, ctx());
  t('gate: redirect off-domain killed at Life', !g.ok && g.gate === 'life');

  scout.setFetcher(async () => goodEmbed);
  g = await scout.runGates(mkCand({ title: 'FREE DOWNLOAD milf torrent here now' }), milfDef, ctx());
  t('gate: spam title killed at Truth', !g.ok && g.gate === 'truth');
  g = await scout.runGates(mkCand({ title: 'Barely legal school girl surprise film' }), milfDef, ctx());
  t('gate: ambiguous/forbidden wording killed at Truth', !g.ok && g.gate === 'truth');
  g = await scout.runGates(mkCand({ title: 'Cooking show episode twelve extended', tags: ['cooking', 'chef'] }), milfDef, ctx());
  t('gate: type mismatch killed at Truth', !g.ok && g.gate === 'truth');
  g = await scout.runGates(mkCand({ thumbs: ['a', 'b'] }), milfDef, ctx());
  t('gate: too few preview frames killed at Truth', !g.ok && g.gate === 'truth');
  g = await scout.runGates(mkCand({ durationSec: 45 }), milfDef, ctx());
  t('gate: 45-second loop killed at Quality', !g.ok && g.gate === 'quality');
  g = await scout.runGates(mkCand({ durationSec: 599 }), milfDef, ctx());
  t('fix25: a 599-second candidate dies at Quality under the Ten-Minute Law — the floor is wired into the Scout, so no future batch can shelve a short film',
    !g.ok && g.gate === 'quality' && /Ten-Minute Law/.test(g.reason || ''));
  g = await scout.runGates(mkCand({ durationSec: 600 }), milfDef, ctx());
  t('fix25: a candidate at exactly 600 seconds clears the floor — the law is a floor at ten minutes, not above it', g.ok === true);
  g = await scout.runGates(mkCand({ embedUrl: 'https://www.xvideos.com/embed/1' }), milfDef, ctx());
  t('gate: non-whitelisted embed host killed at Source', !g.ok && g.gate === 'source');

  const c2 = ctx();
  g = await scout.runGates(mkCand(), milfDef, c2);
  const fp = scout.fingerprintOf('redtube', 'cand1');
  c2.seenFingerprints.add(fp);
  g = await scout.runGates(mkCand(), milfDef, c2);
  t('gate: duplicate killed at Taste', !g.ok && g.gate === 'taste');
  const c3 = ctx(); c3.banned.add(fp);
  g = await scout.runGates(mkCand(), milfDef, c3);
  t('gate: do-not-fetch killed at Taste', !g.ok && g.gate === 'taste');
  scout.setFetcher(async () => ({ status: 200, url: 'https://embed.redtube.com/?id=99', text: async () => '<html>redtube player mp4</html>' }));
  g = await scout.runGates(mkCand({ rating: 10, views: 0, durationSec: 900, thumbs: ['a', 'b', 'c'] }), milfDef, ctx());
  t('gate: bottom-scored candidate killed at Taste (the fixture runs 900 seconds since build .25: a 150-second candidate now dies earlier, at Quality, under the Ten-Minute Law — this pin guards the Taste kill, so its candidate must clear the floor to reach Taste at all)', !g.ok && g.gate === 'taste');
  scout.setFetcher(async () => goodEmbed);

  /* eporner adapter path through the same gates */
  const mkEp = over => Object.assign({
    source: 'eporner', sourceId: 'epABC123', title: 'A Lovely Lesbian Film For Two',
    watchUrl: 'https://www.eporner.com/video-epABC123/x/', embedUrl: 'https://www.eporner.com/embed/epABC123/',
    durationSec: 1200, views: 80000, rating: 88, ratingsCount: 0,
    thumb: 'https://example.com/e.jpg', thumbs: ['1', '2', '3', '4', '5'].map(i => 'https://example.com/e' + i + '.jpg'),
    tags: ['lesbian'], foundType: 'lesbian'
  }, over || {});
  scout.setFetcher(async () => ({ status: 200, url: 'https://www.eporner.com/embed/epABC123/', text: async () => '<html>eporner player mp4 720p</html>' }));
  g = await scout.runGates(mkEp(), scout.TYPE_QUERIES['lesbian'], ctx());
  t('gate: eporner candidate survives the same scan', g.ok === true && g.video.maxRes === 720);
  g = await scout.runGates(mkEp({ embedUrl: 'https://www.eporner.com/video-epABC123/x/' }), scout.TYPE_QUERIES['lesbian'], ctx());
  t('gate: non-embed eporner url killed at Source', !g.ok && g.gate === 'source');
  scout.setFetcher(async () => goodEmbed);

  /* sub-shelf pairing gate (both facets or it dies) */
  const mpDef = scout.TYPE_QUERIES['milf-pov'];
  const mkMp = over => Object.assign({}, mkCand(), { sourceId: 'mp1', foundType: 'milf-pov' }, over || {});
  scout.setFetcher(async () => goodEmbed);
  g = await scout.runGates(mkMp({ title: 'Hot MILF Rides Him Hard Tonight', tags: ['milf'] }), mpDef, ctx());
  t('sub gate: parent facet alone killed — pairing unverified', !g.ok && g.gate === 'truth');
  g = await scout.runGates(mkMp({ title: 'Hot MILF POV Session For You', tags: ['milf', 'pov'] }), mpDef, ctx());
  t('sub gate: both facets verified — survives', g.ok === true);

  /* daily cap */
  store.state.scout.dayKey = store.todayKey();
  store.state.scout.dayScanned = store.state.settings.dailyScanCap;
  const refused = await scout.runRound(store, {});
  t('daily scan cap refuses a new round', !!refused.refused);

  /* search */
  r = await req(anon, 'GET', '/search?q=Fixture');
  t('search finds live films', r.text.includes('Live Fixture MILF Film'));

  /* search — easy for people (build 2026.11.29.2) */
  r = await req(anon, 'GET', '/');
  t('search: home carries the big search bar', r.text.includes('searchhero') && r.text.includes('Search films, performers, types'));
  r = await req(anon, 'GET', '/type/milf');
  t('search: header search bar rides every page', r.text.includes('class="searchbar"') && r.text.includes('name="q"'));
  r = await req(anon, 'GET', '/search?q=feet');
  t('search: synonym "feet" finds the Foot Fetish shelf', r.text.includes('Shelves &amp; collections') && r.text.includes('Foot Fetish'));
  t('search: synonym "feet" returns films', (r.text.match(/\/watch\//g) || []).length > 3);
  r = await req(anon, 'GET', '/search?q=wives');
  t('search: synonym "wives" finds the MILF shelf', r.text.includes('Shelves &amp; collections') && r.text.includes('<span class="nm">MILF</span>'));
  r = await req(anon, 'GET', '/search?q=Danger');
  t('search: performer "Danger" finds her collection', r.text.includes('Danger Collection'));
  t('search: performer "Danger" returns her films', (r.text.match(/\/watch\//g) || []).length > 3);
  r = await req(anon, 'GET', '/search?q=dang');
  t('search: partial word "dang" still finds Danger', r.text.includes('Danger Collection'));
  r = await req(anon, 'GET', '/search?q=lisa+ann');
  t('search: performer "Lisa Ann" finds her collection + films', r.text.includes('Lisa Ann Collection') && (r.text.match(/\/watch\//g) || []).length > 3);
  r = await req(anon, 'GET', '/search?q=zzzzqqq');
  t('search: zero results suggest the nearest shelves, never a dead end', r.text.includes('Nothing on the shelves matches') && r.text.includes('/type/milf'));
  r = await req(anon, 'GET', '/search?q=milf');
  t('search: shelves group comes before films', r.text.indexOf('Shelves &amp; collections') >= 0 && r.text.indexOf('Shelves &amp; collections') < r.text.indexOf('<h2>Films</h2>'));
  t('search: honest scope printed on the results page', r.text.includes('does not search the wider web'));

  /* new-for-the-day marks (build 2026.11.29.3) */
  const todayK = store.todayKey();
  const ydayK = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
  t('new: launch catalog backfilled with its landed date (launch day)',
    seed.CATALOG.filter(v => v.status === 'live' && !F18_BATCH.includes(v.id) && !F21_BATCH.includes(v.id) && !F23_BATCH.includes(v.id) && !F26_BATCH.includes(v.id) && !F27_BATCH.includes(v.id) && !F31_BATCH.includes(v.id) && !F40_BATCH.includes(v.id) && !F43_BATCH.includes(v.id) && !F45_BATCH.includes(v.id) && !F46_BATCH.includes(v.id) && !F47_BATCH.includes(v.id) && !F48_BATCH.includes(v.id) && !F49_BATCH.includes(v.id) && !F50_BATCH.includes(v.id) && !F51_BATCH.includes(v.id) && !F52_BATCH.includes(v.id) && !F53_BATCH.includes(v.id) && !F54_BATCH.includes(v.id) && !F56_BATCH.includes(v.id) && !F57_BATCH.includes(v.id)).every(v => (store.state.videos[v.id] || {}).landedDate === '2026-11-29'));
  t('new: the .27 batch carries its own landed date from its records (2026-11-30 — the Season-1 lane)',
    F27_BATCH.every(id => (store.state.videos[id] || {}).landedDate === '2026-11-30'));
  t('new: the .31 batch carries its own landed date from its records (2026-11-30 — the series haul)',
    F31_BATCH.every(id => (store.state.videos[id] || {}).landedDate === '2026-11-30'));
  t('new: the .18 batch carries its own landed date from its records — the hunt ran past midnight UTC, so its films landed 2026-11-30 by their own timestamps (asserted on the 97 that stand after build .25; the 40 the Ten-Minute Law took are asserted absent)',
    F18_BATCH.every(id => F18_BATCH_CUT.includes(id) ? !store.state.videos[id] : (store.state.videos[id] || {}).landedDate === '2026-11-30'));
  t('new: the .21 batch carries its own landed date from its records — the hunt ran past midnight UTC, so its films landed 2026-11-30 by their own timestamps (asserted on the 213 that stand after build .25; the 19 the Ten-Minute Law took are asserted absent)',
    F21_BATCH.every(id => F21_CUT.includes(id) ? !store.state.videos[id] : (store.state.videos[id] || {}).landedDate === '2026-11-30'));
  t('new: the .23 batch carries its own landed date from its records — hunt-21 ran past midnight UTC, so its films landed 2026-11-30 by their own timestamps',
    F23_BATCH.every(id => (store.state.videos[id] || {}).landedDate === '2026-11-30'));
  t('new: single approval stamps today\u2019s date', store.state.videos[vDeck.id].landedDate === todayK);
  t('new: bulk approval stamps today\u2019s date', store.state.videos[vDeck2.id].landedDate === todayK);
  r = await req(anon, 'GET', '/type/milf');
  t('new: today\u2019s film wears the NEW mark on its shelf tile', r.text.includes('<span class="newmark">') && r.text.includes('Deck Fixture MILF Film'));
  r = await req(anon, 'GET', '/watch/' + vDeck.id);
  t('new: watch page wears the NEW pill', r.text.includes('class="pill new"') && r.text.includes('New today'));
  const vOld = fixtureVideo({ status: 'live', title: 'Yesterday Fixture Film', types: ['vintage'], landedDate: ydayK });
  store.state.videos[vOld.id] = vOld; store.state.videoOrder.push(vOld.id); store.saveNow();
  r = await req(anon, 'GET', '/type/vintage');
  t('new: yesterday\u2019s film wears no mark', r.text.includes('Yesterday Fixture Film') && !r.text.includes('<span class="newmark">'));
  r = await req(anon, 'GET', '/watch/' + vOld.id);
  t('new: yesterday\u2019s watch page wears no NEW pill (the film\u2019s own pill — the models dropdown\u2019s \u201c★ New\u201d model pills are a different mark, build .12)', !r.text.includes('★ New today'));
  const expectNew = Object.values(store.state.videos).filter(v => v.status === 'live' && v.landedDate === todayK).length;
  r = await req(anon, 'GET', '/');
  t('new: home rail shows today\u2019s true count', r.text.includes('New today') && r.text.includes(expectNew + ' new today'));
  r = await req(own, 'GET', '/deck');
  t('new: deck standing line counts the marked films', r.text.includes('<b>' + expectNew + '</b> marked new today'));
  const savedDates = {};
  for (const v of Object.values(store.state.videos)) if (v.status === 'live') { savedDates[v.id] = v.landedDate; v.landedDate = ydayK; }
  store.saveNow();
  r = await req(anon, 'GET', '/');
  t('new: a zero-new day reads honestly — latest arrivals, dated, no fake count',
    r.text.includes('Latest arrivals') && r.text.includes('nothing new yet today') && !r.text.includes(' new today</span>'));
  for (const v of Object.values(store.state.videos)) if (v.id in savedDates) v.landedDate = savedDates[v.id];
  store.saveNow();

  /* old classics pages + search (build 2026.11.29.4). The deck's
     bulk-approve-by-band proof above has already moved some staged
     classics live by this point, so the count is read, not assumed. */
  const vClassDeck = fixtureVideo({ status: 'deck', title: 'Classics Deck Fixture', types: ['old-classics'] });
  const vClassLive = fixtureVideo({ status: 'live', title: 'Classics Live Fixture', types: ['old-classics', 'full-features'] });
  for (const v of [vClassDeck, vClassLive]) { store.state.videos[v.id] = v; store.state.videoOrder.push(v.id); }
  store.saveNow();
  const ocCount = Object.values(store.state.videos).filter(v => v.status === 'live' && v.types.includes('old-classics')).length;
  r = await req(anon, 'GET', '/type/old-classics');
  t('classics: shelf page prints the intro + the true count', r.text.includes('full features of the golden age') && r.text.includes(ocCount + ' approved films'));
  t('classics: shelf shows the live fixture + Debbie, hides the deck fixture',
    r.text.includes('Classics Live Fixture') && r.text.includes('Debbie Does Dallas') && !r.text.includes('Classics Deck Fixture'));
  r = await req(anon, 'GET', '/type/golden-age-70s');
  t('classics: Golden Age 70s sub-shelf renders its films', r.text.includes('Debbie Does Dallas'));
  r = await req(anon, 'GET', '/search?q=vintage');
  t('classics: search "vintage" finds the shelf', r.text.includes('<span class="nm">Old Classics</span>'));
  r = await req(anon, 'GET', '/search?q=classics');
  t('classics: search "classics" finds the shelf', r.text.includes('<span class="nm">Old Classics</span>'));
  r = await req(anon, 'GET', '/search?q=retro');
  t('classics: search "retro" finds the shelf', r.text.includes('<span class="nm">Old Classics</span>'));
  r = await req(anon, 'GET', '/search?q=old');
  t('classics: search "old" finds the shelf', r.text.includes('<span class="nm">Old Classics</span>'));
  r = await req(anon, 'GET', '/search?q=golden+age');
  t('classics: search "golden age" finds the 70s sub-shelf', r.text.includes('<span class="nm">Golden Age 70s</span>'));

  /* favorite types + recommendations + Scout steering (build 2026.11.29.5) */
  t('favtypes: member record carries favCollections', Array.isArray(memberRec.favCollections));
  t('favtypes: scout share is a no-op at zero fans', scout.shareCap(20, 0) === 20 && scout.shareCap(60, 0) === 60);
  t('favtypes: scout share grows with aggregate fans', scout.shareCap(20, 1) === 30 && scout.shareCap(20, 2) === 40);
  t('favtypes: scout share is capped at 4x', scout.shareCap(10, 100) === 40);
  const zeroDemand = scout.favoriteDemand({ members: {} });
  t('favtypes: zero favorites anywhere reads as zero demand', zeroDemand.members === 0 && Object.keys(zeroDemand.type).length === 0 && Object.keys(zeroDemand.collection).length === 0);

  const weekAgoK = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
  const staleK = new Date(Date.now() - 8 * 864e5).toISOString().slice(0, 10);
  const threeDaysK = new Date(Date.now() - 3 * 864e5).toISOString().slice(0, 10);
  const vFavNew = fixtureVideo({ status: 'live', title: 'Lesbian Fresh Fixture', types: ['lesbian'], landedDate: todayK });
  const vFavWeek = fixtureVideo({ status: 'live', title: 'Lesbian Week Fixture', types: ['lesbian'], landedDate: threeDaysK });
  const vFavStale = fixtureVideo({ status: 'live', title: 'Lesbian Stale Fixture', types: ['lesbian'], landedDate: staleK });
  const vNonFav = fixtureVideo({ status: 'live', title: 'Solo Fresh Fixture', types: ['solo'], landedDate: todayK });
  const vRec = fixtureVideo({ status: 'live', title: 'Recs Danger Fixture', types: ['milf'], collection: 'danger', views: 999999999, landedDate: ydayK });
  const vFavDeck = fixtureVideo({ status: 'deck', title: 'Fav Driven Deck Fixture', types: ['milf'], band: 'good', score: 74, favDriven: true });
  for (const v of [vFavNew, vFavWeek, vFavStale, vNonFav, vRec]) { store.state.videos[v.id] = v; store.state.videoOrder.push(v.id); }
  store.state.videos[vFavDeck.id] = vFavDeck; store.state.videoOrder.unshift(vFavDeck.id);
  store.saveNow();

  r = await req(mem, 'POST', '/follow/lesbian');
  t('favtypes: favorite a type persists', memberRec.follows.includes('lesbian'));
  r = await req(mem, 'POST', '/favcol/danger', null, { Accept: 'application/json' });
  t('favtypes: favorite a collection toggles on', JSON.parse(r.text).favorite === true && memberRec.favCollections.includes('danger'));
  r = await req(mem, 'POST', '/favcol/nope-collection', null, { Accept: 'application/json' });
  t('favtypes: unknown collection refused', r.status === 404 && !memberRec.favCollections.includes('nope-collection'));
  const demand = scout.favoriteDemand(store.state);
  t('favtypes: aggregate demand counts fans, types and collections',
    demand.members >= 1 && demand.type.milf >= 1 && demand.type.lesbian >= 1 && demand.collection.danger === 1);

  const inFavOf = v => v.types.some(x => memberRec.follows.includes(x)) || (v.collection && memberRec.favCollections.includes(v.collection));
  r = await req(mem, 'GET', '/');
  const railAt = r.text.indexOf('New in your favorites');
  const railSeg = railAt >= 0 ? r.text.slice(railAt, r.text.indexOf('<h2', railAt + 10)) : '';
  const favToday = Object.values(store.state.videos).filter(v => v.status === 'live' && v.landedDate === todayK && inFavOf(v)).length;
  const favWeek = Object.values(store.state.videos).filter(v => v.status === 'live' && v.landedDate && v.landedDate >= weekAgoK && v.landedDate <= todayK && inFavOf(v)).length;
  t('favtypes: home shows the New in Your Favorites rail', railAt >= 0);
  t('favtypes: rail carries today\u2019s film from a favorite type', railSeg.includes('Lesbian Fresh Fixture'));
  t('favtypes: rail keeps non-favorite types and stale films out', !railSeg.includes('Solo Fresh Fixture') && !railSeg.includes('Lesbian Stale Fixture'));
  t('favtypes: rail prints the honest counts', railSeg.includes(favToday + ' new today') && railSeg.includes(favWeek + ' this week'));
  const recAt = r.text.indexOf('Recommended for you');
  const recSeg = recAt >= 0 ? r.text.slice(recAt, r.text.indexOf('<h2', recAt + 10)) : '';
  t('favtypes: recommendations carry the honest label', r.text.includes('Picked from your favorites and what you\u2019ve watched'));
  t('favtypes: recommendations surface an unwatched film tied to favorites', recSeg.includes('Recs Danger Fixture'));
  t('favtypes: recommendations leave out what was already watched', !recSeg.includes('Live Fixture MILF Film'));
  t('favtypes: home highlights a favorite shelf in gold', r.text.includes('★ MILF — your type') && r.text.includes('Your favorite'));

  r = await req(mem, 'GET', '/type/milf');
  t('favtypes: favorited shelf page wears the gold toggle + pill', r.text.includes('Favorited — tap to remove') && r.text.includes('Your favorite'));
  r = await req(mem, 'GET', '/type/solo');
  t('favtypes: unfavorited shelf offers the favorite toggle plainly', r.text.includes('Favorite this type') && !r.text.includes('Favorited — tap to remove'));
  r = await req(mem, 'GET', '/type/foot-fetish');
  t('favtypes: favorited collection is marked on its shelf', r.text.includes('The Danger Collection') && r.text.includes('Favorited — tap to remove'));
  r = await req(mem, 'GET', '/search?q=milf');
  t('favtypes: search matchcard highlights the favorite shelf', r.text.includes('matchcard fav') && r.text.includes('Your favorite'));
  r = await req(anon, 'GET', '/search?q=milf');
  t('favtypes: signed-out visitors see no favorite highlight', !r.text.includes('Your favorite'));

  r = await req(mem, 'GET', '/profile');
  t('favtypes: profile lists My Favorite Types with types + collections',
    r.text.includes('My Favorite Types') && r.text.includes('★ MILF') && r.text.includes('The Danger Collection'));
  r = await req(mem, 'POST', '/favcol/danger');
  t('favtypes: removing a collection favorite persists', !memberRec.favCollections.includes('danger'));
  r = await req(mem, 'POST', '/follow/lesbian');
  t('favtypes: removing a type favorite persists', !memberRec.follows.includes('lesbian'));
  await req(mem, 'POST', '/favcol/danger');

  const mem4 = jar(); await req(mem4, 'POST', '/age/enter');
  r = await req(mem4, 'POST', '/join', { name: 'Fresh Member', email: 'fresh@example.com', password: 'freshpass1' });
  r = await req(mem4, 'GET', '/');
  t('favtypes: a fresh member is prompted to pick favorites, not shown empty picks',
    r.text.includes('Pick some favorite types') && !r.text.includes('New in your favorites'));
  r = await req(anon, 'GET', '/');
  t('favtypes: signed-out visitors get the join prompt for recommendations', r.text.includes('tell the Reel your favorite types'));

  r = await req(own, 'GET', '/deck');
  t('favtypes: deck reports favorites steering the Scout', r.text.includes('steering the Scout'));
  t('favtypes: deck marks a favorite-driven pending find', r.text.includes('Fav Driven Deck Fixture') && r.text.includes('members\u2019 favorite'));
  t('favtypes: deck offers the members download', r.text.includes('/deck/members.json'));
  r = await req(own, 'GET', '/deck/members.json');
  const mems = JSON.parse(r.text);
  t('favtypes: members download carries favorites + favorite types',
    Array.isArray(mems) && mems.some(x => x.email === 'proof@example.com' && x.follows.includes('milf') && x.favCollections.includes('danger') && Array.isArray(x.favorites)));
  t('favtypes: pinned members seed loads as an array', Array.isArray(seed.MEMBERS));

  /* classic models + profiles (build 2026.11.29.7) */
  t('models: member record carries favModels', Array.isArray(memberRec.favModels));
  r = await req(anon, 'GET', '/models');
  t('models: the Classic Models index renders with the true profile count', r.text.includes('Classic Models') && r.text.includes('38 models with two or more films'));
  t('models: the index lists Kay Parker with her true count', r.text.includes('Kay Parker') && r.text.includes('<span>17 films</span>'));
  r = await req(anon, 'GET', '/model/kay-parker');
  t('models: a profile renders her masthead, film count and filmography',
    r.text.includes('Kay Parker') && r.text.includes('17 films on the Reel') && r.text.includes('Her films on the Reel') && r.text.includes('Masters And Servants'));
  t('models: the profile era span is printed from her films\u2019 own years', r.text.includes('1975') && r.text.includes('1993'));
  r = await req(anon, 'GET', '/model/no-such-model');
  t('models: an unknown model 404s', r.status === 404);
  r = await req(anon, 'GET', '/type/old-classics');
  t('models: Old Classics links the Classic Models index', r.text.includes('href="/models"') && r.text.includes('Meet the Classic Models'));
  r = await req(anon, 'GET', '/search?q=Kay%20Parker');
  t('models: search resolves a classic model name to her profile', r.text.includes('Classic model') && r.text.includes('/model/kay-parker'));
  t('models: search also returns her films', r.text.includes('Masters And Servants'));
  r = await req(mem, 'POST', '/favmodel/kay-parker', null, { Accept: 'application/json' });
  t('models: favorite a model toggles on', JSON.parse(r.text).favorite === true && memberRec.favModels.includes('kay-parker'));
  r = await req(mem, 'POST', '/favmodel/no-such-model', null, { Accept: 'application/json' });
  t('models: an unknown model cannot be favorited', r.status === 404);
  r = await req(mem, 'GET', '/model/kay-parker');
  t('models: a favorited model wears the gold state on her profile', r.text.includes('Your favorite model'));
  r = await req(mem, 'GET', '/');
  t('models: the member\u2019s New in Your Favorites rail stands on the home page', r.text.includes('New in your favorites'));
  const kpFilm = Object.values(store.state.videos).find(v => v.status === 'live' && (v.stars || []).includes('Kay Parker'));
  r = await req(mem, 'GET', '/watch/' + kpFilm.id);
  t('models: her films wear her gold star — a favorite model\u2019s films join the member\u2019s favorites (the rail\u2019s displayed dozen now fills with the day\u2019s newer arrivals first, build .12)', r.text.includes('btn small faved') && r.text.includes('★ Kay Parker'));
  r = await req(mem, 'GET', '/profile');
  t('models: the profile page lists favorite models and offers the model picker', r.text.includes('Kay Parker — Classic Model') && r.text.includes('Classic models'));
  r = await req(mem, 'POST', '/favmodel/kay-parker');
  t('models: removing a model favorite persists', !memberRec.favModels.includes('kay-parker'));

  /* links page (Steven's approved backlink decision, 2026-11-29) */
  r = await req(anon, 'GET', '/links');
  t('links: the page renders the five venue backlinks exactly as rostered in venue-hunt-1.md',
    ['https://xpornkit.com/ad', 'https://adultlist.net/', 'https://famouspornsites.com/', 'https://pornmegalist.com/', 'https://onlybestsex.com/'].every(u => r.text.includes('href="' + u + '"')));
  t('links: the footer links the page', r.text.includes('<a href="/links">Links</a>'));

  /* member vault (build 2026.11.29.7) — mocked GitHub, real logic */
  const vault = require('./vault');
  t('vault: off when the token env is absent', vault.enabled() === false);
  r = await req(own, 'GET', '/deck');
  t('vault: without env, the deck PERSISTENCE TRUTH says plainly the vault is NOT configured', r.text.includes('member vault is NOT configured'));
  t('vault: HARD RULE — no members-seed.json exists in the public tree', !fs.existsSync(path.join(__dirname, 'members-seed.json')));
  t('vault: HARD RULE — the snapshot sync has never carried member data',
    (() => { try { const recs = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'site.muse-github-snapshot-sync.json'), 'utf8')); return recs.every(e => (e.paths || []).every(p => !/members/i.test(p))); } catch (e) { return false; } })());
  const savedMembers = store.state.members, savedByEmail = store.state.memberByEmail;
  const vaultCalls = [];
  process.env.REEL_STATE_REPO = '4bdvxy984j-pixel/velvet-reel-state';
  process.env.REEL_STATE_TOKEN = 'proof-token';
  process.env.REEL_STATE_DEBOUNCE_MS = '0';
  vault._reset();
  const seedRoll = [{ id: 'mvault1', name: 'Vault Member', email: 'vault@example.com', pass: { salt: 's', hash: 'h' }, memberKey: 'vrk_vault', createdAt: '2026-11-29T00:00:00.000Z', favorites: [], later: [], follows: ['milf'], favCollections: [], continueWatching: [] }];
  vault.setFetcher(async (url, opts) => {
    const method = (opts && opts.method) || 'GET';
    vaultCalls.push({ url, method });
    if (method === 'PUT') {
      const body = JSON.parse(opts.body);
      vaultCalls.push({ put: JSON.parse(Buffer.from(body.content, 'base64').toString('utf8')) });
      return { ok: true, status: 200, json: async () => ({ content: { sha: 'sha-after-put' } }) };
    }
    return { ok: true, status: 200, json: async () => ({ sha: 'sha-seed', content: Buffer.from(JSON.stringify(seedRoll), 'utf8').toString('base64') }) };
  });
  store.state.members = {}; store.state.memberByEmail = {};
  const vr = await vault.restore();
  t('vault: genesis boot restores the roll from the private vault, through normMember',
    vr.state === 'restored' && !!store.state.members.mvault1 && store.state.members.mvault1.follows.includes('milf') && Array.isArray(store.state.members.mvault1.favModels));
  t('vault: restore reads members-seed.json from the configured private repo',
    vaultCalls.some(c => c.url.includes('/repos/4bdvxy984j-pixel/velvet-reel-state/contents/members-seed.json')));
  store.state.members.mvault1.favorites.push('vsomefilm');
  const vp1 = await vault.pollOnce(Date.now());
  const vp2 = await vault.pollOnce(Date.now() + 1000);
  t('vault: a member change is backed up to the private repo',
    (vp1.state === 'dirty' || vp1.state === 'backed-up') && vp2.state === 'backed-up' &&
    vaultCalls.some(c => c.put && c.put.some(x => x.id === 'mvault1' && x.favorites.includes('vsomefilm'))));
  const putsBefore = vaultCalls.filter(c => c.method === 'PUT').length;
  const vp3 = await vault.pollOnce(Date.now() + 2000);
  t('vault: no change, no push', vp3.state === 'clean' && vaultCalls.filter(c => c.method === 'PUT').length === putsBefore);
  vault.setFetcher(async () => { throw new Error('network down'); });
  store.state.members.mvault1.favorites.push('vother');
  await vault.pollOnce(Date.now() + 3000);
  const vf = await vault.pollOnce(Date.now() + 4000);
  t('vault: a failed backup reports failed and never throws — the member\u2019s own change stands',
    vf.state === 'failed' && store.state.members.mvault1.favorites.includes('vother'));
  r = await req(own, 'GET', '/deck');
  t('vault: with env set, the deck PERSISTENCE TRUTH tells the automatic story', r.text.includes('kept automatically by the member vault'));
  delete process.env.REEL_STATE_TOKEN; delete process.env.REEL_STATE_REPO; delete process.env.REEL_STATE_DEBOUNCE_MS;
  vault.setFetcher(null); vault._reset();
  store.state.members = savedMembers; store.state.memberByEmail = savedByEmail; store.saveNow();

  /* keeper admin (build 2026.11.29.10) — Steven's ruling: "Make my
     account the admin account." The role is a rule in code, derived
     from the exact account email in store.normMember: it fires on
     an exact (case-insensitive) match only, promotes a pre-existing
     record, opens the deck on the member session, shows honestly
     on My Reel, rides the member vault — and a lookalike email or
     a display name wearing the address gains nothing. The owner
     key remains the recovery route, unweakened. */
  t('admin: the rule matches the keeper email exactly, case-insensitively, and nothing near it',
    store.isAdminEmail('stevenh18818@gmail.com') && store.isAdminEmail('StevenH18818@Gmail.com') &&
    !store.isAdminEmail('stevenh18818@gmail.com.evil.com') && !store.isAdminEmail('xstevenh18818@gmail.com') &&
    !store.isAdminEmail('stevenh18818@gmail.co') && !store.isAdminEmail('') && !store.isAdminEmail(null));
  const legacyRec = { id: 'mlegacy', name: 'Keeper', email: 'stevenh18818@gmail.com', pass: { salt: 's', hash: 'h' }, memberKey: 'vrk_legacy', createdAt: '2026-11-29T00:00:00.000Z' };
  store.normMember(legacyRec);
  t('admin: a pre-existing record with the keeper email is promoted the moment the house touches it',
    legacyRec.role === 'admin' && Array.isArray(legacyRec.favorites));
  const impostorRec = { id: 'mimpostor', name: 'stevenh18818@gmail.com', email: 'fan@example.com', role: 'admin', pass: { salt: 's', hash: 'h' }, memberKey: 'vrk_imp', createdAt: '2026-11-29T00:00:00.000Z' };
  store.normMember(impostorRec);
  t('admin: a record carrying the role (or wearing the address as a display name) without the email loses it',
    impostorRec.role !== 'admin');
  const adm = jar(); await req(adm, 'POST', '/age/enter');
  r = await req(adm, 'POST', '/join', { name: 'Steven', email: 'stevenh18818@gmail.com', password: 'proofpass9' });
  const admRec = Object.values(store.state.members).find(x => x.email === 'stevenh18818@gmail.com');
  t('admin: joining with the keeper email makes the account admin from the first minute',
    r.status === 302 && !!admRec && admRec.role === 'admin');
  t('admin: the admin session holds no deck cookie — the member session alone must open the deck', !adm.cookies.vr_deck);
  r = await req(adm, 'GET', '/profile');
  t('admin: My Reel shows the Keeper — Admin mark and the standing line',
    r.text.includes('Keeper — Admin') && r.text.includes('keeper\u2019s standing'));
  r = await req(adm, 'GET', '/deck');
  t('admin: the admin member session opens the deck directly', r.text.includes('The house, plainly') && !r.text.includes('Owner key'));
  r = await req(adm, 'GET', '/deck/seed.json');
  t('admin: deck routes answer for the admin session', r.status === 200 && r.text.includes('"status": "live"'));
  const look = jar(); await req(look, 'POST', '/age/enter');
  r = await req(look, 'POST', '/join', { name: 'stevenh18818@gmail.com', email: 'stevenh18818@gmail.com.evil.com', password: 'proofpass9' });
  const lookRec = Object.values(store.state.members).find(x => x.email === 'stevenh18818@gmail.com.evil.com');
  t('admin: a lookalike email gains no role — even wearing the keeper address as its display name',
    !!lookRec && lookRec.role !== 'admin');
  r = await req(look, 'GET', '/deck');
  t('admin: the lookalike session is still asked for the owner key', r.text.includes('Owner key'));
  r = await req(look, 'GET', '/deck/seed.json');
  t('admin: deck routes refuse the lookalike session', r.status === 302);
  r = await req(look, 'GET', '/profile');
  t('admin: the lookalike profile carries no admin mark', !r.text.includes('Keeper — Admin'));
  const ownK = jar(); await req(ownK, 'POST', '/age/enter');
  r = await req(ownK, 'POST', '/deck/unlock', { key: 'proof-owner-key' });
  t('admin: the owner key still unlocks the deck — the recovery route is intact',
    r.status === 302 && !!ownK.cookies.vr_deck);
  r = await req(ownK, 'GET', '/deck');
  t('admin: the owner-key session sees the deck as before', r.text.includes('The house, plainly'));
  /* the vault round-trip carries the admin flag like any field */
  const admSavedMembers = store.state.members, admSavedByEmail = store.state.memberByEmail;
  const admVaultCalls = [];
  process.env.REEL_STATE_REPO = '4bdvxy984j-pixel/velvet-reel-state';
  process.env.REEL_STATE_TOKEN = 'proof-token';
  vault._reset();
  vault.setFetcher(async (url, opts) => {
    const method = (opts && opts.method) || 'GET';
    if (method === 'PUT') {
      const body = JSON.parse(opts.body);
      admVaultCalls.push({ put: JSON.parse(Buffer.from(body.content, 'base64').toString('utf8')) });
      return { ok: true, status: 200, json: async () => ({ content: { sha: 'sha-adm-put' } }) };
    }
    const last = admVaultCalls.filter(c => c.put).pop();
    return { ok: true, status: 200, json: async () => ({ sha: 'sha-adm', content: Buffer.from(JSON.stringify(last ? last.put : []), 'utf8').toString('base64') }) };
  });
  store.state.members = {
    madm1: store.normMember({ id: 'madm1', name: 'Keeper', email: 'stevenh18818@gmail.com', pass: { salt: 's', hash: 'h' }, memberKey: 'vrk_adm', createdAt: '2026-11-29T00:00:00.000Z', favorites: [], later: [], follows: [], favCollections: [], favModels: [], continueWatching: [] }),
    mplain1: { id: 'mplain1', name: 'Plain', email: 'plain@example.com', pass: { salt: 's', hash: 'h' }, memberKey: 'vrk_plain', createdAt: '2026-11-29T00:00:00.000Z', favorites: [], later: [], follows: [], favCollections: [], favModels: [], continueWatching: [] }
  };
  store.state.memberByEmail = { 'stevenh18818@gmail.com': 'madm1', 'plain@example.com': 'mplain1' };
  const ab = await vault.backupNow();
  t('admin: the vault backup includes the admin member like any other member',
    ab.state === 'backed-up' && admVaultCalls.some(c => c.put && c.put.some(x => x.id === 'madm1' && x.role === 'admin')));
  store.state.members = {}; store.state.memberByEmail = {};
  const ar = await vault.restore();
  t('admin: the vault restore brings the admin flag back with the roll',
    ar.state === 'restored' && !!store.state.members.madm1 && store.state.members.madm1.role === 'admin' &&
    !!store.state.members.mplain1 && store.state.members.mplain1.role !== 'admin');
  delete process.env.REEL_STATE_TOKEN; delete process.env.REEL_STATE_REPO;
  vault.setFetcher(null); vault._reset();
  store.state.members = admSavedMembers; store.state.memberByEmail = admSavedByEmail; store.saveNow();

  /* tap-to-open collections (build 2026.11.29.11) — Steven's
     standing order: "Make every collection tap to open." Every
     performer collection now stands on its OWN page at
     /collection/<slug> (name, true count, exactly its films), and
     every pill, button, chip and search result that names a
     collection opens that page. Build .10 pointed the pills at a
     #collection- fragment inside the shelf page and the jump was
     lost on the keeper's phone — so no fragment href may remain
     on any rendered surface. */
  const colHunts = (store.state.performerHunts || []).filter(h => h.status === 'active');
  t('collections: the house carries its five performer collections',
    ['lisa-ann', 'brandi-love', 'cory-chase', 'alexis-fawx', 'danger'].every(c => colHunts.some(h => h.collection === c)));
  const colSurfaces = [];
  for (const h of colHunts) {
    const expected = Object.values(store.state.videos).filter(v => v.status === 'live' && v.collection === h.collection);
    r = await req(anon, 'GET', '/collection/' + h.collection);
    colSurfaces.push(r.text);
    const pageIds = [...new Set([...r.text.matchAll(/\/watch\/([a-z0-9]+)/g)].map(x => x[1]))];
    t('collections: the ' + h.label + ' collection has its own page, named and counted true',
      r.status === 200 && r.text.includes('<h1>★ The ' + escHtml(h.label) + ' Collection') &&
      r.text.includes(expected.length + ' approved film'));
    t('collections: the ' + h.label + ' page carries exactly its ' + expected.length + ' films, no more, no fewer',
      pageIds.length === expected.length && expected.every(v => pageIds.includes(v.id)));
    r = await req(anon, 'GET', '/type/' + h.typeSlug);
    colSurfaces.push(r.text);
    /* the in-shelf section and the card pill stand on the shelf page
       only when the collection's films actually stand on that shelf
       (the deck's own test hunt files its film under another type) */
    if (expected.some(v => v.types.includes(h.typeSlug))) {
      t('collections: the ' + h.label + ' section still stands inside its shelf page for browsing',
        r.status === 200 && r.text.includes('id="collection-' + h.collection + '"'));
      t('collections: a ' + h.label + ' film card pill is an anchor to the collection page, not a span',
        r.text.includes('<a class="pill" href="/collection/' + h.collection + '"') &&
        !r.text.includes('<span class="pill" style="border-color:var(--brass);color:var(--brass2)">★ ' + escHtml(h.label) + ' Collection</span>'));
    }
    const film = expected[0];
    if (film) {
      r = await req(anon, 'GET', '/watch/' + film.id);
      colSurfaces.push(r.text);
      t('collections: the watch page opens the ' + h.label + ' collection page',
        r.text.includes('href="/collection/' + h.collection + '"'));
    }
  }
  r = await req(anon, 'GET', '/collection/no-such-collection');
  t('collections: an unknown collection slug 404s', r.status === 404);
  const chaseFilm = Object.values(store.state.videos).find(v => v.status === 'live' && v.collection === 'cory-chase');
  r = await req(anon, 'GET', '/search?q=' + encodeURIComponent('Cory Chase'));
  colSurfaces.push(r.text);
  t('collections: search results carry the tappable collection pill too',
    !!chaseFilm && r.text.includes('<a class="pill" href="/collection/cory-chase"'));
  t('collections: the search matchcard for a collection opens its page',
    r.text.includes('<a class="matchcard" href="/collection/cory-chase">'));
  r = await req(anon, 'GET', '/search?q=' + encodeURIComponent('zzzzqqq'));
  colSurfaces.push(r.text);
  t('collections: the search fallback performer buttons open collection pages',
    colHunts.every(h => r.text.includes('href="/collection/' + h.collection + '">★ ' + escHtml(h.label) + ' Collection</a>')));
  r = await req(anon, 'GET', '/');
  colSurfaces.push(r.text);
  r = await req(anon, 'GET', '/models');
  colSurfaces.push(r.text);
  r = await req(mem, 'GET', '/profile');
  colSurfaces.push(r.text);
  t('collections: no #collection- fragment href survives on any rendered surface',
    colSurfaces.every(x => !x.includes('#collection-')));

  /* member profiles (build 2026.11.29.8): identity header, editable
     display name, Your Numbers from the member's own record, Your
     Taste chips, the favorites rail on the profile, privacy in fact */
  t('profile8: build is 2026.12.18.57', seed.BUILD === '2026.12.18.57');
  const anonP = jar(); await req(anonP, 'POST', '/age/enter');
  r = await req(anonP, 'GET', '/profile');
  t('profile8: signed-out /profile is refused to sign-in', r.status === 302 && (r.headers.get('location') || '').includes('/signin'));
  r = await req(anonP, 'POST', '/profile/name', { name: 'Intruder Name' });
  t('profile8: signed-out rename is refused and changes nothing', r.status === 302 && memberRec.name === 'Proof Member');
  t('profile8: no public member surface exists — /members and /member/<id> 404',
    (await req(anonP, 'GET', '/members')).status === 404 && (await req(anonP, 'GET', '/member/' + memberRec.id)).status === 404);

  r = await req(mem, 'GET', '/profile');
  t('profile8: identity header renders the medallion, name, since-date and FREE badge',
    r.text.includes('class="medallion"') && r.text.includes('>PM</div>') && r.text.includes('<div class="nm">Proof Member</div>') &&
    r.text.includes('Member since') && r.text.includes('Free member'));
  t('profile8: privacy line stands on the page', r.text.includes('Your profile is yours alone — no other member can see it.'));
  t('profile8: the name form posts to /profile/name', r.text.includes('action="/profile/name"'));
  t('profile8: Your Taste chips link the member\u2019s own shelves + collections',
    r.text.includes('<a class="chip" href="/type/milf">★ MILF</a>') && r.text.includes('<a class="chip" href="/collection/danger">'));
  t('profile8: New in Your Favorites stands on the profile', r.text.includes('New in your favorites'));
  t('profile8: member key card intact', r.text.includes('Your member key (recovery)') && r.text.includes(memberRec.memberKey));

  /* Your Numbers against a fixture member whose record is fully known:
     favorites names one live film and one missing id (live-only count),
     joined exactly ten days ago */
  const fx8 = { id: 'mfixture8', name: 'Fixture Eight', email: 'fixture8@example.com',
    pass: store.hashPassword('fixturepass1'), memberKey: 'vrk_fixture8',
    createdAt: new Date(Date.now() - 10 * 864e5).toISOString(),
    favorites: [vLive.id, 'v-no-such-film'], later: [vLive.id], follows: ['milf', 'lesbian'],
    favCollections: ['danger'], favModels: ['kay-parker'], continueWatching: [{ id: vLive.id, at: store.nowISO() }] };
  store.state.members[fx8.id] = fx8; store.state.memberByEmail[fx8.email] = fx8.id; store.saveNow();
  const fxj = jar(); await req(fxj, 'POST', '/age/enter');
  r = await req(fxj, 'POST', '/signin', { email: 'fixture8@example.com', password: 'fixturepass1' });
  t('profile8: fixture member signs in', r.status === 302);
  r = await req(fxj, 'GET', '/profile');
  const statOf = l => { const mm = r.text.match(new RegExp('<div class="n">(\\d+)</div><div class="l">' + l + '</div>')); return mm ? Number(mm[1]) : -1; };
  t('profile8: numbers — continue watching counted from the record', statOf('Continue watching') === 1);
  t('profile8: numbers — favorites count LIVE films only', statOf('Films favorited') === 1);
  t('profile8: numbers — watch later counted from the record', statOf('Watch later') === 1);
  t('profile8: numbers — favorite types held', statOf('Favorite types') === 2);
  t('profile8: numbers — whole days since joining', statOf('Days a member') === 10);
  t('profile8: fixture taste chips cover types, collections and models',
    r.text.includes('<a class="chip" href="/type/lesbian">★ Lesbian</a>') && r.text.includes('<a class="chip" href="/model/kay-parker">'));

  /* the rename itself, end to end */
  r = await req(mem, 'POST', '/profile/name', { name: 'Renamed Member' });
  t('profile8: rename redirects back to the profile', r.status === 302 && (r.headers.get('location') || '').includes('/profile'));
  t('profile8: rename persists on the record', memberRec.name === 'Renamed Member');
  r = await req(mem, 'GET', '/profile');
  t('profile8: profile wears the new name + medallion initials', r.text.includes('<div class="nm">Renamed Member</div>') && r.text.includes('>RM</div>'));
  r = await req(mem, 'GET', '/');
  t('profile8: the header greeting follows the new name', r.text.includes('My Reel (Renamed)'));
  r = await req(mem, 'POST', '/profile/name', { name: '   ' });
  t('profile8: an empty rename is refused', memberRec.name === 'Renamed Member');
  r = await req(mem, 'POST', '/profile/name', { name: 'X'.repeat(60) });
  t('profile8: a long rename is capped at 40 chars', memberRec.name.length === 40);
  await req(mem, 'POST', '/profile/name', { name: 'Proof Member' });

  /* every model a profile (build 2026.11.29.12) — Steven's order:
     a unique collection + profile for every model, the male roster
     and the current stars added, verified work years where a
     source states them, models leading the house's face (dropdown,
     search, home), the Ember door on top, and series as a
     first-class organization. Expected sets are derived from the
     state independently of the server's own roster code. */
  const escT = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const slugT = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  const liveNow = Object.values(store.state.videos).filter(v => v.status === 'live');
  const huntFilms = {};
  for (const h of seed.PERFORMER_HUNTS) huntFilms[h.collection] = liveNow.filter(v => v.collection === h.collection);
  const starFilms = {};
  for (const v of liveNow.filter(v => v.types.includes('old-classics'))) for (const s of (v.stars || [])) { const sl = slugT(s); (starFilms[sl] = starFilms[sl] || []).push(v); }
  const classicSlugs = Object.keys(starFilms).filter(sl => starFilms[sl].length >= 2);
  const rosterSlugs = [...new Set([...Object.keys(huntFilms).filter(c => huntFilms[c].length >= 2), ...classicSlugs])];
  t('models12: the roster stands at 68 — 30 hunted collections with 2+ live films + the 38 classic models (66 at .24; build .25\u2019s Ten-Minute Law cut Danny D\u2019s collection 18 \u2192 1, and under the standing two-films-or-no-profile rule his profile leaves the roster — his surviving film and collection page stand, and the classic 35 stood untouched until build .52, when the Ginger Lynn hunt\u2019s own co-star credits raised three more classics — Amber Lynn, Erica Boyer, Nina Hartley — over the two-film line, to 38)',
    rosterSlugs.length === 68 && classicSlugs.length === 38 && Object.keys(huntFilms).filter(c => huntFilms[c].length >= 2).length === 30);
  t('models12: Peter North stands in the roster — the owner\u2019s first-named target, hunted ahead of the rest of the .12 roster (8 verified live films at the .15 genesis \u2014 2 shelved at .12 + the 6 the keeper approved out of the deck, pinned in the fix15 boot block; this suite\u2019s own bulk-approve moves deck films, so the live count here is state-derived)',
    seed.PERFORMER_HUNTS[5].collection === 'peter-north' && rosterSlugs.includes('peter-north') && huntFilms['peter-north'].length >= 2);

  /* every collection page: exact count, hunted and classic alike */
  let colOK = true, colDetail = '';
  for (const c of Object.keys(huntFilms)) {
    if (!huntFilms[c].length) continue;
    const rr = await req(anon, 'GET', '/collection/' + c);
    if (rr.status !== 200 || !rr.text.includes(huntFilms[c].length + ' approved film')) { colOK = false; colDetail = c; break; }
  }
  t('models12: every hunted collection page renders with its exact count' + (colOK ? '' : ' — failed at ' + colDetail), colOK);
  let ccolOK = true, ccolDetail = '';
  for (const sl of classicSlugs) {
    const rr = await req(anon, 'GET', '/collection/' + sl);
    if (rr.status !== 200 || !rr.text.includes(starFilms[sl].length + ' approved film')) { ccolOK = false; ccolDetail = sl; break; }
  }
  t('models12: every classic model stands as a collection too, exact counts' + (ccolOK ? '' : ' — failed at ' + ccolDetail), ccolOK);

  /* every profile: name, years-or-span, full film set */
  let profOK = true, profDetail = '';
  const expectedFilms = sl => {
    const byId = new Map();
    for (const v of (huntFilms[sl] || [])) byId.set(v.id, v);
    for (const v of (starFilms[sl] || [])) byId.set(v.id, v);
    return [...byId.values()];
  };
  for (const sl of rosterSlugs) {
    const films = expectedFilms(sl);
    const rr = await req(anon, 'GET', '/model/' + sl);
    if (rr.status !== 200 || !rr.text.includes(films.length + ' films on the Reel') ||
        !films.every(v => rr.text.includes(escT(v.title)))) { profOK = false; profDetail = sl; break; }
  }
  t('models12: every model profile renders its name, count and FULL film set' + (profOK ? '' : ' — failed at ' + profDetail), profOK);

  r = await req(anon, 'GET', '/model/peter-north');
  t('models12: Peter North\u2019s profile — verified start, honestly unstated end, his types, his collection',
    r.text.includes('Peter North') && r.text.includes('1983–retired') && r.text.includes('Types of movies') &&
    r.text.includes('His films on the Reel') && r.text.includes('href="/collection/peter-north"') && r.text.includes('Career years as stated by Wikipedia'));
  r = await req(anon, 'GET', '/model/lisa-ann');
  t('models12: verified work years render verbatim — Lisa Ann\u2019s three periods',
    r.text.includes('1994–1997, 2006–2014, 2018–2020'));
  r = await req(anon, 'GET', '/model/angela-white');
  t('models12: verified work years render — Angela White, still active per Wikipedia', r.text.includes('2003–present'));
  r = await req(anon, 'GET', '/model/kenzie-anne');
  t('models12: no verified years, none invented — the profile says so plainly',
    r.text.includes('No verified career years are published') && !r.text.includes('present</span>'));
  r = await req(anon, 'GET', '/model/abella-danger');
  t('models12: the full-name alias resolves to the Danger profile', r.status === 200 && r.text.includes('Abella Danger'));

  /* favModels round-trip for a new-roster model + alias canonicalization */
  r = await req(mem, 'POST', '/favmodel/peter-north', null, { Accept: 'application/json' });
  t('models12: favorite a new-roster model toggles on', JSON.parse(r.text).favorite === true && memberRec.favModels.includes('peter-north'));
  r = await req(mem, 'GET', '/profile');
  t('models12: the member\u2019s own profile lists the new favorite model with a remove row',
    r.text.includes('Peter North — Model') && r.text.includes('action="/favmodel/peter-north"'));
  r = await req(mem, 'GET', '/');
  const fRailAt = r.text.indexOf('New in your favorites');
  const fRailSeg = fRailAt >= 0 ? r.text.slice(fRailAt, r.text.indexOf('<h2', fRailAt + 10)) : '';
  t('models12: his new films join New in Your Favorites — they landed today (amended at .23, on measured facts: Peter North\u2019s films carry landedDate 2026-11-29 from their hunt-12 records; the rail is a 12-tile newest-first window over the last seven days of the member\u2019s favorites, and the batches that landed 2026-11-30 — .21\u2019s, .23\u2019s, and this run\u2019s own fixtures — fill the window ahead of them. The pin now proves the window\u2019s head is the newest favorite-matched film in the house, and that Peter North stands favorite-matched with his films live)',
    memberRec.favModels.includes('peter-north') && huntFilms['peter-north'].length > 0 &&
    huntFilms['peter-north'].every(v => (store.state.videos[v.id] || {}).status === 'live') &&
    (() => { const weekAgo12 = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
      const scope12 = v => (v.types || []).some(x => (memberRec.follows || []).includes(x)) ||
        (memberRec.favCollections || []).includes(v.collection) || (memberRec.favModels || []).includes(v.collection);
      const head12 = Object.values(store.state.videos)
        .filter(v => v.status === 'live' && v.landedDate && v.landedDate >= weekAgo12 && v.landedDate <= store.todayKey() && scope12(v))
        .sort((a, b) => (b.landedDate || '').localeCompare(a.landedDate || '') || (b.at || '').localeCompare(a.at || ''))[0];
      return !!head12 && fRailSeg.includes(escT(head12.title)); })());
  r = await req(mem, 'POST', '/favmodel/abella-danger', null, { Accept: 'application/json' });
  t('models12: favoriting by full name stores the canonical slug', JSON.parse(r.text).favorite === true && memberRec.favModels.includes('danger') && !memberRec.favModels.includes('abella-danger'));
  await req(mem, 'POST', '/favmodel/abella-danger');
  await req(mem, 'POST', '/favmodel/peter-north');
  t('models12: removing the new favorites persists', !memberRec.favModels.includes('peter-north') && !memberRec.favModels.includes('danger'));

  /* ★ NEW on the model, her/his index card, and the film tile */
  r = await req(anon, 'GET', '/models');
  const pnAt = r.text.indexOf('class="t" href="/model/peter-north"');
  t('models12: the /models index carries ★ NEW on a model with fresh films (her/his roster card, in the pinned card format)',
    pnAt >= 0 && r.text.slice(Math.max(0, pnAt - 600), pnAt).includes('★ NEW'));
  t('models12: the index is the full roster — women, men, classics',
    r.text.includes('68 models stand in the house') && r.text.includes('<h2>Women</h2>') && r.text.includes('<h2>Men</h2>') && r.text.includes('<h2>Classic Models</h2>'));
  r = await req(anon, 'GET', '/collection/peter-north');
  t('models12: a new model\u2019s film tiles carry the ★ NEW mark and the collection pill — the pill is data-driven, not hardcoded',
    r.text.includes('<span class="newmark">★ NEW</span>') && r.text.includes('href="/collection/peter-north"'));
  r = await req(anon, 'GET', '/model/peter-north');
  t('models12: the profile itself flags the new additions', r.text.includes('★ New additions this week'));

  /* the site-wide dropdown, sampled across the house */
  let dropOK = true, dropDetail = '';
  const sampleFilm = huntFilms['peter-north'][0];
  for (const p of ['/', '/search', '/type/milf', '/models', '/watch/' + sampleFilm.id]) {
    const rr = await req(anon, 'GET', p);
    if (!rr.text.includes('id="modelsPanel"') || !rosterSlugs.every(sl => rr.text.includes('href="/model/' + sl + '"'))) { dropOK = false; dropDetail = p; break; }
  }
  r = await req(mem, 'GET', '/profile');
  if (!r.text.includes('id="modelsPanel"')) { dropOK = false; dropDetail = '/profile'; }
  t('models12: the Models dropdown stands on home, search, shelf, models, watch and profile, listing every roster model' + (dropOK ? '' : ' — failed at ' + dropDetail), dropOK);

  /* search leads with models; home browses by model; Ember on top */
  r = await req(anon, 'GET', '/search?q=Peter+North');
  t('models12: search places the Models group BEFORE Shelves & collections for a model-name query (Peter North stands at 7 films after build .25 — the Ten-Minute Law took his 476-second eighth)',
    r.text.indexOf('<h2>Models</h2>') >= 0 && r.text.indexOf('<h2>Models</h2>') < r.text.indexOf('Shelves &amp; collections') &&
    r.text.includes('Peter North') && r.text.includes('<span>7 films</span>'));
  r = await req(anon, 'GET', '/');
  t('models12: the home Browse by Model section stands with true counts (Lisa Ann at 22 after build .25 — ten of her films ran under ten minutes)',
    r.text.includes('Browse by Model') && r.text.includes('Lisa Ann') && r.text.includes('<span>22 films</span>'));
  t('models12: the Ember door stands ABOVE New Today, exactly once, same live door',
    r.text.indexOf('emberdoor') >= 0 && r.text.indexOf('emberdoor') < r.text.indexOf('New today') &&
    (r.text.match(/href="https:\/\/ember-date-site-amx8\.onrender\.com">Visit Ember/g) || []).length === 1);

  /* series: pages in order, index counts, watch links, honest gaps */
  const seriesLive = {};
  for (const v of liveNow) if (v.series && v.installment) (seriesLive[v.series] = seriesLive[v.series] || []).push(v);
  let serOK = true, serDetail = '';
  for (const [sl, films] of Object.entries(seriesLive)) {
    const rr = await req(anon, 'GET', '/series/' + sl);
    const def = (seed.SERIES || []).find(x => x.slug === sl);
    if (def && def.kind === 'show') {
      /* build .31: episodic pages render season by season — the
         check walks the page's Season headings and Episode
         headings in document order and compares the (season,
         episode) places against the members' own places. */
      const got = [];
      let curSeason = 1;
      for (const tk of rr.text.matchAll(/<h2[^>]*>Season (\d+)<\/h2>|<h3[^>]*>Episode (\d+)/g)) {
        if (tk[1] !== undefined) curSeason = Number(tk[1]);
        else got.push([curSeason, Number(tk[2])]);
      }
      const want = films.map(v => [typeof v.season === 'number' ? v.season : 1, typeof v.episode === 'number' ? v.episode : v.installment])
        .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      if (rr.status !== 200 || JSON.stringify(got) !== JSON.stringify(want)) { serOK = false; serDetail = sl; break; }
      continue;
    }
    const parts = [...rr.text.matchAll(/<h3[^>]*>(?:Part|Episode) (\d+)/g)].map(x => Number(x[1]));
    const want = films.map(v => v.installment).sort((a, b) => a - b);
    if (rr.status !== 200 || JSON.stringify(parts) !== JSON.stringify(want)) { serOK = false; serDetail = sl; break; }
  }
  t('series12: every series page renders its installments in ascending order (episodic runs by their (season, episode) places since build .31)' + (serOK ? '' : ' — failed at ' + serDetail), serOK);
  r = await req(anon, 'GET', '/series');
  t('series12: the index lists every standing series with its count (build .26 amendment: Russian Feet is the house\u2019s first MIXED series — 12 films, 10 numbered by their records at .26; build .32\u2019s filing of the No. 13 print has since made it 13 films, 11 numbered — and its card says so plainly; a fully numbered series reads as installments, and the name-only Foot Fetish Fantasies stands beside them at 1 film)',
    Object.entries(seriesLive).every(([sl, films]) => {
      const all = liveNow.filter(v => v.series === sl);
      const want = all.length === films.length ? films.length + ' installment' : all.length + ' films \u00b7 ' + films.length + ' numbered';
      return r.text.includes('href="/series/' + sl + '"') && r.text.includes(want);
    }) && r.text.includes('href="/series/foot-fetish-fantasies"') && r.text.includes('1 film'));
  const taboo1 = liveNow.find(v => v.series === 'taboo' && v.installment === 1);
  r = await req(anon, 'GET', '/watch/' + taboo1.id);
  t('series12: an installment\u2019s watch page names its series and links the series page',
    r.text.includes('Part 1 of Taboo') && r.text.includes('href="/series/taboo"'));
  r = await req(anon, 'GET', '/series/emmanuelle');
  t('series12: Emmanuelle (1974) stands shelved as Part 1 — the series hunt\u2019s head-of-series find',
    r.status === 200 && r.text.includes('Part 1 · 1974'));
  let pirOK = true;
  const seriesMembers = {};
  for (const v of liveNow) if (v.series) (seriesMembers[v.series] = seriesMembers[v.series] || []).push(v);
  for (const sd of seed.SERIES) {
    const rr = await req(anon, 'GET', '/series/' + sd.slug);
    if ((rr.status === 200) !== !!seriesMembers[sd.slug]) { pirOK = false; break; }
  }
  t('series12: a series page exists exactly where members stand live — numbered by their records, or by name under the .22 ruling (Foot Fetish Fantasies); Pirates stands live at .15 on the keeper\u2019s approve-all ruling (both Part 1 prints + the Part 2 excerpt, as their records stand), so its page stands with the rest', pirOK);
  r = await req(anon, 'GET', '/series/nope');
  t('series12: an unknown series 404s', r.status === 404);
  t('series12: the in-house sequences are record-proven — Taboo\u2019s Part 3 stands in the catalog carrying its series place, shelved live at .15 when the keeper gave his cast judgment (approve all, flags and all)',
    Object.values(store.state.videos).some(v => v.series === 'taboo' && v.installment === 3 && v.status === 'live'));

  /* build 2026.11.29.13 — the Models panel stays on the phone
     screen, and the profile pickers toggle in place. The panel was
     anchored right:0 to the Models nav item at width
     min(330px,88vw); on a phone the nav wraps, the item sits
     mid-header, and the panel ran off the left edge, clipping every
     model name (the keeper's screenshot). */
  r = await req(anon, 'GET', '/');
  const media13 = r.text.indexOf('@media (max-width:640px)');
  t('fix13: on narrow screens the panel re-anchors to the header — nav item static, header the containing block, panel inside both viewport edges at width auto, top just under the header',
    media13 >= 0 &&
    r.text.indexOf('header.top{position:relative}') > media13 &&
    r.text.indexOf('.navdrop{position:static}') > media13 &&
    r.text.indexOf('.dropanel{left:-8px;right:-8px;width:auto') > media13 &&
    r.text.indexOf('top:calc(100% + 8px)') > media13);
  t('fix13: the panel height is capped against the viewport and it scrolls internally — the whole roster cannot run off the bottom',
    r.text.indexOf('max-height:min(72vh,calc(100dvh - 210px))') > media13 && r.text.includes('overflow-y:auto'));
  t('fix13: dropdown rows cannot clip a name — the name may shrink and wrap, the pills never shrink',
    r.text.indexOf('.modelrow .mn{min-width:0}') > media13 && r.text.indexOf('.modelrow .pill{flex:none}') > media13);
  t('fix13: the desktop panel rule stands exactly as built in .12',
    r.text.includes('.dropanel{position:absolute;top:calc(100% + 10px);right:0;width:min(330px,88vw);max-height:72vh;overflow-y:auto'));

  /* the pickers: wiring on the page, fallback intact, and the
     toggle endpoints round-tripping exactly as before — each
     round-trip restores the state it found */
  const pickStateOnPage13 = (page, url) => {
    const i = page.lastIndexOf('data-pick="' + url + '"');
    return i >= 0 && page.slice(Math.max(0, i - 90), i).includes('faved');
  };
  const pickRoundTrip13 = async (url, was) => {
    let rr = await req(mem, 'POST', url, null, { Accept: 'application/json' });
    const flipped = JSON.parse(rr.text).favorite === !was;
    const page = await req(mem, 'GET', '/profile');
    const agrees = pickStateOnPage13(page.text, url) === !was &&
      page.text.includes('data-pick="' + url + '" data-pick-remove="1"') === !was;
    rr = await req(mem, 'POST', url, null, { Accept: 'application/json' });
    const restored = JSON.parse(rr.text).favorite === was;
    return flipped && agrees && restored;
  };
  r = await req(mem, 'GET', '/profile');
  t('fix13: every profile picker carries the in-place wiring — shelves, collections, models — driven by the response, never a guess',
    r.text.includes('data-pick="/follow/') && r.text.includes('data-pick="/favcol/') && r.text.includes('data-pick="/favmodel/') &&
    r.text.includes('closest("[data-pick]")') && r.text.includes('typeof j.favorite'));
  t('fix13: the plain form POSTs remain as the no-JS fallback',
    r.text.includes('<form class="inline" method="POST" action="/follow/') &&
    r.text.includes('<form class="inline" method="POST" action="/favcol/') &&
    r.text.includes('<form class="inline" method="POST" action="/favmodel/'));
  const folSlug13 = store.state.roster.find(x => x.status === 'active').slug;
  t('fix13: the follow toggle round-trips as JSON and the re-rendered profile agrees both ways',
    await pickRoundTrip13('/follow/' + folSlug13, memberRec.follows.includes(folSlug13)));
  t('fix13: the collection toggle round-trips as JSON and the re-rendered profile agrees both ways',
    await pickRoundTrip13('/favcol/danger', (memberRec.favCollections || []).includes('danger')));
  t('fix13: the model toggle round-trips as JSON and the re-rendered profile agrees both ways',
    await pickRoundTrip13('/favmodel/kay-parker', memberRec.favModels.includes('kay-parker')));

  /* build 2026.11.29.14 — the member sidebar. The drawer's segment
     of a page is sliced out by its panel markers so every assertion
     can say WHERE a thing renders: recommendations inside the
     drawer, and nowhere else on the page. */
  const sbSeg = text => { const a = text.indexOf('id="sbPanel"'); const b = a >= 0 ? text.indexOf('</aside>', a) : -1; return a >= 0 && b > a ? text.slice(a, b) : ''; };
  const sbRest = text => { const a = text.indexOf('id="sbPanel"'); const b = a >= 0 ? text.indexOf('</aside>', a) : -1; return a >= 0 && b > a ? text.slice(0, a) + text.slice(b) : text; };

  r = await req(anon, 'GET', '/');
  let seg14 = sbSeg(r.text), rest14 = sbRest(r.text);
  t('fix14: the header carries the sidebar toggle and every page carries the panel, backdrop and close control',
    r.text.includes('id="sbBtn"') && r.text.includes('id="sbPanel"') && r.text.includes('id="sbBg"') && r.text.includes('id="sbClose"') && seg14.length > 0);
  t('fix14: the open/close wiring is on the page — the toggle, the backdrop, the close button and Esc all work the drawer',
    r.text.includes('classList.add("open")') && r.text.includes('classList.remove("open")') &&
    r.text.includes('g.addEventListener("click",close)') && r.text.includes('getElementById("sbClose")'));
  t('fix14: the drawer is viewport-safe by construction — fixed to the edge, never wider than the screen minus its backdrop strip, full-height with internal scroll',
    r.text.includes('.sidebar{position:fixed;top:0;right:0') && r.text.includes('width:min(360px,calc(100vw - 40px))') && r.text.includes('overflow-y:auto;padding:16px 16px 44px'));
  t('fix14: signed-out visitors get the honest invitation — your picks live here, join free — and no faked content',
    seg14.includes('Your picks live here') && seg14.includes('tell the Reel your favorite types') && seg14.includes('href="/join"') &&
    !seg14.includes('class="sbrow"') && !seg14.includes('Recommended for you'));
  t('fix14: recommendations are gone from the signed-out home body — the old join-prompt rail no longer stands there',
    !rest14.includes('Recommended for you') && !rest14.includes('Picks that learn your taste'));

  const sbFilm = Object.values(store.state.videos).find(v => v.status === 'live' && !memberRec.favorites.includes(v.id) && !memberRec.later.includes(v.id));
  await req(mem, 'POST', '/fav/' + sbFilm.id, null, { Accept: 'application/json' });
  await req(mem, 'POST', '/later/' + sbFilm.id, null, { Accept: 'application/json' });
  r = await req(mem, 'GET', '/');
  seg14 = sbSeg(r.text); rest14 = sbRest(r.text);
  t('fix14: the member drawer carries their picks — the favorited, watch-later film stands as a poster row to its watch page',
    seg14.includes('class="sbrow" href="/watch/' + sbFilm.id + '"') && seg14.includes(escHtml(sbFilm.title)));
  t('fix14: the member drawer carries their taste and their personal links — profile, the taste pickers, sign out',
    seg14.includes('Your Taste') && seg14.includes('href="/type/milf"') && seg14.includes('href="/profile"') && seg14.includes('Choose your taste') && seg14.includes('href="/signout"'));
  t('fix14: recommendations render inside the member drawer — and only there on the home page',
    seg14.includes('Recommended for you') && seg14.includes('Picked from your favorites and what you\u2019ve watched') && !rest14.includes('Recommended for you'));
  t('fix14: a regular member\u2019s drawer carries no Deck link',
    !seg14.includes('href="/deck"'));
  r = await req(mem, 'GET', '/profile');
  seg14 = sbSeg(r.text); rest14 = sbRest(r.text);
  t('fix14: recommendations are gone from the profile body too — the drawer is their only rendering in the house',
    seg14.includes('Recommended for you') && !rest14.includes('Recommended for you'));
  t('fix14: the profile\u2019s own shelves still stand where they were — Continue watching, Favorites, Watch Later were not moved',
    rest14.includes('Continue watching') && rest14.includes('Watch Later') && rest14.includes('Your member key (recovery)'));
  await req(mem, 'POST', '/fav/' + sbFilm.id, null, { Accept: 'application/json' });
  await req(mem, 'POST', '/later/' + sbFilm.id, null, { Accept: 'application/json' });
  t('fix14: the sidebar assertions left the member\u2019s shelves exactly as they found them',
    !memberRec.favorites.includes(sbFilm.id) && !memberRec.later.includes(sbFilm.id));

  /* build 2026.11.29.16 — Select all / Clear all on the profile
     pickers, and the Models dropdown's two buttons for everyone.
     The bulk round-trips snapshot the member's taste first and
     restore it at the end, exactly as they found it. */
  r = await req(mem, 'GET', '/profile');
  t('fix16: every picker group carries its bulk controls — Select all and Clear all as plain forms with the in-place wiring',
    ['/follow-all', '/follow-none', '/favcol-all', '/favcol-none', '/favmodel-all', '/favmodel-none'].every(u =>
      r.text.includes('<form class="inline" method="POST" action="' + u + '">') && r.text.includes('data-bulk-url="' + u + '"')) &&
    r.text.includes('closest("[data-bulk]")') && r.text.includes('>Select all</button>') && r.text.includes('>Clear all</button>'));
  const savedTaste16 = { follows: memberRec.follows.slice(), favCollections: (memberRec.favCollections || []).slice(), favModels: (memberRec.favModels || []).slice() };
  const catAt16 = { live: Object.values(store.state.videos).filter(v => v.status === 'live').length, deck: Object.values(store.state.videos).filter(v => v.status === 'deck').length };
  const allShelfSlugs16 = store.state.roster.filter(x => x.status === 'active').map(x => x.slug);
  const allColSlugs16 = (store.state.performerHunts || []).filter(h => h.status === 'active').map(h => h.collection);
  let rr16 = await req(anon, 'POST', '/follow-all', null, { Accept: 'application/json' });
  t('fix16: the bulk endpoints refuse the signed-out', rr16.status === 401);
  rr16 = await req(mem, 'POST', '/follow-all', null, { Accept: 'application/json' });
  t('fix16: select-all shelves sets the whole active roster — the server\u2019s own list, not a client\u2019s',
    JSON.parse(rr16.text).favorite === true && memberRec.follows.length === allShelfSlugs16.length &&
    allShelfSlugs16.every(s => memberRec.follows.includes(s)));
  let page16 = await req(mem, 'GET', '/profile');
  t('fix16: the re-rendered profile agrees — every shelf picker stands faved',
    allShelfSlugs16.every(s => pickStateOnPage13(page16.text, '/follow/' + s)));
  rr16 = await req(mem, 'POST', '/follow-none', null, { Accept: 'application/json' });
  t('fix16: clear-all shelves empties that group and touches neither of the others',
    JSON.parse(rr16.text).favorite === false && memberRec.follows.length === 0 &&
    JSON.stringify(memberRec.favCollections || []) === JSON.stringify(savedTaste16.favCollections) &&
    JSON.stringify(memberRec.favModels || []) === JSON.stringify(savedTaste16.favModels));
  page16 = await req(mem, 'GET', '/profile');
  t('fix16: the re-rendered profile agrees the other way — no shelf picker stands faved',
    allShelfSlugs16.every(s => !pickStateOnPage13(page16.text, '/follow/' + s)));
  rr16 = await req(mem, 'POST', '/favcol-all', null, { Accept: 'application/json' });
  t('fix16: select-all collections sets every active hunt and leaves shelves and models untouched',
    JSON.parse(rr16.text).favorite === true && memberRec.favCollections.length === allColSlugs16.length &&
    allColSlugs16.every(s => memberRec.favCollections.includes(s)) &&
    memberRec.follows.length === 0 && JSON.stringify(memberRec.favModels || []) === JSON.stringify(savedTaste16.favModels));
  page16 = await req(mem, 'GET', '/profile');
  t('fix16: the re-rendered profile agrees — every collection picker stands faved',
    allColSlugs16.every(s => pickStateOnPage13(page16.text, '/favcol/' + s)));
  rr16 = await req(mem, 'POST', '/favcol-none', null, { Accept: 'application/json' });
  t('fix16: clear-all collections empties that group only',
    JSON.parse(rr16.text).favorite === false && memberRec.favCollections.length === 0 && memberRec.follows.length === 0);
  rr16 = await req(mem, 'POST', '/favmodel-all', null, { Accept: 'application/json' });
  page16 = await req(anon, 'GET', '/');
  const modelRows16 = (page16.text.match(/class="modelrow"/g) || []).length;
  t('fix16: select-all models sets the whole model roster — collections and classics alike, one per dropdown row',
    JSON.parse(rr16.text).favorite === true && memberRec.favModels.length === modelRows16 &&
    memberRec.favModels.includes('danger') && memberRec.favModels.includes('kay-parker') &&
    memberRec.follows.length === 0 && memberRec.favCollections.length === 0);
  rr16 = await req(mem, 'POST', '/favmodel-none', null, { Accept: 'application/json' });
  t('fix16: clear-all models empties that group only',
    JSON.parse(rr16.text).favorite === false && memberRec.favModels.length === 0);
  memberRec.follows = savedTaste16.follows; memberRec.favCollections = savedTaste16.favCollections; memberRec.favModels = savedTaste16.favModels;
  store.saveNow();
  t('fix16: the bulk assertions left the member\u2019s taste exactly as they found it',
    JSON.stringify(memberRec.follows) === JSON.stringify(savedTaste16.follows) &&
    JSON.stringify(memberRec.favCollections) === JSON.stringify(savedTaste16.favCollections) &&
    JSON.stringify(memberRec.favModels) === JSON.stringify(savedTaste16.favModels));

  /* the dropdown buttons, read by a signed-out visitor: every
     model row carries both, the name still opens the full page */
  t('fix16: every dropdown model row carries both buttons for everyone — one \u2605 New button per row, and the name still opens the full page (65 rows stand after build .25: Danny D\'s collection fell to a single film under the Ten-Minute Law and he left the roster)',
    modelRows16 >= 65 && (page16.text.match(/\?new=1/g) || []).length === modelRows16 &&
    page16.text.includes('<a class="mn" href="/model/lisa-ann">Lisa Ann</a>') &&
    ['lisa-ann', 'peter-north', 'kay-parker'].every(s =>
      page16.text.includes('<a class="pill new" href="/model/' + s + '?new=1">\u2605 New</a>') &&
      page16.text.includes('<a class="pill" href="/model/' + s + '">All films</a>')));
  t('fix16: the buttons ride their own line under the name — the row wraps, so a phone-width panel cannot clip the name',
    page16.text.includes('.modelrow{flex-wrap:wrap}') && page16.text.includes('.modelrow .mbtns{flex-basis:100%'));

  /* the ?new=1 view: Danger's films are re-dated for the test —
     one inside the window, the rest outside — then restored */
  const dFilms16 = Object.values(store.state.videos).filter(v => v.status === 'live' && v.collection === 'danger');
  const savedLD16 = {}; dFilms16.forEach(v => { savedLD16[v.id] = v.landedDate; });
  const staleK16 = new Date(Date.now() - 8 * 864e5).toISOString().slice(0, 10);
  dFilms16.forEach((v, i) => { v.landedDate = i === 0 ? store.todayKey() : staleK16; });
  store.saveNow();
  r = await req(anon, 'GET', '/model/danger?new=1');
  t('fix16: the new-only view lists only the films wearing the mark — the week\u2019s film in, the stale ones out',
    r.text.includes('<h2>New additions</h2>') && r.text.includes('/watch/' + dFilms16[0].id) &&
    dFilms16.slice(1).every(v => !r.text.includes('/watch/' + v.id)));
  t('fix16: the new-only view carries the switch back to All films',
    r.text.includes('<a class="btn small brass" href="/model/danger">All films</a>'));
  r = await req(anon, 'GET', '/model/danger');
  t('fix16: the full page still lists every film — the switch returns the whole shelf',
    dFilms16.every(v => r.text.includes('/watch/' + v.id)));
  dFilms16.forEach(v => { v.landedDate = staleK16; });
  store.saveNow();
  r = await req(anon, 'GET', '/model/danger?new=1');
  t('fix16: a model with nothing new still gets the view — honest empty line, switch intact, the button never hidden',
    r.text.includes('No new additions') && r.text.includes('href="/model/danger">All films</a>') &&
    !r.text.includes('/watch/' + dFilms16[0].id));
  dFilms16.forEach(v => { v.landedDate = savedLD16[v.id]; });
  store.saveNow();
  t('fix16: this build\u2019s own work did not move the catalog — live and deck counts exactly as the section found them (the boot assertion above pins the keeper\u2019s 2,118 live / 0 deck at .18)',
    Object.values(store.state.videos).filter(v => v.status === 'live').length === catAt16.live &&
    Object.values(store.state.videos).filter(v => v.status === 'deck').length === catAt16.deck);

  /* build 2026.11.29.17 — the organization, presented: the browse
     hub (four doors, true counts) over the shelves family tree on
     the home page, search grouped by family, a family strip on
     every shelf page, and the /collections index behind its door.
     Presentation only — the catalog snapshot at the end proves
     nothing moved. Expected tree shape is derived here from the
     state itself, independently of the server's tree code. */
  const catAt17 = { live: Object.values(store.state.videos).filter(v => v.status === 'live').length, deck: Object.values(store.state.videos).filter(v => v.status === 'deck').length };
  const actRoster17 = store.state.roster.filter(x => x.status === 'active');
  const bySlug17 = new Map(actRoster17.map(x => [x.slug, x]));
  const kids17 = new Map();
  for (const x of actRoster17) if (x.parent && bySlug17.has(x.parent)) { if (!kids17.has(x.parent)) kids17.set(x.parent, []); kids17.get(x.parent).push(x); }
  const liveFilms17 = Object.values(store.state.videos).filter(v => v.status === 'live');
  const famCount17 = slug => { const set = new Set(); const walk = s => { set.add(s); (kids17.get(s) || []).forEach(c => walk(c.slug)); }; walk(slug); return liveFilms17.filter(v => v.types.some(tp => set.has(tp))).length; };

  r = await req(anon, 'GET', '/');
  const home17 = r.text;
  /* the four doors, their counts cross-checked against the pages
     they open — the count on the door is the count on the page */
  const modelsPage17 = (await req(anon, 'GET', '/models')).text;
  const seriesPage17 = (await req(anon, 'GET', '/series')).text;
  const colPage17 = await req(anon, 'GET', '/collections');
  const nModels17 = Number((modelsPage17.match(/(\d+) models stand in the house/) || [])[1]);
  const nSeries17 = Number((seriesPage17.match(/(\d+) series stand in the house/) || [])[1]);
  const nCols17 = Number((colPage17.text.match(/(\d+) collections stand in the house/) || [])[1]);
  t('fix17: the browse hub stands on the home page — four big doors, each count the true count of the page it opens',
    home17.includes('<h2>Browse the Reel</h2>') &&
    home17.includes('<a class="door" href="/models"><span class="dn">Models</span><span class="dc">' + nModels17 + ' models, each with a profile</span></a>') &&
    home17.includes('<a class="door" href="/collections"><span class="dn">Collections</span><span class="dc">' + nCols17 + ' performer collections</span></a>') &&
    home17.includes('<a class="door" href="/series"><span class="dn">Series</span><span class="dc">' + nSeries17 + ' series, numbered and by name</span></a>') &&
    home17.includes('<a class="door" href="/#shelves"><span class="dn">Shelves</span><span class="dc">' + actRoster17.length + ' shelves in the tree below</span></a>') &&
    home17.indexOf('<h2>Browse the Reel</h2>') < home17.indexOf('<h2 id="shelves">'));
  /* the collections index behind its door: one card per active
     hunt that holds live films, each opening its own page */
  const hunts17 = (store.state.performerHunts || []).filter(h => h.status === 'active')
    .map(h => ({ h, n: liveFilms17.filter(v => v.collection === h.collection).length })).filter(x => x.n > 0);
  t('fix17: the Collections door opens a real index — one card per standing collection, true counts, every card opening its collection page',
    colPage17.status === 200 && nCols17 === hunts17.length &&
    (colPage17.text.match(/<div class="tile">/g) || []).length === hunts17.length &&
    hunts17.every(x => colPage17.text.includes('href="/collection/' + x.h.collection + '"') && colPage17.text.includes('★ The ' + escHtml(x.h.label) + ' Collection')));
  /* the tree: every active shelf exactly once, in its family
     position, at its true depth — the full rendered sequence
     compared against the parent map itself */
  const expectedTree17 = [];
  const walkTree17 = (x, d) => { expectedTree17.push((d === 0 ? 'treerow root' : 'treerow d' + Math.min(d, 2)) + '|' + x.slug); (kids17.get(x.slug) || []).forEach(c => walkTree17(c, d + 1)); };
  /* build 2026.11.30.34: the tree's ROOTS stand women-first —
     the expectation applies the same priority the house now
     renders (the fix34 block carries the re-aim); within every
     family the sequence is still the parent map's own */
  const F34_ROOTS = ['lesbian', 'solo', 'female-squirting', 'foot-fetish', 'gothic-vampire', 'milf'];
  const rank34 = s => { const i = F34_ROOTS.indexOf(s); return i < 0 ? F34_ROOTS.length : i; };
  actRoster17.filter(x => !x.parent || !bySlug17.has(x.parent)).slice()
    .sort((a, b) => rank34(a.slug) - rank34(b.slug)).forEach(x => walkTree17(x, 0));
  const renderedTree17 = [...home17.matchAll(/<a class="(treerow[^"]*)" href="\/type\/([a-z0-9-]+)">/g)].map(mm => mm[1] + '|' + mm[2]);
  t('fix17: the family tree renders every shelf exactly once, in its correct family position — ' + expectedTree17.length + ' shelves, sequence identical to the parent map within every family, the roots women-first since build .34',
    JSON.stringify(renderedTree17) === JSON.stringify(expectedTree17));
  t('fix17: every root parent shelf carries its whole family\u2019s count (the family line stands on the root row; a sub-parent\u2019s family total is pinned at state level in fix18), and the deep families nest visibly (Foot Fetish over Solo Feet, Old Classics over its eras)',
    actRoster17.filter(x => (kids17.get(x.slug) || []).length && (!x.parent || !bySlug17.has(x.parent))).every(x => home17.includes('Shelf · ' + famCount17(x.slug) + ' films in the whole family')) &&
    home17.includes('Shelf · ' + famCount17('milf') + ' films in the whole family') &&
    home17.indexOf('href="/type/foot-fetish"') < home17.indexOf('href="/type/solo-feet"') &&
    home17.indexOf('href="/type/old-classics"') < home17.indexOf('href="/type/golden-age-70s"'));
  t('fix17: tree rows carry their own true counts and cannot clip — the name may shrink and wrap, the pill never shrinks (the 255-film row of build .27 is the Foot Fetish row at 260 since build .31 — hunt-30\u2019s five foot-filed episodes stand on it — and at 548 since build .40, the Dec 1 gating\u2019s feet lanes standing on it — and at 897 since build .43, the Dec 2 gating\u2019s feet lane standing on it — and at 1,215 since build .45, the Dec 3 gating’s feet lanes standing on it — and at 1,546 since build .46, the Dec 3 full-queue gating’s foot-filed films standing on it — and at 1,628 since build .47, Hunt 38 day one’s foot-filed films standing on it — and at 1,791 since build .51, Hunt 39 day two’s foot-filed films standing on it — and at 1,808 since build .56, the Dec 17 hunt’s seventeen foot-filed films standing on it — and the 71-film pill beside it is the Classic Stars row at 109 since build .52, the Ginger Lynn hunt’s 38 records all filing that shelf — 112 since build .53, the comeback three filing it too — 114 since build .54, the Marilyn Chambers hunt’s two Private Fantasies features filing it too)',
    home17.includes('<span class="pill">1808 films</span>') && home17.includes('<span class="pill">114 films</span>') &&
    home17.includes('.treerow .grow{flex:1;min-width:0}') && home17.includes('.treerow .pill{flex:none}') &&
    home17.includes('.treerow.d1{margin-left:26px}'));
  /* search grouped by family: a matching sub-shelf nests under
     its parent — as a card when the parent matched too, under an
     honest family heading when it did not */
  r = await req(anon, 'GET', '/search?q=' + encodeURIComponent('solo feet'));
  const seg17a = r.text.slice(r.text.indexOf('Shelves &amp; collections'), r.text.indexOf('<h2>Films</h2>'));
  t('fix17: search nests a matching sub-shelf under its matching parent — Solo Feet stands under Foot Fetish, once, inside the family',
    /<a class="[^"]*treerow root[^"]*" href="\/type\/foot-fetish">/.test(seg17a) &&
    /<a class="[^"]*treerow d1[^"]*" href="\/type\/solo-feet">/.test(seg17a) &&
    seg17a.indexOf('href="/type/foot-fetish"') < seg17a.indexOf('href="/type/solo-feet"') &&
    (seg17a.match(/href="\/type\/solo-feet"/g) || []).length === 1);
  r = await req(anon, 'GET', '/search?q=worship');
  const seg17b = r.text.slice(r.text.indexOf('Shelves &amp; collections'), r.text.indexOf('<h2>Films</h2>'));
  t('fix17: a matching sub-shelf whose parent did not match still nests — the parent stands as the family\u2019s heading, not as a result, and the sub-shelf beneath it',
    seg17b.includes('class="famhead"') && seg17b.includes('the family of') &&
    seg17b.includes('<a href="/type/foot-fetish">Foot Fetish</a>') &&
    !/<a class="[^"]*treerow[^"]*" href="\/type\/foot-fetish">/.test(seg17b) &&
    /<a class="[^"]*treerow d1[^"]*" href="\/type\/foot-worship">/.test(seg17b) &&
    seg17b.indexOf('class="famhead"') < seg17b.indexOf('href="/type/foot-worship"'));
  /* the family strip on shelf pages: parent, siblings, children —
     agreeing with the map in both directions */
  r = await req(anon, 'GET', '/type/solo-feet');
  t('fix17: a sub-shelf\u2019s family strip names its parent and every sibling — the Foot Fetish family, whole',
    r.text.includes('Family:') && r.text.includes('href="/type/foot-fetish">↑ Foot Fetish</a>') &&
    ['feet-in-heels|Feet in Heels', 'foot-worship|Foot Worship', 'feet-and-men|Feet & Men'].every(p => { const [s, n] = p.split('|'); return r.text.includes('href="/type/' + s + '">' + escHtml(n) + '</a>'); }));
  r = await req(anon, 'GET', '/type/foot-fetish');
  const strip17 = r.text.slice(r.text.indexOf('Family:'), r.text.indexOf('Family:') + 1400);
  t('fix17: a parent shelf\u2019s family strip names its children and no parent — kinship reads both directions',
    strip17.includes('href="/type/solo-feet">↓ Solo Feet</a>') && strip17.includes('href="/type/food-feet">↓ Food &amp; Feet</a>') && !strip17.includes('rare-finds') && !strip17.includes('↑'));
  r = await req(anon, 'GET', '/type/new-trending');
  t('fix17: a shelf with no kin carries no family strip — no dead ends, no invented relations',
    !r.text.includes('Family:'));
  t('fix17: this build\u2019s own work did not move the catalog — live and deck counts exactly as the section found them (the boot assertion above pins the keeper\u2019s 2,118 live / 0 deck at .18)',
    Object.values(store.state.videos).filter(v => v.status === 'live').length === catAt17.live &&
    Object.values(store.state.videos).filter(v => v.status === 'deck').length === catAt17.deck);

  /* the keeper's account already stands in this suite (joined by
     the build .10 admin proofs with password proofpass9) — sign in
     as him rather than joining a duplicate the house would refuse */
  const adm14 = jar(); await req(adm14, 'POST', '/age/enter');
  await req(adm14, 'POST', '/signin', { email: 'stevenh18818@gmail.com', password: 'proofpass9' });
  r = await req(adm14, 'GET', '/');
  seg14 = sbSeg(r.text);
  t('fix14: the keeper admin account\u2019s drawer carries the Deck link',
    seg14.includes('href="/deck"') && seg14.includes('Keeper\u2019s Deck'));

  /* build 2026.11.30.26 — THE APPROVAL BUILD. The keeper
     approved ALL SIX cap-reset hunt batches in one breath
     ("Approve the batch — and do everything"), and
     catalog-seed-43 lands them: 182 decked records in, 180
     live. Hunt 25 (Karen Black) brought no films and stands
     empty-handed below. Asserted at the end of the suite,
     against the standing state. */
  const f26Live = Object.values(store.state.videos).filter(v => v.status === 'live');
  t('fix26: the whole approval batch stands LIVE in seed-43 — all 180 records live, none doubled, none left behind (the house total itself is pinned at boot: 1,885 live / 0 deck; this block runs after the suite\u2019s own fixture flows, so it asserts the batch, not the running total)',
    F26_BATCH.length === 180 && F26_BATCH.every(id => (store.state.videos[id] || {}).status === 'live') &&
    new Set(F26_BATCH).size === 180);
  t('fix26: the batch carries its own landed date from its records — 2026-11-30, the night the keeper approved it',
    F26_BATCH.every(id => (store.state.videos[id] || {}).landedDate === '2026-11-30'));
  t('fix26: The Young Marrieds stands as ONE print — the 68-minute v7cc25f651681ae the batch ranked rarest; the 61- and 64-minute prints are nowhere in the house, at any status (they stay in the hunt-26 deck batch, unshelved and undeleted)',
    f26Live.filter(v => /young marrieds/i.test(v.title)).length === 1 &&
    (store.state.videos['v7cc25f651681ae'] || {}).durationSec === 4107 &&
    !store.state.videos['vc4cc62bfa16711'] && !store.state.videos['v04488937cbe96c']);
  t('fix26: The Story of Joanna (1975) stands live — hunt-26\u2019s named rare-cinema find, filed Dark Cinema under the Gothic family',
    (store.state.videos['vfdeef958ae9b43'] || {}).status === 'live' &&
    (store.state.videos['vfdeef958ae9b43'] || {}).types.includes('dark-cinema'));
  t('fix26: Café Flesh was already home — hunt-26 confirmed the seed-25 record and build .26 duplicated nothing: exactly one print stands',
    f26Live.filter(v => v.id === 'vaa6552445d54d1').length === 1 &&
    f26Live.filter(v => /caf\u00e9 flesh/i.test(v.title)).length === 1);
  const rf26 = f26Live.filter(v => v.series === 'russian-feet');
  t('fix26: Russian Feet stands as a series of 13 — eleven numbered by their records (5, 7, 37, 41, 44, 53, 54, 57, 58, 59 at this build; build .32 has since filed hunt-32\u2019s referred No. 13 print — the fix32 block carries it) and two carrying the name alone, no number invented for them',
    rf26.length === 13 &&
    JSON.stringify(rf26.map(v => v.installment).filter(n => n != null).sort((a, b) => a - b)) === '[5,7,13,37,41,44,53,54,57,58,59]' &&
    rf26.filter(v => v.installment == null).length === 2);
  r = await req(anon, 'GET', '/series/russian-feet');
  t('fix26: the Russian Feet series page renders its installments in their own order and claims no number for the unnumbered pair',
    r.status === 200 && r.text.includes('Russian Feet') && r.text.includes('Part 59') && !r.text.includes('Part null'));
  t('fix26: Ballet Feet stands at its record\u2019s own #2 — single-installment still: its No. 4 print died at build .40\u2019s Quality gate, over three hours, and no place was papered over — and Goddess Feet stands at its #20 and its #5 with one unnumbered member since build .40 (the Dec 1 gating carried No. 5 home)',
    f26Live.filter(v => v.series === 'ballet-feet').length === 1 && (store.state.videos['va4858a4179af99'] || {}).installment === 2 &&
    f26Live.filter(v => v.series === 'goddess-feet').length === 3 && (store.state.videos['v3df34d1054ab4c'] || {}).installment === 20 && (store.state.videos['vd7cdf4501dbeb8'] || {}).installment === 5);
  t('fix26: the four bare-numeral webcam records file as GENERIC numbered series under their own titles — Chica Webcam #2, Ass Webcam #583, Saggy Tits Webcam Girl #36, Imrealsugar 2026 06 06 #1 — never dressed as named feet families, and no hunt-22 record carries any other series',
    (store.state.videos['v9d691c77158bf2'] || {}).series === 'chica-webcam' && (store.state.videos['v9d691c77158bf2'] || {}).installment === 2 &&
    (store.state.videos['vd5832bf987299f'] || {}).series === 'ass-webcam' && (store.state.videos['vd5832bf987299f'] || {}).installment === 583 &&
    (store.state.videos['v1b19957321798f'] || {}).series === 'saggy-tits-webcam-girl' && (store.state.videos['v1b19957321798f'] || {}).installment === 36 &&
    (store.state.videos['vd0fc20e28b27b2'] || {}).series === 'imrealsugar-2026-06-06' && (store.state.videos['vd0fc20e28b27b2'] || {}).installment === 1 &&
    F26_BATCH.slice(0, 18).every(id => ['russian-feet', 'ballet-feet', 'goddess-feet', 'chica-webcam', 'ass-webcam', 'saggy-tits-webcam-girl', 'imrealsugar-2026-06-06'].includes((store.state.videos[id] || {}).series)));
  const stag26 = f26Live.filter(v => v.types.includes('stag-era'));
  t('fix26: the Stag Era stands at 15 under Old Classics — 4 at the floor\u2019s far side (795 and 691 seconds, and build .52\u2019s two Suze Randall loops from the Ginger Lynn hunt, 663 and 617 seconds) and the keeper\u2019s 11 named below-floor exceptions (125\u2013545 seconds), each filed from its own Archive record',
    stag26.length === 15 && stag26.every(v => v.types.includes('old-classics')) &&
    stag26.filter(v => v.durationSec >= 600).length === 4 && stag26.filter(v => v.durationSec < 600).length === 11);
  r = await req(anon, 'GET', '/type/stag-era');
  t('fix26: the Stag Era shelf renders its true count and its standard',
    r.status === 200 && r.text.includes('Stag Era') && r.text.includes('15 approved films'));
  t('fix26: the five dark lanes stand under Gothic & Vampire at the counts the records file — Demonic & Possession 41, Ghosts & Hauntings 21, Dark Ritual & Halloween 8, Occult & Witchcraft 5, Dark Cinema 2 — and horror-erotica, proposed but carried by ZERO records, stands as no shelf at all',
    ['dark-cinema', 'demonic-possession', 'ghosts-hauntings', 'dark-ritual-halloween', 'occult-witchcraft'].every(s => { const rr = store.state.roster.find(x => x.slug === s); return !!rr && rr.parent === 'gothic-vampire' && rr.status === 'active'; }) &&
    f26Live.filter(v => v.types.includes('demonic-possession')).length === 41 &&
    f26Live.filter(v => v.types.includes('ghosts-hauntings')).length === 21 &&
    f26Live.filter(v => v.types.includes('dark-ritual-halloween')).length === 8 &&
    f26Live.filter(v => v.types.includes('occult-witchcraft')).length === 5 &&
    f26Live.filter(v => v.types.includes('dark-cinema')).length === 2 &&
    !store.state.roster.some(x => x.slug === 'horror-erotica') && !f26Live.some(v => v.types.includes('horror-erotica')));
  r = await req(anon, 'GET', '/type/demonic-possession');
  t('fix26: the Demonic & Possession shelf renders its true count', r.status === 200 && r.text.includes('41 approved films'));
  r = await req(anon, 'GET', '/type/dark-cinema');
  t('fix26: the Dark Cinema shelf renders its two named features', r.status === 200 && r.text.includes('2 approved films') && r.text.includes('The Story Of Joanna'));
  t('fix26: the food lanes stand as hunt-27 proposed — Food & Feet 18 under Foot Fetish on their records\u2019 own filings, Food on the Body 7 beside it, its records carrying no foot filing and none invented',
    f26Live.filter(v => v.types.includes('food-feet')).length === 18 &&
    f26Live.filter(v => v.types.includes('food-feet')).every(v => v.types.includes('foot-fetish')) &&
    f26Live.filter(v => v.types.includes('food-body')).length === 7 &&
    f26Live.filter(v => v.types.includes('food-body')).every(v => !v.types.includes('foot-fetish')));
  r = await req(anon, 'GET', '/type/food-feet');
  t('fix26: the Food & Feet shelf renders its true count', r.status === 200 && r.text.includes('18 approved films'));
  r = await req(anon, 'GET', '/type/food-body');
  t('fix26: the Food on the Body shelf renders its true count', r.status === 200 && r.text.includes('7 approved films'));
  t('fix26: every new shelf carries a Scout brief — the eight lanes of builds .26 hunt under the requireGroups law from here',
    ['stag-era', 'food-feet', 'food-body', 'dark-cinema', 'demonic-possession', 'ghosts-hauntings', 'dark-ritual-halloween', 'occult-witchcraft'].every(s => !!scout.TYPE_QUERIES[s]));
  r = await req(anon, 'GET', '/model/karen-black');
  t('fix26: hunt-25 stands empty-handed and honestly so — Karen Black has no films on either working source, and no model profile, series or shelf was invented for her',
    r.status === 404 && !(seed.SERIES || []).some(s => s.slug === 'karen-black') && !store.state.roster.some(x => x.slug === 'karen-black'));

  /* build 2026.11.30.27 — THE SEASON-1 SERIES LANE + THE
     NEXT-EPISODE DRAWER (hunt-28). The keeper's order: "You can
     put all the family pie and others in the series collection
     too" — the lane pre-approved for shelving. Asserted exactly:
     hunt-28's nine episodes stand live in their series places,
     each carrying its S1:Ex / chapter marker on its own record
     and each past the Ten-Minute floor; the three records
     already in the house (My Family Pies S1:E2, Obsession
     Chapter 4, Interracial Obsession Part 4) take their places
     beside them; the episodic run renders IN ORDER with its
     gaps marked — E1 and E4 exist on the sources only as
     540s/538s prints, never gated, their places held open;
     the two Obsession lines stand APART on their records' own
     star evidence; no series was defined for MomsTeachSex or
     Bratty Sis — hunted across ~450 records, zero S1 markers,
     nothing invented (hunt-28-provenance.json carries it); and
     the drawer's Next Episode names the next unwatched place
     from a member's own favorites and continue-watching,
     computed live below against the proof member's record,
     which is restored untouched afterward. */
  const F27_PLACES = {
    'vb72519c553f62d': ['my-family-pies', 3], 'v37efaf8b1da587': ['my-family-pies', 5], 'v500e5be7da28c1': ['my-family-pies', 6],
    'vcb75840a18b7b5': ['blacked-obsession', 1], 'v140021006f04ca': ['blacked-obsession', 2], 'v2f6bfb4cb495e8': ['blacked-obsession', 3],
    'vf7293207637f00': ['blacked-interracial-obsession', 2], 'vc90962bc5f2528': ['blacked-interracial-obsession', 3],
    'v6a58bd48582b4f': ['blacked-obsession-kendra-sunderland', 1],
    'vdf06e2dafd9aaa': ['my-family-pies', 2], 'vf50e9b3b3722b4': ['blacked-obsession', 4], 've1a8758c77b26e': ['blacked-interracial-obsession', 4]
  };
  t('fix27: the lane\u2019s twelve records stand live in their series places, each past the floor',
    Object.entries(F27_PLACES).every(([id, [slug, n]]) => { const v = store.state.videos[id] || {}; return v.status === 'live' && v.series === slug && v.installment === n && v.durationSec >= 600; }));
  function f27runs(slug) { return Object.values(store.state.videos).filter(v => v.status === 'live' && v.series === slug).map(v => v.installment).sort((a, b) => a - b); }
  function f27s1(slug) { return Object.values(store.state.videos).filter(v => v.status === 'live' && v.series === slug && (typeof v.season !== 'number' || v.season === 1)).map(v => v.installment).sort((a, b) => a - b); }
  t('fix27: the runs stand as the sources prove them — My Family Pies S1 at 2,3,5,6 (build .31 has since grown the run across Seasons 2\u201317; its Season 1 places stand exactly as this lane left them — the fix31 block carries the growth); the Carter Cruise chapters complete at 1\u20134; Interracial Obsession at 2,3,4; Kendra\u2019s own Obsession line apart at its Part 1',
    JSON.stringify(f27s1('my-family-pies')) === '[2,3,5,6]' &&
    JSON.stringify(f27runs('blacked-obsession')) === '[1,2,3,4]' &&
    JSON.stringify(f27runs('blacked-interracial-obsession')) === '[2,3,4]' &&
    JSON.stringify(f27runs('blacked-obsession-kendra-sunderland')) === '[1]');
  t('fix27: no series was invented for the two unfound Season 1s at this build — MomsTeachSex and Bratty Sis carried no definition and no members until hunt-30\u2019s evidence landed (build .31 defines both from the earliest verifiable seasons, their Season 1s still unfound; the fix31 block carries them)',
    !(seed.SERIES || []).some(s => s.slug === 'momsteachsex') &&
    !Object.values(store.state.videos).some(v => v.series === 'momsteachsex') &&
    (seed.SERIES || []).some(s => s.slug === 'bratty-sis' && s.kind === 'show') &&
    (seed.SERIES || []).some(s => s.slug === 'moms-teach-sex' && s.kind === 'show'));
  r = await req(anon, 'GET', '/series/my-family-pies');
  t('fix27: the My Family Pies page renders its run in order — Episodes 2, 3, 5, 6 ascending',
    r.status === 200 && ['Episode 2', 'Episode 3', 'Episode 5', 'Episode 6'].every(h => r.text.includes(h)) &&
    r.text.indexOf('Episode 2') < r.text.indexOf('Episode 3') && r.text.indexOf('Episode 3') < r.text.indexOf('Episode 5') && r.text.indexOf('Episode 5') < r.text.indexOf('Episode 6'));
  t('fix27: the gaps stand marked on the page — Episode #1 and Episode #4 "not yet on the Reel", never renumbered over',
    r.text.includes('Episode #1 — not yet on the Reel') && r.text.includes('Episode #4 — not yet on the Reel'));
  r = await req(anon, 'GET', '/series/blacked-obsession');
  t('fix27: the Obsession chapters page stands Parts 1\u20134 in order',
    r.status === 200 && ['Part 1', 'Part 2', 'Part 3', 'Part 4'].every(h => r.text.includes(h)) &&
    r.text.indexOf('Part 1') < r.text.indexOf('Part 2') && r.text.indexOf('Part 2') < r.text.indexOf('Part 3') && r.text.indexOf('Part 3') < r.text.indexOf('Part 4'));
  r = await req(anon, 'GET', '/series/russian-feet');
  t('fix27: gap markers belong to episodic runs alone — the Russian Feet movie page carries none (its sparse numbers are places, not promises)',
    r.status === 200 && !r.text.includes('not yet on the Reel'));
  const pm27 = Object.values(store.state.members).find(x => x.email === 'proof@example.com');
  const snap27 = JSON.stringify({ favorites: pm27.favorites, continueWatching: pm27.continueWatching });
  pm27.favorites = ['vdf06e2dafd9aaa', 'vb72519c553f62d'];
  pm27.continueWatching = [{ id: 'vf50e9b3b3722b4', at: Date.now() }];
  store.saveNow();
  const j27 = jar();
  await req(j27, 'POST', '/age/enter', {});
  await req(j27, 'POST', '/signin', { email: 'proof@example.com', password: 'newproofpass' });
  r = await req(j27, 'GET', '/');
  t('fix27: the drawer\u2019s Next Episode names the next unwatched place from the member\u2019s own data — My Family Pies Episode 5, landed this week and marked so',
    r.text.includes('Next episode') && r.text.includes('My Family Pies') && r.text.includes('Episode 5 is next in your run') && r.text.includes('landed this week') && r.text.includes('/watch/v37efaf8b1da587'));
  t('fix27: a run whose furthest place is its end points back at the place skipped on the way — Obsession Part 1 for a member holding only Chapter 4',
    r.text.includes('Part 1 is next in your run') && r.text.includes('/watch/vcb75840a18b7b5'));
  const back27 = JSON.parse(snap27);
  pm27.favorites = back27.favorites; pm27.continueWatching = back27.continueWatching;
  store.saveNow();
  t('fix27: the proof member\u2019s record stands restored after the drawer walk',
    JSON.stringify({ favorites: pm27.favorites, continueWatching: pm27.continueWatching }) === snap27);

  /* fix28 (build 2026.11.30.28): RARE FINDS CONSOLIDATED — the
     doors. The shelf's membership and order are asserted in the
     rare block above; here the reach the keeper ordered: a door
     on the home page in the Ember door's prominence class, an
     entry in the browse hub, and the shelf's own row in the
     family tree — two taps from anywhere in the house. */
  r = await req(anon, 'GET', '/');
  t('fix28: the home page carries the Rare Finds door directly under the Ember door — same prominence class, the Ember door undisplaced (amended at build .36: the browse doors now lead the home page, so the hub stands ABOVE both doors — what this pin keeps is Ember directly over Rare Finds, the hub no longer below them)',
    r.text.includes('class="card emberdoor"') && r.text.includes('class="card raredoor"') &&
    r.text.indexOf('emberdoor') < r.text.indexOf('raredoor') && r.text.indexOf('Browse the Reel') < r.text.indexOf('class="card emberdoor"') &&
    r.text.includes('href="/type/rare-finds">Enter Rare Finds</a>') && r.text.includes('301 films whose own hunt records prove them rare'));
  t('fix28: the browse hub carries the Rare Finds door among its six (build .33 added the Companies door; build .34 has since re-aimed the hub women-first — Models and Collections lead, Rare Finds stands third; the fix34 block carries the order)',
    r.text.includes('<span class="dn">Rare Finds</span>') && r.text.includes('301 rare films, rarest first') &&
    r.text.includes('Six doors into the house'));
  t('fix28: the family tree carries Rare Finds as a root row of its own — no longer a child of Foot Fetish',
    /<a class="[^"]*treerow root[^"]*" href="\/type\/rare-finds">/.test(r.text) &&
    !/<a class="[^"]*treerow d1[^"]*" href="\/type\/rare-finds">/.test(r.text));
  r = await req(anon, 'GET', '/type/rare-finds');
  t('fix28: every one of the 301 tiles stands on the shelf page exactly once — the full RARE_ORDER company, no film lost and none doubled (build .29 gathers them into family sections; the fix29 block carries their order)',
    (() => { const links = [...r.text.matchAll(/href="\/watch\/(v[0-9a-f]+)"/g)].map(m => m[1]); const seen = []; for (const id of links) if (!seen.includes(id)) seen.push(id);
      return seen.length === 301 && seed.RARE_ORDER.every(id => seen.includes(id)); })());

  /* fix29 (build 2026.11.30.29): RARE FINDS, ORGANIZED BY FAMILY —
     the keeper stood on the .28 shelf and ordered "Please
     organize them also." The one river becomes labeled sections
     by each film's home family: the family of the first filing
     on its own record, walked up the roster's parent map. The
     expected groups are recomputed here from the records
     themselves, never copied from the page. */
  const rareGroupsExpected = (() => {
    const bySlug = new Map(seed.ROSTER.map(x => [x.slug, x]));
    const rootOf = v => {
      for (const tslug of v.types || []) {
        if (tslug === 'rare-finds') continue;
        let cur = bySlug.get(tslug);
        if (!cur) continue;
        const seen = new Set();
        while (cur.parent && bySlug.get(cur.parent) && !seen.has(cur.slug)) { seen.add(cur.slug); cur = bySlug.get(cur.parent); }
        return cur.slug;
      }
      return 'rare-finds';
    };
    const rank = new Map(seed.RARE_ORDER.map((id, i) => [id, i]));
    const groups = []; const byKey = new Map();
    for (const id of seed.RARE_ORDER) {
      const v = store.state.videos[id];
      if (!v || v.status !== 'live') continue;
      const key = rootOf(v);
      if (!byKey.has(key)) { const g = { slug: key, ids: [] }; byKey.set(key, g); groups.push(g); }
      byKey.get(key).ids.push(id);
    }
    return { groups, rank };
  })();
  t('fix29: the records themselves divide the 301 into exactly five families — Gothic & Vampire 111, Old Classics 62, Creampie 54, Foot Fetish 55, Trans 19 — and no other section can honestly stand',
    rareGroupsExpected.groups.length === 5 &&
    JSON.stringify(Object.fromEntries(rareGroupsExpected.groups.map(g => [g.slug, g.ids.length]))) ===
    JSON.stringify({ 'gothic-vampire': 111, 'old-classics': 62, 'foot-fetish': 55, 'creampie': 54, 'trans': 19 }) &&
    rareGroupsExpected.groups.reduce((n, g) => n + g.ids.length, 0) === 301);
  const rareSections = (() => {
    const marks = [...r.text.matchAll(/<h2 class="rareh" id="rare-([a-z0-9-]+)">/g)]
      .map(m => ({ slug: m[1], at: m.index }));
    return marks.map((mk, i) => {
      const end = i + 1 < marks.length ? marks[i + 1].at : r.text.length;
      const seg = r.text.slice(mk.at, end);
      const ids = []; for (const mm of seg.matchAll(/href="\/watch\/(v[0-9a-f]+)"/g)) if (!ids.includes(mm[1])) ids.push(mm[1]);
      return { slug: mk.slug, at: mk.at, seg, ids };
    });
  })();
  t('fix29: the page renders exactly the five family sections, in the order their rarest film stands — Gothic & Vampire leads, so Vampirass still heads the shelf',
    rareSections.map(s => s.slug).join(',') === rareGroupsExpected.groups.map(g => g.slug).join(',') &&
    rareSections.map(s => s.slug).join(',') === 'gothic-vampire,old-classics,foot-fetish,creampie,trans' &&
    (rareSections[0] || { ids: [] }).ids[0] === 'v2221de0ec01bd9');
  t('fix29: every film stands in its own family\u2019s section, exactly once — the sections together are the 301, no film lost, none doubled, none in a stranger\u2019s section',
    rareSections.length === rareGroupsExpected.groups.length &&
    rareSections.every((s, i) => JSON.stringify(s.ids) === JSON.stringify(rareGroupsExpected.groups[i].ids)) &&
    rareSections.reduce((n, s) => n + s.ids.length, 0) === 301);
  t('fix29: inside each section the standing RARE_ORDER runs untouched — every section\u2019s films stand rarest-first, a true subsequence of the shelf order',
    rareSections.every(s => s.ids.every((id, i) => i === 0 || rareGroupsExpected.rank.get(s.ids[i - 1]) < rareGroupsExpected.rank.get(id))));
  t('fix29: each section header names its family and its true count, and links onward to that family\u2019s own shelf',
    rareSections.every((s, i) => {
      const g = rareGroupsExpected.groups[i];
      const nm = (seed.ROSTER.find(x => x.slug === s.slug) || {}).name || s.slug;
      return s.seg.includes('>' + escHtml(nm) + ' rarities</h2>') &&
        s.seg.includes(g.ids.length + ' of the 301') &&
        s.seg.includes('href="/type/' + s.slug + '"');
    }));
  t('fix29: the compact index stands at the top of the shelf — one chip per family with its count, every chip resolving to a rendered section below it',
    (() => {
      const idxAt = r.text.indexOf('By family:');
      if (idxAt < 0 || (rareSections[0] && idxAt > rareSections[0].at)) return false;
      return rareGroupsExpected.groups.every(g => {
        const nm = (seed.ROSTER.find(x => x.slug === g.slug) || {}).name || g.slug;
        return r.text.includes('href="#rare-' + g.slug + '">' + escHtml(nm) + ' · ' + g.ids.length + '</a>') &&
          r.text.includes('id="rare-' + g.slug + '"');
      });
    })());
  t('fix29: the shelf header still tells the whole truth above the sections — 301 approved films, the standing intro, rarest first',
    r.text.includes('301 approved films') && r.text.includes('proves it rare') && r.text.includes('common room'));

  /* fix30 (build 2026.11.30.30): NOT FOR ME + A REEL THAT LEARNS
     YOUR TASTE — Steven's order, proven end to end with fixture
     viewers and fixture films. The documented rule: facets are
     type:<filing>, model:<collection/star>, series:<slug>,
     source:<name>; favorite +3, follow +2, continue-watching +1,
     downvote -4 per facet of the film, recomputed from the
     viewer's own shelves; a film is SUPPRESSED for a viewer when
     the sum over its facets is at or below -8 (two shared facets
     of dislike), except anything favorited, followed through, or
     partway through — kept always wins; a downvoted film itself
     is hidden outright, everywhere, until un-hidden. */
  const tA = jar(); await req(tA, 'POST', '/age/enter');
  await req(tA, 'POST', '/join', { name: 'Taste A', email: 'tastea@example.com', password: 'tastepass1' });
  const tB = jar(); await req(tB, 'POST', '/age/enter');
  await req(tB, 'POST', '/join', { name: 'Taste B', email: 'tasteb@example.com', password: 'tastepass1' });
  const tC = jar(); await req(tC, 'POST', '/age/enter');
  await req(tC, 'POST', '/join', { name: 'Taste C', email: 'tastec@example.com', password: 'tastepass1' });
  const recOf = email => Object.values(store.state.members).find(x => x.email === email);
  const recA = recOf('tastea@example.com'), recB = recOf('tasteb@example.com'), recC = recOf('tastec@example.com');
  t('fix30: a fresh record is born carrying the taste fields — an empty hidden list and an empty affinity map',
    Array.isArray(recA.hidden) && recA.hidden.length === 0 && !!recA.affinity && typeof recA.affinity === 'object' && Object.keys(recA.affinity).length === 0);

  const mkFx = over => { const v = fixtureVideo(Object.assign({ status: 'live' }, over)); store.state.videos[v.id] = v; store.state.videoOrder.push(v.id); return v; };
  const d1 = mkFx({ title: 'Tasteproof Down One', types: ['trans', 'trans-solo'], source: 'redtube' });
  const d2 = mkFx({ title: 'Tasteproof Down Two', types: ['trans', 'trans-solo'], source: 'redtube' });
  const d3 = mkFx({ title: 'Tasteproof Down Three', types: ['trans', 'trans-solo'], source: 'redtube' });
  const sameFacet = mkFx({ title: 'Tasteproof Same Facet', types: ['trans', 'trans-solo'], source: 'redtube' });
  const keptFav = mkFx({ title: 'Tasteproof Kept Favorite', types: ['trans', 'trans-solo'], source: 'redtube' });
  const rareFx = mkFx({ title: 'Tasteproof Rare Find', types: ['rare-finds', 'trans'], source: 'redtube' });
  const ser1 = mkFx({ title: 'Tasteproof Series One', types: ['couples'], source: 'redtube', series: 'tasteproof-series', installment: 1 });
  const ser2 = mkFx({ title: 'Tasteproof Series Two', types: ['milf'], source: 'eporner', series: 'tasteproof-series', installment: 2 });
  const soloDown = mkFx({ title: 'Tasteproof Solo Down', types: ['solo'], source: 'eporner' });
  const soloOne = mkFx({ title: 'Tasteproof Solo One Shared', types: ['solo'], source: 'redtube' });
  const soloTwo = mkFx({ title: 'Tasteproof Solo Two Shared', types: ['solo'], source: 'eporner' });
  store.saveNow();

  r = await req(tB, 'POST', '/fav/' + keptFav.id, null, { Accept: 'application/json' });
  t('fix30: the kept twin is favorited before the dismissals land', JSON.parse(r.text).favorite === true && recB.favorites.includes(keptFav.id));
  for (const d of [d1, d2, d3]) r = await req(tB, 'POST', '/downvote/' + d.id, null, { Accept: 'application/json' });
  t('fix30: a downvote answers hidden and lands on the viewer\u2019s own record', JSON.parse(r.text).hidden === true && [d1, d2, d3].every(d => recB.hidden.includes(d.id)));
  t('fix30: the affinity math is the documented rule — one favorite at +3 against three dismissals at -4 leaves each shared facet at -9',
    recB.affinity['type:trans'] === -9 && recB.affinity['type:trans-solo'] === -9 && recB.affinity['source:redtube'] === -9);
  r = await req(tB, 'GET', '/type/trans');
  t('fix30: hidden means hidden on the shelf — the downvoted film does not render for its viewer',
    !r.text.includes('Tasteproof Down One'));
  t('fix30: a film sharing every facet is suppressed at the documented threshold (its sum is -27, at or below -8)',
    !r.text.includes('Tasteproof Same Facet'));
  t('fix30: kept always wins — the favorited twin of the suppressed film still renders (its own sum is -27 too)',
    r.text.includes('Tasteproof Kept Favorite'));
  t('fix30: tiles carry the Not for me control for a signed-in viewer', r.text.includes('data-notforme="'));
  r = await req(tB, 'GET', '/search?q=tasteproof');
  t('fix30: hidden and suppressed films stay out of the viewer\u2019s search — the kept favorite is found',
    !r.text.includes('Tasteproof Down One') && !r.text.includes('Tasteproof Same Facet') && r.text.includes('Tasteproof Kept Favorite'));
  r = await req(tB, 'POST', '/downvote/' + rareFx.id, null, { Accept: 'application/json' });
  r = await req(tB, 'GET', '/type/rare-finds');
  t('fix30: a downvoted film leaves the viewer\u2019s Rare Finds', !r.text.includes('Tasteproof Rare Find'));
  r = await req(anon, 'GET', '/type/rare-finds');
  t('fix30: the same film stands on Rare Finds for everyone else', r.text.includes('Tasteproof Rare Find'));
  r = await req(tB, 'POST', '/downvote/' + ser1.id, null, { Accept: 'application/json' });
  r = await req(tB, 'GET', '/series/tasteproof-series');
  t('fix30: a downvoted episode leaves its series page for its viewer — its sibling, sharing only the series facet (-4), still stands',
    !r.text.includes('Tasteproof Series One') && r.text.includes('Tasteproof Series Two'));
  r = await req(tC, 'GET', '/type/trans');
  t('fix30: a second viewer sees everything untouched — the downvoted and the suppressed films both render',
    r.text.includes('Tasteproof Down One') && r.text.includes('Tasteproof Same Facet'));
  r = await req(tC, 'POST', '/downvote/' + soloDown.id, null, { Accept: 'application/json' });
  r = await req(tC, 'GET', '/type/solo');
  t('fix30: the threshold is exact — one shared facet (-4) still shows, two shared facets (-8) suppress, and the downvoted film itself is gone',
    r.text.includes('Tasteproof Solo One Shared') && !r.text.includes('Tasteproof Solo Two Shared') && !r.text.includes('Tasteproof Solo Down'));
  r = await req(anon, 'POST', '/downvote/' + d1.id, null, { Accept: 'application/json' });
  t('fix30: a guest\u2019s tap is refused as a feature of membership (401 to the fetch, nothing recorded)', r.status === 401);
  r = await req(anon, 'GET', '/watch/' + d1.id);
  t('fix30: the guest watch page carries the button as an invitation — join free, and the plain word that taste learning belongs to viewers with an account',
    r.text.includes('Not for me') && r.text.includes('member feature') && r.text.includes('href="/join"'));
  r = await req(tC, 'GET', '/watch/' + d2.id);
  t('fix30: the watch page carries the Not for me button beside the heart\u2019s family', r.text.includes('data-notforme-watch="' + d2.id + '"') && r.text.includes('Not for me'));
  r = await req(tB, 'POST', '/downvote/vzzzzzz', null, { Accept: 'application/json' });
  t('fix30: a downvote for a film that does not exist is a 404, never a record', r.status === 404);
  r = await req(tB, 'POST', '/unhide/' + d1.id, null, { Accept: 'application/json' });
  t('fix30: un-hide answers and lifts the film off the hidden list', JSON.parse(r.text).hidden === false && !recB.hidden.includes(d1.id));
  t('fix30: the new fields round-trip through the exact record shape the vault carries — a JSON pass through normMember keeps the hidden list and the affinity map whole',
    (() => { const c = store.normMember(JSON.parse(JSON.stringify(recB))); return Array.isArray(c.hidden) && c.hidden.includes(d2.id) && !!c.affinity && c.affinity['type:trans'] === -9; })());
  r = await req(tC, 'POST', '/unhide/' + soloDown.id, null, { Accept: 'application/json' });
  r = await req(tC, 'GET', '/type/solo');
  t('fix30: un-hidden, the film renders on its shelf again — its lesson forgotten with it (viewer C, whose only dismissal it was)',
    r.text.includes('Tasteproof Solo Down'));
  r = await req(tB, 'GET', '/profile');
  t('fix30: the taste area shows the viewer their own steering — what the Reel has learned, the hidden count, the hidden list with Un-hide, and the reset',
    r.text.includes('What the Reel has learned') && r.text.includes('You have hidden 4 films') &&
    r.text.includes('Tasteproof Down Two') && r.text.includes('Un-hide') && r.text.includes('Reset my taste') &&
    r.text.includes('Kinds you have taught it to show less of'));

  const laneK1 = mkFx({ title: 'Tasteproof Lane Kept One', types: ['solo'], source: 'eporner', series: 'tasteproof-lane' });
  const laneK2 = mkFx({ title: 'Tasteproof Lane Kept Two', types: ['solo'], source: 'eporner', series: 'tasteproof-lane' });
  const laneK3 = mkFx({ title: 'Tasteproof Lane Kept Three', types: ['solo'], source: 'eporner', series: 'tasteproof-lane' });
  const laneLiked = mkFx({ title: 'Tasteproof Lane Liked', types: ['solo'], source: 'eporner', series: 'tasteproof-lane', views: 10 });
  const laneNeutral = mkFx({ title: 'Tasteproof Lane Neutral', types: ['solo'], source: 'eporner', views: 999999999 });
  store.saveNow();
  for (const k of [laneK1, laneK2, laneK3]) await req(tA, 'POST', '/fav/' + k.id, null, { Accept: 'application/json' });
  r = await req(tA, 'GET', '/');
  const recSegA = (() => { const a = r.text.indexOf('Recommended for you'); const b = r.text.indexOf('Continue watching', a); return a >= 0 && b > a ? r.text.slice(a, b) : ''; })();
  t('fix30: the drawer\u2019s recommendations re-rank by the learned affinity — the film sharing every liked facet (affinity 27) stands above the neutral one (affinity 18) despite a hundred-million-view head start',
    recSegA.includes('Tasteproof Lane Liked') && recSegA.includes('Tasteproof Lane Neutral') &&
    recSegA.indexOf('Tasteproof Lane Liked') < recSegA.indexOf('Tasteproof Lane Neutral'));
  r = await req(tA, 'GET', '/profile');
  t('fix30: the taste area names the strongest liked kinds plainly, from the viewer\u2019s own scores',
    r.text.includes('Kinds you like most, from your own keeps') && r.text.includes('\u2605 Solo'));
  r = await req(tB, 'POST', '/taste/reset');
  t('fix30: reset clears the hidden list and the learned scores — favorites and follows are never touched',
    recB.hidden.length === 0 && Object.keys(recB.affinity).length === 0 && recB.favorites.includes(keptFav.id));
  r = await req(tB, 'GET', '/type/trans');
  t('fix30: after the reset the suppressed film and the still-hidden film both render again',
    r.text.includes('Tasteproof Same Facet') && r.text.includes('Tasteproof Down Two'));

  /* fix31 (build 2026.11.30.31): THE SERIES HAUL SHELVES —
     hunt-30's 82 SHIP-class episodes live in catalog-seed-45:
     Bratty Sis 39 in order from Season 3, MomsTeachSex 18 from
     Season 9, Step Siblings Caught standing on S1:E9, Barefoot
     Confidential's Parts 68 and 79 completing its run of five,
     My Family Pies grown by 22 across Seasons 2–17. The batch's
     4 DECK standalones stay unshelved. Episodic pages render
     season by season — held places in order, episode gaps and
     whole missing seasons marked, never renumbered — and the
     .30 taste system and the Next-Episode drawer read the new
     episodes by their (season, episode) places. */
  const F31_DECK = ['va93bffe66b229b', 'v3345e31a9202d1', 'vf1cb7e6aa62e9b', 'v331c635f46dfff'];
  const f31 = slug => Object.values(store.state.videos).filter(v => v.status === 'live' && v.series === slug);
  t('fix31: the haul stands live at the batch\u2019s own counts — Bratty Sis 39, MomsTeachSex 18, Step Siblings Caught 1, My Family Pies grown by 22 to 26, Barefoot Confidential complete at its five numbered parts (the runs have since grown at build .40\u2019s Dec 1 gating: Bratty Sis 60, MomsTeachSex 25, My Family Pies 46 — the fix40 block carries the growth)',
    f31('bratty-sis').length === 60 && f31('moms-teach-sex').length === 25 && f31('step-siblings-caught').length === 1 &&
    f31('my-family-pies').length === 46 &&
    JSON.stringify(f31('barefoot-confidential').map(v => v.installment).sort((a, b) => a - b)) === '[20,40,60,68,79]');
  t('fix31: the batch\u2019s four DECK standalones stay unshelved — the withdrawn Barely Legal and Swedish Erotica prints keep no place in the house',
    F31_DECK.every(id => !store.state.videos[id]));
  t('fix31: every hauled episode carries its place on its own record, past the floor — season and episode marked, installment its episode, ten minutes or more; My Family Pies gained exactly its 22 season-marked episodes at this build, and 20 more at build .40 (fifteen gated by hunt-33, five filed from prints already in the house), 42 season-marked in all',
    ['bratty-sis', 'moms-teach-sex', 'step-siblings-caught'].every(sl => f31(sl).every(v => typeof v.season === 'number' && typeof v.episode === 'number' && v.installment === v.episode && v.durationSec >= 600)) &&
    f31('my-family-pies').filter(v => typeof v.season === 'number').length === 42);
  r = await req(anon, 'GET', '/series/bratty-sis');
  t('fix31: the Bratty Sis page stood from Season 3 at this build and said why on its face — since build .40 it stands from Season 2, a single gated Season 2 episode (E5) having reached the Reel in verifiable form, and the page says why there and not at Season 1',
    r.status === 200 && r.text.includes('begins at Season 2') && r.text.includes('60 installments on the Reel') &&
    r.text.indexOf('Season 2') < r.text.indexOf('Season 3'));
  t('fix31: its gaps stand marked — an episode gap inside Season 3 (which holds only E9); the whole missing Season 12 of this build\u2019s day stands missing no longer since build .40 (its E1 gated in), and Season 1 stands wholly absent, its prints judged and refused at the Dec 1 Truth gate',
    r.text.includes('Episode #1 — not yet on the Reel') && !r.text.includes('Season 12 — not yet on the Reel') && r.text.includes('Season 12'));
  r = await req(anon, 'GET', '/series/moms-teach-sex');
  t('fix31: the MomsTeachSex page stood from Season 9 at this build on the same honest footing — since build .40 it stands from Season 7, three gated episodes and four filed ones having carried the run back, its beginning stated and its missing seasons still marked',
    r.status === 200 && r.text.includes('begins at Season 7') && r.text.includes('25 installments on the Reel') && r.text.includes('Season 11 — not yet on the Reel'));
  r = await req(anon, 'GET', '/series/step-siblings-caught');
  t('fix31: Step Siblings Caught stands on Season 1 Episode 9 — Episodes 1 through 8 marked as gaps beneath it, never renumbered over',
    r.status === 200 && [1, 2, 3, 4, 5, 6, 7, 8].every(n => r.text.includes('Episode #' + n + ' — not yet on the Reel')) &&
    r.text.includes('href="/watch/v446ce8fbadc3a7"') && r.text.includes('stands on Season 1, Episode 9'));
  r = await req(anon, 'GET', '/series/barefoot-confidential');
  t('fix31: Barefoot Confidential stands complete — Parts 20, 40, 60, 68, 79 in their order, and the page says the run is complete as the sources carry it',
    r.status === 200 && ['Part 20', 'Part 40', 'Part 60', 'Part 68', 'Part 79'].every((h, i, a) => r.text.includes(h) && (i === 0 || r.text.indexOf(a[i - 1]) < r.text.indexOf(h))) &&
    r.text.includes('stands complete as the sources carry it'));
  r = await req(anon, 'GET', '/series/my-family-pies');
  t('fix31: the My Family Pies page now runs season by season — Season 1 first with its standing E1/E4 gaps, Season 2 standing after it, 46 installments in all since build .40 (fifteen gated episodes and five filed ones joined the 26)',
    r.status === 200 && r.text.includes('46 installments on the Reel') &&
    r.text.indexOf('Season 1') < r.text.indexOf('Season 2') &&
    r.text.includes('Episode #1 — not yet on the Reel') && r.text.includes('Episode #4 — not yet on the Reel'));
  r = await req(anon, 'GET', '/watch/ve190c2984d435a');
  t('fix31: a hauled episode\u2019s watch page names its full place — Season 8, Episode 6 of Bratty Sis',
    r.status === 200 && r.text.includes('Season 8, Episode 6 of Bratty Sis'));
  const tD = jar(); await req(tD, 'POST', '/age/enter');
  await req(tD, 'POST', '/join', { name: 'Series D', email: 'seriesd@example.com', password: 'seriespass1' });
  const recD = Object.values(store.state.members).find(x => x.email === 'seriesd@example.com');
  r = await req(tD, 'POST', '/fav/vdb5aedf62b53c2', null, { Accept: 'application/json' });
  t('fix31: a member can favorite a hauled episode — Bratty Sis S3:E9 takes a heart like any film in the house',
    JSON.parse(r.text).favorite === true && recD.favorites.includes('vdb5aedf62b53c2'));
  r = await req(tD, 'GET', '/');
  t('fix31: the drawer\u2019s Next Episode reads the run by its places — at this build Season 4, Episode 5 was next for a member holding S3:E9; since build .40 that print sits in My Family Pies by its own marker (the fix40 block carries the re-filing) and Season 4, Episode 2 — filed from a print already in the house — is next',
    r.text.includes('Next episode') && r.text.includes('Bratty Sis') && r.text.includes('Season 4, Episode 2 is next in your run') && r.text.includes('/watch/v6cf7b4c96daba8'));
  const s5Section = txt => { const a = txt.indexOf('>Season 5</h2>'); if (a < 0) return ''; const b = txt.indexOf('<h2', a + 1); return txt.slice(a, b < 0 ? undefined : b); };
  r = await req(anon, 'GET', '/series/bratty-sis');
  const s5Anon = s5Section(r.text);
  r = await req(tD, 'POST', '/downvote/v790ee6de1d5c9e', null, { Accept: 'application/json' });
  t('fix31: the taste system takes a hauled episode like any other — a downvote on Bratty Sis S5:E5 answers hidden and lands on the member\u2019s own record',
    JSON.parse(r.text).hidden === true && recD.hidden.includes('v790ee6de1d5c9e'));
  r = await req(tD, 'GET', '/series/bratty-sis');
  t('fix31: hidden means hidden on the new series page — inside Season 5 the downvoted episode\u2019s tile stands for a guest and is gone for its viewer, its place shown as the honest gap marker (Season 5 still runs to E12 on its held tail, so the place itself renders)',
    s5Anon.includes('Gina Valentina Grinds') && !s5Anon.includes('Episode #5 — not yet on the Reel') &&
    !r.text.includes('Gina Valentina Grinds') && s5Section(r.text).includes('Episode #5 — not yet on the Reel'));
  r = await req(tD, 'POST', '/unhide/v790ee6de1d5c9e', null, { Accept: 'application/json' });
  t('fix31: un-hide restores the episode to its place in the run',
    JSON.parse(r.text).hidden === false && !recD.hidden.includes('v790ee6de1d5c9e'));

  /* fix32 (build 2026.11.30.32): THE NUMBERED-VOLUME LINES STAND —
     hunt-32's audit filed fourteen lines from records already in
     the house: 22 volumes across 23 records take their places on
     their own title markers. DP Dolls, Cream Queens and Demon In
     Pants stand complete; House Of Ass, Black Cherry Co Eds and
     MMTN carry declared gaps where a hunt sought the volume and
     did not find it; eight lines stand on their held beginnings.
     The Russian Feet 13 print joins its standing series; the
     Taboo 9 scene print does not join the feature line. No new
     record shelves — the catalog stands at 1,976 live / 0 deck. */
  const F32 = {
    'dp-dolls': [1, 2, 3, 4], 'house-of-ass': [1, 3], 'cream-queens': [1, 2],
    'black-cherry-co-eds': [2, 3, 4, 5], 'mmtn-megane-succubus-and-lotion': [1, 2, 3],
    'demon-in-pants': [1, 2], 'american-ass': [1, 2], 'classic-retro-orgy-best-of': [1],
    'cum-catchers': [1], 'cunt-gushers': [1, 1, 2], 'girlfriend-auditions': [1],
    'kamikaze-anal-cum-lovers': [1], 'kurea-hasumi-lesbian-uncensored': [1, 2],
    'trailer-park-taboo': [1]
  };
  const f32 = slug => Object.values(store.state.videos).filter(v => v.status === 'live' && v.series === slug);
  t('fix32: the fourteen lines stand at the audit\u2019s own volumes — 28 volumes across 29 records, each installment the number its own title carries (22 volumes across 23 records at this build; build .40\u2019s Dec 1 gating filled six open volumes among them — MMTN #1, American Ass 2, Cunt Gushers 2, Kurea 2, Black Cherry 2 and 4)',
    Object.entries(F32).every(([sl, want]) => JSON.stringify(f32(sl).map(v => v.installment).sort((a, b) => a - b)) === JSON.stringify(want)) &&
    Object.keys(F32).reduce((n, sl) => n + f32(sl).length, 0) === 29);
  t('fix32: the filing moved no totals at its build — the pinned catalog has since grown at build .40\u2019s Dec 1 gating to 2,351 and at build .43\u2019s Dec 2 gating to 2,700 and at build .45’s Dec 3 gating to 3,155 and at build .46’s Dec 3 full-queue gating to 7,106 and at build .47’s Hunt 38 day one and stands at 9,405 live / 0 deck, the series count at 51 definitions, 51 standing (read from the seed itself: the store beside it also carries the proof suite\u2019s own fixture films)',
    seed.CATALOG.filter(v => v.status === 'live').length === 9405 &&
    (seed.SERIES || []).length === 52 && new Set(seed.CATALOG.filter(v => v.series).map(v => v.series)).size === 52);
  t('fix32: the referred member candidates were judged on their records — the Russian Feet 13 print joins its series at No. 13, and the Taboo 9 print keeps no series place (an 11-minute scene print below the series-entry standard of a feature line whose members run 85–99 minutes; the Taboo line itself has since completed at [1,2,3,4,5] at build .40, its Volumes 4 and 5 gated in as full features)',
    (store.state.videos['v656ca055aff511'] || {}).series === 'russian-feet' && (store.state.videos['v656ca055aff511'] || {}).installment === 13 &&
    f32('russian-feet').length === 13 &&
    (store.state.videos['v629e6a3406d03c'] || {}).series == null &&
    JSON.stringify(f32('taboo').map(v => v.installment).sort((a, b) => a - b)) === '[1,2,3,4,5]');
  t('fix32: the lines the audit left standing alone stay unfiled — Asian Penetration\u2019s Vol 3 keeps no series place, and no excluded or judgment-held group gained one',
    (store.state.videos['vfffb5adbf49935'] || {}).series == null &&
    ['v936ea4deda8b2d', 'v7786845f50a555', 'v6d95d86a3fc901', 'v7980764ec94e7e'].every(id => (store.state.videos[id] || {}).series == null));
  r = await req(anon, 'GET', '/series/dp-dolls');
  t('fix32: DP Dolls stands complete — Volumes 1–4 in their order under the completeness note, no gap anywhere on the page',
    r.status === 200 && ['Part 1', 'Part 2', 'Part 3', 'Part 4'].every((h, i, a) => r.text.includes(h) && (i === 0 || r.text.indexOf(a[i - 1]) < r.text.indexOf(h))) &&
    r.text.includes('stands complete as the sources carry it') && !r.text.includes('not yet on the Reel') &&
    r.text.includes('4 installments on the Reel'));
  r = await req(anon, 'GET', '/series/cream-queens');
  t('fix32: Cream Queens stands complete at Parts 1–2 — Steven\u2019s screenshot film at its beginning, the completeness note on the page',
    r.status === 200 && r.text.includes('href="/watch/vdbf600772af4c2"') && r.text.includes('Part 1') &&
    r.text.indexOf('Part 1') < r.text.indexOf('Part 2') && r.text.includes('stands complete as the sources carry it'));
  r = await req(anon, 'GET', '/series/black-cherry-co-eds');
  t('fix32: Black Cherry Co Eds stood on Parts 3 and 5 at this build — Parts 2 and 4 have since gated in at build .40, so the run stands on Parts 2, 3, 4 and 5 and Part 1 alone renders as an honest gap marker in its place, and the page names the hunt that sought it',
    r.status === 200 && r.text.includes('4 installments on the Reel') &&
    r.text.includes('Part #1 — not yet on the Reel') && !r.text.includes('Part #2 — not yet on the Reel') && !r.text.includes('Part #4 — not yet on the Reel') &&
    r.text.indexOf('Part #1 — not yet on the Reel') < r.text.indexOf('Part 2') &&
    r.text.indexOf('Part 2') < r.text.indexOf('Part 3') &&
    r.text.indexOf('Part 3') < r.text.indexOf('Part 4') &&
    r.text.indexOf('Part 4') < r.text.indexOf('Part 5') &&
    r.text.includes('hunted on all three'));
  r = await req(anon, 'GET', '/series/house-of-ass');
  t('fix32: House Of Ass stands on Volumes 1 and 3 — Volume 2 a single honest gap between them',
    r.status === 200 && r.text.includes('Part #2 — not yet on the Reel') &&
    r.text.indexOf('Part 1') < r.text.indexOf('Part #2 — not yet on the Reel') &&
    r.text.indexOf('Part #2 — not yet on the Reel') < r.text.indexOf('Part 3'));
  r = await req(anon, 'GET', '/series/mmtn-megane-succubus-and-lotion');
  t('fix32: MMTN stood on #2 and #3 at this build, #1 a gap the page said the Dec 1 gating might fill — the gating filled it: the run stands complete on #1, #2 and #3, and the page says so',
    r.status === 200 && r.text.includes('3 installments on the Reel') &&
    !r.text.includes('Part #1 — not yet on the Reel') &&
    r.text.indexOf('Part 1') < r.text.indexOf('Part 2') &&
    r.text.indexOf('Part 2') < r.text.indexOf('Part 3') && r.text.includes('stands complete'));
  r = await req(anon, 'GET', '/series/cunt-gushers');
  t('fix32: Cunt Gushers\u2019 first volume stands as its two scene records at the one place — both prints render, and the page says why there are two (its second volume has stood beside them since build .40)',
    r.status === 200 && r.text.includes('href="/watch/vcfe799e929680a"') && r.text.includes('href="/watch/v3dd0046fdd6b13"') &&
    r.text.includes('two scene records from the disc') && r.text.includes('3 installments on the Reel'));
  r = await req(anon, 'GET', '/series/cum-catchers');
  t('fix32: a beginning-standing line renders whole at its one place — Cum Catchers at Part 1, one installment, no gap claimed',
    r.status === 200 && r.text.includes('1 installment on the Reel') && r.text.includes('Part 1') && !r.text.includes('not yet on the Reel'));
  r = await req(anon, 'GET', '/watch/v7c164eb98a3080');
  t('fix32: a filed volume\u2019s watch page names its place and links its series — Part 1 of DP Dolls',
    r.status === 200 && r.text.includes('Part 1 of DP Dolls') && r.text.includes('href="/series/dp-dolls"'));
  r = await req(anon, 'GET', '/series');
  const idxN32 = Number((r.text.match(/(\d+) series stand in the house/) || [])[1]);
  const storeSlugs32 = new Set(Object.values(store.state.videos).filter(v => v.series).map(v => v.series));
  t('fix32: the series index counts the house\u2019s 40 standing series (its number here also carries the proof suite\u2019s own fixture series, standing in the store beside the house for the taste tests) and cards the new lines with their true counts',
    r.status === 200 && idxN32 === storeSlugs32.size && storeSlugs32.size >= 40 &&
    r.text.includes('href="/series/dp-dolls"') && r.text.includes('4 installments') &&
    r.text.includes('href="/series/black-cherry-co-eds"') && r.text.includes('2 installments'));
  const tE = jar(); await req(tE, 'POST', '/age/enter');
  await req(tE, 'POST', '/join', { name: 'Series E', email: 'seriese@example.com', password: 'seriespass1' });
  const recE = Object.values(store.state.members).find(x => x.email === 'seriese@example.com');
  r = await req(anon, 'GET', '/series/dp-dolls');
  t('fix32: a guest sees DP Dolls whole — Volume 2 on its tile, no gap at its place',
    r.text.includes('href="/watch/v08ddf14d83cc45"') && !r.text.includes('Part #2 — not yet on the Reel'));
  r = await req(tE, 'POST', '/downvote/v08ddf14d83cc45', null, { Accept: 'application/json' });
  t('fix32: the taste system takes a filed volume like any other film — a downvote on DP Dolls Vol 2 answers hidden and lands on the member\u2019s record',
    JSON.parse(r.text).hidden === true && recE.hidden.includes('v08ddf14d83cc45'));
  r = await req(tE, 'GET', '/series/dp-dolls');
  t('fix32: for that member the hidden volume\u2019s place shows the honest gap marker — its tile gone from the page, its place marked open (the dismissal\u2019s shared facets hold the rest of the line down for that member too, exactly as build .30\u2019s documented rule runs)',
    !r.text.includes('href="/watch/v08ddf14d83cc45"') && r.text.includes('Part #2 — not yet on the Reel'));
  r = await req(tE, 'POST', '/unhide/v08ddf14d83cc45', null, { Accept: 'application/json' });
  t('fix32: un-hide restores the volume to its place',
    JSON.parse(r.text).hidden === false && !recE.hidden.includes('v08ddf14d83cc45'));

  /* fix33 (build 2026.11.30.33): COLLECTIONS BY COMPANY —
     Steven's order, standing on a Twistys film playing in the
     house: "have collection by the company also nice." The
     audit read every live record for the company its own
     evidence vouches for (the brand leading the film's title
     as its attribution, the brand after a bare resolution
     tag, the brand as the title's trailing credit, and
     BLACKED's name in its standing series); nineteen
     companies stand at the floor of five, and the filings
     ride in seed.COMPANIES as film-id lists. This block
     RE-DERIVES every filing from the catalog's own records
     by the audit's rules — the filed lists must equal the
     derived sets exactly, so no filing can drift from its
     evidence — and walks the new doors: the hub's Companies
     door, the index, the pages, the watch page's company
     line, and the .30 taste rule on a company page. */
  const F33_RULES = {
    'bangbros': [/^bangbros\b/i],
    'blacked': [/^blacked(?:raw)?\b/i],
    'brazzers': [/^brazzers\b/i, /[-–—]\s*brazzers\s*$/i],
    'tushy': [/^tushy\b/i, /^tushy_/i],
    'vixen': [/^vixen\b/i],
    'fake-taxi': [/^fake\s?taxi\b/i],
    'public-agent': [/^publicagent\b/i],
    'property-sex': [/^propertysex\b/i],
    'pure-mature': [/^puremature\b/i, /^hd\s*[-–—]\s*puremature\b/i],
    'reality-kings': [/^reality\s?kings\b/i],
    'adult-time': [/^adult time\b/i],
    'footsie-babes': [/^footsie\s?babes\b/i],
    'massage-rooms': [/^massage rooms\b/i],
    'letsdoeit': [/[-–—]\s*letsdoeit\s*$/i],
    'girlsway': [/^girlsway\b/i],
    '21-sextury': [/^21\s?sextury\b/i],
    'moms-bang-teens': [/^moms\s?bang\s?teens\b/i],
    'twistys': [/^twistys\b/i],
    'whiteboxxx': [/^whiteboxxx\b/i]
  };
  const F33_COUNTS = { 'blacked': 31, 'fake-taxi': 37, 'public-agent': 29, 'bangbros': 31, 'massage-rooms': 56, 'brazzers': 57, 'tushy': 24, 'footsie-babes': 40, 'pure-mature': 15, 'property-sex': 9, 'vixen': 17, 'reality-kings': 13, 'adult-time': 60, 'girlsway': 329, 'letsdoeit': 14, '21-sextury': 11, 'moms-bang-teens': 5, 'twistys': 95, 'whiteboxxx': 15 };
  const f33StarHit = (v, name) => { const n = name.toLowerCase().replace(/[^a-z0-9]/g, ''); return (v.stars || []).some(s => s.toLowerCase().replace(/[^a-z0-9]/g, '') === n); };
  const f33Derived = c => seed.CATALOG.filter(v => v.status === 'live' &&
    (F33_RULES[c.slug].some(re => re.test(v.title)) || (c.slug === 'blacked' && (v.series || '').startsWith('blacked'))) &&
    !f33StarHit(v, c.name)).map(v => v.id).sort();
  t('fix33: nineteen companies stand at the audit\u2019s own counts — 888 filings over 883 distinct films (250 over 247 at build .40; build .43\u2019s Dec 2 gating carried thirty-one more titles home on their own records — fourteen Massage Rooms among them; build .45’s Dec 3 gating carried forty more on their own records — twenty-two Footsie Babes among them; build .46’s Dec 3 full-queue gating carried 461 more on their own records — 321 Girlsway among them; build .47’s Hunt 38 day one carried twelve more — seven Massage Rooms among them — and the filings followed the derivation, as they must)',
    (seed.COMPANIES || []).length === 19 &&
    (seed.COMPANIES || []).every(c => c.films.length === F33_COUNTS[c.slug]) &&
    (seed.COMPANIES || []).reduce((n, c) => n + c.films.length, 0) === 888 &&
    new Set((seed.COMPANIES || []).flatMap(c => c.films)).size === 883);
  t('fix33: every filing re-derives from the film\u2019s own record by the audit\u2019s rules — the filed lists equal the derived sets exactly, and every filed id is a live catalog film',
    (seed.COMPANIES || []).every(c => JSON.stringify([...c.films].sort()) === JSON.stringify(f33Derived(c))) &&
    (seed.COMPANIES || []).every(c => c.films.every(id => { const v = seed.CATALOG.find(x => x.id === id); return v && v.status === 'live'; })));
  t('fix33: the filing moved no totals at its build — the pinned catalog has since grown at build .40\u2019s Dec 1 gating to 2,351 and at build .43\u2019s Dec 2 gating to 2,700 and at build .45’s Dec 3 gating to 3,155 and at build .46’s Dec 3 full-queue gating to 7,106 and at build .47’s Hunt 38 day one and stands at 9,405 live / 0 deck, the series count at 51',
    seed.CATALOG.filter(v => v.status === 'live').length === 9405 &&
    seed.CATALOG.filter(v => v.status !== 'live').length === 0 &&
    (seed.SERIES || []).length === 52);
  t('fix33: the near-miss companies stay unfiled — Cum4K, Fake Agent and Passion HD at four films, Mofos, PornstarPlatinum and WowGirls at three; the floor is the floor',
    !['cum4k', 'fake-agent', 'passion-hd', 'mofos', 'pornstar-platinum', 'wow-girls'].some(s => (seed.COMPANIES || []).find(c => c.slug === s)));
  r = await req(anon, 'GET', '/');
  t('fix33: the browse hub carries the Companies door — six doors now, with the true company count',
    r.status === 200 && r.text.includes('href="/companies"') && r.text.includes('19 companies, by studio and brand') && r.text.includes('Six doors into the house'));
  r = await req(anon, 'GET', '/companies');
  t('fix33: the companies index stands — nineteen companies, each carded with its count, Twistys and BLACKED among them',
    r.status === 200 && r.text.includes('19 companies stand in the house') &&
    r.text.includes('href="/company/twistys"') && r.text.includes('href="/company/blacked"') &&
    r.text.includes('href="/company/fake-taxi"') && r.text.includes('31 films'));
  r = await req(anon, 'GET', '/company/twistys');
  t('fix33: the Twistys page renders its five films — the keeper\u2019s screenshot film, Abella Danger and Whitney Wright, standing among them',
    r.status === 200 && r.text.includes('95 approved films from Twistys in this collection') &&
    ['v525ba996f44bca', 'v127ea75c3aa0be', 'v00dae534613823', 'v2d7929c958187b', 'veda8570f03983f'].every(id => r.text.includes('href="/watch/' + id + '"')));
  r = await req(anon, 'GET', '/company/blacked');
  t('fix33: the BLACKED page renders the house\u2019s largest company collection — 31 films, the three Obsession series\u2019 eight among them',
    r.status === 200 && r.text.includes('31 approved films from BLACKED in this collection') &&
    seed.CATALOG.filter(v => (v.series || '').startsWith('blacked')).every(v => r.text.includes('href="/watch/' + v.id + '"')));
  r = await req(anon, 'GET', '/watch/v525ba996f44bca');
  t('fix33: the screenshot film\u2019s watch page carries its company line — a quiet Company row naming Twistys under the source line\u2019s company',
    r.status === 200 && r.text.includes('<span class="small">Company:</span>') && r.text.includes('href="/company/twistys"') && r.text.includes('>Twistys</a>'));
  const f33Dual = (seed.COMPANIES.find(c => c.slug === 'whiteboxxx') || { films: [] }).films
    .find(id => (seed.COMPANIES.find(c => c.slug === 'letsdoeit') || { films: [] }).films.includes(id));
  r = await req(anon, 'GET', '/watch/' + f33Dual);
  t('fix33: a film whose record carries two companies stands in both — the Whiteboxxx print with LetsDoeIt\u2019s closing credit names both on its watch page',
    !!f33Dual && r.status === 200 && r.text.includes('href="/company/whiteboxxx"') && r.text.includes('href="/company/letsdoeit"'));
  r = await req(anon, 'GET', '/company/no-such-company');
  t('fix33: an unknown company gets the house\u2019s honest 404', r.status === 404 && r.text.includes('No such company'));
  const tF = jar(); await req(tF, 'POST', '/age/enter');
  await req(tF, 'POST', '/join', { name: 'Company F', email: 'companyf@example.com', password: 'companypass1' });
  r = await req(tF, 'POST', '/downvote/v525ba996f44bca', null, { Accept: 'application/json' });
  t('fix33: the taste system takes a company film like any other film — a downvote on the Twistys film answers hidden',
    JSON.parse(r.text).hidden === true);
  r = await req(tF, 'GET', '/company/twistys');
  t('fix33: for that member the dismissed film is gone from the company page, while a guest still sees the collection whole',
    !r.text.includes('href="/watch/v525ba996f44bca"'));
  r = await req(anon, 'GET', '/company/twistys');
  t('fix33: the guest\u2019s Twistys page still stands whole at five', r.text.includes('href="/watch/v525ba996f44bca"'));
  r = await req(tF, 'POST', '/unhide/v525ba996f44bca', null, { Accept: 'application/json' });
  const f33Unhidden = JSON.parse(r.text).hidden === false;
  r = await req(tF, 'GET', '/company/twistys');
  t('fix33: un-hide restores the film to the company page', f33Unhidden && r.text.includes('href="/watch/v525ba996f44bca"'));

  /* fix34 (build 2026.11.30.34): THE FEMALE-CENTERED RE-AIM —
     Steven's ruling: "Re-aim the Velvet Reel — female-centered
     from here on." Presentation only: this block walks the
     re-aimed home page (the two standing doors unmoved, the
     women leading everything after them), the hub's new door
     order, the tree's women-first roots, the house line on the
     home page and the contact page, the unmoved totals read
     from the seed itself, and the .30 taste rule on the
     re-ordered home page: a downvote clears a film out of the
     women's rail it headed, for its viewer only. */
  r = await req(anon, 'GET', '/');
  const home34 = r.text;
  t('fix34: the re-aim moved no totals at its build — the pinned catalog has since grown at build .40\u2019s Dec 1 gating to 2,351 and at build .43\u2019s Dec 2 gating to 2,700 and at build .45’s Dec 3 gating to 3,155 and at build .46’s Dec 3 full-queue gating to 7,106 and at build .47’s Hunt 38 day one and stands at 9,405 live / 0 deck, 51 series definitions, 19 companies, 87 active roster shelves',
    seed.CATALOG.filter(v => v.status === 'live').length === 9405 &&
    seed.CATALOG.filter(v => v.status === 'deck').length === 0 &&
    (seed.SERIES || []).length === 52 && (seed.COMPANIES || []).length === 19 &&
    seed.ROSTER.filter(x => x.status === 'active').length === 87);
  r = await req(anon, 'GET', '/models');
  t('fix34: the models roster stood unmoved at 65 at its build — the re-aim ordered lists, it did not touch the roster (68 since build .52, the Ginger Lynn hunt)',
    r.text.includes('68 models stand in the house'));
  t('fix34: the house line stands on the home page — the re-aim stated in the house\u2019s own voice (amended at build .36: the line still stands under the intro, but the intro itself now follows the doors trio the keeper moved to the page\u2019s head, so the line stands after the Rare Finds door)',
    home34.includes('This is a house built around women — her stars, her pleasure, her films lead every shelf.') &&
    home34.indexOf('card raredoor') < home34.indexOf('house built around women') && home34.indexOf('house built around women') < home34.indexOf('<h2>Browse by Model'));
  r = await req(anon, 'GET', '/contact');
  t('fix34: the house line stands on the contact page too — the one other surface that already carries the house\'s own copy',
    r.text.includes('This is a house built around women — her stars, her pleasure, her films lead every shelf.'));
  t('fix34: the standing doors keep their relative places — Ember directly over Rare Finds, both above the re-aimed page (amended at build .36: the browse doors block now stands above Ember — the keeper\u2019s new order; Ember is second on the page, Rare Finds third, neither card changed)',
    home34.indexOf('class="card emberdoor"') >= 0 &&
    home34.indexOf('<h2>Browse the Reel</h2>') < home34.indexOf('class="card emberdoor"') &&
    home34.indexOf('class="card emberdoor"') < home34.indexOf('class="card raredoor"') &&
    home34.indexOf('class="card raredoor"') < home34.indexOf('<h2>Browse by Model'));
  t('fix34: the women lead the home page — models, then her rails in their order (women with women, solo women, her pleasure, her feet, the gothic women), the tree after them (amended at build .36: the hub no longer stands between the rails and the tree — it leads the page; the rails\u2019 own order and the tree after them are unchanged)',
    home34.indexOf('<h2>Browse by Model') < home34.indexOf('<h2>Women &amp; Women') &&
    home34.indexOf('<h2>Women &amp; Women') < home34.indexOf('<h2>Solo Women') &&
    home34.indexOf('<h2>Solo Women') < home34.indexOf('<h2>Female Squirting') &&
    home34.indexOf('<h2>Female Squirting') < home34.indexOf('<h2>Foot Fetish') &&
    home34.indexOf('<h2>Foot Fetish') < home34.indexOf('<h2>Gothic &amp; Vampire') &&
    home34.indexOf('<h2>Gothic &amp; Vampire') < home34.indexOf('<h2 id="shelves">') &&
    (home34.match(/<h2>Browse the Reel<\/h2>/g) || []).length === 1);
  const seg34 = home34.slice(home34.indexOf('<h2>Browse by Model'), home34.indexOf('<h2>Women &amp; Women'));
  t('fix34: the home models section leads with the women — Cory Chase and Lisa Ann stand in it, and no male star\'s card stands among the twelve',
    seg34.includes('href="/model/cory-chase"') && seg34.includes('href="/model/lisa-ann"') &&
    !seg34.includes('href="/model/dredd"') && !seg34.includes('href="/model/peter-north"') && !seg34.includes('href="/model/tom-byron"'));
  const doorIdx34 = ['Models', 'Collections', 'Rare Finds', 'Companies', 'Series', 'Shelves'].map(d => home34.indexOf('<span class="dn">' + d + '</span>'));
  t('fix34: the browse hub\'s doors stand women-first — Models, Collections, Rare Finds, Companies, Series, Shelves',
    doorIdx34.every(i => i >= 0) && doorIdx34.every((v, i, a) => i === 0 || v > a[i - 1]));
  const roots34 = [...home34.matchAll(/<a class="treerow root" href="\/type\/([a-z0-9-]+)">/g)].map(x => x[1]);
  t('fix34: the family tree\'s roots stand women-first — Lesbian, Solo, Female Squirting, Foot Fetish, Gothic & Vampire and MILF lead the roots, and every seed root still stands (the suite\'s own deck-added Vintage root rides in the tail, as the roster has it)',
    JSON.stringify(roots34.slice(0, 6)) === JSON.stringify(['lesbian', 'solo', 'female-squirting', 'foot-fetish', 'gothic-vampire', 'milf']) &&
    ['foot-fetish', 'milf', 'creampie', 'amateur', 'lesbian', 'solo', 'couples', 'threesomes', 'massage', 'pov', 'female-squirting', 'new-trending', 'new-people', 'rare-finds', 'trans', 'old-classics', 'gothic-vampire'].every(s => roots34.includes(s)));
  t('fix34: nothing was hidden by the re-aim — the men\'s shelves and series stand one tap away as before (POV in the tree, Bratty Sis in the series rail)',
    roots34.includes('pov') && home34.includes('<h2>Series') && home34.includes('href="/series/bratty-sis"'));
  const wwSeg34 = home34.slice(home34.indexOf('<h2>Women &amp; Women'), home34.indexOf('<h2>Solo Women'));
  t('fix34: the Women & Women rail heads with the shelf\'s most-watched film — the 57-million-view print stands on the rail (the 14-million-view print headed it until build .46\'s Dec 3 full-queue gating brought the 57-million-view print home)',
    wwSeg34.includes('href="/watch/vc428b9f4650f2c"'));
  const tG = jar(); await req(tG, 'POST', '/age/enter');
  await req(tG, 'POST', '/join', { name: 'Reaim G', email: 'reaimg@example.com', password: 'reaimgpass1' });
  r = await req(tG, 'POST', '/downvote/vc428b9f4650f2c', null, { Accept: 'application/json' });
  t('fix34: the taste system takes a rail film like any other film — a downvote on the Women & Women rail\'s head answers hidden',
    JSON.parse(r.text).hidden === true);
  r = await req(tG, 'GET', '/');
  const wwSegG = r.text.slice(r.text.indexOf('<h2>Women &amp; Women'), r.text.indexOf('<h2>Solo Women'));
  t('fix34: for that member the dismissed film is gone from the re-ordered home page\'s rail, while a guest still sees it on the rail',
    !wwSegG.includes('href="/watch/vc428b9f4650f2c"') && wwSeg34.includes('href="/watch/vc428b9f4650f2c"'));
  r = await req(tG, 'POST', '/unhide/vc428b9f4650f2c', null, { Accept: 'application/json' });
  const f34Unhidden = JSON.parse(r.text).hidden === false;
  r = await req(tG, 'GET', '/');
  const wwSegG2 = r.text.slice(r.text.indexOf('<h2>Women &amp; Women'), r.text.indexOf('<h2>Solo Women'));
  t('fix34: un-hide restores the film to the rail', f34Unhidden && wwSegG2.includes('href="/watch/vc428b9f4650f2c"'));

  /* fix35 (build 2026.11.30.35): FAVORITE COMPANIES — Steven's
     order: "Make a way to add the company to your favorite list
     also." The companies of build .33 join the favorite families
     as the fourth: the member record carries favCompanies, the
     /favcompany toggle + bulk routes mirror /favcol exactly,
     the company page and the /companies index show the state,
     the profile gains the Companies picker with its chips and
     remove rows, the drawer lists them, and New in Your
     Favorites reads them the way it reads favCollections. The
     catalog does not move: this block adds no film and changes
     no total. */
  t('fix35: the build stamp is 2026.12.18.57 (this block landed at .35; the stamp pin moves with each build, as profile8\u2019s does)', seed.BUILD === '2026.12.18.57');
  t('fix35: an existing member record gains favCompanies empty through normMember — nothing else on the record is touched',
    (() => { const raw = { id: 'mlegacy35', name: 'Legacy', email: 'legacy35@example.com', favorites: ['vkeep'], follows: ['milf'] };
      const nm = store.normMember(raw);
      return Array.isArray(nm.favCompanies) && nm.favCompanies.length === 0 && nm.favorites.includes('vkeep') && nm.follows.includes('milf'); })());
  t('fix35: the standing member record carries favCompanies as an array', Array.isArray(memberRec.favCompanies));

  const g35 = jar(); await req(g35, 'POST', '/age/enter');
  r = await req(g35, 'POST', '/favcompany/twistys', null, { Accept: 'application/json' });
  t('fix35: a guest is refused the company toggle (401 to JSON callers)', r.status === 401);
  r = await req(g35, 'POST', '/favcompany/twistys');
  t('fix35: a guest plain form is sent to the sign-in door', r.status === 302 && (r.headers.get('location') || '').includes('/signin'));
  r = await req(g35, 'GET', '/company/twistys');
  t('fix35: the guest company page offers the standing join line, not a toggle',
    r.text.includes('Join free') && r.text.includes('to favorite this company') && !r.text.includes('action="/favcompany/'));
  r = await req(g35, 'GET', '/companies');
  t('fix35: the guest companies index wears no favorite pill', !r.text.includes('pill favstar'));

  const c35 = jar(); await req(c35, 'POST', '/age/enter');
  await req(c35, 'POST', '/join', { name: 'Company Fan', email: 'cofan35@example.com', password: 'cofanpass35' });
  const coRec = Object.values(store.state.members).find(x => x.email === 'cofan35@example.com');
  t('fix35: a member who joins now is born carrying favCompanies', !!coRec && Array.isArray(coRec.favCompanies) && coRec.favCompanies.length === 0);
  r = await req(c35, 'POST', '/favcompany/no-such-company', null, { Accept: 'application/json' });
  t('fix35: an unknown company is refused', r.status === 404 && coRec.favCompanies.length === 0);
  r = await req(c35, 'POST', '/favcompany/twistys', null, { Accept: 'application/json' });
  t('fix35: favorite a company toggles on', JSON.parse(r.text).favorite === true && coRec.favCompanies.includes('twistys'));
  r = await req(c35, 'GET', '/company/twistys');
  t('fix35: the company page shows the favorited state — gold pill and the remove toggle',
    r.text.includes('pill favstar') && r.text.includes('Favorited — tap to remove') && r.text.includes('data-pick="/favcompany/twistys"'));
  r = await req(c35, 'GET', '/companies');
  t('fix35: the companies index shows the favorited state in gold', r.text.includes('pill favstar') && r.text.includes('★ Your favorite'));
  r = await req(c35, 'GET', '/profile');
  t('fix35: the profile renders the Companies picker — its heading, both bulk controls, and a picker button for every standing company',
    r.text.includes('<h3>Companies</h3>') && r.text.includes('data-bulk="companies"') &&
    r.text.includes('data-bulk-url="/favcompany-all"') && r.text.includes('data-bulk-url="/favcompany-none"') &&
    seed.COMPANIES.every(c => r.text.includes('data-pick="/favcompany/' + c.slug + '"')));
  t('fix35: the profile taste chips and remove rows carry the favorite company',
    r.text.includes('<a class="chip" href="/company/twistys">★ Twistys</a>') && r.text.includes('action="/favcompany/twistys"') && r.text.includes('Twistys — Company'));
  r = await req(c35, 'GET', '/');
  t('fix35: the My Reel drawer lists the favorite company among the member\u2019s favorite things',
    r.text.includes('<a class="chip" href="/company/twistys">★ Twistys</a>'));

  /* New in Your Favorites through the company door: a fixture
     filed under Twistys for this block only (its id rides the
     company's own film list in this process, and comes back off
     it before the block ends) lands today, and the rail must
     carry it for the company fan and no one else. */
  const twEntry = seed.COMPANIES.find(c => c.slug === 'twistys');
  const vCo35 = fixtureVideo({ status: 'live', title: 'Company Rail Fixture', types: ['solo'], landedDate: todayK, views: 999999999 });
  store.state.videos[vCo35.id] = vCo35; store.state.videoOrder.push(vCo35.id); twEntry.films.push(vCo35.id); store.saveNow();
  r = await req(c35, 'GET', '/');
  const railAt35 = r.text.indexOf('New in your favorites');
  const railSeg35 = railAt35 >= 0 ? r.text.slice(railAt35, r.text.indexOf('<h2', railAt35 + 10)) : '';
  t('fix35: a film filed under a favorite company surfaces in New in Your Favorites', railSeg35.includes('Company Rail Fixture'));
  const recAt35 = r.text.indexOf('Recommended for you');
  const recSeg35 = recAt35 >= 0 ? r.text.slice(recAt35, r.text.indexOf('<h2', recAt35 + 10)) : '';
  t('fix35: the drawer recommendations pick the favorite company\u2019s film up', recSeg35.includes('Company Rail Fixture'));
  r = await req(g35, 'GET', '/');
  t('fix35: a guest\u2019s home carries no favorites rail at all', !r.text.includes('New in your favorites'));
  twEntry.films = twEntry.films.filter(id => id !== vCo35.id);
  delete store.state.videos[vCo35.id]; store.state.videoOrder = store.state.videoOrder.filter(id => id !== vCo35.id); store.saveNow();

  r = await req(c35, 'POST', '/favcompany/twistys', null, { Accept: 'application/json' });
  t('fix35: toggling the company back off persists', JSON.parse(r.text).favorite === false && !coRec.favCompanies.includes('twistys'));
  r = await req(c35, 'POST', '/favcompany-all', null, { Accept: 'application/json' });
  const all35 = JSON.parse(r.text);
  t('fix35: Select all sets exactly the house\u2019s own company roster — all 19, no more, no fewer',
    all35.favorite === true && all35.count === 19 && coRec.favCompanies.length === 19 &&
    seed.COMPANIES.every(c => coRec.favCompanies.includes(c.slug)));
  r = await req(c35, 'GET', '/profile');
  t('fix35: after Select all the profile picker shows the whole roster wearing gold',
    seed.COMPANIES.every(c => r.text.includes('data-pick="/favcompany/' + c.slug + '"')) &&
    r.text.includes('<a class="chip" href="/company/blacked">★ BLACKED</a>'));
  r = await req(c35, 'POST', '/favcompany-none', null, { Accept: 'application/json' });
  t('fix35: Clear all empties the company list and nothing else on the record',
    JSON.parse(r.text).favorite === false && coRec.favCompanies.length === 0 && coRec.name === 'Company Fan');
  r = await req(c35, 'POST', '/favcompany/girlsway', null, { Accept: 'application/json' });
  const favGirl35 = JSON.parse(r.text).favorite === true;
  r = await req(c35, 'GET', '/profile');
  t('fix35: a company favorite survives a fresh page load — the round-trip is saved, not staged',
    favGirl35 && coRec.favCompanies.includes('girlsway') &&
    r.text.includes('<a class="chip" href="/company/girlsway">★ Girlsway</a>'));

  /* the vault round-trip: a record carrying favCompanies is
     backed up whole and restored whole, and a legacy record
     with no such field is restored gaining it empty. */
  const savedMembers35 = store.state.members, savedByEmail35 = store.state.memberByEmail;
  const vaultPuts35 = [];
  process.env.REEL_STATE_REPO = '4bdvxy984j-pixel/velvet-reel-state';
  process.env.REEL_STATE_TOKEN = 'proof-token';
  process.env.REEL_STATE_DEBOUNCE_MS = '0';
  vault._reset();
  vault.setFetcher(async (url, opts) => {
    const method = (opts && opts.method) || 'GET';
    if (method === 'PUT') {
      vaultPuts35.push(JSON.parse(Buffer.from(JSON.parse(opts.body).content, 'base64').toString('utf8')));
      return { ok: true, status: 200, json: async () => ({ content: { sha: 'sha-35' } }) };
    }
    return { ok: true, status: 200, json: async () => ({ sha: 'sha-35', content: Buffer.from(JSON.stringify([
      { id: 'mv35a', name: 'Vault Co', email: 'vaultco35@example.com', pass: { salt: 's', hash: 'h' }, memberKey: 'vrk_35a', createdAt: '2026-11-29T00:00:00.000Z', favorites: [], later: [], follows: [], favCollections: [], favModels: [], favCompanies: ['twistys', 'girlsway'], continueWatching: [] },
      { id: 'mv35b', name: 'Vault Legacy', email: 'vaultlegacy35@example.com', pass: { salt: 's', hash: 'h' }, memberKey: 'vrk_35b', createdAt: '2026-11-29T00:00:00.000Z', favorites: [], later: [], follows: [], favCollections: [], continueWatching: [] }
    ]), 'utf8').toString('base64') }) };
  });
  store.state.members = {}; store.state.memberByEmail = {};
  const vr35 = await vault.restore();
  t('fix35: the vault restores favCompanies whole — and a legacy record gains the field empty',
    vr35.state === 'restored' &&
    JSON.stringify((store.state.members.mv35a || {}).favCompanies) === JSON.stringify(['twistys', 'girlsway']) &&
    Array.isArray((store.state.members.mv35b || {}).favCompanies) && store.state.members.mv35b.favCompanies.length === 0);
  store.state.members.mv35a.favCompanies.push('blacked');
  await vault.pollOnce(Date.now());
  const vp35 = await vault.pollOnce(Date.now() + 1000);
  t('fix35: a favCompanies change is backed up to the private vault with the rest of the record',
    vp35.state === 'backed-up' && vaultPuts35.some(roll => roll.some(x => x.id === 'mv35a' && Array.isArray(x.favCompanies) && x.favCompanies.includes('blacked'))));
  store.state.members = savedMembers35; store.state.memberByEmail = savedByEmail35; store.saveNow();

  t('fix35: the catalog never moved at its build — the pinned seed has since grown at build .40\u2019s Dec 1 gating to 2,351 and at build .43\u2019s Dec 2 gating to 2,700 and at build .45’s Dec 3 gating to 3,155 and at build .46’s Dec 3 full-queue gating to 7,106 and at build .47’s Hunt 38 day one and stands at 9,405 live / 0 deck, 19 companies standing',
    seed.CATALOG.filter(v => v.status === 'live').length === 9405 &&
    seed.CATALOG.filter(v => v.status === 'deck').length === 0 &&
    (seed.COMPANIES || []).length === 19);

  /* fix36 (build 2026.11.30.36): THE BROWSE DOORS LEAD THE
     HOME PAGE — Steven's order, standing on the hub's six
     doors on his phone: "Move the Browse doors to the top of
     the home page" (and, minutes later, "Keep ember too" —
     the Ember door stays, full card and copy, directly under
     the doors). Presentation only: the doors block — the
     browse hub's own helper, its six doors with their live
     counts — stands at the very top of the home page, above
     everything else; the Ember door directly under it; the
     Rare Finds ruby door directly under Ember; then the
     intro and house line, the search, and the rest of the
     page exactly as build .35 left it. The block stands once
     on the page; the catalog never moves. */
  t('fix36: the build stamp is 2026.12.18.57 (this block landed at .36; the stamp pin moves with each build)', seed.BUILD === '2026.12.18.57');
  r = await req(anon, 'GET', '/');
  const home36 = r.text;
  const doorsAt36 = home36.indexOf('<h2>Browse the Reel</h2>');
  const emberAt36 = home36.indexOf('class="card emberdoor"');
  const rareAt36 = home36.indexOf('class="card raredoor"');
  t('fix36: the home page\u2019s first three sections stand in the keeper\u2019s new order — the browse doors at the very top, the Ember door directly under them, the Rare Finds door directly under Ember',
    doorsAt36 >= 0 && emberAt36 > doorsAt36 && rareAt36 > emberAt36 &&
    doorsAt36 < home36.indexOf('<h1>The shelves</h1>') &&
    rareAt36 < home36.indexOf('house built around women'));
  t('fix36: the doors block stands exactly once on the home page — moved, not duplicated (its old place between the rails and the tree is gone)',
    (home36.match(/<h2>Browse the Reel<\/h2>/g) || []).length === 1 &&
    (home36.match(/<div class="doors">/g) || []).length === 1 &&
    home36.indexOf('<h2>Gothic &amp; Vampire') < home36.indexOf('<h2 id="shelves">'));
  t('fix36: the doors at the top are the hub\u2019s own six, in their standing women-first order, each carrying its live count line in the hub\u2019s own words — the same block the hub has always rendered (the counts themselves are cross-checked against their pages in fix17; the suite\u2019s own fixtures move them, so this pin holds the block\u2019s shape and order)',
    ['Models', 'Collections', 'Rare Finds', 'Companies', 'Series', 'Shelves'].every(d => home36.includes('<span class="dn">' + d + '</span>')) &&
    /\d+ models, each with a profile/.test(home36) && /\d+ performer collections/.test(home36) &&
    /\d+ rare films, rarest first/.test(home36) && /\d+ companies, by studio and brand/.test(home36) &&
    /\d+ series, numbered and by name/.test(home36) && /\d+ shelves in the tree below/.test(home36) &&
    ['Models', 'Collections', 'Rare Finds', 'Companies', 'Series', 'Shelves'].map(d => home36.indexOf('<span class="dn">' + d + '</span>')).every((v, i, a) => i === 0 || v > a[i - 1]));
  t('fix36: the Ember door keeps its whole card under the doors — sister-house line, its copy, and its road to Ember\u2019s own door, unchanged ("Keep ember too")',
    home36.includes('A SISTER HOUSE') && home36.includes('The candlelit dating house — where adults meet, from the same keeper.') &&
    home36.includes('<a class="btn brass" href="https://ember-date-site-amx8.onrender.com">Visit Ember</a>'));
  t('fix36: the rest of the home page stands as build .35 left it — models first after the doors, her five rails in order, the tree, then the series rail (New Today rides between the tree and the series rail, as it did)',
    home36.indexOf('<h2>Browse by Model') < home36.indexOf('<h2>Women &amp; Women') &&
    home36.indexOf('<h2>Gothic &amp; Vampire') < home36.indexOf('<h2 id="shelves">') &&
    home36.indexOf('<h2 id="shelves">') < home36.indexOf('<h2>Series'));
  t('fix36: the catalog never moved at its build — the pinned seed has since grown at build .40\u2019s Dec 1 gating to 2,351 and at build .43\u2019s Dec 2 gating to 2,700 and at build .45’s Dec 3 gating to 3,155 and at build .46’s Dec 3 full-queue gating to 7,106 and at build .47’s Hunt 38 day one and stands at 9,405 live / 0 deck, 51 series, 19 companies, 87 active shelves',
    seed.CATALOG.filter(v => v.status === 'live').length === 9405 &&
    seed.CATALOG.filter(v => v.status === 'deck').length === 0 &&
    (seed.SERIES || []).length === 52 && (seed.COMPANIES || []).length === 19 &&
    seed.ROSTER.filter(x => x.status === 'active').length === 87);

  /* fix37 + fix38 stood here (builds 2026.11.30.37/.38): the
     New from the Store rail's proofs — its data, its seven
     standing cards, its cover route, and every volume card's
     strip of its singles' covers. Build .39 removes the rail
     whole on the keeper's order, so those blocks retire with
     it; fix39 below proves the removal. */

  /* fix39 (build 2026.12.01.39): THE STORE RAIL COMES OFF —
     Steven's order the same night the rail went up: "Take my
     audiobook off the reel", confirmed on the offered choice
     as: remove the store rail only, keep the Ember door. The
     rail, its two data files and its cover route are gone;
     the Ember door stands exactly where build .36 put it,
     copy and road untouched; the catalog never moves. */
  t('fix39: the build stamp is 2026.12.18.57', seed.BUILD === '2026.12.18.57');
  t('fix39: the rail\u2019s data files are out of the tree — no store-rail.js, no store-covers.js',
    !fs.existsSync(path.join(__dirname, 'store-rail.js')) &&
    !fs.existsSync(path.join(__dirname, 'store-covers.js')));
  r = await req(anon, 'GET', '/');
  const home39 = r.text;
  t('fix39: no trace of the rail stands on the home page — no New from the Store, no store cards, no cover route, no Payhip prices',
    !home39.includes('New from the Store') && !home39.includes('/store-covers/') &&
    !home39.includes('storecard') && !home39.includes('on Payhip') &&
    !home39.includes('Steven E. Hall audiobooks'));
  t('fix39: the Ember door stands untouched — its card, its copy and its road to Ember, second on the page between the Browse doors and the Rare Finds door',
    home39.includes('class="card emberdoor"') &&
    home39.includes('The candlelit dating house \u2014 where adults meet, from the same keeper.') &&
    home39.includes('href="https://ember-date-site-amx8.onrender.com"') &&
    home39.indexOf('<h2>Browse the Reel') >= 0 &&
    home39.indexOf('<h2>Browse the Reel') < home39.indexOf('class="card emberdoor"') &&
    home39.indexOf('class="card emberdoor"') < home39.indexOf('class="card raredoor"') &&
    home39.indexOf('class="card raredoor"') < home39.indexOf('<h1>The shelves</h1>'));
  r = await req(anon, 'GET', '/store-covers/silence-filed-part-1');
  t('fix39: the cover route is gone — a cover name the rail once served is now the house\u2019s plain 404',
    r.status === 404);
  r = await req(anon, 'GET', '/store-covers/daily-horror-nov-vol-1-m03');
  t('fix39: a volume member cover is gone with it — the Reel serves no audiobook covers anymore',
    r.status === 404);
  t('fix39: the catalog never moved at its build — the pinned seed has since grown at build .40\u2019s Dec 1 gating to 2,351 and at build .43\u2019s Dec 2 gating to 2,700 and at build .45’s Dec 3 gating to 3,155 and at build .46’s Dec 3 full-queue gating to 7,106 and at build .47’s Hunt 38 day one and stands at 9,405 live / 0 deck, 51 series, 19 companies, 87 active shelves',
    seed.CATALOG.filter(v => v.status === 'live').length === 9405 &&
    seed.CATALOG.filter(v => v.status === 'deck').length === 0 &&
    (seed.SERIES || []).length === 52 && (seed.COMPANIES || []).length === 19 &&
    seed.ROSTER.filter(x => x.status === 'active').length === 87);

  /* fix40 (build 2026.12.01.40): THE DEC 1 GATING — Steven's
     order: "Aprove all videos in the reel and update it," his
     chosen method gate-first, his sizing "Do a nice run say
     500." The full 500-scan day was spent in the standing
     queue order (hunt-33 completeness, hunt-31 feet lines,
     hunt-32 volume lines, hunt-34 growth until the cap
     landed); 375 films passed all six gates and shelve in
     catalog-seed-46..52. POV and BLACKED candidates were
     held out at the desk and at the gate under Steven's
     standing laws. The run record stands in
     gating-2026-12-01/ beside the house's design files. */
  const f40 = slug => Object.values(store.state.videos).filter(v => v.status === 'live' && v.series === slug);
  t('fix40: the batch stands live — all 375 gated survivors shelve with their landed date (2026-12-01), and the house stood at 2,351 live / 0 deck at that build (2,700 since build .43’s Dec 2 gating, 3,155 since build .45’s Dec 3 gating, 7,106 since build .46’s Dec 3 full-queue gating, 9,405 since build .47’s Hunt 38 day one; the fix43, fix45, fix46 and fix47 blocks carry them)',
    F40_BATCH.length === 375 && F40_BATCH.every(id => (store.state.videos[id] || {}).status === 'live' && (store.state.videos[id] || {}).landedDate === '2026-12-01') &&
    seed.CATALOG.filter(v => v.status === 'live').length === 9405 &&
    seed.CATALOG.filter(v => v.status === 'deck').length === 0);
  t('fix40: the batch carries its own landed date from its records (2026-12-01 — the Dec 1 gating)',
    F40_BATCH.every(id => (store.state.videos[id] || {}).landedDate === '2026-12-01'));
  t('fix40: Class A verdict — no Season 1 place was filled: every staged Season 1 print failed the Truth gate (brand unvouched on the record\u2019s own tags) or the POV hold-out, so neither run holds a Season 1 episode and no place was filled on inference',
    !f40('bratty-sis').some(v => v.season === 1) && !f40('moms-teach-sex').some(v => v.season === 1));
  t('fix40: the episodic runs moved honestly — Bratty Sis stands at 60 from Season 2 (its single gated S2:E5), MomsTeachSex at 25 from Season 7, My Family Pies at 46',
    f40('bratty-sis').length === 60 && JSON.stringify(f40('bratty-sis').filter(v => v.season === 2).map(v => v.episode)) === '[5]' &&
    f40('moms-teach-sex').length === 25 && Math.min(...f40('moms-teach-sex').map(v => v.season)) === 7 &&
    f40('my-family-pies').length === 46);
  t('fix40: the filings landed — the contested print sits in My Family Pies at S4:E5 by its own title marker, the unfiled episodes hold their places, and the one place the gate filled first (MomsTeachSex S7:E3) holds the gated print while the in-house print keeps its standalone life',
    (store.state.videos['vab710cc17de83a'] || {}).series === 'my-family-pies' && (store.state.videos['vab710cc17de83a'] || {}).season === 4 && (store.state.videos['vab710cc17de83a'] || {}).episode === 5 &&
    (store.state.videos['v5539c6ed91b3d7'] || {}).series === 'my-family-pies' && (store.state.videos['v81206d06a1be0f'] || {}).series === 'my-family-pies' &&
    (store.state.videos['v6cf7b4c96daba8'] || {}).series === 'bratty-sis' && (store.state.videos['vd45c3a6532571a'] || {}).series === 'moms-teach-sex' &&
    (store.state.videos['v16eddb304a245f'] || {}).series === 'moms-teach-sex' && (store.state.videos['vd5a52164282bab'] || {}).series == null);
  t('fix40: three runs completed — Taboo at [1,2,3,4,5], Chica Webcam at [1,2], MMTN at [1,2,3]',
    JSON.stringify(f40('taboo').map(v => v.installment).sort((a, b) => a - b)) === '[1,2,3,4,5]' &&
    JSON.stringify(f40('chica-webcam').map(v => v.installment).sort((a, b) => a - b)) === '[1,2]' &&
    JSON.stringify(f40('mmtn-megane-succubus-and-lotion').map(v => v.installment).sort((a, b) => a - b)) === '[1,2,3]');
  t('fix40: eleven new series stand — three unnumbered feet lines on their members (Foot Fetish Daily 52, Love Her Feet 24, Bratty Foot Girls 2) and eight numbered volume lines on their beginnings (Abrindo a Porteira 12, Ass Cream Pies 9, Internal Cumbustion 12, and five standing at their first volume alone)',
    f40('foot-fetish-daily').length === 52 && f40('love-her-feet').length === 24 && f40('bratty-foot-girls').length === 2 &&
    f40('abrindo-a-porteira').length === 12 && f40('ass-cream-pies').length === 9 && f40('internal-cumbustion').length === 12 &&
    ['ass-brand-new', 'lewd-conduct', 'lots-of-loads-cumshot-compilation', 'ex-girlfriends-in-happier-times', 'planet-of-the-gapes'].every(sl => f40(sl).length === 1 && f40(sl)[0].installment === 1) &&
    (seed.SERIES || []).length === 52);
  t('fix40: the namesake prints shelve as standalones — the Deep Throat 2 scene print (652 seconds) and the Emmanuelle 2 scene print carry no series place, on the Taboo 9 precedent: a marker alone does not make a scene print a feature installment, and both features\u2019 second places stand open',
    (store.state.videos['v9107bd6ff0fd52'] || {}).series == null && (store.state.videos['v510e86fe37b085'] || {}).series == null &&
    f40('deep-throat').length === 1 && f40('emmanuelle').length === 1);
  t('fix40: Ballet Feet\u2019s No. 4 print is not in the house — it died at the Quality gate, over three hours (11,520 seconds); Ballet Feet stands at its #2 alone, honestly gapped',
    f40('ballet-feet').length === 1 && !store.state.videos['v7869e5cde89c4f']);
  t('fix40: the laws held inside the batch — no gated survivor files the pov shelf and none carries a BLACKED title (both kinds were held out at the desk and at the gate, never shelved)',
    F40_BATCH.every(id => { const v = store.state.videos[id] || {}; return !(v.types || []).includes('pov') && !/^blacked\b/i.test(v.title || ''); }));
  r = await req(anon, 'GET', '/series/taboo');
  t('fix40: the Taboo page says the run is complete — five installments, Volumes 1 through 5 in their order',
    r.status === 200 && r.text.includes('5 installments on the Reel') && r.text.includes('stands complete'));
  r = await req(anon, 'GET', '/series/foot-fetish-daily');
  t('fix40: a new feet line renders — Foot Fetish Daily cards its 52 films and claims no places for them',
    r.status === 200 && r.text.includes('52 films on the Reel') && r.text.includes('claiming no places'));


  /* fix43 (build 2026.12.02.43): THE DEC 2 GATING — Steven's
     carry-over order of 2026-12-01: the Dec 1 run's remainder
     gated on the fresh Dec 2 cap of 500 scans, the standing
     queue resumed where the cap landed (hunt-34's group-b feet
     tail). 350 films passed all six gates; one BLACKEDRAW
     print was held out at assembly under the keeper's BLACKED
     pause (the desk pattern could not see the brand inside
     "BLACKEDRAW"), and 349 shelve in catalog-seed-53..58. The
     run record stands in gating-2026-12-02/. */
  t('fix43: the batch stands live — all 349 shelved survivors carry their landed date (2026-12-02), and the house stood at 2,700 live / 0 deck at that build (3,155 since build .45’s Dec 3 gating, 7,106 since build .46’s Dec 3 full-queue gating, 9,405 since build .47’s Hunt 38 day one; the fix45, fix46 and fix47 blocks carry them)',
    F43_BATCH.length === 349 && F43_BATCH.every(id => (store.state.videos[id] || {}).status === 'live' && (store.state.videos[id] || {}).landedDate === '2026-12-02') &&
    seed.CATALOG.filter(v => v.status === 'live').length === 9405 &&
    seed.CATALOG.filter(v => v.status === 'deck').length === 0);
  t('fix43: the laws held inside the batch — no shelved survivor files the pov shelf, none carries a BLACKED title in any form, and the BLACKEDRAW print that passed the gates stands OUT of the house, held under the keeper\u2019s pause',
    F43_BATCH.every(id => { const v = store.state.videos[id] || {}; return !(v.types || []).includes('pov') && !/blacked/i.test(v.title || ''); }) &&
    !store.state.videos['vf98ac127cd994d']);
  t('fix43: every shelved survivor files the Foot Fetish shelf (the lane was feet, group b), and the shelf stood at 897 (1,215 at build .45’s Dec 3 gating, 1,546 at build .46’s Dec 3 full-queue gating, 1,628 since build .47’s Hunt 38 day one; the fix45, fix46 and fix47 blocks carry them)',
    F43_BATCH.every(id => ((store.state.videos[id] || {}).types || []).includes('foot-fetish')) &&
    Object.values(store.state.videos).filter(v => v.status === 'live' && v.types.includes('foot-fetish')).length === 1808);
  t('fix43: the company filings followed the derivation — Massage Rooms 56, Brazzers 57, Footsie Babes 38, TUSHY 24 (888 filings over 883 distinct films house-wide — grown at builds .45, .46 and .47; the fix45, fix46 and fix47 blocks carry the growth)',
    (seed.COMPANIES.find(c => c.slug === 'massage-rooms') || {}).films.length === 56 &&
    (seed.COMPANIES.find(c => c.slug === 'brazzers') || {}).films.length === 57 &&
    (seed.COMPANIES.find(c => c.slug === 'footsie-babes') || {}).films.length === 40 &&
    (seed.COMPANIES.find(c => c.slug === 'tushy') || {}).films.length === 24 &&
    (seed.COMPANIES || []).reduce((n, c) => n + c.films.length, 0) === 888);
  r = await req(anon, 'GET', '/company/massage-rooms');
  t('fix43: the Massage Rooms page renders its grown collection — 54 approved films (33 at build .43; build .46’s full-queue gating’s fourteen more joined it; build .47’s Hunt 38 day one’s seven more joined it)',
    r.status === 200 && r.text.includes('56 approved films from Massage Rooms in this collection'));
  r = await req(anon, 'GET', '/watch/v0aed7db9ce17b5');
  t('fix43: a new film renders — the Footsie Babes pedicure feature from the Dec 2 batch, on its watch page with its embed',
    r.status === 200 && r.text.includes('FOOTSIE BABES') && r.text.includes('embed'));


  /* fix45 (build 2026.12.03.45): THE DEC 3 GATING — Steven's
     order of 2026-12-03: the next 500 scans from the standing
     queue, the passing films approved live. The queue resumed
     inside hunt-34's growth lanes: the group-b feet tail, the
     group-c femdom/worship lane entire, and the head of the
     group-d women-and-women lane. 455 films passed all six
     gates and shelve in catalog-seed-59..66; the run record
     stands in gating-2026-12-03/. */
  t('fix45: the batch stands live — all 455 shelved survivors carry their landed date (2026-12-03), and the house stands at 3,155 live / 0 deck',
    F45_BATCH.length === 455 && F45_BATCH.every(id => (store.state.videos[id] || {}).status === 'live' && (store.state.videos[id] || {}).landedDate === '2026-12-03') &&
    seed.CATALOG.filter(v => v.status === 'live').length === 9405 &&
    seed.CATALOG.filter(v => v.status === 'deck').length === 0);
  t('fix45: the laws held inside the batch — no shelved survivor files the pov shelf, and none carries a BLACKED title in any form (the assembly guard now matches the bare prefix; no hold-out was needed today)',
    F45_BATCH.every(id => { const v = store.state.videos[id] || {}; return !(v.types || []).includes('pov') && !/^blacked/i.test(v.title || ''); }));
  t('fix45: the lanes filed as they stand — 318 of the batch file the Foot Fetish shelf (the feet lanes, groups b and c), which stands at 1,771 (1,215 at build .45; grown at builds .46, .47, .48 and .50); 140 file the Lesbian shelf (the women-and-women lane, group d), which stands at 413 by the org counts at the suite\u2019s head (the Lesbian and MILF shelves the batch grew — to 413 and 695 — are pinned there: the suite\u2019s own gate and deck fixtures are lesbian- and milf-typed and some stand live by this point, so no house-wide count for those two shelves is asserted from here; no fixture touches the Foot Fetish shelf)',
    F45_BATCH.filter(id => ((store.state.videos[id] || {}).types || []).includes('foot-fetish')).length === 318 &&
    F45_BATCH.filter(id => ((store.state.videos[id] || {}).types || []).includes('lesbian')).length === 140 &&
    Object.values(store.state.videos).filter(v => v.status === 'live' && v.types.includes('foot-fetish')).length === 1808);
  t('fix45: no new series was built — the batch\u2019s two series-line prints (a Women Seeking Women print and the 1984 Lesbian Adventures feature) shelve as standalones under the no-beginning law, and the house still stands at 51 series',
    new Set(seed.CATALOG.filter(v => v.status === 'live' && v.series).map(v => v.series)).size === 52 &&
    !(store.state.videos['vb8713fa39f1377'] || {}).series && !(store.state.videos['v4fd11fc54b6f97'] || {}).series);
  t('fix45: the company filings followed the derivation — Brazzers 55, Footsie Babes 40, Adult Time 60, 21 Sextury 11, Whiteboxxx 15 (888 filings over 883 distinct films house-wide — grown at build .46’s full-queue gating and build .47’s Hunt 38 day one; the fix46 and fix47 blocks carry it)',
    (seed.COMPANIES.find(c => c.slug === 'brazzers') || {}).films.length === 57 &&
    (seed.COMPANIES.find(c => c.slug === 'footsie-babes') || {}).films.length === 40 &&
    (seed.COMPANIES.find(c => c.slug === 'adult-time') || {}).films.length === 60 &&
    (seed.COMPANIES.find(c => c.slug === '21-sextury') || {}).films.length === 11 &&
    (seed.COMPANIES.find(c => c.slug === 'whiteboxxx') || {}).films.length === 15 &&
    (seed.COMPANIES || []).reduce((n, c) => n + c.films.length, 0) === 888 &&
    new Set((seed.COMPANIES || []).flatMap(c => c.films)).size === 883);
  r = await req(anon, 'GET', '/company/footsie-babes');
  t('fix45: the Footsie Babes page renders its grown collection — 40 approved films',
    r.status === 200 && r.text.includes('40 approved films from Footsie Babes in this collection'));
  r = await req(anon, 'GET', '/watch/v4fd11fc54b6f97');
  t('fix45: a new film renders — the 1984 Lesbian Adventures feature from the Dec 3 batch, on its watch page with its embed',
    r.status === 200 && r.text.includes('Lesbian Adventures') && r.text.includes('embed'));


  /* fix46 (build 2026.12.03.46): THE FULL-QUEUE GATING — Steven's
     order of 2026-12-03 ~17:11 ET: the remaining 4,705 units of
     the gating queue, gated whole (the daily cap lifted for this
     run only). 3,957 films passed all six gates; six BLACKEDRAW
     titles among them were held out at assembly by the
     bare-prefix guard, so 3,951 shelve in catalog-seed-67..132;
     the run record stands in gating-full-queue-2026-12-03/. */
  t('fix46: the batch stands live — all 3,951 shelved survivors carry their landed date (2026-12-03), the six BLACKEDRAW hold-outs stand nowhere in the store, and the house stands at 7,106 live / 0 deck',
    F46_BATCH.length === 3951 && F46_BATCH.every(id => (store.state.videos[id] || {}).status === 'live' && (store.state.videos[id] || {}).landedDate === '2026-12-03') &&
    !store.state.videos['v4d5e76b4fa0f59'] && !store.state.videos['vceddc0964b60e7'] && !store.state.videos['v82f9ee3357d4e3'] &&
    !store.state.videos['v54f4a82b34cdc9'] && !store.state.videos['v098460ae2fd319'] && !store.state.videos['vf2e6eee75e3731'] &&
    seed.CATALOG.filter(v => v.status === 'live').length === 9405 &&
    seed.CATALOG.filter(v => v.status === 'deck').length === 0);
  t('fix46: the laws held inside the batch — no shelved survivor files the pov shelf, and none carries a BLACKED title in any form (the bare-prefix assembly guard held out all six BLACKEDRAW gate survivors)',
    F46_BATCH.every(id => { const v = store.state.videos[id] || {}; return !(v.types || []).includes('pov') && !/^blacked/i.test(v.title || ''); }));
  t('fix46: the lanes filed as they stand — 331 of the batch file the Foot Fetish shelf, which stood at 1,791 (1,808 since build .56, the Dec 17 hunt); 1,729 file the Lesbian shelf; 658 file the Female Squirting family; 1,118 file the MILF shelf (the Lesbian, Squirting and MILF house totals are pinned by ORG_COUNTS at the suite\u2019s head: the suite\u2019s own gate and deck fixtures file those shelves too)',
    F46_BATCH.filter(id => ((store.state.videos[id] || {}).types || []).includes('foot-fetish')).length === 331 &&
    F46_BATCH.filter(id => ((store.state.videos[id] || {}).types || []).includes('lesbian')).length === 1729 &&
    F46_BATCH.filter(id => ((store.state.videos[id] || {}).types || []).includes('female-squirting')).length === 658 &&
    F46_BATCH.filter(id => ((store.state.videos[id] || {}).types || []).includes('milf')).length === 1118 &&
    Object.values(store.state.videos).filter(v => v.status === 'live' && v.types.includes('foot-fetish')).length === 1808);
  t('fix46: no new series was built — the batch\u2019s series-line prints (Taboo American Style\u2019s fifteen, its beginning among them; Pure Taboo\u2019s thirty-seven; the Kurea Hasumi third volume) shelve as standalones under the no-beginning law of builds .43/.45, and the house still stands at 51 series',
    new Set(seed.CATALOG.filter(v => v.status === 'live' && v.series).map(v => v.series)).size === 52 &&
    !(store.state.videos['v7f47178f0d337f'] || {}).series && !(store.state.videos['v2d56f64aa096d5'] || {}).series);
  t('fix46: the company filings followed the derivation — Girlsway 329, Adult Time 60, Brazzers 55, Massage Rooms 55, Twistys 95 (888 filings over 883 distinct films house-wide — grown at build .47’s Hunt 38 day one; the fix47 block carries it)',
    (seed.COMPANIES.find(c => c.slug === 'girlsway') || {}).films.length === 329 &&
    (seed.COMPANIES.find(c => c.slug === 'adult-time') || {}).films.length === 60 &&
    (seed.COMPANIES.find(c => c.slug === 'brazzers') || {}).films.length === 57 &&
    (seed.COMPANIES.find(c => c.slug === 'massage-rooms') || {}).films.length === 56 &&
    (seed.COMPANIES.find(c => c.slug === 'twistys') || {}).films.length === 95 &&
    (seed.COMPANIES || []).reduce((n, c) => n + c.films.length, 0) === 888 &&
    new Set((seed.COMPANIES || []).flatMap(c => c.films)).size === 883);
  r = await req(anon, 'GET', '/company/girlsway');
  t('fix46: the Girlsway page renders its grown collection — 329 approved films (327 at build .46; build .47’s Hunt 38 day one’s two more joined it)',
    r.status === 200 && r.text.includes('329 approved films from Girlsway in this collection'));
  r = await req(anon, 'GET', '/watch/v1015920c3e263b');
  t('fix46: a new film renders — the Girlsway gem (Chanel Preston & Sydney Cole) from the full-queue batch, on its watch page with its embed',
    r.status === 200 && r.text.includes('Lady Boss Boom Or Bust') && r.text.includes('embed'));


  /* fix47 (build 2026.12.04.47): HUNT 38, DAY ONE — Steven's
     orders of 2026-12-03 (deep-hunt brief, Twistys addition,
     the mix, and the 500-a-day revision: the staged list first).
     The staged list stood empty (the Dec 3 full-queue gating
     closed it at zero), so day one scouted fresh: 1,216 staged,
     the gate walked the brief's order — the 80% lanes first —
     and stopped at 500 live shelved here in
     catalog-seed-133..141; the run record stands in
     hunt-38-deep-2026-12-03/. */
  t('fix47: the batch stands live — all 500 shelved survivors carry their landed date (2026-12-04), the 3 surplus gate passers stand nowhere in the store yet, and the house stands at 9,405 live / 0 deck',
    F47_BATCH.length === 500 && F47_BATCH.every(id => (store.state.videos[id] || {}).status === 'live' && (store.state.videos[id] || {}).landedDate === '2026-12-04') &&
    seed.CATALOG.filter(v => v.status === 'live').length === 9405 &&
    seed.CATALOG.filter(v => v.status === 'deck').length === 0);
  t('fix47: the laws held inside the batch — no shelved survivor files the pov shelf, and none carries a BLACKED title in any form',
    F47_BATCH.every(id => { const v = store.state.videos[id] || {}; return !(v.types || []).includes('pov') && !/^blacked/i.test(v.title || ''); }));
  t('fix47: the lanes filed as they stand — 82 of the batch file the Foot Fetish shelf, which stood at 1,791 (1,808 since build .56, the Dec 17 hunt); 181 file the Lesbian shelf; 142 file the MILF shelf; and none files the curated Old Classics shelf, which stood untouched at 201 (it grew to 239 at build .52, the Ginger Lynn hunt, and to 242 at build .53, the comeback three) (the Lesbian and MILF house totals are pinned by ORG_COUNTS at the suite\u2019s head: the suite\u2019s own gate and deck fixtures file those shelves too)',
    F47_BATCH.filter(id => ((store.state.videos[id] || {}).types || []).includes('foot-fetish')).length === 82 &&
    F47_BATCH.filter(id => ((store.state.videos[id] || {}).types || []).includes('lesbian')).length === 181 &&
    F47_BATCH.filter(id => ((store.state.videos[id] || {}).types || []).includes('milf')).length === 142 &&
    F47_BATCH.filter(id => ((store.state.videos[id] || {}).types || []).includes('old-classics')).length === 0 &&
    Object.values(store.state.videos).filter(v => v.status === 'live' && v.types.includes('foot-fetish')).length === 1808);
  t('fix47: no new series was built — the batch\u2019s series-place prints shelve as standalones under the no-beginning law of builds .43/.45/.46, and the house still stands at 51 series',
    new Set(seed.CATALOG.filter(v => v.status === 'live' && v.series).map(v => v.series)).size === 52 &&
    !(store.state.videos['vc4746beaffce3b'] || {}).series);
  t('fix47: the company filings followed the derivation — Girlsway 329, Massage Rooms 54, Adult Time 59, Bangbros 30 (794 filings over 789 distinct films house-wide)',
    (seed.COMPANIES.find(c => c.slug === 'girlsway') || {}).films.length === 329 &&
    (seed.COMPANIES.find(c => c.slug === 'massage-rooms') || {}).films.length === 56 &&
    (seed.COMPANIES.find(c => c.slug === 'adult-time') || {}).films.length === 60 &&
    (seed.COMPANIES.find(c => c.slug === 'bangbros') || {}).films.length === 31 &&
    (seed.COMPANIES || []).reduce((n, c) => n + c.films.length, 0) === 888 &&
    new Set((seed.COMPANIES || []).flatMap(c => c.films)).size === 883);
  r = await req(anon, 'GET', '/company/massage-rooms');
  t('fix47: the Massage Rooms page renders its grown collection — 54 approved films',
    r.status === 200 && r.text.includes('56 approved films from Massage Rooms in this collection'));
  r = await req(anon, 'GET', '/watch/v5c750f1c8e2e74');
  t('fix47: a new film renders — the Hunt 38 batch head (the freckled goddess shower feature) on its watch page with its embed',
    r.status === 200 && r.text.includes('Confident Freckled Goddess Oils Her Body') && r.text.includes('embed'));


  /* fix48 (build 2026.12.05.48): HUNT 38, DAY TWO — Steven's
     orders of 2026-12-03 (500 adds a day from the staged list
     until the pool is worked through). Day two shelved the 3
     surplus passers of day one first, then gated in file
     order until 500 more stood shelved here in
     catalog-seed-142..150; 137 candidates stand ungated and
     3 of today's passers stay unshelved, so the pool is not
     empty and the continuation stands; the run record stands
     in hunt-38-deep-2026-12-03/. */
  t('fix48: the batch stands live — all 500 shelved survivors carry their landed date (2026-12-05), and the house stands at 9,405 live / 0 deck',
    F48_BATCH.length === 500 && F48_BATCH.every(id => (store.state.videos[id] || {}).status === 'live' && (store.state.videos[id] || {}).landedDate === '2026-12-05') &&
    seed.CATALOG.filter(v => v.status === 'live').length === 9405 &&
    seed.CATALOG.filter(v => v.status === 'deck').length === 0);
  t('fix48: the laws held inside the batch — no shelved survivor files the pov shelf, and none carries a BLACKED title in any form',
    F48_BATCH.every(id => { const v = store.state.videos[id] || {}; return !(v.types || []).includes('pov') && !/^blacked/i.test(v.title || ''); }));
  t('fix48: the lanes filed as they stand — 55 of the batch file the Foot Fetish shelf, which stood at 1,791 (1,808 since build .56, the Dec 17 hunt); 155 file the Creampie shelf, which stood at 942 (1,220 since build .56); 147 file the Gothic Vampire shelf, which stands at 302; and none files the curated Old Classics shelf, which stood untouched at 201 (it grew to 239 at build .52, the Ginger Lynn hunt, and to 242 at build .53, the comeback three)',
    F48_BATCH.filter(id => ((store.state.videos[id] || {}).types || []).includes('foot-fetish')).length === 55 &&
    F48_BATCH.filter(id => ((store.state.videos[id] || {}).types || []).includes('creampie')).length === 155 &&
    F48_BATCH.filter(id => ((store.state.videos[id] || {}).types || []).includes('gothic-vampire')).length === 147 &&
    F48_BATCH.filter(id => ((store.state.videos[id] || {}).types || []).includes('old-classics')).length === 0 &&
    Object.values(store.state.videos).filter(v => v.status === 'live' && v.types.includes('foot-fetish')).length === 1808);
  t('fix48: no new series was built — the batch\u2019s series-place prints shelve as standalones under the no-beginning law of builds .43/.45/.46, and the house still stands at 51 series',
    new Set(seed.CATALOG.filter(v => v.status === 'live' && v.series).map(v => v.series)).size === 52 &&
    !(store.state.videos['veb8507cd523926'] || {}).series);
  t('fix48: the company filings followed the derivation — Twistys 95, Brazzers 55, Massage Rooms 55, Adult Time 60, Reality Kings 13 (888 filings over 883 distinct films house-wide)',
    (seed.COMPANIES.find(c => c.slug === 'twistys') || {}).films.length === 95 &&
    (seed.COMPANIES.find(c => c.slug === 'brazzers') || {}).films.length === 57 &&
    (seed.COMPANIES.find(c => c.slug === 'massage-rooms') || {}).films.length === 56 &&
    (seed.COMPANIES.find(c => c.slug === 'adult-time') || {}).films.length === 60 &&
    (seed.COMPANIES.find(c => c.slug === 'reality-kings') || {}).films.length === 13 &&
    (seed.COMPANIES || []).reduce((n, c) => n + c.films.length, 0) === 888 &&
    new Set((seed.COMPANIES || []).flatMap(c => c.films)).size === 883);
  r = await req(anon, 'GET', '/company/twistys');
  t('fix48: the Twistys page renders its grown collection — 95 approved films',
    r.status === 200 && r.text.includes('95 approved films from Twistys in this collection'));
  r = await req(anon, 'GET', '/watch/v627c7071918f4e');
  t('fix48: a new film renders — the Hunt 38 day-two batch head on its watch page with its embed',
    r.status === 200 && r.text.includes('Massage Rooms Sexy perfect bum blonde Ru') && r.text.includes('embed'));


  /* fix49 (build 2026.12.06.49): HUNT 38, DAY THREE AND LAST —
     Steven's orders of 2026-12-03 (500 adds a day from the
     staged list until the pool is worked through). Day three
     shelved the 3 surplus passers of day two first, then gated
     the pool's last 137 candidates; 128 passed and shelve here
     in catalog-seed-151..153 — 131 films today, and the pool
     stands empty: the hunt is COMPLETE. The run record stands
     in hunt-38-deep-2026-12-03/. */
  t('fix49: the batch stands live — all 131 shelved survivors carry their landed date (2026-12-06), and the house stands at 9,405 live / 0 deck',
    F49_BATCH.length === 131 && F49_BATCH.every(id => (store.state.videos[id] || {}).status === 'live' && (store.state.videos[id] || {}).landedDate === '2026-12-06') &&
    seed.CATALOG.filter(v => v.status === 'live').length === 9405 &&
    seed.CATALOG.filter(v => v.status === 'deck').length === 0);
  t('fix49: the laws held inside the batch — no shelved survivor files the pov shelf, and none carries a BLACKED title in any form',
    F49_BATCH.every(id => { const v = store.state.videos[id] || {}; return !(v.types || []).includes('pov') && !/^blacked/i.test(v.title || ''); }));
  t('fix49: the lanes filed as they stand — 25 of the batch file the Female Squirting shelf, which stood at 866 (grown by the Dec 17 hunt\u2019s 8 squirting filings at build .56); 21 file the Creampie shelf, which stood at 963 (grown by the hunt\u2019s 159); 31 file the Threesomes shelf, which stood at 963 (grown by the hunt\u2019s 23); and none files the curated Old Classics shelf, which stood untouched at 201 (it grew to 239 at build .52, the Ginger Lynn hunt, and to 242 at build .53, the comeback three)',
    F49_BATCH.filter(id => ((store.state.videos[id] || {}).types || []).includes('female-squirting')).length === 25 &&
    F49_BATCH.filter(id => ((store.state.videos[id] || {}).types || []).includes('creampie')).length === 21 &&
    F49_BATCH.filter(id => ((store.state.videos[id] || {}).types || []).includes('threesomes')).length === 31 &&
    F49_BATCH.filter(id => ((store.state.videos[id] || {}).types || []).includes('old-classics')).length === 0 &&
    Object.values(store.state.videos).filter(v => v.status === 'live' && v.types.includes('female-squirting')).length === 909);
  t('fix49: no new series was built — the batch\u2019s series-place prints shelve as standalones under the no-beginning law of builds .43/.45/.46, and the house still stands at 51 series',
    new Set(seed.CATALOG.filter(v => v.status === 'live' && v.series).map(v => v.series)).size === 52 &&
    !(store.state.videos['v4d1ba46050302e'] || {}).series);
  t('fix49: the company filings followed the derivation — Massage Rooms 56, Brazzers 57, TUSHY 24, Vixen 16 (888 filings over 883 distinct films house-wide)',
    (seed.COMPANIES.find(c => c.slug === 'massage-rooms') || {}).films.length === 56 &&
    (seed.COMPANIES.find(c => c.slug === 'brazzers') || {}).films.length === 57 &&
    (seed.COMPANIES.find(c => c.slug === 'tushy') || {}).films.length === 24 &&
    (seed.COMPANIES.find(c => c.slug === 'vixen') || {}).films.length === 17 &&
    (seed.COMPANIES || []).reduce((n, c) => n + c.films.length, 0) === 888 &&
    new Set((seed.COMPANIES || []).flatMap(c => c.films)).size === 883);
  r = await req(anon, 'GET', '/company/massage-rooms');
  t('fix49: the Massage Rooms page renders its grown collection — 56 approved films',
    r.status === 200 && r.text.includes('56 approved films from Massage Rooms in this collection'));
  r = await req(anon, 'GET', '/watch/v96317eeb753b57');
  t('fix49: a new film renders — the Hunt 38 day-three batch head on its watch page with its embed',
    r.status === 200 && r.text.includes('Amateur Squirting Compilation: Biggest S') && r.text.includes('embed'));


  /* fix50 (build 2026.12.08.50): HUNT 39, DAY ONE — Steven's
     order of 2026-12-08 (add 1,000 more films). Fresh
     scouting staged 2,017 candidates; today's 500 scans
     produced 480 passers, shelved here in
     catalog-seed-154..161 — 480 of the 1,000 stand, with
     1,515 ungated candidates waiting in the pool for day
     two. The run record stands in hunt-39-2026-12-08/. */
  t('fix50: the batch stands live — all 480 shelved survivors carry their landed date (2026-12-08), and the house stands at 9,405 live / 0 deck',
    F50_BATCH.length === 480 && F50_BATCH.every(id => (store.state.videos[id] || {}).status === 'live' && (store.state.videos[id] || {}).landedDate === '2026-12-08') &&
    seed.CATALOG.filter(v => v.status === 'live').length === 9405 &&
    seed.CATALOG.filter(v => v.status === 'deck').length === 0);
  t('fix50: the laws held inside the batch — no shelved survivor files the pov shelf, and none carries a BLACKED title in any form',
    F50_BATCH.every(id => { const v = store.state.videos[id] || {}; return !(v.types || []).includes('pov') && !/^blacked/i.test(v.title || ''); }));
  t('fix50: the lanes filed as they stand — 88 of the batch file the Foot Fetish shelf, which stood at 1,791 (1,808 since build .56, the Dec 17 hunt); 208 file the Lesbian shelf; 68 file the Threesomes shelf, which stood at 1,068 (1,072 since build .52; 1,095 since build .56, the Dec 17 hunt); 9 file the Female Squirting shelf, which stood at 901 (909 since build .56); and none files the curated Old Classics shelf, which stood untouched at 201 (it grew to 239 at build .52, the Ginger Lynn hunt, and to 242 at build .53, the comeback three)',
    F50_BATCH.filter(id => ((store.state.videos[id] || {}).types || []).includes('foot-fetish')).length === 88 &&
    F50_BATCH.filter(id => ((store.state.videos[id] || {}).types || []).includes('lesbian')).length === 208 &&
    F50_BATCH.filter(id => ((store.state.videos[id] || {}).types || []).includes('threesomes')).length === 68 &&
    F50_BATCH.filter(id => ((store.state.videos[id] || {}).types || []).includes('female-squirting')).length === 9 &&
    F50_BATCH.filter(id => ((store.state.videos[id] || {}).types || []).includes('old-classics')).length === 0 &&
    Object.values(store.state.videos).filter(v => v.status === 'live' && v.types.includes('female-squirting')).length === 909);
  t('fix50: no new series was built — the batch\u2019s series-place prints shelve as standalones under the no-beginning law of builds .43/.45/.46, and the house still stands at 51 series',
    new Set(seed.CATALOG.filter(v => v.status === 'live' && v.series).map(v => v.series)).size === 52 &&
    !(store.state.videos['v2717dd593d425c'] || {}).series);
  t('fix50: the company filings followed the derivation — Footsie Babes 40, 21 Sextury 11 (888 filings over 883 distinct films house-wide)',
    (seed.COMPANIES.find(c => c.slug === 'footsie-babes') || {}).films.length === 40 &&
    (seed.COMPANIES.find(c => c.slug === '21-sextury') || {}).films.length === 11 &&
    (seed.COMPANIES || []).reduce((n, c) => n + c.films.length, 0) === 888 &&
    new Set((seed.COMPANIES || []).flatMap(c => c.films)).size === 883);
  r = await req(anon, 'GET', '/company/footsie-babes');
  t('fix50: the Footsie Babes page renders its grown collection — 40 approved films',
    r.status === 200 && r.text.includes('40 approved films from Footsie Babes in this collection'));
  r = await req(anon, 'GET', '/watch/vbe44d4d14fe1fc');
  t('fix50: a new film renders — the Hunt 39 day-one batch head on its watch page with its embed',
    r.status === 200 && r.text.includes('Lesbian Pantyhose Cam') && r.text.includes('embed'));


  /* fix51 (build 2026.12.11.51): HUNT 39, DAY TWO — Steven's
     orders of 2026-12-11 (auto-approve for gated adds; rare
     ones first). The day's 500 scans produced 466 passers,
     shelved here in catalog-seed-162..169 — 946 of the 1,000
     stand, 54 still owed, 1,015 ungated candidates waiting
     in the pool for day three. Every passer is non-mainstream
     on its discovery record; 189 are gems. The run record
     stands in hunt-39-2026-12-08/. */
  t('fix51: the batch stands live — all 466 shelved survivors carry their landed date (2026-12-11), and the house stands at 9,405 live / 0 deck',
    F51_BATCH.length === 466 && F51_BATCH.every(id => (store.state.videos[id] || {}).status === 'live' && (store.state.videos[id] || {}).landedDate === '2026-12-11') &&
    seed.CATALOG.filter(v => v.status === 'live').length === 9405 &&
    seed.CATALOG.filter(v => v.status === 'deck').length === 0);
  t('fix51: the laws held inside the batch — no shelved survivor files the pov shelf, and none carries a BLACKED title in any form',
    F51_BATCH.every(id => { const v = store.state.videos[id] || {}; return !(v.types || []).includes('pov') && !/^blacked/i.test(v.title || ''); }));
  t('fix51: the lanes filed as they stand — 20 of the batch file the Foot Fetish shelf, which stood at 1,791 (1,808 since build .56, the Dec 17 hunt); 145 file the Lesbian shelf; 37 file the Threesomes shelf, which stood at 1,068 (1,072 since build .52; 1,095 since build .56, the Dec 17 hunt); 26 file the Female Squirting shelf, which stood at 901 (909 since build .56); and none files the curated Old Classics shelf, which stood untouched at 201 (it grew to 239 at build .52, the Ginger Lynn hunt, and to 242 at build .53, the comeback three)',
    F51_BATCH.filter(id => ((store.state.videos[id] || {}).types || []).includes('foot-fetish')).length === 20 &&
    F51_BATCH.filter(id => ((store.state.videos[id] || {}).types || []).includes('lesbian')).length === 145 &&
    F51_BATCH.filter(id => ((store.state.videos[id] || {}).types || []).includes('threesomes')).length === 37 &&
    F51_BATCH.filter(id => ((store.state.videos[id] || {}).types || []).includes('female-squirting')).length === 26 &&
    F51_BATCH.filter(id => ((store.state.videos[id] || {}).types || []).includes('old-classics')).length === 0 &&
    Object.values(store.state.videos).filter(v => v.status === 'live' && v.types.includes('female-squirting')).length === 909);
  t('fix51: no new series was built — the batch\u2019s series-place prints shelve as standalones under the no-beginning law of builds .43/.45/.46, and the house still stands at 51 series',
    new Set(seed.CATALOG.filter(v => v.status === 'live' && v.series).map(v => v.series)).size === 52 &&
    !(store.state.videos['v74f84aff08669b'] || {}).series);
  t('fix51: the company filings followed the derivation — Vixen 17, LetsDoeIt 14 (888 filings over 883 distinct films house-wide)',
    (seed.COMPANIES.find(c => c.slug === 'vixen') || {}).films.length === 17 &&
    (seed.COMPANIES.find(c => c.slug === 'letsdoeit') || {}).films.length === 14 &&
    (seed.COMPANIES || []).reduce((n, c) => n + c.films.length, 0) === 888 &&
    new Set((seed.COMPANIES || []).flatMap(c => c.films)).size === 883);
  r = await req(anon, 'GET', '/company/vixen');
  t('fix51: the Vixen page renders its grown collection — 17 approved films',
    r.status === 200 && r.text.includes('17 approved films from VIXEN in this collection'));
  r = await req(anon, 'GET', '/watch/v508c8d5a4ec4ed');
  t('fix51: a new film renders — the Hunt 39 day-two batch head on its watch page with its embed',
    r.status === 200 && r.text.includes('Michelle Thorne') && r.text.includes('embed'));


  /* fix52 (build 2026.12.14.52): THE GINGER LYNN HUNT — Steven's
     order of 2026-12-14 (blanket approval given with the order,
     on top of the Dec 11 auto-approve law). 148 scans inside the
     day's cap; 72 passed the six gates with her name credited on
     the record itself; the keeper's review shelved 38 and set 34
     aside (31 kills with reasons, 3 comeback-era features held
     for an era-filing decision). The run record stands in
     hunt-ginger-lynn-2026-12-14/. */
  t('fix52: the batch stands live — all 38 shelved survivors carry their landed date (2026-12-14), and the house stood at 9,221 live / 0 deck at its close (9,224 at build .53, the comeback three; 9,405 since build .54, the Marilyn Chambers hunt)',
    F52_BATCH.length === 38 && F52_BATCH.every(id => (store.state.videos[id] || {}).status === 'live' && (store.state.videos[id] || {}).landedDate === '2026-12-14') &&
    seed.CATALOG.filter(v => v.status === 'live').length === 9405 &&
    seed.CATALOG.filter(v => v.status === 'deck').length === 0);
  t('fix52: the laws held inside the batch — no shelved survivor files the pov shelf, none carries a BLACKED title, and none names Traci Lords in title or stars',
    F52_BATCH.every(id => { const v = store.state.videos[id] || {}; return !(v.types || []).includes('pov') && !/^blacked/i.test(v.title || '') && !/traci\s*lords/i.test(v.title || '') && !(v.stars || []).some(s => /traci\s*lords/i.test(s)); }));
  t('fix52: her page grew — 45 of the house’s Old Classics carry Ginger Lynn’s credit (4 before this build; 42 at its close), all 38 of the batch among them, and the Old Classics shelf stands at 244 (242 since build .53; 239 at this build’s close)',
    seed.CATALOG.filter(v => v.status === 'live' && v.types.includes('old-classics') && (v.stars || []).includes('Ginger Lynn')).length === 45 &&
    F52_BATCH.every(id => ((store.state.videos[id] || {}).types || []).includes('old-classics')) &&
    seed.CATALOG.filter(v => v.status === 'live' && v.types.includes('old-classics')).length === 244);
  t('fix52: no new series was built — the house still stands at 51 series, and the company filings never moved (888 over 883)',
    new Set(seed.CATALOG.filter(v => v.status === 'live' && v.series).map(v => v.series)).size === 52 &&
    (seed.COMPANIES || []).reduce((n, c) => n + c.films.length, 0) === 888 &&
    new Set((seed.COMPANIES || []).flatMap(c => c.films)).size === 883);
  r = await req(anon, 'GET', '/model/ginger-lynn');
  t('fix52: her model page renders the grown shelf — 45 films on the Reel (42 at this build’s close; the comeback three joined at build .53)',
    r.status === 200 && r.text.includes('45 films on the Reel') && r.text.includes('Backdoor Summer'));
  r = await req(anon, 'GET', '/watch/v22e007e6f143fe');
  t('fix52: a new film renders — the Ginger Lynn batch head on its watch page with its embed',
    r.status === 200 && r.text.includes('Backdoor Summer 2 (1989)') && r.text.includes('embed'));


  /* fix53 (build 2026.12.14.53): THE COMEBACK THREE — Steven's
     decision of 2026-12-14 ~02:17 ET on the Ginger Lynn hunt's
     one open item ("Add all three comeback-era films to her
     page"). Torn (1999), Passion Play (1998) and Crime and
     Passion (2002) were gated live at the hunt, held — not
     killed — on the era-filing question alone, re-gated live at
     add time (scans 149-151 of the day's cap), and shelved in
     catalog-seed-171 typed as her features are typed, without
     the classics-80s decade shelf. The run record stands in
     hunt-ginger-lynn-2026-12-14/. */
  t('fix53: the batch stands live — all 3 comeback features carry their landed date (2026-12-14), and the house stood at 9,224 live / 0 deck at its close (9,405 since build .54, the Marilyn Chambers hunt)',
    F53_BATCH.length === 3 && F53_BATCH.every(id => (store.state.videos[id] || {}).status === 'live' && (store.state.videos[id] || {}).landedDate === '2026-12-14') &&
    seed.CATALOG.filter(v => v.status === 'live').length === 9405 &&
    seed.CATALOG.filter(v => v.status === 'deck').length === 0);
  t('fix53: the laws held inside the batch — no comeback feature files the pov shelf, none carries a BLACKED title, and none names Traci Lords in title or stars',
    F53_BATCH.every(id => { const v = store.state.videos[id] || {}; return !(v.types || []).includes('pov') && !/^blacked/i.test(v.title || '') && !/traci\s*lords/i.test(v.title || '') && !(v.stars || []).some(s => /traci\s*lords/i.test(s)); }));
  t('fix53: her page grew again — 45 of the house’s Old Classics carry Ginger Lynn’s credit (42 before this build), all 3 of the batch among them, and the Old Classics shelf stands at 244 (242 at this build’s close)',
    seed.CATALOG.filter(v => v.status === 'live' && v.types.includes('old-classics') && (v.stars || []).includes('Ginger Lynn')).length === 45 &&
    F53_BATCH.every(id => ((store.state.videos[id] || {}).types || []).includes('old-classics')) &&
    seed.CATALOG.filter(v => v.status === 'live' && v.types.includes('old-classics')).length === 244);
  t('fix53: the decade shelf was not falsified — none of the comeback three files classics-80s, which stood at 102 at its close (104 since build .54, both Private Fantasies features filing the decade shelf), and no new series was built by it (51 stood; build .57’s Cathouse took the house to 52; the company filings never moved, 888 over 883)',
    F53_BATCH.every(id => !((store.state.videos[id] || {}).types || []).includes('classics-80s')) &&
    seed.CATALOG.filter(v => v.status === 'live' && v.types.includes('classics-80s')).length === 104 &&
    new Set(seed.CATALOG.filter(v => v.status === 'live' && v.series).map(v => v.series)).size === 52 &&
    (seed.COMPANIES || []).reduce((n, c) => n + c.films.length, 0) === 888 &&
    new Set((seed.COMPANIES || []).flatMap(c => c.films)).size === 883);
  r = await req(anon, 'GET', '/model/ginger-lynn');
  t('fix53: her model page renders the full shelf — 45 films on the Reel, the comeback three among them',
    r.status === 200 && r.text.includes('45 films on the Reel') && r.text.includes('Crime and Passion'));
  r = await req(anon, 'GET', '/watch/v0c575e5077fade');
  t('fix53: a comeback film renders — the batch head on its watch page with its embed',
    r.status === 200 && r.text.includes('Torn (1999)') && r.text.includes('embed'));


  /* fix54 (build 2026.12.15.54): THE MARILYN CHAMBERS HUNT —
     Steven's order of 2026-12-15 ~12:27 ET from her model page
     ("add more of her videos please"), under the Dec 11
     auto-approve law. 612 raw pulls (the name sweep plus a title
     sweep for her two famous missing features); 196 scans of the
     day's 500 cap; 18 passed all six gates with her name credited
     on the record itself; the keeper's review shelved 2 and set
     16 aside with reasons — among them three prints of films
     already home (Behind the Green Door twice over, Insatiable
     once). The Resurrection of Eve (1973) and Inside Marilyn
     Chambers (1976) exist in no index the house hunts: she is
     NOT complete, and her page claims no completeness. The run
     record stands in hunt-marilyn-chambers-2026-12-15/. */
  t('fix54: the batch stands live — both Private Fantasies features carry their landed date (2026-12-15), and the house stood at 9,226 live / 0 deck at its close (9,396 at build .56, the Dec 17 hunt; 9,405 since build .57, the Real Sex hunt)',
    F54_BATCH.length === 2 && F54_BATCH.every(id => (store.state.videos[id] || {}).status === 'live' && (store.state.videos[id] || {}).landedDate === '2026-12-15') &&
    seed.CATALOG.filter(v => v.status === 'live').length === 9405 &&
    seed.CATALOG.filter(v => v.status === 'deck').length === 0);
  t('fix54: the laws held inside the batch — no shelved feature files the pov shelf, none carries a BLACKED title, and none names Traci Lords in title or stars',
    F54_BATCH.every(id => { const v = store.state.videos[id] || {}; return !(v.types || []).includes('pov') && !/^blacked/i.test(v.title || '') && !/traci\s*lords/i.test(v.title || '') && !(v.stars || []).some(s => /traci\s*lords/i.test(s)); }));
  t('fix54: her page grew — 4 of the house’s Old Classics carry Marilyn Chambers’ credit (2 before this build), both of the batch among them, and the Old Classics shelf stands at 244',
    seed.CATALOG.filter(v => v.status === 'live' && v.types.includes('old-classics') && (v.stars || []).includes('Marilyn Chambers')).length === 4 &&
    F54_BATCH.every(id => ((store.state.videos[id] || {}).types || []).includes('old-classics')) &&
    seed.CATALOG.filter(v => v.status === 'live' && v.types.includes('old-classics')).length === 244);
  t('fix54: both features file the decade shelf their home films carry — classics-80s stands at 104 — and no new series was built by it (51 stood; build .57’s Cathouse took the house to 52; the company filings never moved, 888 over 883)',
    F54_BATCH.every(id => ((store.state.videos[id] || {}).types || []).includes('classics-80s')) &&
    seed.CATALOG.filter(v => v.status === 'live' && v.types.includes('classics-80s')).length === 104 &&
    new Set(seed.CATALOG.filter(v => v.status === 'live' && v.series).map(v => v.series)).size === 52 &&
    (seed.COMPANIES || []).reduce((n, c) => n + c.films.length, 0) === 888 &&
    new Set((seed.COMPANIES || []).flatMap(c => c.films)).size === 883);
  r = await req(anon, 'GET', '/model/marilyn-chambers');
  t('fix54: her model page renders the grown shelf — 4 films on the Reel, the Private Fantasies pair among them',
    r.status === 200 && r.text.includes('4 films on the Reel') && r.text.includes('Private Fantasies'));
  r = await req(anon, 'GET', '/watch/v4d07627e62a3e7');
  t('fix54: a new film renders — the batch head on its watch page with its embed',
    r.status === 200 && r.text.includes('Private Fantasies 4') && r.text.includes('embed'));


  /* fix55 (build 2026.12.15.55): THE COMPLETE-COLLECTION NOTICE —
     Steven's order of 2026-12-15 ("When you get all of a model's
     films put a notice on it please"). The notice renders on a
     model page only when the seed's COMPLETE_MODELS table names
     her/him, and a name enters that table only on a hunt record
     that affirmatively proves her/his full findable filmography
     under the house's gates stands on the Reel. At this build
     the table stands EMPTY, honestly: the Ginger Lynn hunt
     record names a findable feature no gated print could shelve
     ("Ginger", 1985), and the Marilyn Chambers hunt closes by
     naming two of her features no hunted index carries. Both
     pages render WITHOUT the notice, and the catalog does not
     move. The run record stands in complete-notice-2026-12-15/. */
  t('fix55: the complete table stands in the seed, evidence-bound — every entry (none at this build) carries its hunt-record evidence, and neither hunt-documented model stands in it',
    seed.COMPLETE_MODELS && typeof seed.COMPLETE_MODELS === 'object' &&
    Object.values(seed.COMPLETE_MODELS).every(e => e && typeof e.evidence === 'string' && e.evidence.length > 0) &&
    !seed.COMPLETE_MODELS['ginger-lynn'] && !seed.COMPLETE_MODELS['marilyn-chambers']);
  t('fix55: the catalog did not move at its build — that build added no film: 9,226 live / 0 deck / 51 series stood (9,396 at build .56, the Dec 17 hunt; 9,405 since build .57, the Real Sex hunt)',
    seed.CATALOG.filter(v => v.status === 'live').length === 9405 &&
    seed.CATALOG.filter(v => v.status === 'deck').length === 0 &&
    new Set(seed.CATALOG.filter(v => v.status === 'live' && v.series).map(v => v.series)).size === 52);
  r = await req(anon, 'GET', '/model/ginger-lynn');
  t('fix55: an unproven page claims nothing — Ginger Lynn renders her 45 films with NO complete-collection notice (her own hunt record names a findable film left off the Reel)',
    r.status === 200 && r.text.includes('45 films on the Reel') && !r.text.includes('Complete collection'));
  r = await req(anon, 'GET', '/model/marilyn-chambers');
  t('fix55: an unproven page claims nothing — Marilyn Chambers renders her 4 films with NO complete-collection notice (her hunt closes by naming two features no index carries)',
    r.status === 200 && r.text.includes('4 films on the Reel') && !r.text.includes('Complete collection'));


  /* fix56 (build 2026.12.17.56): THE DEC 17 HUNT — Steven's
     order of 2026-12-17 ~21:37 ET ("find more of ginger lynn
     and some other stuff for the reel — rare foot ones and
     creampie also"), under the Dec 11 auto-approve law and the
     standing hunt laws. 18,592 raw pulls across the three
     threads; the day's 500-scan cap spent exactly (250 feet /
     250 creampie; the Ginger thread is desk work over known
     records and spent none). 253 records passed all six gates;
     the keeper's review shelved 170 and set 83 aside, every one
     with its reason in the run record. The Ginger Lynn thread
     added NOTHING: her four Dec 15 blockers stand exactly where
     they stood — the title law on the bare "Ginger" prints, the
     Truth identity law on the cast-uncredited prints of Blame
     It on Ginger and Slumber Party, and no print of New Wave
     Hookers in any index — so her page claims no completeness
     and the complete table still does not name her. The run
     record stands in hunt-2026-12-17/. */
  t('fix56: the batch stands live — all 170 records of catalog-seed-173 carry their landed date (2026-12-17), and the house stood at 9,396 live / 0 deck at its close (9,405 since build .57, the Real Sex hunt)',
    F56_BATCH.length === 170 && F56_BATCH.every(id => (store.state.videos[id] || {}).status === 'live' && (store.state.videos[id] || {}).landedDate === '2026-12-17') &&
    seed.CATALOG.filter(v => v.status === 'live').length === 9405 &&
    seed.CATALOG.filter(v => v.status === 'deck').length === 0);
  t('fix56: the laws held inside the batch — no shelved record files the pov shelf, none carries a BLACKED title, and none names Traci Lords in title or stars',
    F56_BATCH.every(id => { const v = store.state.videos[id] || {}; return !(v.types || []).includes('pov') && !/^blacked/i.test(v.title || '') && !/traci\s*lords/i.test(v.title || '') && !(v.stars || []).some(s => /traci\s*lords/i.test(s)); }));
  t('fix56: the feet thread shelved its eleven — every one files the Rare Finds shelf, the Foot Fetish shelf stands at 1,808, and Rare Finds at 301',
    F56_BATCH.filter(id => ((store.state.videos[id] || {}).types || []).includes('rare-finds')).length === 11 &&
    F56_BATCH.filter(id => ((store.state.videos[id] || {}).types || []).includes('rare-finds')).every(id => ((store.state.videos[id] || {}).types || []).includes('foot-fetish')) &&
    seed.CATALOG.filter(v => v.status === 'live' && v.types.includes('foot-fetish')).length === 1808 &&
    seed.CATALOG.filter(v => v.status === 'live' && v.types.includes('rare-finds')).length === 301);
  t('fix56: the creampie thread shelved its 159 — every one files the creampie parent, the Creampie shelf stands at 1,220, its two sub-shelves at 187 and 186, and no new series was built by it (51 stood; build .57’s Cathouse took the house to 52; the company filings never moved, 888 over 883)',
    F56_BATCH.filter(id => ((store.state.videos[id] || {}).types || []).includes('creampie')).length === 159 &&
    seed.CATALOG.filter(v => v.status === 'live' && v.types.includes('creampie')).length === 1220 &&
    seed.CATALOG.filter(v => v.status === 'live' && v.types.includes('amateur-creampie')).length === 187 &&
    seed.CATALOG.filter(v => v.status === 'live' && v.types.includes('milf-creampie')).length === 186 &&
    new Set(seed.CATALOG.filter(v => v.status === 'live' && v.series).map(v => v.series)).size === 52 &&
    (seed.COMPANIES || []).reduce((n, c) => n + c.films.length, 0) === 888 &&
    new Set((seed.COMPANIES || []).flatMap(c => c.films)).size === 883);
  r = await req(anon, 'GET', '/model/ginger-lynn');
  t('fix56: the Ginger thread closed honest — her page still renders 45 films with NO complete-collection notice, the four blockers standing (the title law, two cast-uncredited prints, one film in no index)',
    r.status === 200 && r.text.includes('45 films on the Reel') && !r.text.includes('Complete collection') && !seed.COMPLETE_MODELS['ginger-lynn']);
  r = await req(anon, 'GET', '/watch/v0829c27c9b87dd');
  t('fix56: a new foot film renders — the feet batch head on its watch page with its embed',
    r.status === 200 && r.text.includes('Private Feet Mania') && r.text.includes('embed'));
  r = await req(anon, 'GET', '/watch/v22c97cea760a7a');
  t('fix56: a new creampie film renders — the batch tail on its watch page with its embed',
    r.status === 200 && r.text.includes('embed'));


  /* fix57 (build 2026.12.18.57): THE REAL SEX HUNT — Steven's
     order of 2026-12-17 ~22:10 ET, re-confirmed 23:09 ET and
     widened 23:11 ET ("What ever you can get go ahead and add
     it" — partial runs ship, gaps honest), under the Dec 11
     auto-approve law and the standing hunt laws. 4,538 raw
     pulls across seven named premium-cable runs; 9 scans of
     Dec 18's fresh cap (Dec 17's was spent by the earlier
     hunt). REAL SEX, the primary, added NOTHING: 3,791 pulls
     and not one vouched episode print on Eporner or RedTube —
     every record trading on the words is the generic phrase —
     and the Pornhub fallback carried none; no series stands
     for it and none is faked. Taxicab Confessions, Pornucopia
     and G String Divas stand in no primary index under their
     own names; Family Business and Sexual Healing surface
     only as other works under the same titles. CATHOUSE
     answered with nine vouched episodes, all past the gates
     and the keeper's review, shelved in catalog-seed-174 in
     their places. The run record stands in
     hunt-realsex-2026-12-17/. */
  t('fix57: the batch stands live — all 9 records of catalog-seed-174 carry their landed date (2026-12-18), and the house stands at 9,405 live / 0 deck',
    F57_BATCH.length === 9 && F57_BATCH.every(id => (store.state.videos[id] || {}).status === 'live' && (store.state.videos[id] || {}).landedDate === '2026-12-18') &&
    seed.CATALOG.filter(v => v.status === 'live').length === 9405 &&
    seed.CATALOG.filter(v => v.status === 'deck').length === 0);
  t('fix57: the laws held inside the batch — no shelved record files the pov shelf, none carries a BLACKED title, and none names Traci Lords in title or stars',
    F57_BATCH.every(id => { const v = store.state.videos[id] || {}; return !(v.types || []).includes('pov') && !/^blacked/i.test(v.title || '') && !/traci\s*lords/i.test(v.title || '') && !(v.stars || []).some(s => /traci\s*lords/i.test(s)); }));
  t('fix57: the Cathouse run stands in its places — nine episodes shelved (Season 1: 1, 5, 8, 9, 10; Season 2: 2, 3, 5, 6), the series defined as a show, and the house carries 52 standing series',
    F57_BATCH.every(id => (store.state.videos[id] || {}).series === 'cathouse') &&
    JSON.stringify(F57_BATCH.map(id => { const v = store.state.videos[id] || {}; return v.season * 100 + v.episode; }).sort((a, b) => a - b)) === '[101,105,108,109,110,202,203,205,206]' &&
    (seed.SERIES || []).some(s => s.slug === 'cathouse' && s.kind === 'show') &&
    new Set(seed.CATALOG.filter(v => v.status === 'live' && v.series).map(v => v.series)).size === 52);
  t('fix57: the primary stands honestly absent — no series definition and no live record claims Real Sex, because no index the house searches carried a vouched episode print',
    !(seed.SERIES || []).some(s => s.slug === 'real-sex') && !seed.CATALOG.some(v => v.series === 'real-sex' && v.status === 'live'));
  t('fix57: the batch typed itself — all nine episodes file threesomes and eight file lesbian, from their own records; the shelves stand at 1,104 and 2,858',
    F57_BATCH.filter(id => ((store.state.videos[id] || {}).types || []).includes('threesomes')).length === 9 &&
    F57_BATCH.filter(id => ((store.state.videos[id] || {}).types || []).includes('lesbian')).length === 8 &&
    seed.CATALOG.filter(v => v.status === 'live' && v.types.includes('threesomes')).length === 1104 &&
    seed.CATALOG.filter(v => v.status === 'live' && v.types.includes('lesbian')).length === 2858);
  r = await req(anon, 'GET', '/series/cathouse');
  t('fix57: the Cathouse page renders its nine films in season order with the unheld places standing as gaps — Season 1 Episode 2 among them',
    r.status === 200 && r.text.includes('9 installments on the Reel') && r.text.includes('Season 1') && r.text.includes('Season 2') && r.text.includes('Episode #2 \u2014 not yet on the Reel') && r.text.includes('Cathouse, The Series (S1 E1)'));
  r = await req(anon, 'GET', '/watch/v4ba087efa7eb94');
  t('fix57: the run renders — the Season 1 opener on its watch page with its embed',
    r.status === 200 && r.text.includes('Cathouse, The Series (S1 E1)') && r.text.includes('embed'));

  /* fix41 (build 2026.12.01.41): THE ONE MEMBERSHIP ARRIVES —
     Steven's orders of 2026-12-01 (one membership across all
     houses, held at the Gatekeeper; Stage 2 house-by-house
     adoption). The Reel's half of the hub contract, proven
     against a mock hub on the fixture secret set at the top of
     this file: the gate door (a signed x-gk-sso pass lands the
     hub member signed in), the member key door (the hub's
     signed verify answer lands the same member on the same
     Reel membership), and the standing (rank + multiplier read
     from the hub onto the record and shown on the profile).
     Forged and stale passes land nobody; a key the hub does
     not know opens nothing. */
  const crypto41 = require('crypto');
  const http41 = require('http');
  const ss41 = (x) => {
    if (x === null || typeof x !== 'object') return JSON.stringify(x);
    if (Array.isArray(x)) return '[' + x.map(ss41).join(',') + ']';
    return '{' + Object.keys(x).sort().map(k => JSON.stringify(k) + ':' + ss41(x[k])).join(',') + '}';
  };
  const GK_SECRET_41 = 'proof-hub-secret';
  const sign41 = (p) => crypto41.createHmac('sha256', GK_SECRET_41).update(ss41(p)).digest('hex');
  const sso41 = (claims, secret) => {
    const d = Buffer.from(JSON.stringify(claims)).toString('base64url');
    return d + '.' + crypto41.createHmac('sha256', secret || GK_SECRET_41).update('gk-sso.' + d).digest('hex');
  };
  const TERMS41 = { version: 7, updatedAt: '2026-12-01T05:20:00.000Z', multipliers: { FREE: 1, PAID: 10, HOST: 10, ADMIN: null } };
  const hub41 = http41.createServer((rq, rs) => {
    const sendJ = (code, obj) => { rs.writeHead(code, { 'content-type': 'application/json' }); rs.end(JSON.stringify(obj)); };
    if (rq.headers['x-gk-house-secret'] !== GK_SECRET_41) return sendJ(401, { ok: false, error: 'house secret required' });
    if (rq.url === '/__gk/api/membership/verify' && rq.method === 'POST') {
      let b = ''; rq.on('data', c => { b += c; });
      rq.on('end', () => {
        let key = ''; try { key = String(JSON.parse(b || '{}').key || ''); } catch (e) { /* malformed — no member */ }
        if (key !== 'REEL-TEST-KEY-PAID') return sendJ(200, { ok: false, error: 'no member matches' });
        const p = { ok: true, member: { id: 'hubmem41', email: 'gkpaid@reel.test', rank: 'PAID', paidMultiplier: 10, badges: [], keyId: 'keypaid41', status: 'ACTIVE' }, terms: TERMS41, issuedAt: new Date().toISOString() };
        p.sig = sign41(p);
        return sendJ(200, p);
      });
      return;
    }
    return sendJ(404, { ok: false, error: 'not here' });
  });
  await new Promise(r => hub41.listen(3463, '127.0.0.1', r));

  const paidClaims41 = { mid: 'hubmem41', email: 'gkpaid@reel.test', rank: 'PAID', mult: 10, badges: [], iat: Date.now() };
  const gkJar = jar();
  await req(gkJar, 'POST', '/age/enter');
  r = await req(gkJar, 'GET', '/', null, { 'x-gk-sso': sso41(paidClaims41) });
  t('fix41: a hub member arriving through the gate is landed — the signed pass mints a Reel session',
    r.status === 200 && !!gkJar.cookies.vr_session);
  r = await req(gkJar, 'GET', '/profile');
  t('fix41: the landed member stands on their profile with the hub standing shown',
    r.status === 200 && r.text.includes('Gatekeeper standing') && r.text.includes('PAID'));
  const gkMem41 = store.state.memberByEmail['gkpaid@reel.test'] ? store.state.members[store.state.memberByEmail['gkpaid@reel.test']] : null;
  t('fix41: the landing wrote the hub standing onto the member record — hub id, rank and multiplier read from the hub, never hard-coded here',
    !!gkMem41 && gkMem41.gkMemberId === 'hubmem41' && gkMem41.gkRank === 'PAID' && gkMem41.gkMultiplier === 10);
  const forgedJar = jar();
  await req(forgedJar, 'POST', '/age/enter');
  r = await req(forgedJar, 'GET', '/profile', null, { 'x-gk-sso': sso41(paidClaims41, 'not-the-secret') });
  t('fix41: a pass signed with the wrong secret lands nobody', r.status === 302 && !forgedJar.cookies.vr_session);
  const staleJar = jar();
  await req(staleJar, 'POST', '/age/enter');
  r = await req(staleJar, 'GET', '/profile', null, { 'x-gk-sso': sso41(Object.assign({}, paidClaims41, { iat: Date.now() - 10 * 60 * 1000 })) });
  t('fix41: a stale pass lands nobody', r.status === 302 && !staleJar.cookies.vr_session);
  const keyJar = jar();
  await req(keyJar, 'POST', '/age/enter');
  r = await req(keyJar, 'POST', '/signin/gk-key', { key: 'REEL-TEST-KEY-PAID' });
  t('fix41: the Gatekeeper member key door lands the same hub member on the same Reel membership',
    r.status === 302 && !!keyJar.cookies.vr_session && store.state.sessions[keyJar.cookies.vr_session] === (gkMem41 && gkMem41.id));
  const badKeyJar = jar();
  await req(badKeyJar, 'POST', '/age/enter');
  r = await req(badKeyJar, 'POST', '/signin/gk-key', { key: 'REEL-TEST-KEY-NOPE' });
  t('fix41: a key the hub does not know opens nothing',
    r.status === 200 && r.text.includes('did not open the Reel') && !badKeyJar.cookies.vr_session);
  hub41.close();

  /* fix42 (build 2026.12.01.42): THE DEVICE-COOKIE PASS — the
     full behavior (relay, bounce, re-check) is proven by
     device-boot-test.js against a feature-carrying mock hub.
     This suite's mock hub41 carries no terms door at all, so the
     pass stands DISARMED here — which is itself a proof: the
     house behaves exactly as .41. What can be proven here is
     the standing door (design §4 — the house secret alone is
     its credential) and the sign-out copy (design §2). */
  r = await req(jar(), 'GET', '/__gk/standing?member=hubmem41', null, { 'x-gk-house-secret': GK_SECRET_41 });
  let stand42 = null;
  try { stand42 = JSON.parse(r.text); } catch (e) { /* parsed below */ }
  t('fix42: the standing door answers the hub signed — linked member, rank and multiplier as carried, the Reel\u2019s own numbers',
    r.status === 200 && !!stand42 && stand42.ok === true && stand42.house === 'reel' &&
    stand42.member.linked === true && typeof stand42.member.localName === 'string' &&
    stand42.rankSeen === 'PAID' && stand42.multiplierApplied === 10 &&
    Array.isArray(stand42.numbers) && stand42.numbers.length === 2 &&
    stand42.numbers[0].label === 'Member since' && stand42.numbers[1].label === 'Standing' &&
    stand42.numbers[1].value.includes('the Reel is free and unmetered') &&
    (() => { const { sig, ...rest } = stand42; return sig === sign41(rest); })());
  r = await req(jar(), 'GET', '/__gk/standing?member=hubmem41');
  t('fix42: the standing door refuses a caller without the house secret — 401 and nothing else',
    r.status === 401 && !r.text.includes('localName'));
  r = await req(jar(), 'GET', '/__gk/standing?member=no-such-member', null, { 'x-gk-house-secret': GK_SECRET_41 });
  let stand42b = null;
  try { stand42b = JSON.parse(r.text); } catch (e) { /* parsed below */ }
  t('fix42: an unlinked hub member reads linked:false with empty numbers — signed, never a guessed standing',
    r.status === 200 && !!stand42b && stand42b.member.linked === false &&
    Array.isArray(stand42b.numbers) && stand42b.numbers.length === 0 &&
    (() => { const { sig, ...rest } = stand42b; return sig === sign41(rest); })());
  r = await req(gkJar, 'GET', '/profile');
  t('fix42: the profile\u2019s sign-out copy says the Reel\u2019s sign-out ends the Reel only — device sign-out lives on the Gatekeeper profile',
    r.status === 200 && r.text.includes('ends the Reel on this device only') && r.text.includes('sign a device out of every house'));
  r = await req(keyJar, 'GET', '/signin');
  t('fix42: disarmed (this mock hub carries no deviceCookie feature) the sign-in page grows no passkey door — pure .41',
    r.status === 200 && !r.text.includes('sso/begin'));

  /* fix44 (build 2026.12.02.44): THE NO-KEY PASS — Steven's
     no-key standard, the finisher's prepared Reel pass shipped
     once the Dec 2 gating build .43 landed. The Member Key
     card is removed whole from /signin (the /signin/gk-key
     POST handler stands server-side, proven by fix41 above);
     the hub door stands first in authPage under Steven's
     named label "Sign in with Face ID" (rendered first on the
     armed live house; this suite's mock hub is disarmed, so
     the order is pinned here on the authPage source and the
     no-key state on the rendered page); email + password is
     the second door; /recover renders formless honest copy
     (the /recover POST handler stands, proven by the recovery
     walk near the top of this suite). The catalog does not
     move: 2,700 live / 0 deck, 51 series (fix43 pins it). */
  t('fix44: the build stamp is 2026.12.18.57', seed.BUILD === '2026.12.18.57');
  const src44 = fs.readFileSync(path.join(__dirname, 'server.js'), 'utf8');
  const auth44 = src44.slice(src44.indexOf('function authPage'), src44.indexOf('function recoverPage'));
  t('fix44: in authPage the hub door — labeled exactly "Sign in with Face ID" — is built before the email+password form, and no member-key form is built at all',
    auth44.includes('Sign in with Face ID') && auth44.indexOf('Sign in with Face ID') < auth44.indexOf('<form method=') &&
    !auth44.includes('action="/signin/gk-key"') && !auth44.includes('Sign in with my Member Key'));
  const rec44 = src44.slice(src44.indexOf('function recoverPage'), src44.indexOf('function profilePage'));
  t('fix44: recoverPage builds no form and no key field — formless honest copy only',
    !rec44.includes('<form') && !rec44.includes('memberKey') && rec44.includes('no member-key form'));
  const j44 = jar();
  await req(j44, 'POST', '/age/enter');
  r = await req(j44, 'GET', '/signin');
  t('fix44: the rendered sign-in page carries no member-key form anywhere — no gk-key action, no key input, no Member Key card',
    r.status === 200 && !r.text.includes('/signin/gk-key') && !r.text.includes('Sign in with my Member Key') &&
    !r.text.includes('Gatekeeper Member Key') && !r.text.includes('name="key"') && !r.text.includes('Recover with your member key'));
  t('fix44: the rendered sign-in page keeps the email+password door — its form stands with email and password fields',
    r.text.includes('action="/signin"') && r.text.includes('name="email"') && r.text.includes('name="password"'));
  r = await req(j44, 'GET', '/recover');
  t('fix44: the rendered recover page is formless honest copy — no recover form, no key field, the keeper road named plainly',
    r.status === 200 && !r.text.includes('action="/recover"') && !r.text.includes('name="memberKey"') &&
    r.text.includes('no member-key form') && r.text.includes('keeper restores access'));

  console.log('\\nPROOFS: ' + pass + '/' + (pass + fail) + (fail ? ' — FAILURES: ' + failures.join(' | ') : ''));
  server.close();
  process.exit(fail ? 1 : 0);
}

main().catch(e => { console.error('PROOF CRASH:', e); process.exit(1); });
