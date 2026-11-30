'use strict';
/* THE VELVET REEL — THE SCOUT + DEEP SCAN.
   Sources: embed-permitted routes only. v1 adapter = RedTube's official
   webmaster API (api.redtube.com), which exists precisely so other sites
   may embed its videos. Nothing is downloaded, ripped, or re-hosted;
   the Scout reads metadata, source-provided preview frames, and the
   embed page itself — then measures, scores, and logs every kill.

   Six gates, in order: Source → Truth → Quality → Life → Playback → Taste.
   A candidate that cannot be verified is never guessed through.
   The Quality gate carries the TEN-MINUTE LAW (build 2026.11.29.25,
   the keeper's order): nothing under 600 seconds shelves — the same
   law that took 675 shorts off the shelves in that build, cut here
   at intake so no future batch can land one. */
const crypto = require('crypto');

const API = 'https://api.redtube.com/';
const EPORNER_API = 'https://www.eporner.com/api/v2/video/search/';

/* The whitelist. A source is here only because its embeds are offered
   to other sites by the source itself (official webmaster APIs). */
const SOURCES = {
  redtube: { embedHosts: ['embed.redtube.com'], embedPath: null, watchRe: /^https:\/\/www\.redtube\.com\//, token: /redtube/i },
  eporner: { embedHosts: ['www.eporner.com'], embedPath: '/embed/', watchRe: /^https:\/\/www\.eporner\.com\//, token: /eporner/i }
};

/* Type roster → hunting brief. keywords feed the Truth gate;
   epornerTerms drive the second adapter (per the first-videos pull plan). */
const TYPE_QUERIES = {
  'foot-fetish':  { queries: [{ search: 'foot fetish' }, { search: 'feet worship' }], epornerTerms: ['foot fetish', 'feet'], keywords: ['foot', 'feet', 'toes', 'soles'] },
  'milf':         { queries: [{ category: 'Milf' }, { search: 'milf' }], epornerTerms: ['milf'], keywords: ['milf', 'mom', 'mother', 'mature', 'cougar', 'stepmom'] },
  'creampie':     { queries: [{ search: 'creampie' }], epornerTerms: ['creampie'], keywords: ['creampie', 'cream pie', 'cum inside', 'filled'] },
  'amateur':      { queries: [{ category: 'Amateur' }, { search: 'amateur homemade' }], epornerTerms: ['amateur', 'homemade'], keywords: ['amateur', 'homemade', 'real couple', 'girlfriend'] },
  'lesbian':      { queries: [{ category: 'Lesbian' }, { search: 'lesbian' }], epornerTerms: ['lesbian'], keywords: ['lesbian', 'lesbians', 'girl on girl', 'girlfriends', 'pussy licking'] },
  'solo':         { queries: [{ search: 'solo orgasm' }, { search: 'solo masturbation' }], epornerTerms: ['solo', 'masturbation'], keywords: ['solo', 'masturbating', 'masturbation', 'fingering', 'toy'] },
  'couples':      { queries: [{ search: 'real couple' }, { search: 'couple homemade' }], epornerTerms: ['couple', 'couples'], keywords: ['couple', 'couples', 'homemade', 'amateur'] },
  'threesomes':   { queries: [{ search: 'threesome' }, { category: 'Threesome' }], epornerTerms: ['threesome'], keywords: ['threesome', 'ffm', 'mmf', 'threeway', 'ménage'] },
  'massage':      { queries: [{ search: 'massage' }], epornerTerms: ['massage'], keywords: ['massage', 'masseuse', 'oiled', 'rub'] },
  'pov':          { queries: [{ search: 'pov' }, { category: 'POV' }], epornerTerms: ['pov'], keywords: ['pov', 'point of view'] },
  'new-trending': { queries: [{ trending: true }], epornerTerms: [''], keywords: [] },
  'new-people':   { queries: [{ newest: true }], epornerTerms: [''], epornerOrder: 'latest', keywords: [] },
  'trans':          { queries: [{ search: 'transsexual' }, { category: 'Shemale' }], epornerTerms: ['transsexual', 'shemale'], keywords: ['trans', 'transsexual', 'shemale', 'tgirl', 'ladyboy'] },
  'trans-on-men':   { queries: [{ search: 'shemale on male' }, { search: 'trans on man' }], epornerTerms: ['shemale on male'], keywords: ['shemale', 'trans', 'tgirl', 'male', 'man', 'guy'] },
  'trans-creampie': { queries: [{ search: 'shemale creampie' }, { search: 'trans creampie' }], epornerTerms: ['shemale creampie', 'trans creampie'], keywords: ['creampie', 'shemale', 'trans'] },
  'trans-on-women': { queries: [{ search: 'shemale on female' }, { search: 'shemale lesbian' }], epornerTerms: ['shemale on female'], keywords: ['shemale', 'trans', 'female', 'lesbian', 'girl'] },
  'trans-solo':     { queries: [{ search: 'shemale solo' }], epornerTerms: ['shemale solo'], keywords: ['solo', 'shemale', 'trans'] },
  'trans-couples':  { queries: [{ search: 'shemale couple' }, { search: 'trans couple' }], epornerTerms: ['shemale couple'], keywords: ['couple', 'shemale', 'trans'] },

  /* Old Classics (Steven's order, 2026-11-29): full features of the
     golden age. Future rounds hunt the same named-era ground the
     keeper's first 50 came from; the deck still approves every find,
     and era claims still have to be proven by the record itself. */
  'old-classics':   { queries: [{ search: 'classic full movie' }, { search: 'vintage full movie' }, { search: 'retro full movie' }], epornerTerms: ['classic', 'vintage', 'retro full movie'], keywords: ['classic', 'vintage', 'retro', 'golden age'] },
  'golden-age-70s': { queries: [{ search: 'vintage 1970s' }, { search: 'classic 1975' }, { search: 'classic 1978' }], epornerTerms: ['1970s vintage', 'classic 1970'], requireGroups: [['classic', 'vintage', 'retro', 'golden age'], ['197']] },
  'classics-80s':   { queries: [{ search: 'vintage 1980s' }, { search: 'classic 1982' }, { search: 'classic 1985' }], epornerTerms: ['1980s vintage', 'classic 1980'], requireGroups: [['classic', 'vintage', 'retro'], ['198']] },
  'classic-stars':  { queries: [{ search: 'Marilyn Chambers' }, { search: 'Seka' }, { search: 'Ginger Lynn' }, { search: 'Christy Canyon' }], epornerTerms: ['Marilyn Chambers', 'Seka', 'Ginger Lynn', 'Christy Canyon', 'Kay Parker', 'Vanessa del Rio'], keywords: ['marilyn chambers', 'linda lovelace', 'seka', 'ginger lynn', 'christy canyon', 'vanessa del rio', 'kay parker', 'annette haven', 'desiree cousteau', 'veronica hart', 'samantha fox', 'kelly nichols', 'hyapatia lee', 'amber lynn', 'porsche lynn', 'erica boyer', 'taija rae', 'nina hartley', 'candida royalle', 'georgina spelvin', 'leslie bovee', 'juliet anderson', 'rhonda jo petty', 'bambi woods', 'gloria leonard', 'jesie st james', 'constance money', 'jennifer welles'] },
  'full-features':  { queries: [{ search: 'full movie' }, { search: 'full length feature' }], epornerTerms: ['full movie'], keywords: ['full movie', 'full length', 'feature film'] },

  /* Subdirectories: parent × facet. The Truth gate requires BOTH
     facets in the title/tags (requireGroups) before a film may
     shelve under a pairing. */
  'solo-feet':    { queries: [{ search: 'solo feet' }, { search: 'feet solo' }], epornerTerms: ['solo feet'], requireGroups: [['foot', 'feet'], ['solo']] },
  'feet-in-heels': { queries: [{ search: 'feet in heels' }, { search: 'foot fetish heels' }], epornerTerms: ['feet in heels'], requireGroups: [['foot', 'feet'], ['heels', 'high heels', 'stockings']] },
  'foot-worship': { queries: [{ search: 'foot worship' }], epornerTerms: ['foot worship'], requireGroups: [['foot', 'feet'], ['worship', 'licking', 'sucking', 'kissing']] },
  'feet-and-men': { queries: [{ search: 'footjob' }, { search: 'feet on male' }], epornerTerms: ['footjob'], requireGroups: [['foot', 'feet', 'footjob'], ['footjob', 'male', 'man', 'guy']] },
  'milf-solo':    { queries: [{ search: 'milf solo' }], epornerTerms: ['milf solo'], requireGroups: [['milf', 'mom', 'mature'], ['solo', 'masturbation', 'toy']] },
  'milf-creampie': { queries: [{ search: 'milf creampie' }], epornerTerms: ['milf creampie'], requireGroups: [['milf', 'mom'], ['creampie', 'cum inside']] },
  'milf-pov':     { queries: [{ search: 'milf pov' }], epornerTerms: ['milf pov'], requireGroups: [['milf', 'mom'], ['pov']] },
  'milf-and-women': { queries: [{ search: 'milf lesbian' }, { search: 'milf and girl' }], epornerTerms: ['milf lesbian'], requireGroups: [['milf'], ['lesbian', 'girl', 'women', 'female']] },
  'creampie-pov': { queries: [{ search: 'creampie pov' }], epornerTerms: ['creampie pov'], requireGroups: [['creampie'], ['pov']] },
  'creampie-couples': { queries: [{ search: 'creampie couple' }], epornerTerms: ['creampie couple'], requireGroups: [['creampie'], ['couple', 'homemade']] },
  'amateur-creampie': { queries: [{ search: 'amateur creampie' }, { search: 'homemade creampie' }], epornerTerms: ['amateur creampie'], requireGroups: [['creampie'], ['amateur', 'homemade']] },
  'amateur-solo': { queries: [{ search: 'amateur solo' }], epornerTerms: ['amateur solo'], requireGroups: [['amateur', 'homemade'], ['solo']] },
  'amateur-couples': { queries: [{ search: 'amateur couple' }], epornerTerms: ['amateur couple'], requireGroups: [['amateur', 'homemade'], ['couple']] },
  'amateur-pov':  { queries: [{ search: 'amateur pov' }], epornerTerms: ['amateur pov'], requireGroups: [['amateur'], ['pov']] },
  'amateur-threesome': { queries: [{ search: 'amateur threesome' }], epornerTerms: ['amateur threesome'], requireGroups: [['amateur'], ['threesome', 'ffm', 'mmf']] },
  'lesbian-oral': { queries: [{ search: 'lesbian pussy licking' }], epornerTerms: ['lesbian pussy licking'], requireGroups: [['lesbian'], ['pussy licking', 'oral', 'licking', 'eating']] },
  'lesbian-threesome': { queries: [{ search: 'lesbian threesome' }], epornerTerms: ['lesbian threesome'], requireGroups: [['lesbian'], ['threesome', 'three', 'ffm']] },
  'lesbian-strapon': { queries: [{ search: 'lesbian strapon' }], epornerTerms: ['lesbian strapon'], requireGroups: [['lesbian'], ['strapon', 'strap-on', 'strap on']] },
  'lesbian-kissing': { queries: [{ search: 'lesbian kissing' }], epornerTerms: ['lesbian kissing'], requireGroups: [['lesbian'], ['kissing', 'kiss', 'making out']] },
  'solo-toys':    { queries: [{ search: 'solo dildo' }, { search: 'solo toy' }], epornerTerms: ['solo dildo'], requireGroups: [['solo'], ['toy', 'dildo', 'vibrator']] },
  'solo-anal':    { queries: [{ search: 'solo anal' }], epornerTerms: ['solo anal'], requireGroups: [['solo'], ['anal']] },
  'solo-orgasm':  { queries: [{ search: 'solo orgasm' }], epornerTerms: ['solo orgasm'], requireGroups: [['solo'], ['orgasm', 'squirt', 'cumming']] },
  'solo-pov':     { queries: [{ search: 'solo pov' }], epornerTerms: ['solo pov'], requireGroups: [['solo'], ['pov']] },
  'couples-homemade': { queries: [{ search: 'homemade couple' }], epornerTerms: ['homemade couple'], requireGroups: [['couple'], ['homemade', 'amateur']] },
  'couples-threesome': { queries: [{ search: 'couple threesome' }], epornerTerms: ['couple threesome'], requireGroups: [['couple'], ['threesome', 'ffm', 'mmf']] },
  'couples-pov':  { queries: [{ search: 'couple pov' }], epornerTerms: ['couple pov'], requireGroups: [['couple'], ['pov']] },
  'couples-massage': { queries: [{ search: 'couple massage' }], epornerTerms: ['couple massage'], requireGroups: [['couple'], ['massage']] },
  'threesomes-ffm': { queries: [{ search: 'ffm threesome' }], epornerTerms: ['ffm threesome'], requireGroups: [['threesome'], ['ffm', 'two girls']] },
  'threesomes-mmf': { queries: [{ search: 'mmf threesome' }], epornerTerms: ['mmf threesome'], requireGroups: [['threesome'], ['mmf', 'two guys', 'two men']] },
  'threesomes-pov': { queries: [{ search: 'threesome pov' }], epornerTerms: ['threesome pov'], requireGroups: [['threesome'], ['pov']] },
  'threesomes-creampie': { queries: [{ search: 'threesome creampie' }], epornerTerms: ['threesome creampie'], requireGroups: [['threesome'], ['creampie']] },
  'oiled-massage': { queries: [{ search: 'oiled massage' }, { search: 'nuru massage' }], epornerTerms: ['oiled massage'], requireGroups: [['massage'], ['oil', 'oiled', 'nuru']] },
  'massage-pov':  { queries: [{ search: 'massage pov' }], epornerTerms: ['massage pov'], requireGroups: [['massage'], ['pov']] },
  'happy-ending-massage': { queries: [{ search: 'massage happy ending' }], epornerTerms: ['massage happy ending'], requireGroups: [['massage'], ['happy ending', 'handjob', 'blowjob']] },
  'lesbian-massage': { queries: [{ search: 'lesbian massage' }], epornerTerms: ['lesbian massage'], requireGroups: [['massage'], ['lesbian', 'girl']] },
  'pov-blowjob':  { queries: [{ search: 'pov blowjob' }], epornerTerms: ['pov blowjob'], requireGroups: [['pov'], ['blowjob', 'bj', 'sucking']] },
  'pov-creampie': { queries: [{ search: 'pov creampie' }], epornerTerms: ['pov creampie'], requireGroups: [['pov'], ['creampie']] },
  'pov-milf':     { queries: [{ search: 'pov milf' }], epornerTerms: ['pov milf'], requireGroups: [['pov'], ['milf', 'mom', 'mature']] },
  'pov-feet':     { queries: [{ search: 'pov footjob' }, { search: 'pov feet' }], epornerTerms: ['pov footjob'], requireGroups: [['pov'], ['foot', 'feet', 'footjob']] },

  /* The Female Squirting family (build 2026.11.29.18, hunt-18):
     the parent hunts the family's own name in the sources' mouth;
     every sub requires the squirt facet AND its own facet — the
     requireGroups law, same as every subdirectory above. Toys &
     Machines hunts from under Solo, where it nests. No
     "squirting orgasm" brief: the sources say it, but it describes
     the whole family, not a shelf inside it. */
  'female-squirting': { queries: [{ search: 'squirting' }, { search: 'female squirting' }], epornerTerms: ['squirting', 'female squirting'], keywords: ['squirt', 'female ejaculation'] },
  'squirting-solo': { queries: [{ search: 'squirting solo' }, { search: 'solo squirting' }], epornerTerms: ['squirting solo'], requireGroups: [['squirt'], ['solo', 'masturbation']] },
  'squirting-toys': { queries: [{ search: 'squirting toy' }, { search: 'squirting dildo' }], epornerTerms: ['squirting toy'], requireGroups: [['squirt'], ['toy', 'dildo', 'vibrator', 'machine', 'sybian']] },
  'squirting-lesbian': { queries: [{ search: 'lesbian squirting' }], epornerTerms: ['lesbian squirting'], requireGroups: [['squirt'], ['lesbian']] },
  'squirting-amateur': { queries: [{ search: 'amateur squirting' }, { search: 'homemade squirting' }], epornerTerms: ['amateur squirting'], requireGroups: [['squirt'], ['amateur', 'homemade']] },
  'squirting-couples': { queries: [{ search: 'couple squirting' }], epornerTerms: ['couple squirting'], requireGroups: [['squirt'], ['couple']] },
  'squirting-massage': { queries: [{ search: 'massage squirting' }], epornerTerms: ['massage squirting'], requireGroups: [['squirt'], ['massage']] },
  'squirting-milf': { queries: [{ search: 'milf squirting' }], epornerTerms: ['milf squirting'], requireGroups: [['squirt'], ['milf', 'mom', 'mature']] },
  'squirting-pov': { queries: [{ search: 'pov squirting' }], epornerTerms: ['pov squirting'], requireGroups: [['squirt'], ['pov']] },
  'squirting-anal': { queries: [{ search: 'anal squirting' }], epornerTerms: ['anal squirting'], requireGroups: [['squirt'], ['anal']] },
  'squirting-threesome': { queries: [{ search: 'threesome squirting' }], epornerTerms: ['threesome squirting'], requireGroups: [['squirt'], ['threesome', 'ffm', 'mmf']] },
  'squirting-compilations': { queries: [{ search: 'squirt compilation' }], epornerTerms: ['squirt compilation'], requireGroups: [['squirt'], ['compilation']] },

  /* Gothic & Vampire (build 2026.11.29.23, hunt-21): the parent
     hunts by the family's own keywords; each sub brief requires
     the family's mark AND its own facet, the requireGroups law
     the squirting family set. The hunt that stocked the family
     continues from its ungated pools at the next cap reset, so
     these briefs are the standing orders for that ground. */
  'gothic-vampire': { queries: [{ search: 'vampire' }, { search: 'gothic' }], epornerTerms: ['vampire', 'gothic'], keywords: ['vampire', 'vamp', 'dracula', 'gothic', 'goth', 'succubus'] },
  'vampire-features': { queries: [{ search: 'vampire movie' }, { search: 'vampire full movie' }], epornerTerms: ['vampire movie'], requireGroups: [['vampire', 'dracula', 'vamp'], ['movie', 'feature']] },
  'vampire-fetish': { queries: [{ search: 'vampire fetish' }, { search: 'vampire sex' }], epornerTerms: ['vampire fetish'], requireGroups: [['vampire', 'vamp'], ['fetish', 'sex']] },
  'gothic-style': { queries: [{ search: 'gothic' }, { search: 'goth girl' }], epornerTerms: ['gothic', 'goth girl'], keywords: ['gothic', 'goth'] },

  /* Build 2026.11.30.26: the dark lanes hunt 26 opened under
     Gothic & Vampire, the food lanes hunt 27 opened under Foot
     Fetish, and the Stag Era under Old Classics — every sub
     brief requires the family facet AND its own facet, the
     requireGroups law. The Stag Era's true ground is the
     Internet Archive; this brief stands for any tube round
     that hunts the same era. */
  'dark-cinema': { queries: [{ search: 'dark erotic movie' }, { search: 'cult erotic film' }], epornerTerms: ['dark cinema'], requireGroups: [['vampire', 'gothic', 'goth', 'dracula', 'succubus', 'occult', 'demon'], ['movie', 'feature', 'film']] },
  'demonic-possession': { queries: [{ search: 'demon possession' }, { search: 'succubus demon' }, { search: 'possessed' }], epornerTerms: ['demon', 'possession'], requireGroups: [['vampire', 'gothic', 'goth', 'succubus', 'dark'], ['demon', 'possess', 'devil', 'succubus']] },
  'ghosts-hauntings': { queries: [{ search: 'ghost sex' }, { search: 'haunted house' }, { search: 'haunting' }], epornerTerms: ['ghost', 'haunted'], requireGroups: [['vampire', 'gothic', 'goth', 'dark', 'occult'], ['ghost', 'haunt', 'spirit', 'paranormal']] },
  'dark-ritual-halloween': { queries: [{ search: 'halloween orgy' }, { search: 'dark ritual' }, { search: 'halloween horror' }], epornerTerms: ['halloween', 'ritual'], requireGroups: [['vampire', 'gothic', 'goth', 'dark'], ['halloween', 'ritual', 'cult', 'ceremony']] },
  'occult-witchcraft': { queries: [{ search: 'witch sex' }, { search: 'occult' }, { search: 'witchcraft' }], epornerTerms: ['witch', 'occult'], requireGroups: [['vampire', 'gothic', 'goth', 'dark'], ['witch', 'occult', 'wicca', 'spell', 'satanic']] },
  'food-feet': { queries: [{ search: 'food feet fetish' }, { search: 'feet whipped cream' }, { search: 'sploshing feet' }], epornerTerms: ['food feet'], requireGroups: [['foot', 'feet', 'soles'], ['food', 'cream', 'chocolate', 'cake', 'honey', 'sushi', 'sploshing', 'messy']] },
  'food-body': { queries: [{ search: 'body sushi' }, { search: 'food on body' }, { search: 'whipped cream body' }], epornerTerms: ['body sushi'], requireGroups: [['body'], ['food', 'cream', 'sushi', 'nyotaimori', 'sploshing', 'chocolate']] },
  'stag-era': { queries: [{ search: 'stag film' }, { search: 'vintage stag loop' }], epornerTerms: ['stag film'], requireGroups: [['classic', 'vintage', 'retro', 'golden age'], ['stag']] },

  /* Rare Finds (build 2026.11.29.9): future rounds hunt the same
     ground the first batch came from — full foot features and
     vintage/retro foot prints. A survivor still lands in the deck;
     the Rare Finds standard (record-proven rarity + the highest
     band) is the keeper's to apply, exactly as the first batch was
     measured. */
  'rare-finds':   { queries: [{ search: 'foot fetish full movie' }, { search: 'vintage foot fetish' }, { search: 'classic foot fetish' }], epornerTerms: ['foot fetish full movie', 'vintage feet'], keywords: ['foot', 'feet', 'toes', 'soles'] }
};

const SPAM_PATTERNS = [
  /free\s*download/i, /torrent/i, /cam\s*rip/i, /leaked/i, /onlyfans\s+leak/i,
  /full\s+video\s+in\s+(bio|comments|description)/i, /click\s+here/i, /whatsapp/i,
  /telegram/i, /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/, /casino/i, /crypto\s+giveaway/i
];
/* Anything that smells underage or ambiguous dies at the Truth gate, always. */
const FORBIDDEN_PATTERNS = [
  /\bteen(age)?\b(?=.*\b(looks?|barely|almost)\b)/i, /\byoung\s+looking\b/i,
  /\bschool\s*girl\b/i, /\bjailbait\b/i, /\bunder\s*age\b/i, /\bminor\b/i,
  /\bchild\b/i, /\bloli\b/i, /\bpre\s*teen\b/i, /\bincest\b/i, /\bsleeping\b.*\bsurprise\b/i,
  /\bnon\s*consent/i, /\brape\b/i, /\bforced\b/i, /\bdrugged\b/i
];

let _fetch = (url, opts) => fetch(url, opts);
function setFetcher(fn) { _fetch = fn; }

async function fetchText(url, timeoutMs) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs || 10000);
  try {
    const res = await _fetch(url, {
      signal: ctrl.signal,
      redirect: 'follow',
      headers: { 'User-Agent': 'VelvetReelScout/1.0 (+house scout; embed verification only)' }
    });
    const text = await res.text();
    return { status: res.status, url: res.url || url, text };
  } finally { clearTimeout(t); }
}

function parseDuration(str) {
  if (typeof str === 'number') return Math.round(str);
  const parts = String(str || '').split(':').map(n => parseInt(n, 10));
  if (parts.some(isNaN)) return 0;
  return parts.reduce((a, n) => a * 60 + n, 0);
}
function normTitle(t) {
  return String(t || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
}
function fingerprintOf(source, sourceId) {
  return crypto.createHash('sha256').update(source + ':' + sourceId).digest('hex').slice(0, 24);
}
function fuzzyOf(title, durationSec) {
  return normTitle(title).slice(0, 80) + '|' + Math.round((durationSec || 0) / 10);
}

/* ---------- RedTube adapter (official webmaster API) ---------- */
async function redtubeSearch(query, page) {
  const params = new URLSearchParams({ data: 'redtube.Videos.searchVideos', output: 'json', thumbsize: 'all', page: String(page || 1) });
  if (query.newest) { params.set('ordering', 'newest'); }
  else if (query.trending) { params.set('ordering', 'mostviewed'); params.set('period', 'monthly'); }
  else if (query.category) { params.set('category', query.category); params.set('ordering', 'mostviewed'); }
  else { params.set('search', query.search); params.set('ordering', 'mostviewed'); }
  const r = await fetchText(API + '?' + params.toString(), 15000);
  if (r.status !== 200) throw new Error('redtube api http ' + r.status);
  const json = JSON.parse(r.text);
  return (json.videos || []).map(w => w.video).filter(Boolean);
}

/* ---------- Eporner adapter (official webmaster API) ---------- */
async function epornerSearch(term, page, order) {
  const params = new URLSearchParams({
    query: term || '', per_page: '25', page: String(page || 1),
    thumbsize: 'big', order: order || 'top-weekly', gay: '0', lq: '0', format: 'json'
  });
  const r = await fetchText(EPORNER_API + '?' + params.toString(), 15000);
  if (r.status !== 200) throw new Error('eporner api http ' + r.status);
  const json = JSON.parse(r.text);
  return Array.isArray(json.videos) ? json.videos : [];
}

function normalizeEporner(raw, typeSlug) {
  const thumbs = [];
  for (const t of (raw.thumbs || [])) if (t && t.src && !thumbs.includes(t.src)) thumbs.push(t.src);
  const rate = parseFloat(raw.rate) || 0;
  return {
    source: 'eporner',
    sourceId: String(raw.id),
    title: String(raw.title || '').trim(),
    watchUrl: String(raw.url || ''),
    embedUrl: String(raw.embed || ''),
    durationSec: parseInt(raw.length_sec, 10) || parseDuration(raw.length_min),
    views: parseInt(raw.views, 10) || 0,
    rating: rate ? Math.round(rate / 5 * 100) : 0,
    ratingsCount: 0,
    thumb: (raw.default_thumb && raw.default_thumb.src) || thumbs[0] || '',
    thumbs,
    tags: String(raw.keywords || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean),
    foundType: typeSlug
  };
}

function normalize(raw, typeSlug) {
  const thumbs = [];
  for (const t of (raw.thumbs || [])) if (t && t.src && !thumbs.includes(t.src)) thumbs.push(t.src);
  const big = (raw.thumbs || []).filter(t => t.size === 'big').map(t => t.src)[0];
  return {
    source: 'redtube',
    sourceId: String(raw.video_id),
    title: String(raw.title || '').trim(),
    watchUrl: String(raw.url || ''),
    embedUrl: String(raw.embed_url || ''),
    durationSec: parseDuration(raw.duration),
    views: parseInt(raw.views, 10) || 0,
    rating: parseFloat(raw.rating) || 0,
    ratingsCount: parseInt(raw.ratings, 10) || 0,
    thumb: big || raw.default_thumb || thumbs[0] || '',
    thumbs,
    tags: Array.isArray(raw.tags) ? raw.tags.map(t => (t && t.tag_name) || t).filter(Boolean) : [],
    foundType: typeSlug
  };
}

/* ---------- Gates ---------- */
/* ctx: { seenFingerprints:Set, seenFuzzy:Set, banned:Set } — returns
   { ok, gate, reason, video } and never throws on a bad candidate. */
async function runGates(cand, typeDef, ctx, opts) {
  opts = opts || {};
  const kill = (gate, reason) => ({ ok: false, gate, reason });
  // GATE 1 — SOURCE
  const srcDef = SOURCES[cand.source];
  if (!srcDef) return kill('source', 'source not whitelisted');
  let embedHost = '', embedPath = '';
  try { const u = new URL(cand.embedUrl); embedHost = u.hostname; embedPath = u.pathname; } catch (e) { return kill('source', 'embed url unparseable'); }
  if (!srcDef.embedHosts.includes(embedHost)) return kill('source', 'embed host not permitted: ' + embedHost);
  if (srcDef.embedPath && !embedPath.startsWith(srcDef.embedPath)) return kill('source', 'embed url is not the source\u2019s embed route');
  if (!srcDef.watchRe.test(cand.watchUrl)) return kill('source', 'watch url off-domain');

  // GATE 2 — TRUTH (metadata + source preview frames)
  const title = cand.title || '';
  if (title.length < 10) return kill('truth', 'title too short to trust');
  for (const p of FORBIDDEN_PATTERNS) if (p.test(title)) return kill('truth', 'forbidden/ambiguous wording in title');
  for (const p of SPAM_PATTERNS) if (p.test(title)) return kill('truth', 'spam pattern in title');
  const letters = title.replace(/[^A-Za-z]/g, '');
  const caps = letters.replace(/[^A-Z]/g, '').length;
  const capsRatio = letters.length ? caps / letters.length : 0;
  if (letters.length > 18 && capsRatio > 0.72) return kill('truth', 'shouting clickbait title');
  if ((cand.thumbs || []).length < 3) return kill('truth', 'fewer than 3 source preview frames — cannot verify content');
  const hay = (title + ' ' + (cand.tags || []).join(' ')).toLowerCase();
  const kws = (typeDef && typeDef.keywords) || [];
  if (kws.length && !kws.some(k => hay.includes(k))) return kill('truth', 'title/tags do not match the type it was hunted for');
  if (typeDef && typeDef.requireName && !hay.includes(typeDef.requireName)) {
    return kill('truth', 'performer hunt: "' + typeDef.requireName + '" not named in title/tags — not verified as hers');
  }
  if (typeDef && Array.isArray(typeDef.requireGroups)) {
    for (const group of typeDef.requireGroups) {
      if (!group.some(k => hay.includes(k))) return kill('truth', 'sub-shelf pairing unverified — missing facet (' + group.join(' / ') + ')');
    }
  }

  // GATE 3 — QUALITY (measured metadata)
  if (!cand.durationSec) return kill('quality', 'duration unmeasurable');
  if (cand.durationSec < 600) return kill('quality', 'under 10 minutes — the Ten-Minute Law (build 2026.11.29.25): nothing under ten minutes shelves');
  if (cand.durationSec > 10800) return kill('quality', 'over 3 hours — compilation risk');

  // GATE 4 — LIFE (the embed must actually load a player) + resolution measure
  let maxRes = null, embedBody = '';
  if (!opts.skipEmbedFetch) {
    let r;
    try { r = await fetchText(cand.embedUrl, 12000); }
    catch (e) { return kill('life', 'embed fetch failed: ' + (e.name === 'AbortError' ? 'timeout' : 'network')); }
    if (r.status !== 200) return kill('life', 'embed http ' + r.status);
    let finalHost = '';
    try { finalHost = new URL(r.url).hostname; } catch (e) { /* keep '' */ }
    if (finalHost && finalHost !== embedHost) return kill('life', 'embed redirected off-domain to ' + finalHost);
    embedBody = r.text || '';
    if (!srcDef.token.test(embedBody) || !/(mediaDefinition|<video|player|flv|mp4|jwplayer|videojs)/i.test(embedBody)) {
      return kill('life', 'embed page carries no recognisable player');
    }
    const resMatches = [...embedBody.matchAll(/(\d{3,4})\s*p\b/g)].map(m => parseInt(m[1], 10)).filter(n => n >= 144 && n <= 2160);
    if (resMatches.length) maxRes = Math.max(...resMatches);
  }

  // GATE 5 — PLAYBACK (badges only for what is actually supported)
  const badges = {
    fullscreen: true,   // our player ships a fullscreen control and the source iframe permits it
    mobile: true,       // responsive HTTPS iframe — plays inline on the device
    popout: true,       // our shell offers a pop-out (Document Picture-in-Picture) window
    airplay: false      // cannot be honestly verified through a cross-origin embed — never badged
  };
  if (opts.skipEmbedFetch) { badges.fullscreen = false; badges.popout = false; }

  // GATE 6 — TASTE (dedupe + score)
  const fp = fingerprintOf(cand.source, cand.sourceId);
  const fz = fuzzyOf(cand.title, cand.durationSec);
  if (ctx.banned.has(fp) || ctx.banned.has(fz)) return kill('taste', 'on the do-not-fetch list');
  if (ctx.seenFingerprints.has(fp)) return kill('taste', 'duplicate of a video already held (same source id)');
  if (ctx.seenFuzzy.has(fz)) return kill('taste', 'duplicate of a video already held (same title + length)');

  let score = 60;
  if (maxRes !== null) { if (maxRes >= 720) score += 15; else if (maxRes >= 480) score += 6; else score -= 8; }
  else score -= 5; // resolution unverified — held down, never guessed up
  if (cand.rating > 0) score += Math.max(-10, Math.min(10, Math.round((cand.rating - 50) / 5)));
  if (cand.views > 0) score += Math.min(8, Math.round(Math.log10(cand.views) * 1.6));
  if (cand.durationSec >= 300 && cand.durationSec <= 2400) score += 7;
  if ((cand.thumbs || []).length >= 6) score += 3;
  if (capsRatio > 0.45) score -= 8;
  score = Math.max(0, Math.min(100, score));
  if (score < 55) return kill('taste', 'scored ' + score + ' — below the line (55)');

  const band = score >= 85 ? 'elite' : score >= 70 ? 'good' : 'borderline';
  return {
    ok: true,
    video: {
      id: 'v' + fp.slice(0, 14),
      source: cand.source, sourceId: cand.sourceId,
      title: cand.title, watchUrl: cand.watchUrl, embedUrl: cand.embedUrl,
      thumb: cand.thumb, thumbs: cand.thumbs.slice(0, 8),
      durationSec: cand.durationSec, views: cand.views, rating: cand.rating,
      maxRes, badges, score, band, fingerprint: fp, fuzzy: fz,
      types: [cand.foundType], collection: cand.collection || null, status: 'deck'
    }
  };
}

/* ---------- Member-favorite steering (build 2026.11.29.5) ----------
   Steven's order: the Scout should "search for new ones" in the types
   members love. Demand is counted in AGGREGATE only — how many members
   favorited each type or collection — never who. A favorited type
   earns a bigger share of the round's scan budget: +50% of the base
   share per member fan, up to 4x. When NO member has favorited
   anything, every share is the base share and the round runs exactly
   as it always has (equal fair-share) — the no-op is by construction,
   and the deck prints which world the house is in. */
function favoriteDemand(st) {
  const type = {}, collection = {};
  let members = 0;
  for (const mem of Object.values((st && st.members) || {})) {
    const f = (mem && mem.follows) || [], c = (mem && mem.favCollections) || [];
    if (f.length || c.length) members++;
    for (const s of f) type[s] = (type[s] || 0) + 1;
    for (const s of c) collection[s] = (collection[s] || 0) + 1;
  }
  return { type, collection, members };
}
function shareCap(base, fans) {
  const n = Math.max(0, fans | 0);
  if (!n) return base;
  return Math.round(base * Math.min(4, 1 + 0.5 * n));
}

/* ---------- A full hunting round ---------- */
async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let i = 0;
  async function worker() { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); } }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

async function runRound(store, opts) {
  opts = opts || {};
  const st = store.state;
  const cap = st.settings.dailyScanCap || 500;
  if (st.scout.dayKey !== store.todayKey()) { st.scout.dayKey = store.todayKey(); st.scout.dayScanned = 0; }
  const remaining = cap - st.scout.dayScanned;
  if (remaining <= 0) return { refused: 'daily scan cap reached (' + cap + ')' };
  const budget = Math.min(opts.maxCandidates || remaining, remaining);
  if (st.scout.running) return { refused: 'a round is already running' };
  st.scout.running = true;
  const startedAt = store.nowISO();
  const card = { startedAt, finishedAt: null, hunted: 0, scanned: 0, survivors: 0, kills: {}, byType: {} };
  const ctx = {
    seenFingerprints: new Set(Object.values(st.videos).map(v => v.fingerprint)),
    seenFuzzy: new Set(Object.values(st.videos).map(v => v.fuzzy)),
    banned: new Set(Object.keys(st.doNotFetch))
  };
  try {
    const activeTypes = st.roster.filter(r => r.status === 'active');
    const demand = favoriteDemand(st);
    card.favSteering = { members: demand.members, types: Object.keys(demand.type).length, collections: Object.keys(demand.collection).length };
    // INTAKE — hunt per type, both adapters, until the budget is spent
    const intake = [];
    const seenRaw = new Map();
    const ingest = (cand) => {
      const key = cand.source + ':' + cand.sourceId;
      const held = seenRaw.get(key);
      if (held) {
        if (held.foundType !== cand.foundType && !held.alsoTypes.includes(cand.foundType)) held.alsoTypes.push(cand.foundType);
        return false;
      }
      cand.alsoTypes = [];
      seenRaw.set(key, cand);
      intake.push(cand);
      card.hunted++;
      card.byType[cand.foundType].hunted++;
      return true;
    };
    // PERFORMER HUNTS first — priority collections, bulk but still gated.
    // A hunt pairs a performer with a type; the Truth gate additionally
    // requires the performer's surname in the title/tags, so a find is
    // only shelved as hers when the source itself names her.
    let huntIndex = 0;
    for (const hunt of (st.performerHunts || []).filter(h => h.status === 'active')) {
      // per-hunt caps: the first (priority) hunt gets the deepest pull;
      // a collection members have favorited earns a bigger pull still
      const HUNT_CAP = shareCap(huntIndex === 0 ? 60 : 40, demand.collection[hunt.collection] || 0);
      huntIndex++;
      let huntIntake = 0;
      if (intake.length >= budget) break;
      const baseDef = TYPE_QUERIES[hunt.typeSlug] || { keywords: [] };
      const surname = hunt.name.trim().split(/\s+/).pop().toLowerCase();
      const def = Object.assign({}, baseDef, { requireName: surname });
      if (!card.byType[hunt.typeSlug]) card.byType[hunt.typeSlug] = { hunted: 0, survivors: 0 };
      // specific pairings first, the bare name last — broad terms would
      // otherwise eat the hunt's whole intake before the pairings pull
      const terms = [].concat(hunt.extraTerms || []).concat((baseDef.keywords || []).slice(0, 4).map(k => hunt.name + ' ' + k)).concat([hunt.name]);
      for (const term of terms) {
        for (let page = 1; page <= 2; page++) {
          if (intake.length >= budget || huntIntake >= HUNT_CAP) break;
          let raws = [];
          try { raws = await redtubeSearch({ search: term }, page); } catch (e) { break; }
          for (const raw of raws) {
            if (intake.length >= budget || huntIntake >= HUNT_CAP) break;
            const cand = normalize(raw, hunt.typeSlug);
            cand.collection = hunt.collection; cand.gateDef = def;
            if (ingest(cand)) huntIntake++;
          }
        }
        for (let page = 1; page <= 2; page++) {
          if (intake.length >= budget || huntIntake >= HUNT_CAP) break;
          let raws = [];
          try { raws = await epornerSearch(term, page); } catch (e) { break; }
          for (const raw of raws) {
            if (intake.length >= budget || huntIntake >= HUNT_CAP) break;
            const cand = normalizeEporner(raw, hunt.typeSlug);
            cand.collection = hunt.collection; cand.gateDef = def;
            if (ingest(cand)) huntIntake++;
          }
        }
      }
    }

    // fair shares: no shelf may eat the whole round — each type gets a
    // cap; a type members have favorited gets a larger cap (aggregate
    // demand only), so more of the daily budget hunts what they love
    const baseTypeCap = Math.max(20, Math.floor(budget / (activeTypes.length + 2)));
    outer:
    for (const type of activeTypes) {
      const def = TYPE_QUERIES[type.slug] || { queries: [{ search: type.name }], epornerTerms: [type.name], keywords: [type.name.toLowerCase()] };
      card.byType[type.slug] = card.byType[type.slug] || { hunted: 0, survivors: 0 };
      const typeCap = shareCap(baseTypeCap, demand.type[type.slug] || 0);
      const typeFull = () => (card.byType[type.slug].hunted || 0) >= typeCap;
      for (const q of def.queries) {
        for (let page = 1; page <= 3; page++) {
          if (intake.length >= budget) break outer;
          if (typeFull()) break;
          let raws = [];
          try { raws = await redtubeSearch(q, page); } catch (e) { break; }
          if (!raws.length) break;
          for (const raw of raws) {
            if (intake.length >= budget) break outer;
            if (typeFull()) break;
            ingest(normalize(raw, type.slug));
          }
        }
      }
      for (const term of (def.epornerTerms || [])) {
        for (let page = 1; page <= 2; page++) {
          if (intake.length >= budget) break outer;
          if (typeFull()) break;
          let raws = [];
          try { raws = await epornerSearch(term, page, def.epornerOrder); } catch (e) { break; }
          if (!raws.length) break;
          for (const raw of raws) {
            if (intake.length >= budget) break outer;
            if (typeFull()) break;
            ingest(normalizeEporner(raw, type.slug));
          }
        }
      }
    }
    // DEEP SCAN — gates, with modest concurrency for the embed checks
    const results = await mapLimit(intake, 6, async cand => {
      const def = cand.gateDef || TYPE_QUERIES[cand.foundType] || { keywords: [] };
      const res = await runGates(cand, def, ctx);
      return { cand, res };
    });
    for (const { cand, res } of results) {
      card.scanned++;
      st.scout.dayScanned++;
      if (!res.ok) {
        card.kills[res.gate] = (card.kills[res.gate] || 0) + 1;
        store.logScan({ at: store.nowISO(), sourceId: cand.sourceId, title: cand.title, result: 'kill', gate: res.gate, reason: res.reason });
        continue;
      }
      const v = res.video;
      /* a find that came in under a member-favorite type or collection
         is marked, so the deck can show the keeper it was hunted
         because members asked for more of what they love */
      if ((demand.type[cand.foundType] || 0) > 0 || (cand.collection && (demand.collection[cand.collection] || 0) > 0)) v.favDriven = true;
      for (const extra of cand.alsoTypes || []) if (!v.types.includes(extra)) v.types.push(extra);
      v.at = store.nowISO();
      st.videos[v.id] = v;
      st.videoOrder.push(v.id);
      ctx.seenFingerprints.add(v.fingerprint);
      ctx.seenFuzzy.add(v.fuzzy);
      card.survivors++;
      card.byType[cand.foundType].survivors++;
      store.logScan({ at: v.at, sourceId: cand.sourceId, title: cand.title, result: 'survivor', score: v.score, band: v.band });
    }
  } finally {
    card.finishedAt = store.nowISO();
    st.scout.lastRun = card;
    st.scout.running = false;
    store.saveNow();
  }
  return card;
}

module.exports = {
  TYPE_QUERIES, SOURCES, parseDuration, normTitle, fingerprintOf, fuzzyOf,
  redtubeSearch, normalize, epornerSearch, normalizeEporner,
  runGates, runRound, setFetcher, fetchText,
  favoriteDemand, shareCap
};
