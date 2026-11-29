'use strict';
/* THE VELVET REEL — pinned boot seed.
   Roster + settings live here; the verified catalog lives in
   catalog-seed.json (written by run-scout.js from a real Scout round,
   every record measured — nothing invented). */
const fs = require('fs');
const path = require('path');

const BUILD = '2026.11.29.11';

/* Build 2026.11.29.11 — Steven's standing order: "Make every
   collection tap to open." Build .10 made the collection pill a
   link, but to a fragment inside the collection's shelf page —
   on the keeper's phone the jump landed mid-page among
   late-loading thumbnails and was lost, and he reported it still
   did not open. Now every performer collection stands on its OWN
   page (/collection/<slug>: its name, its true count, its films,
   the same chrome and cards), and every pill, button, chip and
   search result that names a collection — film cards, watch
   pages, search, the models page, profile chips — opens that
   page. No fragment hrefs remain anywhere. The collection
   sections inside the shelf pages stay as they were, for
   browsing within the shelf. */

/* Build 2026.11.29.10 — Steven's orders of 2026-11-29: (1) "Find
   rare and nice feet and creampie videos and make sure everything
   is organized" — a second rare-feet + creampie hunt
   (catalog-seed-30.json: 13 films, all six gates, every filing from
   the film's own record; Rare Finds grows by two — an Angela White
   scene whose record leads with feet tags, and a pedal-pumping
   compilation, a genuinely uncommon subgenre), plus a FULL
   organization audit of the live catalog (1,297 films re-derived
   from their own records under the .6 rules: 6 filings added, 0
   removed, 3 era flags resolved as correct filings whose source
   records simply do not carry the year — evidence in
   hunt-10/audit-report.json). (2) "Make my account the admin
   account" — a member whose email is stevenh18818@gmail.com
   (exact match, case-insensitive) carries the admin role by rule
   in store.js, opens /deck on his member session, and rides the
   members vault like any member. (3) "Make every collection tap
   to open" — the collection pill on every film card is now a real
   link to the collection's standing page, same gold look. */

/* Member profiles (build 2026.11.29.8) — Steven's order of
   2026-11-29: "Fix it where people have their own profile and
   everything cool." My Reel is now a real profile: a brass
   identity header (medallion initials, display name, member-since,
   FREE badge), an editable display name (POST /profile/name,
   persisted through the same store save path the member vault
   backs up, so the vault carries a rename automatically), a
   privacy line that is true in fact (profiles are visible only to
   their owner — no public member pages, no directory, no
   cross-member visibility anywhere), a Your Numbers strip computed
   ONLY from the member's own record (continue-watching count,
   films favorited live, watch-later count, favorite types held,
   whole days since joining — no watch-time, nothing unstored),
   a Your Taste panel (gold ★ chips to shelves/collections/models
   with the remove-rows and all three toggle pickers kept), and
   the New in Your Favorites rail standing on the profile itself.
   The member-key recovery card, Continue Watching, Favorites,
   Watch Later and the recommendations rail are unchanged. */

/* Taboo classics + Classic Models + member vault + links page
   (build 2026.11.29.7) — Steven's orders of 2026-11-29: "get the old
   taboo movies and organized by model and have their profile",
   "keep the members", and the approved backlink decision. The Taboo
   series hunt shelved Taboo (1980) and Taboo II (1982) plus 14 Kay
   Parker classic features LIVE on Old Classics (cross-shelved by
   their own records); one Taboo III print passed every gate but its
   record names no cast, so it waits in the deck under a keeperNote —
   the mid-80s cast check is never guessed. A duplicate upload of
   Taboo (1980) was dropped: one print per film. The keeper's own
   deck approval of the Deep Throat print is pinned here too, so a
   redeploy keeps his ruling (1,294 live / 214 deck; Old Classics
   67). Classic films now carry `stars` (the sources' own performer
   credits) and `year` where the record proves one; models with 2+
   live classic films stand as Classic Model profiles (/models).
   The member vault (vault.js) keeps member accounts in a PRIVATE
   repo — member data is never pinned in this public tree. The
   /links page carries the five approved directory backlinks. */

/* Organization pass (build 2026.11.29.6) — Steven's order: "Every
   thing is organized by the type and subtype." Every live film's
   types were re-filed from its OWN source record (Eporner keywords
   by ID; RedTube's full search-API tag lists by ID — the by-ID
   endpoint returns only a subset of tags, proven the same day).
   Films gained every type + sub-shelf their metadata verifies under
   the house's own definitions; 46 sub-shelf filings whose records
   carry zero evidence for the pairing (45 of them mainstream films
   merged onto Trans & Couples by loose hunt merges) were removed as
   settled filing errors. Nothing was added to or taken from the
   shelves: 1,277 live / 214 deck before and after. The full
   per-film evidence log is organization-2026-11-29.json beside this
   house's design files. */

const SETTINGS = {
  houseName: 'The Velvet Reel',
  tagline: 'Scouted. Scanned. Only the good stuff.',
  membership: 'free', // Steven's order 2026-11-29: free to join, free membership, no paid tier.
  dailyScanCap: 500
};

/* Opening Type Roster — Steven's words, 2026-11-29. */
const ROSTER = [
  { slug: 'foot-fetish',   name: 'Foot Fetish',   status: 'active' },
  { slug: 'milf',          name: 'MILF',          status: 'active' },
  { slug: 'creampie',      name: 'Creampie',      status: 'active' },
  { slug: 'amateur',       name: 'Amateur',       status: 'active' },
  { slug: 'lesbian',       name: 'Lesbian',       status: 'active' },
  { slug: 'solo',          name: 'Solo',          status: 'active' },
  { slug: 'couples',       name: 'Couples',       status: 'active' },
  { slug: 'threesomes',    name: 'Threesomes',    status: 'active' },
  { slug: 'massage',       name: 'Massage',       status: 'active' },
  { slug: 'pov',           name: 'POV',           status: 'active' },
  { slug: 'new-trending',  name: 'New & Trending', status: 'active' },
  { slug: 'new-people',    name: 'New People',    status: 'active' },
  { slug: 'trans',         name: 'Trans',         status: 'active' },
  { slug: 'trans-on-men',   name: 'Trans on Men',   status: 'active', parent: 'trans' },
  { slug: 'trans-creampie', name: 'Trans Creampie', status: 'active', parent: 'trans' },
  { slug: 'trans-on-women', name: 'Trans on Women', status: 'active', parent: 'trans' },
  { slug: 'trans-solo',     name: 'Trans Solo',     status: 'active', parent: 'trans' },
  { slug: 'trans-couples',  name: 'Trans & Couples', status: 'active', parent: 'trans' },
  /* Old Classics — Steven's order, 2026-11-29: "a section for old
     classics full movies." The first 50 were shelved live by the
     keeper's own ruling the same night (catalog-seed-25/26/27);
     every film is a complete feature, and its measured resolution
     is printed as measured — never dressed up. */
  { slug: 'old-classics',   name: 'Old Classics',   status: 'active',
    intro: 'These are the full features of the golden age, presented whole — complete films from the seventies and eighties, not clips. Where a print measures in standard definition, its specs say so plainly; nothing on this shelf is dressed up as something it is not.' },
  { slug: 'golden-age-70s', name: 'Golden Age 70s', status: 'active', parent: 'old-classics' },
  { slug: 'classics-80s',   name: '80s Classics',   status: 'active', parent: 'old-classics' },
  { slug: 'classic-stars',  name: 'Classic Stars',  status: 'active', parent: 'old-classics' },
  { slug: 'full-features',  name: 'Full Features',  status: 'active', parent: 'old-classics' }
];

/* Subdirectories under EVERY shelf (Steven's order, 2026-11-29:
   "Everything has subdirectories and everything."). Each child is a
   parent × facet pairing; the Scout hunts it, the deck approves it,
   and the shelf page browses it independently, with true counts.
   The two feed shelves (New & Trending, New People) stay flat —
   they are charts, not categories; the deck can still add children
   under them by hand. */
const SUBS = [
  ['solo-feet', 'Solo Feet', 'foot-fetish'], ['feet-in-heels', 'Feet in Heels', 'foot-fetish'],
  ['foot-worship', 'Foot Worship', 'foot-fetish'], ['feet-and-men', 'Feet & Men', 'foot-fetish'],
  ['rare-finds', 'Rare Finds', 'foot-fetish'],
  ['milf-solo', 'MILF Solo', 'milf'], ['milf-creampie', 'MILF Creampie', 'milf'],
  ['milf-pov', 'MILF POV', 'milf'], ['milf-and-women', 'MILF & Women', 'milf'],
  ['creampie-pov', 'Creampie POV', 'creampie'], ['creampie-couples', 'Creampie Couples', 'creampie'],
  ['amateur-creampie', 'Amateur Creampie', 'creampie'],
  ['amateur-solo', 'Amateur Solo', 'amateur'], ['amateur-couples', 'Amateur Couples', 'amateur'],
  ['amateur-pov', 'Amateur POV', 'amateur'], ['amateur-threesome', 'Amateur Threesome', 'amateur'],
  ['lesbian-oral', 'Lesbian Oral', 'lesbian'], ['lesbian-threesome', 'Lesbian Threesome', 'lesbian'],
  ['lesbian-strapon', 'Lesbian Strapon', 'lesbian'], ['lesbian-kissing', 'Lesbian Kissing', 'lesbian'],
  ['solo-toys', 'Solo Toys', 'solo'], ['solo-anal', 'Solo Anal', 'solo'],
  ['solo-orgasm', 'Solo Orgasm', 'solo'], ['solo-pov', 'Solo POV', 'solo'],
  ['couples-homemade', 'Couples Homemade', 'couples'], ['couples-threesome', 'Couples Threesome', 'couples'],
  ['couples-pov', 'Couples POV', 'couples'], ['couples-massage', 'Couples Massage', 'couples'],
  ['threesomes-ffm', 'FFM Threesomes', 'threesomes'], ['threesomes-mmf', 'MMF Threesomes', 'threesomes'],
  ['threesomes-pov', 'Threesome POV', 'threesomes'], ['threesomes-creampie', 'Threesome Creampie', 'threesomes'],
  ['oiled-massage', 'Oiled Massage', 'massage'], ['massage-pov', 'Massage POV', 'massage'],
  ['happy-ending-massage', 'Happy-Ending Massage', 'massage'], ['lesbian-massage', 'Lesbian Massage', 'massage'],
  ['pov-blowjob', 'POV Blowjob', 'pov'], ['pov-creampie', 'POV Creampie', 'pov'],
  ['pov-milf', 'POV with MILFs', 'pov'], ['pov-feet', 'POV Feet', 'pov']
];
for (const [slug, name, parent] of SUBS) ROSTER.push({ slug, name, status: 'active', parent });

/* Rare Finds (build 2026.11.29.9, Steven's order: "rare foot movies
   and videos that are very nice but hard to find") — a sub-shelf of
   Foot Fetish where a film stands only when its own source record
   proves it hard to find (a full-length feature, a scarce title, an
   old or low-circulation print) AND it cleared the Scout's highest
   band. The standard is printed on the shelf, not just claimed. */
const RARE_FINDS_REC = ROSTER.find(r => r.slug === 'rare-finds');
if (RARE_FINDS_REC) RARE_FINDS_REC.intro = 'The hardest foot films in the house to find. A film stands here only when its own record proves it rare — a full-length feature, a title barely carried anywhere, an old or low-circulation print — and it cleared the Scout\u2019s highest band. Nothing is here on a nickname; the evidence is in each film\u2019s record.';

/* Performer hunts — Steven's orders, 2026-11-29:
   (1) "Add a lot of the foot videos by the last name Danger" — CONFIRMED
       by Steven as Abella Danger: a bulk foot-fetish collection for her.
   (2) MILF model hunts, chosen from the SOURCES' own rankings. The APIs
       publish no official performer chart, so the models were ranked by
       measured source data (2026-11-29): RedTube page-1 views for the
       performer's name + Eporner catalog depth for the name —
       Brandi Love (136.2M views / 578), Alexis Fawx (87.4M / 681),
       Lisa Ann (78.8M / 923), Cory Chase (60.5M / 855) led a measured
       pool of ten. The deck can rename, pause, or add hunts any time.
   A hunt pairs a performer with a type and bulk-hunts that pairing on
   both APIs; every find still runs the six gates, and the Truth gate
   additionally requires the performer's surname in the title/tags. */
const PERFORMER_HUNTS = [
  { id: 'hunt-danger', name: 'Abella Danger', typeSlug: 'foot-fetish', collection: 'danger', label: 'Danger', status: 'active', extraTerms: ['Abella Danger footjob', 'Abella Danger feet worship', 'Abella Danger soles', 'Abella Danger foot fetish'] },
  { id: 'hunt-brandi-love', name: 'Brandi Love', typeSlug: 'milf', collection: 'brandi-love', label: 'Brandi Love', status: 'active' },
  { id: 'hunt-alexis-fawx', name: 'Alexis Fawx', typeSlug: 'milf', collection: 'alexis-fawx', label: 'Alexis Fawx', status: 'active' },
  { id: 'hunt-lisa-ann', name: 'Lisa Ann', typeSlug: 'milf', collection: 'lisa-ann', label: 'Lisa Ann', status: 'active' },
  { id: 'hunt-cory-chase', name: 'Cory Chase', typeSlug: 'milf', collection: 'cory-chase', label: 'Cory Chase', status: 'active' }
];

/* The pinned catalog ships in chunks (catalog-seed.json,
   catalog-seed-2.json, …) so every file stays pushable. */
let CATALOG = [];
try {
  const files = fs.readdirSync(__dirname)
    .filter(f => /^catalog-seed(-\d+)?\.json$/.test(f))
    .sort((a, b) => {
      const n = s => { const m = s.match(/-(\d+)\.json$/); return m ? parseInt(m[1], 10) : 1; };
      return n(a) - n(b);
    });
  for (const f of files) {
    const part = JSON.parse(fs.readFileSync(path.join(__dirname, f), 'utf8'));
    if (Array.isArray(part)) CATALOG = CATALOG.concat(part);
  }
} catch (e) { CATALOG = []; }

/* Pinned members (build 2026.11.29.5): the deck's members download
   (names, member keys, favorites, favorite types, watch-later,
   continue-watching) pinned back as members-seed.json beside the
   catalog. When the file rides along, a redeploy brings the members
   — favorites included — back exactly; when it does not, the house
   honestly reseeds with no members, as the deck prints. */
let MEMBERS = [];
try {
  const mf = path.join(__dirname, 'members-seed.json');
  if (fs.existsSync(mf)) {
    const part = JSON.parse(fs.readFileSync(mf, 'utf8'));
    if (Array.isArray(part)) MEMBERS = part;
  }
} catch (e) { MEMBERS = []; }

module.exports = { BUILD, SETTINGS, ROSTER, PERFORMER_HUNTS, CATALOG, MEMBERS };
