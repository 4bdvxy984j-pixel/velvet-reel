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
  t('catalog counts: 3155 live / 0 deck (1705 at .25 — build .26, THE APPROVAL BUILD: the keeper approved all six cap-reset hunt batches in one breath, "Approve the batch — and do everything"; 182 decked records in, 180 live — the 61- and 64-minute prints of The Young Marrieds stay in their deck batch unshelved, the 68-minute print stands; the fix26 block carries the batch. Build .27, the Season-1 series lane, has since added hunt-28\u2019s nine episodes; the fix27 block carries them. Build .31 has since shelved hunt-30\u2019s 82 series episodes; the fix31 block carries them. Build .40\u2019s Dec 1 gating has since shelved 375 more; the fix40 block carries them. Build .43\u2019s Dec 2 gating has since shelved 349 more; the fix43 block carries them. Build .45’s Dec 3 gating has since shelved 455 more; the fix45 block carries them)',
    Object.values(store.state.videos).filter(v => v.status === 'live').length === 3155 &&
    Object.values(store.state.videos).filter(v => v.status === 'deck').length === 0);

  /* old classics catalog, asserted at boot before any deck action
     moves records (build 2026.11.29.4) */
  t('classics: roster carries the Old Classics shelf with its intro',
    (() => { const rr = store.state.roster.find(x => x.slug === 'old-classics'); return !!rr && !!rr.intro && rr.intro.includes('golden age'); })());
  t('classics: five sub-shelves ride under it (the Stag Era joined at build .26, hunt-24\u2019s Internet Archive lane)',
    ['golden-age-70s', 'classics-80s', 'classic-stars', 'full-features', 'stag-era'].every(s => store.state.roster.some(x => x.slug === s && x.parent === 'old-classics')));
  const classicsBoot = Object.values(store.state.videos).filter(v => v.status === 'live' && v.types.includes('old-classics'));
  t('classics: 201 stand live (179 at .25 + 18 at build .26: hunt-24\u2019s 13 Stag Era records, 3 hunt-26 classics — The Story of Joanna and the 68-minute Young Marrieds among them — and 2 hunt-23 cross-filings; +4 at build .40: Taboo 4 and 5 and Black Cherry Co Eds 2 and 4, the Dec 1 gating\u2019s classic features)', classicsBoot.length === 201);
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
  t('fix15: the deck page renders honestly with an empty deck — 1,705 live, 0 waiting at build .25, no band sections, no approve-all buttons (the deck stood empty at .15 on the approve-all ruling and stands empty again at .25: build .25\u2019s Ten-Minute Law removed 675 shorts from the live shelves and landed nothing here; the page today reads 3,155 live, 0 waiting — build .40\u2019s gating landed its 375 films straight to the shelves, and build .43\u2019s Dec 2 gating its 349, and build .45’s Dec 3 gating its 455, none through this deck)',
    r.text.includes('<b>3155</b> films live on the shelves') && r.text.includes('<b>0</b> verified finds waiting in this deck') &&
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
  const ORG_COUNTS = { 'amateur': 427, 'amateur-couples': 85, 'amateur-creampie': 115, 'amateur-pov': 144, 'amateur-solo': 36, 'amateur-threesome': 47, 'classic-stars': 71, 'classics-80s': 66, 'couples': 337, 'couples-homemade': 85, 'couples-massage': 43, 'couples-pov': 121, 'couples-threesome': 20, 'creampie': 446, 'creampie-couples': 72, 'creampie-pov': 80, 'dark-cinema': 2, 'dark-ritual-halloween': 8, 'demonic-possession': 41, 'feet-and-men': 93, 'feet-in-heels': 20, 'female-squirting': 120, 'food-body': 7, 'food-feet': 18, 'foot-fetish': 1215, 'foot-worship': 113, 'full-features': 195, 'ghosts-hauntings': 21, 'golden-age-70s': 32, 'gothic-style': 21, 'gothic-vampire': 155, 'happy-ending-massage': 57, 'lesbian': 413, 'lesbian-kissing': 48, 'lesbian-massage': 38, 'lesbian-oral': 104, 'lesbian-strapon': 15, 'lesbian-threesome': 41, 'massage': 125, 'massage-pov': 15, 'milf': 695, 'milf-and-women': 73, 'milf-creampie': 99, 'milf-pov': 119, 'milf-solo': 16, 'new-people': 29, 'new-trending': 12, 'occult-witchcraft': 5, 'oiled-massage': 28, 'old-classics': 201, 'pov': 397, 'pov-blowjob': 235, 'pov-creampie': 70, 'pov-feet': 51, 'pov-milf': 120, 'rare-finds': 290, 'solo': 71, 'solo-anal': 13, 'solo-feet': 12, 'solo-orgasm': 25, 'solo-pov': 12, 'solo-toys': 27, 'squirting-amateur': 38, 'squirting-anal': 39, 'squirting-compilations': 6, 'squirting-couples': 24, 'squirting-lesbian': 10, 'squirting-massage': 13, 'squirting-milf': 25, 'squirting-pov': 18, 'squirting-solo': 35, 'squirting-threesome': 15, 'squirting-toys': 21, 'stag-era': 13, 'threesomes': 360, 'threesomes-creampie': 48, 'threesomes-ffm': 21, 'threesomes-mmf': 20, 'threesomes-pov': 51, 'trans': 124, 'trans-couples': 4, 'trans-creampie': 47, 'trans-on-men': 28, 'trans-on-women': 22, 'trans-solo': 39, 'vampire-features': 14, 'vampire-fetish': 43 };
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
  t('org: the cross-shelved classic renders on its new shelf (255 at build .27 — hunt-28\u2019s three threesome-filed episodes joined the shelf; 273 at build .31 — hunt-30\u2019s eighteen threesome-filed series episodes joined it; 313 at build .40 — the Dec 1 gating\u2019s forty threesome-filed films joined it; 324 at build .43 — the Dec 2 gating\u2019s eleven threesome-filed films joined it; 360 at build .45 — the Dec 3 gating’s thirty-six threesome-filed films joined it)', r.text.includes('Debbie Does Dallas') && r.text.includes('360 approved films'));

  /* build 2026.11.29.18 — THE FEMALE SQUIRTING FAMILY (hunt-18),
     asserted at boot while the state is the pure seed: the roster
     shape and Scout briefs, the family's true counts, the 50
     re-filings film by film (types added, none removed, exact to
     the hunt's per-film list), the records the hunt left alone,
     and the 137 finds the keeper approved straight to live. */
  const F18_SUBS = { 'female-squirting': 120, 'squirting-solo': 35, 'squirting-toys': 21, 'squirting-lesbian': 10, 'squirting-amateur': 38, 'squirting-couples': 24, 'squirting-massage': 13, 'squirting-milf': 25, 'squirting-pov': 18, 'squirting-anal': 39, 'squirting-threesome': 15, 'squirting-compilations': 6 };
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
  t('fix18: the family is 120 distinct films (187 at .18; build .25\'s Ten-Minute Law took 67) — every film under any family sub also carries the parent filing',
    f18Live.filter(v => v.types.some(s => s in F18_SUBS)).length === 120 &&
    f18Live.filter(v => v.types.includes('female-squirting')).length === 120);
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
    r.text.includes('Shelf \u00b7 120 films in the whole family'));
  r = await req(anon, 'GET', '/type/female-squirting');
  t('fix18: the parent shelf page renders its 120 approved films (187 at .18; build .25\'s Ten-Minute Law took 67 family films)', r.text.includes('120 approved films'));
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
  t('fix21: the house carries 47 numbered series — the 11 of build .21 plus the seven hunt-22 series build .26 stood up on their records\u2019 own numbers, plus build .27\u2019s four Season-1 lanes, plus build .31\u2019s three hunt-30 shows, plus build .32\u2019s fourteen hunt-32 volume lines, plus build .40\u2019s eight hunt-32 volume lines stood at the Dec 1 gating (four more stand by name — see fix22)',
    new Set(f21Live.filter(v => v.series && v.installment).map(v => v.series)).size === 47);
  r = await req(anon, 'GET', '/type/foot-fetish');
  t('org: Foot Fetish page prints its organized count (260 at build .31 — hunt-30\u2019s five foot-filed episodes joined the shelf, Barefoot Confidential\u2019s two among them; 548 at build .40 — the Dec 1 gating\u2019s feet lanes, 288 films, joined it; 897 at build .43 — the Dec 2 gating\u2019s feet lane, 349 films, joined it; 1,215 at build .45 — the Dec 3 gating’s feet lanes, 318 films, joined it)', r.text.includes('1215 approved films'));
  r = await req(anon, 'GET', '/type/creampie');
  t('org: Creampie page prints its organized count (287 at build .27 — My Family Pies S1:E5 carries the filing from its own tags; 309 at build .31 — hunt-30\u2019s twenty-two creampie-filed series episodes joined the shelf; 370 at build .40 — the Dec 1 gating\u2019s sixty-one creampie-filed films joined it; 425 at build .43 — the Dec 2 gating\u2019s fifty-five creampie-filed films joined it; 446 at build .45 — the Dec 3 gating’s twenty-one creampie-filed films joined it)', r.text.includes('446 approved films'));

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
    (seed.SERIES || []).length === 51 && (seed.SERIES || []).some(s => s.slug === 'foot-fetish-fantasies' && s.name === 'Foot Fetish Fantasies'));
  t('fix22: the Foot Fetish Fantasies group stood at ONE film after build .25 — the Ten-Minute Law took the other three (368, 445 and 512 seconds); the survivor is the 838-second \'Lesbian Foot Fetish Fantasies\', carrying the series by name, and the three taken films are asserted absent — and it stands at TWO since build .40, when a second unnumbered member (\'Foot Fetish Fantasies (Full Movie)\') joined it at the Dec 1 gating, claiming no place',
    fff22.length === 2 && fff22.some(v => v.id === 'v7d270e9cbb7900') && fff22.some(v => v.id === 'v02b37d5399a70b') && FFF22.every(id => id === 'v7d270e9cbb7900' ? ((store.state.videos[id] || {}).status === 'live' && (store.state.videos[id] || {}).series === 'foot-fetish-fantasies') : !store.state.videos[id]));
  t('fix22: zero claimed installments — no member of the group carries an installment number, on any record',
    fff22.every(v => v.installment == null) && !f22Live.some(v => v.series === 'foot-fetish-fantasies' && typeof v.installment === 'number'));
  t('fix22: the house carries 51 standing series — 47 numbered by their records, 4 by name (12 at .25 + build .26\u2019s seven + build .27\u2019s four + build .31\u2019s three + build .32\u2019s fourteen + build .40\u2019s eleven: eight numbered volume lines and three unnumbered feet lines)',
    new Set(f22Live.filter(v => v.series).map(v => v.series)).size === 51);
  r = await req(anon, 'GET', '/series');
  t('fix22: the series index counts 51 and cards Foot Fetish Fantasies at 2 films — films, not installments (4 stood at .22; build .25\'s Ten-Minute Law took three; build .26\u2019s seven new series took the index to 19; build .27\u2019s four Season-1 lanes take it to 23; build .31\u2019s three hunt-30 shows take it to 26; build .32\u2019s fourteen volume lines take it to 40; build .40\u2019s eleven gating lines take it to 51)',
    r.text.includes('51 series stand in the house') && r.text.includes('href="/series/foot-fetish-fantasies"') && r.text.includes('<span>2 films</span>'));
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
  const F23_EXCLUDED = ["vb7c45040db34b6", "v8383b828287fae", "v2bceb52086e6aa"];
  const f23Live = Object.values(store.state.videos).filter(v => v.status === 'live');
  const f23Roster = Object.fromEntries(store.state.roster.map(x => [x.slug, x]));
  t('fix23: the family stands in the roster — Gothic & Vampire with its three subs beneath it, every one active, the roster at 87 (79 at .25 + build .26\u2019s eight new shelves)',
    !!f23Roster['gothic-vampire'] && !f23Roster['gothic-vampire'].parent && !!f23Roster['gothic-vampire'].intro &&
    ['vampire-features', 'vampire-fetish', 'gothic-style'].every(s => f23Roster[s] && f23Roster[s].status === 'active' && f23Roster[s].parent === 'gothic-vampire') &&
    store.state.roster.filter(x => x.status === 'active').length === 87);
  t('fix23: every family shelf carries a Scout brief, the way build .18 set the pattern',
    ['gothic-vampire', 'vampire-features', 'vampire-fetish', 'gothic-style'].every(s => !!scout.TYPE_QUERIES[s]));
  t('fix23: the whole adult batch stands LIVE in the new seed — all 30 finds, none left in the deck, none doubled (the family itself has since grown to 154 at build .26 — hunts 23 and 26 filed 124 more beneath it — and to 155 at build .40, when the Dec 1 gating\u2019s MMTN #1 print filed into the family)',
    F23_BATCH.every(id => (store.state.videos[id] || {}).status === 'live') &&
    f23Live.filter(v => v.types.includes('gothic-vampire')).length === 155);
  t('fix23: the family counts stand as the records file them — Vampire Features 14, Vampire Fetish 43, Gothic Style 21 (11, 7 and 12 at .23; build .26\u2019s hunts filed the growth; build .40\u2019s MMTN #1 print added the forty-third Vampire Fetish film)',
    f23Live.filter(v => v.types.includes('vampire-features')).length === 14 &&
    f23Live.filter(v => v.types.includes('vampire-fetish')).length === 43 &&
    f23Live.filter(v => v.types.includes('gothic-style')).length === 21);
  t('fix23: the keeper\u2019s three exclusions are nowhere in the house — no record by their ids, no film by their names, at any status',
    F23_EXCLUDED.every(id => !store.state.videos[id]) &&
    !Object.values(store.state.videos).some(v => /bram stoker/i.test(v.title) || /vuelve/i.test(v.title) || /original living/i.test(v.title)));
  t('fix23: the headline finds stand live — The Vampire Queen at the family\u2019s head, Female Vampire and Muffy The Vampire Layer beside her',
    ['vb5191d9905fac7', 'vb7327793ff0197', 'vd98bd3eddac2e9'].every(id => (store.state.videos[id] || {}).status === 'live' && (store.state.videos[id] || {}).types.includes('gothic-vampire')));
  t('fix23: no series stood up from the gothic batch itself — the house\u2019s series definitions and standing series (19 and 19 at build .26; 23 and 23 at build .27 with the Season-1 lane; 26 and 26 at build .31 with hunt-30\u2019s three shows; 40 and 40 at build .32 with hunt-32\u2019s volume lines; 51 and 51 at build .40 with the Dec 1 gating\u2019s eleven) all trace to the classics, to hunt-22\u2019s feet batch, to the episodic lanes, to the volume audit and to the Dec 1 gating, none to this one',
    (seed.SERIES || []).length === 51 && new Set(f23Live.filter(v => v.series).map(v => v.series)).size === 51);
  r = await req(anon, 'GET', '/type/gothic-vampire');
  t('fix23: the family page renders its true count and its head film',
    r.status === 200 && r.text.includes('Gothic &amp; Vampire') && r.text.includes('155 approved films') && r.text.includes('The Vampire Queen'));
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
  t('fix24: the backlinks moved no film — the catalog they were pinned against stood at 2,380 live / 0 deck (build .25\u2019s Ten-Minute Law took it to 1,705; build .26\u2019s approval batch raised it to 1,885; build .27\u2019s Season-1 lane has since raised it to 1,894 live / 0 deck; the fix27 block carries that count. Build .31\u2019s series haul has since raised it to 1,976; the fix31 block carries them. Build .40\u2019s Dec 1 gating has since raised it to 2,351; the fix40 block carries them. Build .43\u2019s Dec 2 gating has since raised it to 2,700; the fix43 block carries them. Build .45’s Dec 3 gating has since raised it to 3,155; the fix45 block carries them)',
    Object.values(store.state.videos).filter(v => v.status === 'live').length === 3155 &&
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
    f25Live.filter(v => v.durationSec >= 600).length === 3144 && Math.min(...f25Live.filter(v => v.durationSec >= 600).map(v => v.durationSec)) === 600);
  t('fix25: the house lands at exactly 3,155 live / 0 deck (1,705 stood at build .25; build .26\u2019s approval batch added 180 — the fix26 block carries them; build .27\u2019s Season-1 lane added hunt-28\u2019s nine, each at the floor\u2019s far side — the fix27 block carries them; build .31\u2019s series haul added hunt-30\u2019s 82, every one past the floor — the fix31 block carries them; build .40\u2019s Dec 1 gating added 375, every one past the floor — the fix40 block carries them; build .43\u2019s Dec 2 gating added 349, every one past the floor — the fix43 block carries them; build .45’s Dec 3 gating added 455, every one past the floor — the fix45 block carries them)',
    f25Live.length === 3155 && Object.values(store.state.videos).filter(v => v.status === 'deck').length === 0);
  t('fix25: a taken film is gone from the state — the 448-second MommysGirl short the law removed',
    !store.state.videos['vb7129e313bb1d5']);
  r = await req(anon, 'GET', '/watch/vb7129e313bb1d5');
  t('fix25: a taken film\u2019s page is a 404 — nothing under ten minutes keeps a door in the house', r.status === 404);
  r = await req(anon, 'GET', '/watch/v7d270e9cbb7900');
  t('fix25: a survivor renders — the 838-second Lesbian Foot Fetish Fantasies (its series stood alone on it until build .40, when a second unnumbered member joined; the fix40 block carries it)',
    r.status === 200 && r.text.includes('Lesbian Foot Fetish Fantasies'));
  t('fix25: no series stands empty — all 51 series keep at least one live film (19 at build .26 + build .27\u2019s four Season-1 lanes + build .31\u2019s three hunt-30 shows + build .32\u2019s fourteen volume lines + build .40\u2019s eleven gating lines); Foot Fetish Fantasies stands at 2, Pirates at its 3 records (both Part 1 prints and the Part 2 feature), Russian Feet at its 13 (build .32 filed the No. 13 print hunt-32 referred to the series lane)',
    (() => { const bySeries = {}; for (const v of f25Live) if (v.series) bySeries[v.series] = (bySeries[v.series] || 0) + 1;
      return Object.keys(bySeries).length === 51 && Object.values(bySeries).every(n => n >= 1) &&
        bySeries['foot-fetish-fantasies'] === 2 && bySeries['pirates'] === 3 && bySeries['russian-feet'] === 13; })());
  t('fix25: no shelf stands empty — every one of the 87 roster shelves keeps at least one live film',
    store.state.roster.filter(x => x.status === 'active').length === 87 &&
    store.state.roster.filter(x => x.status === 'active').every(x => f25Live.some(v => v.types.includes(x.slug))));
  r = await req(anon, 'GET', '/collection/danny-d');
  t('fix25: Danny D\u2019s collection page stands with its one surviving film — a collection at one film renders whole, never broken',
    r.status === 200 && r.text.includes('1 approved film in this collection'));
  r = await req(anon, 'GET', '/model/danny-d');
  t('fix25: Danny D holds no model page — a collection under two films earns no profile under the house rule, so his door is a 404 and the roster stands at 65',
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
  t('rare: exactly the 290 provenance-marked gems stand live and filed — every id in seed.RARE_ORDER, no more, no fewer',
    rareBoot.length === 290 && seed.RARE_ORDER.length === 290 &&
    seed.RARE_ORDER.every(id => (store.state.videos[id] || {}).status === 'live' && (store.state.videos[id].types || []).includes('rare-finds')) &&
    rareBoot.every(v => seed.RARE_ORDER.includes(v.id)));
  t('rare: the five films of the old .9 surface stand in the company still — the build replaced a slice with the whole roster, it did not empty the shelf',
    ['v7d4538184e85bb', 'vb0853103c84af1', 'v1e8a840d71e8e0', 'v9279b9d0b168b1', 'v3168d1b634c5de'].every(id => (store.state.videos[id] || {}).status === 'live' && (store.state.videos[id].types || []).includes('rare-finds')));
  r = await req(anon, 'GET', '/type/rare-finds');
  t('rare: the shelf page renders its true count and its rarest film at the head — 1992 Vampirass, hunt-23\u2019s own #1, ahead of The Vampire Queen',
    r.text.includes('Rare Finds') && r.text.includes('290 approved films') && r.text.includes('Vampirass') &&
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
    seed.CATALOG.filter(v => v.status === 'live' && !F18_BATCH.includes(v.id) && !F21_BATCH.includes(v.id) && !F23_BATCH.includes(v.id) && !F26_BATCH.includes(v.id) && !F27_BATCH.includes(v.id) && !F31_BATCH.includes(v.id) && !F40_BATCH.includes(v.id) && !F43_BATCH.includes(v.id) && !F45_BATCH.includes(v.id)).every(v => (store.state.videos[v.id] || {}).landedDate === '2026-11-29'));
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
  t('models: the Classic Models index renders with the true profile count', r.text.includes('Classic Models') && r.text.includes('35 models with two or more films'));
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
  t('profile8: build is 2026.12.03.45', seed.BUILD === '2026.12.03.45');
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
  t('models12: the roster stands at 65 — 30 hunted collections with 2+ live films + the 35 classic models (66 at .24; build .25\u2019s Ten-Minute Law cut Danny D\u2019s collection 18 \u2192 1, and under the standing two-films-or-no-profile rule his profile leaves the roster — his surviving film and collection page stand, and the classic 35 are untouched)',
    rosterSlugs.length === 65 && classicSlugs.length === 35 && Object.keys(huntFilms).filter(c => huntFilms[c].length >= 2).length === 30);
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
    r.text.includes('65 models stand in the house') && r.text.includes('<h2>Women</h2>') && r.text.includes('<h2>Men</h2>') && r.text.includes('<h2>Classic Models</h2>'));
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
  t('fix17: tree rows carry their own true counts and cannot clip — the name may shrink and wrap, the pill never shrinks (the 255-film row of build .27 is the Foot Fetish row at 260 since build .31 — hunt-30\u2019s five foot-filed episodes stand on it — and at 548 since build .40, the Dec 1 gating\u2019s feet lanes standing on it — and at 897 since build .43, the Dec 2 gating\u2019s feet lane standing on it — and at 1,215 since build .45, the Dec 3 gating’s feet lanes standing on it)',
    home17.includes('<span class="pill">1215 films</span>') && home17.includes('<span class="pill">71 films</span>') &&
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
  t('fix26: the Stag Era stands at 13 under Old Classics — 2 at the floor\u2019s far side (795 and 691 seconds) and the keeper\u2019s 11 named below-floor exceptions (125\u2013545 seconds), each filed from its own Archive record',
    stag26.length === 13 && stag26.every(v => v.types.includes('old-classics')) &&
    stag26.filter(v => v.durationSec >= 600).length === 2 && stag26.filter(v => v.durationSec < 600).length === 11);
  r = await req(anon, 'GET', '/type/stag-era');
  t('fix26: the Stag Era shelf renders its true count and its standard',
    r.status === 200 && r.text.includes('Stag Era') && r.text.includes('13 approved films'));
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
    r.text.includes('href="/type/rare-finds">Enter Rare Finds</a>') && r.text.includes('290 films whose own hunt records prove them rare'));
  t('fix28: the browse hub carries the Rare Finds door among its six (build .33 added the Companies door; build .34 has since re-aimed the hub women-first — Models and Collections lead, Rare Finds stands third; the fix34 block carries the order)',
    r.text.includes('<span class="dn">Rare Finds</span>') && r.text.includes('290 rare films, rarest first') &&
    r.text.includes('Six doors into the house'));
  t('fix28: the family tree carries Rare Finds as a root row of its own — no longer a child of Foot Fetish',
    /<a class="[^"]*treerow root[^"]*" href="\/type\/rare-finds">/.test(r.text) &&
    !/<a class="[^"]*treerow d1[^"]*" href="\/type\/rare-finds">/.test(r.text));
  r = await req(anon, 'GET', '/type/rare-finds');
  t('fix28: every one of the 290 tiles stands on the shelf page exactly once — the full RARE_ORDER company, no film lost and none doubled (build .29 gathers them into family sections; the fix29 block carries their order)',
    (() => { const links = [...r.text.matchAll(/href="\/watch\/(v[0-9a-f]+)"/g)].map(m => m[1]); const seen = []; for (const id of links) if (!seen.includes(id)) seen.push(id);
      return seen.length === 290 && seed.RARE_ORDER.every(id => seen.includes(id)); })());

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
  t('fix29: the records themselves divide the 290 into exactly five families — Gothic & Vampire 111, Old Classics 62, Creampie 54, Foot Fetish 44, Trans 19 — and no other section can honestly stand',
    rareGroupsExpected.groups.length === 5 &&
    JSON.stringify(Object.fromEntries(rareGroupsExpected.groups.map(g => [g.slug, g.ids.length]))) ===
    JSON.stringify({ 'gothic-vampire': 111, 'old-classics': 62, 'foot-fetish': 44, 'creampie': 54, 'trans': 19 }) &&
    rareGroupsExpected.groups.reduce((n, g) => n + g.ids.length, 0) === 290);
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
  t('fix29: every film stands in its own family\u2019s section, exactly once — the sections together are the 290, no film lost, none doubled, none in a stranger\u2019s section',
    rareSections.length === rareGroupsExpected.groups.length &&
    rareSections.every((s, i) => JSON.stringify(s.ids) === JSON.stringify(rareGroupsExpected.groups[i].ids)) &&
    rareSections.reduce((n, s) => n + s.ids.length, 0) === 290);
  t('fix29: inside each section the standing RARE_ORDER runs untouched — every section\u2019s films stand rarest-first, a true subsequence of the shelf order',
    rareSections.every(s => s.ids.every((id, i) => i === 0 || rareGroupsExpected.rank.get(s.ids[i - 1]) < rareGroupsExpected.rank.get(id))));
  t('fix29: each section header names its family and its true count, and links onward to that family\u2019s own shelf',
    rareSections.every((s, i) => {
      const g = rareGroupsExpected.groups[i];
      const nm = (seed.ROSTER.find(x => x.slug === s.slug) || {}).name || s.slug;
      return s.seg.includes('>' + escHtml(nm) + ' rarities</h2>') &&
        s.seg.includes(g.ids.length + ' of the 290') &&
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
  t('fix29: the shelf header still tells the whole truth above the sections — 290 approved films, the standing intro, rarest first',
    r.text.includes('290 approved films') && r.text.includes('proves it rare') && r.text.includes('common room'));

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
  t('fix32: the filing moved no totals at its build — the pinned catalog has since grown at build .40\u2019s Dec 1 gating to 2,351 and at build .43\u2019s Dec 2 gating to 2,700 and at build .45’s Dec 3 gating and stands at 3,155 live / 0 deck, the series count at 51 definitions, 51 standing (read from the seed itself: the store beside it also carries the proof suite\u2019s own fixture films)',
    seed.CATALOG.filter(v => v.status === 'live').length === 3155 &&
    (seed.SERIES || []).length === 51 && new Set(seed.CATALOG.filter(v => v.series).map(v => v.series)).size === 51);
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
  const F33_COUNTS = { 'blacked': 31, 'fake-taxi': 31, 'public-agent': 29, 'bangbros': 20, 'massage-rooms': 33, 'brazzers': 28, 'tushy': 16, 'footsie-babes': 38, 'pure-mature': 13, 'property-sex': 9, 'vixen': 9, 'reality-kings': 8, 'adult-time': 12, 'girlsway': 6, 'letsdoeit': 7, '21-sextury': 10, 'moms-bang-teens': 5, 'twistys': 5, 'whiteboxxx': 11 };
  const f33StarHit = (v, name) => { const n = name.toLowerCase().replace(/[^a-z0-9]/g, ''); return (v.stars || []).some(s => s.toLowerCase().replace(/[^a-z0-9]/g, '') === n); };
  const f33Derived = c => seed.CATALOG.filter(v => v.status === 'live' &&
    (F33_RULES[c.slug].some(re => re.test(v.title)) || (c.slug === 'blacked' && (v.series || '').startsWith('blacked'))) &&
    !f33StarHit(v, c.name)).map(v => v.id).sort();
  t('fix33: nineteen companies stand at the audit\u2019s own counts — 321 filings over 318 distinct films (250 over 247 at build .40; build .43\u2019s Dec 2 gating carried thirty-one more titles home on their own records — fourteen Massage Rooms among them; build .45’s Dec 3 gating carried forty more on their own records — twenty-two Footsie Babes among them — and the filings followed the derivation, as they must)',
    (seed.COMPANIES || []).length === 19 &&
    (seed.COMPANIES || []).every(c => c.films.length === F33_COUNTS[c.slug]) &&
    (seed.COMPANIES || []).reduce((n, c) => n + c.films.length, 0) === 321 &&
    new Set((seed.COMPANIES || []).flatMap(c => c.films)).size === 318);
  t('fix33: every filing re-derives from the film\u2019s own record by the audit\u2019s rules — the filed lists equal the derived sets exactly, and every filed id is a live catalog film',
    (seed.COMPANIES || []).every(c => JSON.stringify([...c.films].sort()) === JSON.stringify(f33Derived(c))) &&
    (seed.COMPANIES || []).every(c => c.films.every(id => { const v = seed.CATALOG.find(x => x.id === id); return v && v.status === 'live'; })));
  t('fix33: the filing moved no totals at its build — the pinned catalog has since grown at build .40\u2019s Dec 1 gating to 2,351 and at build .43\u2019s Dec 2 gating to 2,700 and at build .45’s Dec 3 gating and stands at 3,155 live / 0 deck, the series count at 51',
    seed.CATALOG.filter(v => v.status === 'live').length === 3155 &&
    seed.CATALOG.filter(v => v.status !== 'live').length === 0 &&
    (seed.SERIES || []).length === 51);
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
    r.status === 200 && r.text.includes('5 approved films from Twistys in this collection') &&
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
  t('fix34: the re-aim moved no totals at its build — the pinned catalog has since grown at build .40\u2019s Dec 1 gating to 2,351 and at build .43\u2019s Dec 2 gating to 2,700 and at build .45’s Dec 3 gating and stands at 3,155 live / 0 deck, 51 series definitions, 19 companies, 87 active roster shelves',
    seed.CATALOG.filter(v => v.status === 'live').length === 3155 &&
    seed.CATALOG.filter(v => v.status === 'deck').length === 0 &&
    (seed.SERIES || []).length === 51 && (seed.COMPANIES || []).length === 19 &&
    seed.ROSTER.filter(x => x.status === 'active').length === 87);
  r = await req(anon, 'GET', '/models');
  t('fix34: the models roster stands unmoved at 65 — the re-aim ordered lists, it did not touch the roster',
    r.text.includes('65 models stand in the house'));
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
  t('fix34: the Women & Women rail heads with the shelf\'s most-watched film — the 14-million-view print stands on the rail',
    wwSeg34.includes('href="/watch/veda097139fda94"'));
  const tG = jar(); await req(tG, 'POST', '/age/enter');
  await req(tG, 'POST', '/join', { name: 'Reaim G', email: 'reaimg@example.com', password: 'reaimgpass1' });
  r = await req(tG, 'POST', '/downvote/veda097139fda94', null, { Accept: 'application/json' });
  t('fix34: the taste system takes a rail film like any other film — a downvote on the Women & Women rail\'s head answers hidden',
    JSON.parse(r.text).hidden === true);
  r = await req(tG, 'GET', '/');
  const wwSegG = r.text.slice(r.text.indexOf('<h2>Women &amp; Women'), r.text.indexOf('<h2>Solo Women'));
  t('fix34: for that member the dismissed film is gone from the re-ordered home page\'s rail, while a guest still sees it on the rail',
    !wwSegG.includes('href="/watch/veda097139fda94"') && wwSeg34.includes('href="/watch/veda097139fda94"'));
  r = await req(tG, 'POST', '/unhide/veda097139fda94', null, { Accept: 'application/json' });
  const f34Unhidden = JSON.parse(r.text).hidden === false;
  r = await req(tG, 'GET', '/');
  const wwSegG2 = r.text.slice(r.text.indexOf('<h2>Women &amp; Women'), r.text.indexOf('<h2>Solo Women'));
  t('fix34: un-hide restores the film to the rail', f34Unhidden && wwSegG2.includes('href="/watch/veda097139fda94"'));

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
  t('fix35: the build stamp is 2026.12.03.45 (this block landed at .35; the stamp pin moves with each build, as profile8\u2019s does)', seed.BUILD === '2026.12.03.45');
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

  t('fix35: the catalog never moved at its build — the pinned seed has since grown at build .40\u2019s Dec 1 gating to 2,351 and at build .43\u2019s Dec 2 gating to 2,700 and at build .45’s Dec 3 gating and stands at 3,155 live / 0 deck, 19 companies standing',
    seed.CATALOG.filter(v => v.status === 'live').length === 3155 &&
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
  t('fix36: the build stamp is 2026.12.03.45 (this block landed at .36; the stamp pin moves with each build)', seed.BUILD === '2026.12.03.45');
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
  t('fix36: the catalog never moved at its build — the pinned seed has since grown at build .40\u2019s Dec 1 gating to 2,351 and at build .43\u2019s Dec 2 gating to 2,700 and at build .45’s Dec 3 gating and stands at 3,155 live / 0 deck, 51 series, 19 companies, 87 active shelves',
    seed.CATALOG.filter(v => v.status === 'live').length === 3155 &&
    seed.CATALOG.filter(v => v.status === 'deck').length === 0 &&
    (seed.SERIES || []).length === 51 && (seed.COMPANIES || []).length === 19 &&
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
  t('fix39: the build stamp is 2026.12.03.45', seed.BUILD === '2026.12.03.45');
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
  t('fix39: the catalog never moved at its build — the pinned seed has since grown at build .40\u2019s Dec 1 gating to 2,351 and at build .43\u2019s Dec 2 gating to 2,700 and at build .45’s Dec 3 gating and stands at 3,155 live / 0 deck, 51 series, 19 companies, 87 active shelves',
    seed.CATALOG.filter(v => v.status === 'live').length === 3155 &&
    seed.CATALOG.filter(v => v.status === 'deck').length === 0 &&
    (seed.SERIES || []).length === 51 && (seed.COMPANIES || []).length === 19 &&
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
  t('fix40: the batch stands live — all 375 gated survivors shelve with their landed date (2026-12-01), and the house stood at 2,351 live / 0 deck at that build (2,700 since build .43’s Dec 2 gating, 3,155 since build .45’s Dec 3 gating; the fix43 and fix45 blocks carry them)',
    F40_BATCH.length === 375 && F40_BATCH.every(id => (store.state.videos[id] || {}).status === 'live' && (store.state.videos[id] || {}).landedDate === '2026-12-01') &&
    seed.CATALOG.filter(v => v.status === 'live').length === 3155 &&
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
    (seed.SERIES || []).length === 51);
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
  t('fix43: the batch stands live — all 349 shelved survivors carry their landed date (2026-12-02), and the house stood at 2,700 live / 0 deck at that build (3,155 since build .45’s Dec 3 gating; the fix45 block carries it)',
    F43_BATCH.length === 349 && F43_BATCH.every(id => (store.state.videos[id] || {}).status === 'live' && (store.state.videos[id] || {}).landedDate === '2026-12-02') &&
    seed.CATALOG.filter(v => v.status === 'live').length === 3155 &&
    seed.CATALOG.filter(v => v.status === 'deck').length === 0);
  t('fix43: the laws held inside the batch — no shelved survivor files the pov shelf, none carries a BLACKED title in any form, and the BLACKEDRAW print that passed the gates stands OUT of the house, held under the keeper\u2019s pause',
    F43_BATCH.every(id => { const v = store.state.videos[id] || {}; return !(v.types || []).includes('pov') && !/blacked/i.test(v.title || ''); }) &&
    !store.state.videos['vf98ac127cd994d']);
  t('fix43: every shelved survivor files the Foot Fetish shelf (the lane was feet, group b), and the shelf stood at 897 (1,215 since build .45’s Dec 3 gating; the fix45 block carries it)',
    F43_BATCH.every(id => ((store.state.videos[id] || {}).types || []).includes('foot-fetish')) &&
    Object.values(store.state.videos).filter(v => v.status === 'live' && v.types.includes('foot-fetish')).length === 1215);
  t('fix43: the company filings followed the derivation — Massage Rooms 33, Brazzers 28, Footsie Babes 38, TUSHY 16 (321 filings over 318 distinct films house-wide)',
    (seed.COMPANIES.find(c => c.slug === 'massage-rooms') || {}).films.length === 33 &&
    (seed.COMPANIES.find(c => c.slug === 'brazzers') || {}).films.length === 28 &&
    (seed.COMPANIES.find(c => c.slug === 'footsie-babes') || {}).films.length === 38 &&
    (seed.COMPANIES.find(c => c.slug === 'tushy') || {}).films.length === 16 &&
    (seed.COMPANIES || []).reduce((n, c) => n + c.films.length, 0) === 321);
  r = await req(anon, 'GET', '/company/massage-rooms');
  t('fix43: the Massage Rooms page renders its grown collection — 33 approved films',
    r.status === 200 && r.text.includes('33 approved films from Massage Rooms in this collection'));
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
    seed.CATALOG.filter(v => v.status === 'live').length === 3155 &&
    seed.CATALOG.filter(v => v.status === 'deck').length === 0);
  t('fix45: the laws held inside the batch — no shelved survivor files the pov shelf, and none carries a BLACKED title in any form (the assembly guard now matches the bare prefix; no hold-out was needed today)',
    F45_BATCH.every(id => { const v = store.state.videos[id] || {}; return !(v.types || []).includes('pov') && !/^blacked/i.test(v.title || ''); }));
  t('fix45: the lanes filed as they stand — 318 of the batch file the Foot Fetish shelf (the feet lanes, groups b and c), which stands at 1,215; 140 file the Lesbian shelf (the women-and-women lane, group d), which stands at 413 by the org counts at the suite\u2019s head (the Lesbian and MILF shelves the batch grew — to 413 and 695 — are pinned there: the suite\u2019s own gate and deck fixtures are lesbian- and milf-typed and some stand live by this point, so no house-wide count for those two shelves is asserted from here; no fixture touches the Foot Fetish shelf)',
    F45_BATCH.filter(id => ((store.state.videos[id] || {}).types || []).includes('foot-fetish')).length === 318 &&
    F45_BATCH.filter(id => ((store.state.videos[id] || {}).types || []).includes('lesbian')).length === 140 &&
    Object.values(store.state.videos).filter(v => v.status === 'live' && v.types.includes('foot-fetish')).length === 1215);
  t('fix45: no new series was built — the batch\u2019s two series-line prints (a Women Seeking Women print and the 1984 Lesbian Adventures feature) shelve as standalones under the no-beginning law, and the house still stands at 51 series',
    new Set(seed.CATALOG.filter(v => v.status === 'live' && v.series).map(v => v.series)).size === 51 &&
    !(store.state.videos['vb8713fa39f1377'] || {}).series && !(store.state.videos['v4fd11fc54b6f97'] || {}).series);
  t('fix45: the company filings followed the derivation — Brazzers 28, Footsie Babes 38, Adult Time 12, 21 Sextury 10, Whiteboxxx 11 (321 filings over 318 distinct films house-wide)',
    (seed.COMPANIES.find(c => c.slug === 'brazzers') || {}).films.length === 28 &&
    (seed.COMPANIES.find(c => c.slug === 'footsie-babes') || {}).films.length === 38 &&
    (seed.COMPANIES.find(c => c.slug === 'adult-time') || {}).films.length === 12 &&
    (seed.COMPANIES.find(c => c.slug === '21-sextury') || {}).films.length === 10 &&
    (seed.COMPANIES.find(c => c.slug === 'whiteboxxx') || {}).films.length === 11 &&
    (seed.COMPANIES || []).reduce((n, c) => n + c.films.length, 0) === 321 &&
    new Set((seed.COMPANIES || []).flatMap(c => c.films)).size === 318);
  r = await req(anon, 'GET', '/company/footsie-babes');
  t('fix45: the Footsie Babes page renders its grown collection — 38 approved films',
    r.status === 200 && r.text.includes('38 approved films from Footsie Babes in this collection'));
  r = await req(anon, 'GET', '/watch/v4fd11fc54b6f97');
  t('fix45: a new film renders — the 1984 Lesbian Adventures feature from the Dec 3 batch, on its watch page with its embed',
    r.status === 200 && r.text.includes('Lesbian Adventures') && r.text.includes('embed'));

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
  t('fix44: the build stamp is 2026.12.03.45', seed.BUILD === '2026.12.03.45');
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
