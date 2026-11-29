'use strict';
/* Run a Scout round against the live sources, then pin every verified
   survivor into catalog-seed.json (the boot seed a redeploy restores).
   Usage: node run-scout.js [maxCandidates] */
const fs = require('fs');
const path = require('path');
const store = require('./store');
const scout = require('./scout');

(async () => {
  store.load();
  const max = parseInt(process.argv[2] || '500', 10);
  console.log('Scout round starting (budget ' + max + ')…');
  const card = await scout.runRound(store, { maxCandidates: max });
  console.log(JSON.stringify(card, null, 1));
  const st = store.state;
  /* FIRST CATCH (Steven's order, 2026-11-29): the launch rounds' Elite
     and Good survivors go straight onto the shelves so the keeper opens
     the door to real videos. Borderline finds stay in the deck for his
     eye. Later rounds never auto-publish — the deck is the law. */
  let promoted = 0;
  for (const v of Object.values(st.videos)) {
    if (v.status === 'deck' && (v.band === 'elite' || v.band === 'good')) { v.status = 'live'; promoted++; }
  }
  store.saveNow();
  console.log('First catch promoted to shelves: ' + promoted);
  const all = st.videoOrder.map(id => st.videos[id]).filter(Boolean)
    .map(v => Object.assign({}, v, { thumbs: (v.thumbs || []).slice(0, 3) }));
  // pin compact in chunks of 60 so every file stays pushable
  for (const f of fs.readdirSync(__dirname).filter(f => /^catalog-seed(-\d+)?\.json$/.test(f))) {
    fs.unlinkSync(path.join(__dirname, f));
  }
  const CHUNK = 60;
  for (let i = 0; i < all.length; i += CHUNK) {
    const name = i === 0 ? 'catalog-seed.json' : 'catalog-seed-' + (i / CHUNK + 1) + '.json';
    fs.writeFileSync(path.join(__dirname, name), JSON.stringify(all.slice(i, i + CHUNK)));
  }
  console.log('Pinned ' + all.length + ' verified records in ' + Math.ceil(all.length / CHUNK) + ' seed chunks (' +
    all.filter(v => v.status === 'deck').length + ' in deck, ' +
    all.filter(v => v.status === 'live').length + ' live).');
})().catch(e => { console.error('SCOUT FAILED:', e && e.message); process.exit(1); });
