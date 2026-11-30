'use strict';
/* THE VELVET REEL — pinned boot seed.
   Roster + settings live here; the verified catalog lives in
   catalog-seed.json (written by run-scout.js from a real Scout round,
   every record measured — nothing invented). */
const fs = require('fs');
const path = require('path');

/* BUILD .26 (2026-11-30) — THE APPROVAL BUILD. The keeper approved
   ALL SIX cap-reset hunt batches in one breath ("Approve the batch —
   and do everything"), and catalog-seed-43 lands them: 182 decked
   records in, 180 live — the 61- and 64-minute prints of The Young
   Marrieds stay in their deck batch unshelved and undeleted (the
   68-minute print, the batch's rarest, stands); 1,885 films live
   house-wide, the deck empty again. Hunt 22's feet series stand as
   series on their records' own numbers: Russian Feet (12
   installments), Ballet Feet #2, Goddess Feet #20 — and four
   bare-numeral webcam runs filed as GENERIC numbered series (Chica
   Webcam, Ass Webcam, Saggy Tits Webcam Girl, Imrealsugar
   2026 06 06), never named feet families. Hunt 23's 47 grow Gothic
   & Vampire (30 → 154); hunt 26's 77 open five dark sub-shelves
   under it (Demonic & Possession 41, Ghosts & Hauntings 21, Dark
   Ritual & Halloween 8, Occult & Witchcraft 5, Dark Cinema 2) and
   land two named rare-cinema finds — The Story of Joanna (1975) and
   The Young Marrieds (1972). Horror-erotica was proposed for the
   dark lanes but zero records carry it, so no shelf stands for it.
   Hunt 27 opens Food & Feet (18) and Food on the Body (7) under the
   foot family; the seven body records carry no foot filing and join
   the unsettled list by name, never forced. Hunt 24's Stag Era (13)
   files under Old Classics — eleven of the thirteen run BELOW the
   ten-minute floor (125–545 seconds) and stand on the keeper's
   explicit one-time exception for those eleven named items, spoken
   with his approval tonight. The Ten-Minute Law itself is
   untouched: the Scout still kills at 599 and no other short record
   ships. Hunt 25 (Karen Black) brought no films and no profile was
   invented for her. Café Flesh was already home (seed-25) — hunt 26
   confirmed it; nothing was duplicated. */
/* BUILD .27 (2026-11-30) — THE SEASON-1 SERIES LANE + THE
   NEXT-EPISODE DRAWER. The keeper's order tonight: "You can put
   all the family pie and others in the series collection too" —
   the lane was pre-approved for shelving, and hunt-28 ran it on
   the day's remaining scans (9 gate runs of the 128 left after
   the 00:35 hunts; the day closes at 381 of 500, the pools —
   not the budget — exhausted). catalog-seed-44 lands NINE new
   episodes and three in-house records take their series places,
   so the episodic runs stand in the series collection in order,
   gaps showing: My Family Pies Season 1 at E2, E3, E5, E6 (E1
   and E4 exist on the sources only as 540s/538s prints — under
   the Ten-Minute Law they were never gated, and their places
   stand marked missing, never renumbered over); the Carter
   Cruise BLACKED Obsession chapters complete at 1–4; Kendra
   Sunderland's Interracial Obsession at Parts 2–4 (Part 1 not
   found on either source); and her plain "Obsession part 1"
   standing as its OWN line — the two Obsession lines were
   separated by their records' own star and title evidence,
   never merged on inference. MomsTeachSex Season 1 and Bratty
   Sis Season 1 were hunted across ~450 discovered records on
   both sources and NOT found in verifiable form — zero records
   carry an S1 marker; no series was invented for them and the
   lane carries both to the next reset (hunt-28-provenance.json
   carries the evidence). THE DRAWER: a member partway through
   a series now finds a Next Episode entry at the top of My
   Reel naming the next unwatched installment in order, from
   their own favorites and continue-watching — the promise made
   to the keeper this night, kept from the vault's own data,
   nothing invented. */
const BUILD = '2026.11.30.27';

/* Build 2026.11.29.25 — THE TEN-MINUTE LAW + THE CONTACT
   PAGE (Steven's orders of 2026-11-29: "add contact me on
   the website — in the next update, not now," then "delete
   everything under 10 minutes long and all the videos have
   to be at least 10 minutes long," confirmed whole: "Ok so
   do all of that"). THE LAW: every record under 600 seconds
   is off the shelves — 675 of the 2,380 live films — and the
   house lands at 1,705 live / 0 deck, its shortest film now
   exactly ten minutes. The removed records stand listed in
   removed-under-10min-2026-11-29.json beside this house's
   design files (id, title, duration, source), and the seeds
   are git-versioned, so the cut is recoverable from history
   — a deletion with a paper trail, not a disappearance. The
   floor is also wired where the house states its gates: the
   Scout's Quality gate now kills anything under 600 seconds
   at intake, so no future batch can land a short. The cut
   was measured before it was taken, and its consequences
   stand plainly: NO shelf (79 types), NO series (12) and NO
   collection (31) emptied. Foot Fetish Fantasies goes 4 → 1
   — its three shorts went; Lesbian Foot Fetish Fantasies
   (838 seconds) stands alone and the series stands on it.
   Pirates goes 3 → 2: the 309-second "Pirates 2" excerpt
   print went, the two full features stand. Danny D's
   collection goes 18 → 1, so under the house's standing
   two-films-or-no-profile rule his model page leaves the
   roster (66 → 65 models) while his surviving film and his
   collection page stand. THE CONTACT PAGE: /contact stands
   in the house's design — the keeper's published business
   email as a mailto, one honest line (the Reel hosts
   nothing; takedowns, corrections and questions go to the
   keeper), no form, because the house has no mail backend —
   footer-linked beside the partner line. The RTA label and
   the .24 backlinks stand untouched. */

/* Build 2026.11.29.24 — PARTNER BACKLINKS PLACED (Steven's
   ruling of 2026-11-29: "All of everything" — the footer-
   backlink call, approved whole). Two venues waited on a
   link from this house before they would list it, and the
   ruling places both. TopPornSites stands in the shared
   footer on every page — its rule demands the main menu,
   sidebar or footer and expressly refuses a links page —
   anchor exactly "TopPornSites," plainly a partner
   directory. The Links page gains the other two: Allover30
   Pics at matureframe.com, the network backlink that
   FamousPornSites' first step requires, and YouPornList in
   the code form that venue itself supplies — the Reel's
   pending listing there was filed honestly with no backlink
   yet, and the venue gives first place to sites that add
   it. Nothing else moved: no copy, no catalog — 2,380
   live / 0 deck stands, the RTA label stands. */

/* Build 2026.11.29.23 — THE GOTHIC 30 (Steven's order of
   2026-11-29: "find vampire fetish and gothic style stuff —
   a big nice selection for gothic"; hunt-21). Thirty-three
   finds passed all six gates on the day's last 42 scans; the
   keeper ruled "Only the adult ones please," so exactly 30
   shelve LIVE as catalog-seed-42.json under a new family —
   Gothic & Vampire — and the three mainstream (non-adult)
   horror features riding the batch (Bram Stoker's Dracula,
   1992; Dracula Vuelve De La Tumba, 1968; Dracula: The
   Original Living Vampire, 2022) do NOT enter the house in
   any form: not the seed, not a shelf. The family stands the
   way .18's did: the parent here, its three subs in SUBS
   below (Vampire Features 11, Vampire Fetish 7, Gothic
   Style 12), Scout briefs in scout.js, and every film filed
   exactly as its record stands — cross-filings onto Old
   Classics, the 70s and 80s shelves, Full Features and the
   rest included. The house goes to 2,380 live / 0 deck;
   series still stand at 12; the RTA label stands. */

/* Build 2026.11.29.22 — FOOT FETISH FANTASIES STANDS AS A
   SERIES (the keeper was asked whether the four Foot Fetish
   Fantasies films should stand as a series and answered
   2026-11-29: "Do what you think is best"). The judgment:
   GROUP THEM — the series name stands in each film's own
   title, which is record evidence, and grouping claims no
   order. So the four (Lesbian Foot Fetish Fantasies; Vince
   Karter And Rory Knox Explore Intense Squirt, Gaping, And
   Foot Fetish Fantasies; Jasmina S. Indulges Her Wet And
   Horny Foot Fetish Fantasies; Hot JAV Seductive Foot
   Fetish Fantasies With Sexy Yuria Mano) join the series
   with installment NULL — no numbers invented, presented
   in title order. The house carries 12 series: eleven
   numbered by their records, one standing by name. Nothing
   else moved: 2,350 live / 0 deck stands, the RTA label
   stands. */

/* Build 2026.11.29.21 — APPROVE ALL, THE RARE-GEMS HUNT
   (Steven's orders of 2026-11-29: "Aprove them all" /
   "Add everything"). The whole hunt-19 deck — 232 rare-gem
   finds that passed all six gates under the rare-gems law
   (trans, trans on men, creampie, all types, and series
   about women's feet) — shelved LIVE as catalog-seed-41.json,
   filed exactly as their records stand. The house goes to
   2,350 live / 0 deck. Two series groups stand up from the
   batch's own numbered records: Barefoot Confidential
   (#20, #40, #60) and Webcam Feet (#48, #74); Insatiable II
   takes its place as insatiable #2, closing a classics gap.
   The batch's unnumbered series kin (the Roxanne Hall
   Barefoot Confidential entry, the four Foot Fetish
   Fantasies titles) carry no installment on their records,
   so they stand on their shelves without a series place —
   a missing installment is a gap, never papered over.
   The RTA label from .19 stands untouched in the head. */

/* Build 2026.11.29.19 — THE RTA LABEL (Steven's orders of
   2026-11-29: "Fix everything that you can" / "Go ahead with
   the RTA build"). One change only: the standard RTA
   (Restricted To Adults) meta label now stands in the shared
   <head> in server.js, on every page the house serves.
   PornSites.xxx's own live check had rejected the Reel for
   "Missing RTA label"; the label is in, so that venue's first
   gate stands open (its traffic expectation is the venue's
   own second gate, not this build's promise). Nothing else
   moved: no catalog, roster, layout, or copy change — the
   house stands exactly as .18 left it, 2,118 live / 0 deck. */

/* Build 2026.11.29.18 — THE FEMALE SQUIRTING FAMILY (Steven's
   order of 2026-11-29: "Add a female squirting and all the videos
   for them sections with multiple sub categories and everything";
   hunt-18). A whole new family stands in the tree: the parent
   shelf Female Squirting, ten sub-shelves beneath it, and one
   sub-sub — Squirting with Toys & Machines under Squirting Solo,
   the one nesting the data itself supports (39 of its 42 films
   are solo films; every other facet crosses its siblings too
   evenly to nest honestly). Fifty films the house already held
   are RE-FILED under the family — each from its own record's
   evidence, quoted in hunt-18/existing-filing.json; types were
   ADDED, never removed, and the two weak "Cunt Gushers" records
   the hunt flagged (series-name slang only) were left exactly
   as they stand, unfiled. The hunt's 137 fresh finds stand in
   catalog-seed-40.json: the keeper ruled on them the same night
   ("Approve all 137 finds — the family stands at 187"), so they
   shelve LIVE, never waiting in the deck — the family stands at
   187 films, the house at 2,118 live / 0 in the deck. Eight of
   the fresh finds and two of the re-filed fit the parent and no
   sub; they stand on the parent shelf alone, which is a real
   place in this tree, not a bin. */

/* Build 2026.11.29.17 — THE ORGANIZATION, PRESENTED (Steven's
   ruling of 2026-11-29): he was offered a flattening of the
   shelves and refused it — "all the sub types and sub of those
   are very nice and organized in a beautiful way… by model and
   everything with the best system and everything possible for
   ease of use and people will love it." So the deep filing
   STANDS, every type, sub-type and sub-sub-type exactly as the
   records file them, and this build is presentation only: the
   home page becomes a browse hub — four big doors (Models ·
   Collections · Series · Shelves, each with its true count)
   over the SHELVES FAMILY TREE, every shelf standing exactly
   once in its family position, parents big with their family's
   whole count, sub-shelves nested visibly beneath, one tap to
   any shelf. Search's "Shelves & collections" groups by family
   the same way (a matching sub-shelf nests under its parent's
   heading even when the parent itself did not match), and every
   shelf page carries a family strip — parent, siblings and
   children as chips, kinship as signposts. A /collections index
   stands behind the Collections door. NO catalog or data change:
   every film keeps every filing; 1,981 live / 0 deck. */

/* Build 2026.11.29.16 — SELECT ALL + THE MODELS DROPDOWN
   BUTTONS (Steven's orders of 2026-11-29): "Fix so you can
   select all of everything you like and save it" and "On this
   list all but have a button to open the new ones and all of
   them for everyone." (1) Every picker group on /profile —
   shelves & sub-shelves, performer collections, models +
   classic models — carries Select all / Clear all at its head:
   one tap sets the whole group, saved at once through new bulk
   endpoints that apply the house's OWN roster server-side (a
   client list is never trusted), in place via BULK_JS on the
   .13 convention, plain forms as the fallback. (2) Every row
   of the site-wide Models dropdown now carries two buttons
   beside the name — "★ New" opens the model's page showing
   only the ★ New additions (/model/<slug>?new=1, the seven-day
   window that earns the badge, with a "New additions" heading
   and an "All films" switch back), "All films" opens the full
   page — for everyone, signed in or not, on every row; a model
   with nothing new gets the view with an honest empty line.
   The catalog does not move: 1,981 live / 0 deck. */

/* Build 2026.11.29.15 — APPROVE ALL + FULLSCREEN ROTATION
   (Steven's orders of 2026-11-29): "Approve ALL of them, flags
   and all" and "Make sure that the full screen can rotate."
   Every one of the 449 verified finds waiting in the deck now
   stands LIVE — 1,981 live / 0 in the deck — filed exactly as
   their own records file them: under their own types and their
   performer collections, the 91 the .12 hunt left unfiled
   shelved under their records' own types (nothing filed on a
   guess, no type invented, no parent invented). Duplicate
   titles stay distinct records — five titles, eleven records,
   each its own film. Taboo III shelves on the keeper's
   judgment: its record still names no cast and no cast was
   invented for it. The Pirates II 5-minute excerpt and the
   alternate Pirates (2005) print shelve as their records
   stand, keeperNotes intact. And the watch page's fullscreen
   now fills the screen it is given: :fullscreen rules drop
   the 16/9 aspect-ratio trap (in a landscape phone screen the
   old rule derived a frame taller than the screen and the
   wrapper cropped it), and the Fullscreen button asks the
   device for landscape once fullscreen lands — best-effort,
   refused silently where the browser says no. What the
   source players do inside their own frames stays theirs. */

/* Build 2026.11.29.14 — THE MEMBER SIDEBAR (Steven's order of
   2026-11-29): "Make it have the side bar that opens and closes
   with all the nice things that they picked out and the
   recommended ones go only here and all the personally stuff is
   easy available here." Every page now carries a slide-in drawer
   behind a "☰ My Reel" header toggle (close button, backdrop tap
   and Esc all close it; at phone widths it sits inside the
   viewport with its own internal scroll, per the .13 lesson).
   Inside: the member's personal links up top (profile, taste
   pickers, the Deck for the keeper's admin account, sign out),
   then Continue Watching, Favorites, Watch Later and their taste
   chips as compact poster rows — and the house's recommendations,
   which render ONLY in this drawer now: the "Recommended for you"
   rail was removed from the home page and the profile, and the
   selection itself (recommendationsFor) is unchanged, only its
   rendering moved. Signed-out visitors open the same drawer to an
   honest join-free invitation — no picks are faked for a guest.
   Audited and deliberately left standing: "New in your favorites"
   (new arrivals inside the member's own followed shelves, not a
   recommendation), Member Favorites and New Today (house-wide,
   not personal). This build rides in the same push as build .13
   (the Models panel viewport fix + in-place profile pickers). */

/* Build 2026.11.29.12 — EVERY MODEL A PROFILE (Steven's orders of
   2026-11-29): "Make every model have a unique collection and
   where you can see their profile with all their movies and types
   of movies — a nice collection profile — and add the male model
   also, and add Peter North, and other great ones and ones of
   today, add their work years and everything, very nice and
   beautiful." Plus his presentation orders the same day: models
   lead the face of the house (a Models menu in the header on every
   page, a Browse by Model section on the home page, model cards
   first in search — every roster surface in the Classic Models
   card format he approved: a portrait still, the name big, and the
   "N films · years" line); Ember's door moves to the TOP of the
   home page as a full-width candlelit feature; and SERIES stand
   as their own organization — the sequences the records themselves
   prove, hunted first-season-first, gaps reported never papered.
   The model hunt (hunt-12) verified 26 new models through the six
   gates inside the day's 500-scan cap (458 model scans + 30 series
   scans = 488): every name shelved, Peter North first. Verified
   films whose own records file under no shelf in the house's
   vocabulary wait in the deck under their collections — nothing
   was filed on a guess. Work years print only where IAFD or
   Wikipedia states them (MODEL_FACTS below, evidence in
   hunt-12/model-facts.json); everywhere else the profile shows
   the films-here span from the films' own recorded years, or no
   years line at all. */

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
  /* Female Squirting (build 2026.11.29.18, hunt-18) — a family of
     its own: the parent shelf here, its ten sub-shelves in SUBS
     below, and Squirting with Toys & Machines nested one level
     deeper under Squirting Solo. A film stands under the parent
     and every sub its own record verifies — the family's name in
     the sources' mouth is "squirt / squirting"; "female
     ejaculation" stays a Truth keyword, not a shelf name. */
  { slug: 'female-squirting', name: 'Female Squirting', status: 'active',
    intro: 'The squirting shelf, whole: every film here carries the evidence in its own record — the word in its title or its source tags, never a guess. It stands divided the way the films themselves divide: solo, couples, lesbian, amateur, massage, MILF, POV, anal, threesomes and compilations beneath it, and inside Solo, the toys and machines. A film stands under every sub its record verifies, and some stand on this parent shelf alone.' },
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
  { slug: 'full-features',  name: 'Full Features',  status: 'active', parent: 'old-classics' },
  /* Stag Era (build 2026.11.30.26, hunt-24): the Internet Archive
     lane — silent loops, burlesque reels and early fetish shorts,
     each record rights-checked on its own page before shelving.
     These are the era's own short forms: most run well under ten
     minutes and stand on the keeper's explicit exception for this
     shelf, named once and never stretched to any other. */
  { slug: 'stag-era',       name: 'Stag Era',       status: 'active', parent: 'old-classics',
    intro: 'The stag era: silent loops, burlesque reels and early fetish shorts from the Internet Archive, each record rights-checked on its own page before it was shelved. These are the era\u2019s own short forms \u2014 most run well under ten minutes, and they stand here on the keeper\u2019s explicit exception for this shelf, named once and never stretched to any other.' },
  /* Gothic & Vampire (build 2026.11.29.23, hunt-21) — a family
     of its own, the way Female Squirting stands: the parent
     shelf here, its three sub-shelves in SUBS below. The
     keeper asked for vampire fetish and gothic style, a big
     nice selection; the family's first 30 stand filed from
     their own records — full vampire features, the fetish
     prints, and the gothic-style films beneath one roof. */
  { slug: 'gothic-vampire', name: 'Gothic & Vampire', status: 'active',
    intro: 'The candlelit corner of the house: vampire features whole, the fetish prints, and gothic style, filed from each film\u2019s own record and nothing else. The features stand first \u2014 the golden-age counts and queens of the seventies, eighties and nineties \u2014 with the fetish shelf and the gothic-style films beneath. Only the adult films stand here; the mainstream horror prints that rode the hunt were turned away at the door, by the keeper\u2019s ruling.' }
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
  ['pov-milf', 'POV with MILFs', 'pov'], ['pov-feet', 'POV Feet', 'pov'],
  /* The Female Squirting family (build 2026.11.29.18): ten subs
     under the parent, and the house's one honestly-supported
     sub-sub — Toys & Machines under Solo. */
  ['squirting-solo', 'Squirting Solo', 'female-squirting'],
  ['squirting-toys', 'Squirting with Toys & Machines', 'squirting-solo'],
  ['squirting-lesbian', 'Squirting Lesbians', 'female-squirting'],
  ['squirting-amateur', 'Amateur Squirting', 'female-squirting'],
  ['squirting-couples', 'Squirting Couples', 'female-squirting'],
  ['squirting-massage', 'Squirting Massage', 'female-squirting'],
  ['squirting-milf', 'Squirting MILFs', 'female-squirting'],
  ['squirting-pov', 'Squirting POV', 'female-squirting'],
  ['squirting-anal', 'Squirting Anal', 'female-squirting'],
  ['squirting-threesome', 'Squirting Threesomes', 'female-squirting'],
  ['squirting-compilations', 'Squirt Compilations', 'female-squirting'],
  /* The Gothic & Vampire family (build 2026.11.29.23): three
     subs under the parent, each standing where the hunt-21
     records themselves file — features, fetish, style. */
  ['vampire-features', 'Vampire Features', 'gothic-vampire'],
  ['vampire-fetish', 'Vampire Fetish', 'gothic-vampire'],
  ['gothic-style', 'Gothic Style', 'gothic-vampire'],
  /* Build 2026.11.30.26: hunt 26's dark lanes under Gothic &
     Vampire, filed from the batch's own type fields —
     horror-erotica was proposed but ZERO records carry it, so
     no shelf stands for it. */
  ['dark-cinema', 'Dark Cinema', 'gothic-vampire'],
  ['demonic-possession', 'Demonic & Possession', 'gothic-vampire'],
  ['ghosts-hauntings', 'Ghosts & Hauntings', 'gothic-vampire'],
  ['dark-ritual-halloween', 'Dark Ritual & Halloween', 'gothic-vampire'],
  ['occult-witchcraft', 'Occult & Witchcraft', 'gothic-vampire'],
  /* Build 2026.11.30.26: hunt 27's food lanes — Food & Feet
     rides under Foot Fetish on its records' own filings; Food
     on the Body stands beside it under the same parent, though
     its seven records carry no foot filing (they join the
     unsettled list by name, never forced onto the feet shelf). */
  ['food-feet', 'Food & Feet', 'foot-fetish'],
  ['food-body', 'Food on the Body', 'foot-fetish']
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
  { id: 'hunt-danger', name: 'Abella Danger', typeSlug: 'foot-fetish', collection: 'danger', label: 'Danger', status: 'active', gender: 'f', extraTerms: ['Abella Danger footjob', 'Abella Danger feet worship', 'Abella Danger soles', 'Abella Danger foot fetish'] },
  { id: 'hunt-brandi-love', name: 'Brandi Love', typeSlug: 'milf', collection: 'brandi-love', label: 'Brandi Love', status: 'active', gender: 'f' },
  { id: 'hunt-alexis-fawx', name: 'Alexis Fawx', typeSlug: 'milf', collection: 'alexis-fawx', label: 'Alexis Fawx', status: 'active', gender: 'f' },
  { id: 'hunt-lisa-ann', name: 'Lisa Ann', typeSlug: 'milf', collection: 'lisa-ann', label: 'Lisa Ann', status: 'active', gender: 'f' },
  { id: 'hunt-cory-chase', name: 'Cory Chase', typeSlug: 'milf', collection: 'cory-chase', label: 'Cory Chase', status: 'active', gender: 'f' },
  /* Build 2026.11.29.12 — the full model roster (Steven's order:
     Peter North first, the male greats, and the current stars).
     Each hunt was run offline through the same six gates inside
     the day's scan cap (evidence: hunt-12/); the Scout keeps
     hunting them on its rounds like every standing collection. */
  { id: 'hunt-peter-north', name: 'Peter North', typeSlug: 'couples', collection: 'peter-north', label: 'Peter North', status: 'active', gender: 'm' },
  { id: 'hunt-tom-byron', name: 'Tom Byron', typeSlug: 'milf', collection: 'tom-byron', label: 'Tom Byron', status: 'active', gender: 'm' },
  { id: 'hunt-randy-spears', name: 'Randy Spears', typeSlug: 'milf', collection: 'randy-spears', label: 'Randy Spears', status: 'active', gender: 'm' },
  { id: 'hunt-evan-stone', name: 'Evan Stone', typeSlug: 'couples', collection: 'evan-stone', label: 'Evan Stone', status: 'active', gender: 'm' },
  { id: 'hunt-lexington-steele', name: 'Lexington Steele', typeSlug: 'couples', collection: 'lexington-steele', label: 'Lexington Steele', status: 'active', gender: 'm' },
  { id: 'hunt-mick-blue', name: 'Mick Blue', typeSlug: 'couples', collection: 'mick-blue', label: 'Mick Blue', status: 'active', gender: 'm' },
  { id: 'hunt-keiran-lee', name: 'Keiran Lee', typeSlug: 'milf', collection: 'keiran-lee', label: 'Keiran Lee', status: 'active', gender: 'm' },
  { id: 'hunt-johnny-sins', name: 'Johnny Sins', typeSlug: 'milf', collection: 'johnny-sins', label: 'Johnny Sins', status: 'active', gender: 'm' },
  { id: 'hunt-danny-d', name: 'Danny D', typeSlug: 'milf', collection: 'danny-d', label: 'Danny D', status: 'active', gender: 'm' },
  { id: 'hunt-manuel-ferrara', name: 'Manuel Ferrara', typeSlug: 'pov', collection: 'manuel-ferrara', label: 'Manuel Ferrara', status: 'active', gender: 'm' },
  { id: 'hunt-tommy-pistol', name: 'Tommy Pistol', typeSlug: 'amateur', collection: 'tommy-pistol', label: 'Tommy Pistol', status: 'active', gender: 'm' },
  { id: 'hunt-xander-corvus', name: 'Xander Corvus', typeSlug: 'couples', collection: 'xander-corvus', label: 'Xander Corvus', status: 'active', gender: 'm' },
  { id: 'hunt-small-hands', name: 'Small Hands', typeSlug: 'couples', collection: 'small-hands', label: 'Small Hands', status: 'active', gender: 'm' },
  { id: 'hunt-isiah-maxwell', name: 'Isiah Maxwell', typeSlug: 'couples', collection: 'isiah-maxwell', label: 'Isiah Maxwell', status: 'active', gender: 'm' },
  { id: 'hunt-jax-slayher', name: 'Jax Slayher', typeSlug: 'couples', collection: 'jax-slayher', label: 'Jax Slayher', status: 'active', gender: 'm' },
  { id: 'hunt-dredd', name: 'Dredd', typeSlug: 'couples', collection: 'dredd', label: 'Dredd', status: 'active', gender: 'm' },
  { id: 'hunt-angela-white', name: 'Angela White', typeSlug: 'threesomes', collection: 'angela-white', label: 'Angela White', status: 'active', gender: 'f' },
  { id: 'hunt-riley-reid', name: 'Riley Reid', typeSlug: 'threesomes', collection: 'riley-reid', label: 'Riley Reid', status: 'active', gender: 'f' },
  { id: 'hunt-lana-rhoades', name: 'Lana Rhoades', typeSlug: 'couples', collection: 'lana-rhoades', label: 'Lana Rhoades', status: 'active', gender: 'f' },
  { id: 'hunt-mia-malkova', name: 'Mia Malkova', typeSlug: 'couples', collection: 'mia-malkova', label: 'Mia Malkova', status: 'active', gender: 'f' },
  { id: 'hunt-adriana-chechik', name: 'Adriana Chechik', typeSlug: 'threesomes', collection: 'adriana-chechik', label: 'Adriana Chechik', status: 'active', gender: 'f' },
  { id: 'hunt-emily-willis', name: 'Emily Willis', typeSlug: 'pov', collection: 'emily-willis', label: 'Emily Willis', status: 'active', gender: 'f' },
  { id: 'hunt-gianna-dior', name: 'Gianna Dior', typeSlug: 'pov', collection: 'gianna-dior', label: 'Gianna Dior', status: 'active', gender: 'f' },
  { id: 'hunt-kenzie-anne', name: 'Kenzie Anne', typeSlug: 'couples', collection: 'kenzie-anne', label: 'Kenzie Anne', status: 'active', gender: 'f' },
  { id: 'hunt-blake-blossom', name: 'Blake Blossom', typeSlug: 'couples', collection: 'blake-blossom', label: 'Blake Blossom', status: 'active', gender: 'f' },
  { id: 'hunt-violet-myers', name: 'Violet Myers', typeSlug: 'amateur', collection: 'violet-myers', label: 'Violet Myers', status: 'active', gender: 'f' }
];

/* Series (build 2026.11.29.12, Steven's order: "have series of
   movies and get the first season first"). A series stands here
   where the films' own records carry their places — title
   markers and recorded years; membership lives on the film
   records themselves (`series` + `installment`). Build .22
   adds the one honest extension: a series also stands where
   the films' own titles carry the series NAME and no record
   carries a number — the members join with `installment`
   null and the house claims no order for them (Foot Fetish
   Fantasies, the keeper's "do what you think is best"). The hunt went
   first-installment-first and reported its gaps honestly:
   Insatiable II, Deep Throat Part II, Emmanuelle 2, Debbie Does
   Dallas III and Brazzers House S1E1 were hunted and NOT found in
   verifiable form (evidence: hunt-12/hunt-12-provenance.json). */
const SERIES = [
  { slug: 'taboo', name: 'Taboo', kind: 'movies' },
  { slug: 'aunt-peg', name: 'Aunt Peg', kind: 'movies' },
  { slug: 'devil-in-miss-jones', name: 'The Devil in Miss Jones', kind: 'movies' },
  { slug: 'debbie-does-dallas', name: 'Debbie Does Dallas', kind: 'movies' },
  { slug: 'behind-the-green-door', name: 'Behind the Green Door', kind: 'movies' },
  { slug: 'insatiable', name: 'Insatiable', kind: 'movies' },
  { slug: 'deep-throat', name: 'Deep Throat', kind: 'movies' },
  { slug: 'emmanuelle', name: 'Emmanuelle', kind: 'movies' },
  { slug: 'pirates', name: 'Pirates', kind: 'movies' },
  { slug: 'barefoot-confidential', name: 'Barefoot Confidential', kind: 'movies' },
  { slug: 'webcam-feet', name: 'Webcam Feet', kind: 'movies' },
  { slug: 'foot-fetish-fantasies', name: 'Foot Fetish Fantasies', kind: 'movies' },
  /* build 2026.11.30.26 (hunt 22): the feet series the records
     themselves name and number — Russian Feet in twelve
     installments, Ballet Feet and Goddess Feet at their numbered
     places — and four bare-numeral webcam runs filed as GENERIC
     numbered series under their own record titles, never dressed
     up as named feet families */
  { slug: 'russian-feet', name: 'Russian Feet', kind: 'movies' },
  { slug: 'ballet-feet', name: 'Ballet Feet', kind: 'movies' },
  { slug: 'goddess-feet', name: 'Goddess Feet', kind: 'movies' },
  { slug: 'chica-webcam', name: 'Chica Webcam', kind: 'movies' },
  { slug: 'ass-webcam', name: 'Ass Webcam', kind: 'movies' },
  { slug: 'saggy-tits-webcam-girl', name: 'Saggy Tits Webcam Girl', kind: 'movies' },
  { slug: 'imrealsugar-2026-06-06', name: 'Imrealsugar 2026 06 06', kind: 'movies' },
  /* build 2026.11.30.27 (hunt 28): the episodic runs the keeper
     named — Season 1 of the Nubiles shows and the BLACKED
     Obsession chapters. Membership is Season 1 / the chapter
     run ONLY, on each record's own marker (S1:Ex in its title,
     or its chapter/part number); later seasons already on the
     shelves keep no series place, exactly as they stand. The
     two Kendra lines stand apart on their titles' evidence. */
  { slug: 'my-family-pies', name: 'My Family Pies', kind: 'show' },
  { slug: 'blacked-obsession', name: 'BLACKED — Obsession', kind: 'movies' },
  { slug: 'blacked-interracial-obsession', name: 'BLACKED — Interracial Obsession', kind: 'movies' },
  { slug: 'blacked-obsession-kendra-sunderland', name: 'BLACKED — Obsession (Kendra Sunderland)', kind: 'movies' }
];

/* Verified career years (build 2026.11.29.12) — ONLY where IAFD or
   Wikipedia states them; the evidence file with the exact source
   URL per model is hunt-12/model-facts.json. A model absent here
   has NO verified years: her/his profile shows the films-here span
   from the films' own recorded years, or no years line at all.
   `span` prints verbatim where a career ran in separate periods. */
const MODEL_FACTS = {
  'adriana-chechik': { start: 2013, end: null, source: 'https://en.wikipedia.org/wiki/Adriana_Chechik', sourceName: 'Wikipedia' },
  'alexis-fawx': { start: 2010, end: null, source: 'https://en.wikipedia.org/wiki/Alexis_Fawx', sourceName: 'Wikipedia' },
  'angela-white': { start: 2003, end: null, source: 'https://en.wikipedia.org/wiki/Angela_White', sourceName: 'Wikipedia' },
  'annette-haven': { start: 1973, end: null, source: 'https://en.wikipedia.org/wiki/Annette_Haven', sourceName: 'Wikipedia' },
  'blake-blossom': { start: 2020, end: null, source: 'https://en.wikipedia.org/wiki/Blake_Blossom', sourceName: 'Wikipedia' },
  'brandi-love': { start: 2003, end: null, source: 'https://en.wikipedia.org/wiki/Brandi_Love', sourceName: 'Wikipedia' },
  'christy-canyon': { start: 1984, end: null, source: 'https://en.wikipedia.org/wiki/Christy_Canyon', sourceName: 'Wikipedia' },
  'danger': { start: 2014, end: 2022, source: 'https://en.wikipedia.org/wiki/Abella_Danger', sourceName: 'Wikipedia' },
  'danny-d': { start: 2006, end: null, source: 'https://en.wikipedia.org/wiki/Danny_D', sourceName: 'Wikipedia' },
  'desiree-cousteau': { start: 1978, end: 1981, source: 'https://en.wikipedia.org/wiki/D%C3%A9sir%C3%A9e_Cousteau', sourceName: 'Wikipedia' },
  'emily-willis': { start: 2017, end: 2024, source: 'https://en.wikipedia.org/wiki/Emily_Willis', sourceName: 'Wikipedia' },
  'evan-stone': { start: 1997, end: null, source: 'https://en.wikipedia.org/wiki/Evan_Stone', sourceName: 'Wikipedia' },
  'gianna-dior': { start: 2018, end: null, source: 'https://en.wikipedia.org/wiki/Gianna_Dior', sourceName: 'Wikipedia' },
  'ginger-lynn': { start: 1982, end: null, source: 'https://en.wikipedia.org/wiki/Ginger_Lynn', sourceName: 'Wikipedia' },
  'jax-slayher': { start: 2013, end: null, source: 'https://en.wikipedia.org/wiki/Jax_Slayher', sourceName: 'Wikipedia' },
  'johnny-sins': { start: 2006, end: null, source: 'https://en.wikipedia.org/wiki/Johnny_Sins', sourceName: 'Wikipedia' },
  'keiran-lee': { start: 2002, end: null, source: 'https://en.wikipedia.org/wiki/Keiran_Lee', sourceName: 'Wikipedia' },
  'lana-rhoades': { start: 2016, end: 2017, source: 'https://en.wikipedia.org/wiki/Lana_Rhoades', sourceName: 'Wikipedia' },
  'lexington-steele': { start: 1994, end: null, source: 'https://en.wikipedia.org/wiki/Lexington_Steele', sourceName: 'Wikipedia' },
  'lisa-ann': { span: '1994–1997, 2006–2014, 2018–2020', source: 'https://en.wikipedia.org/wiki/Lisa_Ann', sourceName: 'Wikipedia' },
  'manuel-ferrara': { start: 1997, end: null, source: 'https://en.wikipedia.org/wiki/Manuel_Ferrara', sourceName: 'Wikipedia' },
  'mia-malkova': { start: 2012, end: 2021, source: 'https://en.wikipedia.org/wiki/Mia_Malkova', sourceName: 'Wikipedia' },
  'peter-north': { display: '1983–retired', source: 'https://en.wikipedia.org/wiki/Peter_North_(actor)', sourceName: 'Wikipedia' },
  'riley-reid': { start: 2010, end: null, source: 'https://en.wikipedia.org/wiki/Riley_Reid', sourceName: 'Wikipedia' },
  'samantha-fox': { start: 1975, end: 1984, source: 'https://en.wikipedia.org/wiki/Samantha_Fox_(American_actress)', sourceName: 'Wikipedia' },
  'tom-byron': { span: '1982–1993, 1996–present', source: 'https://en.wikipedia.org/wiki/Tom_Byron', sourceName: 'Wikipedia' }
};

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

module.exports = { BUILD, SETTINGS, ROSTER, PERFORMER_HUNTS, SERIES, MODEL_FACTS, CATALOG, MEMBERS };
