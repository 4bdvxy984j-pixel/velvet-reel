'use strict';
/* Choose the MILF model hunts from the SOURCES' own rankings:
   1) pull Eporner's top-weekly MILF chart (150 videos);
   2) harvest two-word keyword tokens that also appear in titles
      (titles name performers; act phrases are blocklisted out);
   3) rank survivors by Eporner's own catalog depth for "<name> milf"
      (total_count) with RedTube page-1 views as the cross-check. */
const scout = require('./scout');

const BLOCK = new Set(('pussy tits ass cock dick blowjob hardcore blonde brunette big hairy licking sucking fucking cumshot creampie anal oral sex porn milf mature mom stepmom mother cougar granny gilf wife housewife cheating pov doggystyle missionary cowgirl reverse riding facial cum swallow deepthroat fingering masturbation solo lesbian threesome foursome orgy gangbang double penetration latina asian ebony indian arab russian german french british american japanese korean thai pinay curvy busty skinny petite chubby natural fake real homemade amateur studio kitchen bedroom office massage teacher nurse secretary boss maid yoga fitness tattoo pierced glasses stockings lingerie heels feet toes').split(' '));

(async () => {
  const freq = new Map(), inTitles = new Map();
  for (let page = 1; page <= 6; page++) {
    const raws = await scout.epornerSearch('milf', page);
    for (const raw of raws) {
      const title = String(raw.title || '').toLowerCase();
      for (const tok of String(raw.keywords || '').split(',').map(s => s.trim().toLowerCase())) {
        const words = tok.split(/\s+/);
        if (words.length !== 2) continue;
        if (!words.every(w => /^[a-z]{3,}$/.test(w))) continue;
        if (words.some(w => BLOCK.has(w))) continue;
        freq.set(tok, (freq.get(tok) || 0) + 1);
        if (title.includes(tok)) inTitles.set(tok, (inTitles.get(tok) || 0) + 1);
      }
    }
  }
  const candidates = [...freq.entries()]
    .filter(([tok]) => (inTitles.get(tok) || 0) >= 2)
    .sort((a, b) => b[1] - a[1]).slice(0, 14).map(([tok]) => tok);
  console.log('candidates:', candidates.join(' | '));
  const ranked = [];
  for (const name of candidates) {
    const params = new URLSearchParams({ query: name + ' milf', per_page: '1', page: '1', thumbsize: 'big', order: 'top-weekly', gay: '0', lq: '0', format: 'json' });
    const r = await scout.fetchText('https://www.eporner.com/api/v2/video/search/?' + params.toString(), 15000);
    const j = JSON.parse(r.text);
    let rtViews = 0, rtCount = 0;
    try {
      const rt = await scout.redtubeSearch({ search: name + ' milf' }, 1);
      rtCount = rt.length;
      rtViews = rt.reduce((a, v) => a + (parseInt(v.views, 10) || 0), 0);
    } catch (e) { /* cross-check optional */ }
    ranked.push({ name, epornerMilfTotal: j.total_count || 0, redtubePage1: rtCount, redtubeViews: rtViews });
    console.log(name, '→ eporner milf total', j.total_count, '· redtube p1', rtCount, 'views', rtViews);
  }
  ranked.sort((a, b) => b.epornerMilfTotal - a.epornerMilfTotal);
  console.log('\nTOP:', JSON.stringify(ranked.slice(0, 5), null, 1));
})().catch(e => { console.error('SELECT FAILED:', e.message); process.exit(1); });
