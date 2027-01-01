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
/* BUILD .28 (2026-11-30) — RARE FINDS CONSOLIDATED. The keeper's
   order tonight: "Make sure that all the rare movies have a easy
   to find place." Every film any hunt's own provenance record
   marked a rare gem — two or more marks of rarity — now stands
   on ONE shelf: 301 gems assembled from the hunts' records
   (hunt-19: 132, hunt-26: 52, hunt-23: 40, hunt-21: 24, hunt-27:
   23, hunt-24: 13, hunt-22: 8, hunt-10: 6, the .9 finalists: 3),
   290 of them live and filed; 11 stand excluded, each under a
   standing ruling — two Young Marrieds prints the keeper held,
   three mainstream titles turned away at the door, four prints
   the Ten-Minute Law took, two finalists that never entered the
   catalog. Rare Finds LEAVES the foot family and stands as a
   top-level shelf — its company is house-wide now — and the
   shelf runs rarest-first on the hunts' own evidence (RARE_ORDER:
   each hunt's five-rarest honorees lead, then the most-marked,
   then the lowest circulation). Nothing left its home shelf:
   the filing is added, never moved. The shelf stands two taps
   from anywhere — a door on the home page directly under the
   Ember door, a door in the browse hub, its own row in the
   family tree. The five films of the old .9 surface stand in
   the company still, deep in the order their evidence earns. */
/* BUILD .29 (2026-11-30) — RARE FINDS, ORGANIZED BY FAMILY. The
   keeper stood on the consolidated shelf — 301 films in one long
   rarest-first river — and ordered: "Please organize them also."
   The shelf now gathers its films into labeled sections by each
   film's HOME FAMILY: the family of the first filing on its own
   record, walked up the roster's own parent map (a film filed
   across several families — 87 of the 301 are — stands here under
   its first-listed family only; it appears exactly once, and it
   keeps every one of its home shelves). Five families hold the
   whole company: Gothic & Vampire 111, Old Classics 62, Creampie
   54, Foot Fetish 44, Trans 19 — no rare film's record files it
   under any other family's roof, so no other section stands.
   Inside each section the standing RARE_ORDER runs untouched
   (rarest first), and the sections themselves stand in the order
   their rarest film stands — Gothic & Vampire leads, so 1992
   Vampirass still heads the page. A compact index of the five
   sections stands at the top of the shelf, one tap to any of
   them. Nothing was re-filed, nothing moved: the catalog is
   byte-for-byte the .28 catalog, the doors from .28 stand
   exactly as built, and the totals do not move — 1,894 live /
   0 deck, 88 shelves. */
/* BUILD .30 (2026-11-30) — NOT FOR ME + A REEL THAT LEARNS YOUR
   TASTE (Steven's order: "add a button on the video to push and
   they disappear or down vote and it doesn't show other like it
   — make it to learn from the video to know what the person will
   like"). Every watch page and every tile carries a "Not for me"
   control. For a signed-in viewer it hides the film at once — in
   place on tiles, with an Undo — and records the downvote on the
   viewer's own vault record; a hidden film never renders for
   that viewer again (shelves, search, Rare Finds, series pages,
   recommendations) until un-hidden. The learning is rules on the
   house's own facets (type / model / series / source): favorite
   +3, follow +2, continue-watching +1, downvote -4 per facet of
   the film, recomputed from the viewer's own shelves whenever a
   signal changes. A film is SUPPRESSED for a viewer when the sum
   of their affinity over the film's facets is at or below -8 —
   the weight of two shared facets of dislike; one shared facet
   alone (-4) never suppresses — EXCEPT films the viewer has
   favorited, follows through, or is partway through: kept always
   wins. The drawer's recommendations re-rank by the same
   affinity. The profile's "What the Reel has learned" area shows
   the strongest liked kinds, the hidden count, the hidden list
   with Un-hide per film, and Reset my taste. Honest copy
   throughout: rules, not magic — no smartness is claimed. The
   catalog does not move: 1,894 live / 0 deck. */
/* BUILD .31 (2026-11-30) — THE SERIES HAUL SHELVES. The keeper's
   order: "Can you get the series's of this and more like it with
   season 1 all kinda of different stuff" — hunt-30 ran the lanes
   on the day's last 118 scans (the day closed at exactly 500 of
   500) and catalog-seed-45 lands its 82 SHIP-class episodes; the
   batch's 4 DECK standalones stay in the deck, unshelved. Three
   new episodic series stand: BRATTY SIS at 39 episodes in order
   from Season 3 — Seasons 1 and 2 do not exist on any of the
   three sources in a form a record will vouch for (a fourth
   pass, Pornhub fallback included, returned the same verdict),
   and the series page says so on its face; MOMSTEACHSEX at 18
   from Season 9, the earliest season the sources carry in
   verifiable form, on the same honest footing; STEP SIBLINGS
   CAUGHT standing on Season 1 Episode 9 alone, its first eight
   places marked as gaps under the My Family Pies precedent.
   BAREFOOT CONFIDENTIAL takes Parts 68 and 79 and stands
   COMPLETE at the five numbered installments the sources carry
   (20, 40, 60, 68, 79 — a dedicated diagnostic proved no other
   part exists on any source). MY FAMILY PIES grows by 22
   episodes across Seasons 2–17; its Season 1 E1/E4 gap markers
   stand exactly as build .27 left them. Episodic pages now
   render season by season — every held place in order, episode
   gaps and whole missing seasons marked, never renumbered —
   and the Next-Episode drawer and the .30 taste system read
   the new episodes by their (season, episode) places like any
   other film. Totals: 1,976 live / 0 deck; series 23 → 26. */
/* BUILD .32 (2026-11-30) — THE NUMBERED-VOLUME LINES STAND.
   The keeper's order: "Put stuff like this in serie and collect
   them — things that can be collected across the board like
   this" (over Asian Penetration Vol 3, Black Cherry Co Eds 5,
   Cream Queens Part 1). Hunt-32 audited the whole live catalog
   for records whose OWN titles carry a collectible-line marker
   and found fourteen lines that stand as series NOW, from
   records already in the house — this build files them: 22
   volumes across 23 records take their series places, and no
   new record shelves. DP Dolls (Vols 1–4) and Cream Queens
   (Parts 1–2) stand complete and say so; Demon In Pants stands
   complete at 1–2. House Of Ass stands on 1 and 3 with Vol 2 a
   gap; Black Cherry Co Eds on Parts 3 and 5 with 1, 2 and 4 as
   gaps — those volumes were hunted on all three sources and
   NOT FOUND AT DISCOVERY, and the gaps are declared on the
   series definitions (`gaps`), so the pages mark the places
   honestly instead of promising them. MMTN stands on #2 and
   #3 with #1 a gap the Dec 1 gating may fill (a print was
   found and staged). Eight lines stand on their held
   beginnings: American Ass, Classic Retro Orgy Best Of, Cum
   Catchers, Cunt Gushers (its Vol 1 held as two scene records
   from the disc, both under the one place), Girlfriend
   Auditions, Kamikaze Anal Cum Lovers, Kurea Hasumi Lesbian
   Uncensored, Trailer Park Taboo. The Russian Feet 13 print
   joins the standing Russian Feet series as No. 13 — its own
   title carries the place and its 91 minutes sit inside that
   line's own shape (its standing prints run 32–153 minutes).
   The Taboo 9 print does NOT join Taboo: the standing series
   is the feature line (its three members run 85–99 minutes)
   and an 11-minute scene print falls below the house's
   series-entry standard — the marker is on its title, but
   filing it as Part 9 would claim it is the ninth feature,
   and its record does not vouch for that. NOT filed: the 21
   standalone lines (Asian Penetration's Vol 3 among them —
   its beginning surfaced nowhere), the 13 excluded groups,
   the 3 descriptor pairs held for the keeper's judgment, and
   the 8 beginnings-found lines, which stand after Dec 1
   gating in a later build. Totals: 1,976 live / 0 deck;
   series 26 → 40. */
/* BUILD .39 (2026-12-01) — THE STORE RAIL COMES OFF. The
   keeper's order, the same night the rail went up: "Take my
   audiobook off the reel" — and on the offered choice he
   confirmed: remove the store rail only, keep the Ember
   door. A REMOVAL build: the "New from the Store" rail
   (builds .37–.38) comes off the home page whole —
   storeRailSection, its link-out cards and volume strips,
   its CSS, the /store-covers route, and the two data files
   (store-rail.js, store-covers.js) are out of the tree; no
   audiobook cover is served by the Reel anymore. Nothing
   else moves: no film record is added, removed or
   re-filed, no catalog file is touched — the house stands
   at 1,976 live / 0 deck, 87 shelves, 65 models, 40 series,
   19 companies, exactly as .38 left it. The home page keeps
   its build .36 order: Browse doors → Ember door (card,
   copy and road untouched, standing second) → Rare Finds
   ruby door → the intro, the house line, the search and
   the rest. His audiobooks live at his Payhip store and in
   Ember's Listening Room, not on the Reel. */
/* BUILD .38 (2026-11-30) — EVERY VOLUME SHOWS ITS SINGLES.
   The keeper's addition to the .37 order, minutes after it:
   "Be sure that they have all their volume covers also all
   their single in their too". A PRESENTATION build, riding
   on .37's rail: no film record moves, no catalog file is
   touched — 1,976 live / 0 deck, 87 shelves, 65 models, 40
   series, 19 companies, exactly as .37 left them. What
   changes: each VOLUME card on the New from the Store rail
   now also shows the covers of ALL the singles inside that
   volume — a strip under the card, in book order, every
   member, none missing — the same law The Mint carries.
   The ten volume entries in store-rail.js carry members:
   the member cover keys (45 covers in all — five each in
   Horror Volumes One–Four and Kanawa Volumes One–Four, two
   in Horror Volume Five, three in Kanawa Volume Five),
   matched title-for-title against each volume's own staging
   record, and store-covers.js carries their art (256px).
   Singles and box-set cards stay single-cover, as ordered.
   The strip renders with its card: tonight only Horror
   Volume One stands verified, so only its strip stands on
   the page; the other nine volumes' strips stand in the
   data and appear the night each volume's card does. */
/* BUILD .37 (2026-11-30) — NEW FROM THE STORE. The keeper's
   order, given over the night's publishing run: "Add all new
   ones to the reel also" — extended minutes later: "add ALL
   to the reel". A PRESENTATION build: no film record is
   added, removed or re-filed, no catalog file is touched —
   the house stands at 1,976 live / 0 deck, 87 shelves, 65
   models, 40 series, 19 companies, exactly as build .36
   left it. What changes is one rail on the home page: the
   "New from the Store" rail stands directly under the Rare
   Finds ruby door, above the intro and the catalog rails,
   presenting the night's new Hallsenterprise audiobook
   releases as LINK-OUT cards — cover, title, price — each
   stepping out to its Payhip page. The Reel hosts no audio
   and sells nothing; the rail is the Ember door's spirit in
   the ruby register. The rail is data-driven (store-rail.js
   + store-covers.js): the data file already holds the
   night's WHOLE set — eighteen releases, the Chain parts
   and bundle, the two musical finales, the ten November
   volumes and the two Season 1 box sets — and a card
   renders ONLY when its Payhip url stands verified live.
   This build ships with the seven verified cards standing
   (Chain Parts 1 and 2, the Complete Chain bundle,
   Starlight E8, Velvet E7 and E8, Horror Volume One); the
   other eleven stand in the data with url: null — no
   placeholder, no guessed link — and join by filling in
   their url as each page verifies through the night. The
   covers are the keeper's own, downscaled and carried in
   the tree as data (store-covers.js, served by the
   /store-covers route behind the age gate), because the
   house's push route carries text only. */
/* BUILD .36 (2026-11-30) — THE BROWSE DOORS LEAD THE HOME
   PAGE. The keeper, standing on the browse hub's six doors on
   his phone, ordered: "Move the Browse doors to the top of
   the home page" (confirmed by his tap on the offered choice).
   A PRESENTATION build: no record is added, removed or
   re-filed, no catalog file is touched, and no other page
   changes — the house stands at 1,976 live / 0 deck, 87
   shelves, 65 models, 40 series, 19 companies, exactly as
   build .35 left it. What changes is the head of the home
   page: the "Browse the Reel" six-doors block — the very
   block the browse hub renders, from the same helper, with
   its live counts — now stands at the VERY TOP of the home
   page, above everything else. Directly under it stands the
   Ember door, exactly as builds .12–.35 left it (same card,
   same copy, same road) — second now, by the keeper's new
   order, not displaced in any other way. Directly under the
   Ember door stands the Rare Finds ruby door, keeping its
   build .28 place relative to Ember. Then the intro and the
   house line, the search, and the rest of the home page
   exactly as build .34/.35 left it: Browse by Model first,
   the five women-first rails, the family tree, New Today,
   the series rail — order unchanged. The doors block stands
   once on the page, at its head; it no longer also stands
   between the rails and the tree. New home order: Doors →
   Ember → Rare Finds → the rest, unchanged. */
/* BUILD .35 (2026-11-30) — FAVORITE COMPANIES. The keeper's
   order: "Make a way to add the company to your favorite list
   also." A MEMBER-FEATURE build: the catalog does not move —
   no film is added, removed or re-filed, and no catalog file
   is touched; the house stands at 1,976 live / 0 deck, 87
   roster shelves, 65 models, 40 series, 19 companies, exactly
   as build .34 left it. What changes is that the companies of
   build .33 join the house's favorite families as the fourth:
   a member record carries favCompanies (normMember grows it
   onto every existing record, empty, losing nothing, and it
   rides the member vault like the other lists); POST
   /favcompany/<slug> toggles one (members only, the slug must
   be a company the house itself stands), /favcompany-all and
   /favcompany-none set or clear exactly the house's own
   company roster, server-side. Every company page carries
   the ★ toggle in the collections' own language, saving in
   place through the .13 pick round-trip; the /companies index
   shows the gold ★ on a member's favorites; the profile
   gains the Companies picker (Select all / Clear all at its
   head, like the other groups) plus the chips and remove
   rows, and the My Reel drawer lists favorite companies with
   the other favorite things. New in Your Favorites, the
   recommendations score and kept-always read favCompanies
   the way they already read favCollections — a film filed
   under a member's favorite company counts as in their
   favorites. Two paths deliberately NOT wired, named here so
   the record is honest: the taste-learning affinity carries
   no company facet (videoFacets resolves types, models,
   series and source only), so a favorite company adds no
   facet weight; and the Scout's favorite-demand steering has
   no company lanes to weight — its shares are counted over
   types and performer collections only. */
/* BUILD .34 (2026-11-30) — THE FEMALE-CENTERED RE-AIM. The
   keeper's ruling: "Re-aim the Velvet Reel — female-centered
   from here on." A PRESENTATION build: no record is added,
   removed or re-filed, and no catalog file is touched — the
   house stands at 1,976 live / 0 deck, 87 roster shelves, 65
   models, 40 series, 19 companies, exactly as build .33 left
   it. What changes is the ORDER a visitor meets: on the home
   page, under the two standing doors (Ember at the top, Rare
   Finds directly under it — neither moved), the women lead:
   the models first (women before men inside the home section;
   the roster, the /models groups and the dropdown are
   untouched), then five rails of her own — Women & Women,
   Solo Women, Female Squirting (the whole family), Foot
   Fetish, Gothic & Vampire — each the shelf's own films at
   their most watched. The browse hub's six doors re-aim
   women-first (Models, Collections, then Rare Finds,
   Companies, Series, Shelves; names, counts and roads
   unchanged), and the family tree's roots stand women-first
   (Lesbian, Solo, Female Squirting, Foot Fetish, Gothic &
   Vampire, MILF) with every family's inner order exactly as
   the parent map states it. The house line stands under the
   home page's intro and on the contact page: "This is a house
   built around women — her stars, her pleasure, her films
   lead every shelf." Nothing is hidden: the men's collections,
   shelves and series stand where they stood, one tap away by
   browse, search and their own pages, as before. */
/* BUILD .33 (2026-11-30) — COLLECTIONS BY COMPANY. The keeper,
   standing on a Twistys film playing in the house, ordered:
   "have collection by the company also nice." So the house
   gains COMPANY collections beside its performer collections
   and series — pure organization of records already home; no
   film is hunted, gated or added, and the catalog does not
   move: 1,976 live / 0 deck, 40 series. The audit (beside this
   house's design files, company-audit-33/) read every live
   record for the company its OWN evidence vouches for: the
   brand leading the film's own title as its attribution
   ("BRAND - Title", "BRAND Title", case variants merged), the
   brand leading after a bare resolution tag, the brand as the
   title's trailing credit, and — for BLACKED — the brand
   carried in the names of its three standing series, whose
   eight films all lead with it in their titles besides.
   Nineteen companies stand at the floor of five films or
   more: 247 filings over 244 distinct films (three Whiteboxxx
   prints carry LetsDoeIt's trailing credit too, and stand in
   both collections — a film files under a company IN ADDITION
   to everything it already carries; nothing is re-filed away
   from its shelves, series or performer collection). Named
   and NOT filed, at three or four films: Cum4K (4), Fake
   Agent (4), Passion HD (4), Mofos (3), PornstarPlatinum (3),
   WowGirls (3) — the floor is the floor, and a future find
   that lifts one over it earns its page then. Never assigned:
   a prefix that is a star credited on the same record (that
   is the performer's own upload prefix, not a company); a
   name that already stands as a series (Bratty Sis,
   MomsTeachSex, My Family Pies — the show's own name, not
   double-hatted, and the parent company behind them stands
   on zero records and is not invented); descriptive words
   and tags (StrapOn, a house type word; the [PB] release tag,
   under which the records carry different studio codes per
   film). Twistys stands at exactly five — the keeper's own
   screenshot film among them. */
/* Build 2026.12.20.58 — MY MEMBERSHIP ON THE DOOR (Steven's order,
   2026-12-20 — a My Membership button on every house): the top nav
   now carries the My Membership button in the same place on every
   page, opening a panel that answers three things in plain words —
   your standing in THIS house (read from the house roll at the
   moment the panel is served: the member record and the Gatekeeper
   rank it carries, in the house's own words — the Reel is free and
   unmetered), what membership here is (free — there is no paid tier
   in this house; what a member's Reel holds), and how to join (this
   house's own join and sign-in doors, and the one free Gatekeeper
   account that opens every house). The panel is served by the house
   itself at /my-membership (a full page with no script, a fragment
   for the overlay), behind the age gate like every page of this
   house — Steven's decision 2 stands: the age gate stands first for
   everyone. A visitor with no session is told plainly they are not
   a member here yet. Nothing else moved: no film, series, member
   record or setting changed. */
const BUILD = '2026.12.20.58';

/* Build 2026.12.01.40 — THE DEC 1 GATING (Steven's orders of
   2026-12-01: "Aprove all videos in the reel and update it,"
   his chosen method on being shown the scale — gate them
   first, shelve the survivors — and his sizing: "Do a nice
   run say 500"). The full 500-scan day was spent in the
   standing queue order: hunt-33's completeness campaign
   first (its Class A Season 1 prints judged at the Truth
   gate — none vouched, none shelved on inference), then
   hunt-31's feet lines, hunt-32's numbered-volume lines,
   then hunt-34's growth lanes until the cap landed inside
   its feet shelf lane. 375 films passed all six gates and
   shelve here, and the twelve in-house-unfiled episodes
   were filed to their places (one contested print re-filed
   to the series its own marker names; one place had been
   filled at the gate an hour earlier, so that print keeps
   its standalone life). The house stands at 2,351 live /
   0 deck and 51 series. POV and BLACKED candidates were
   held out at the desk and at the gate under Steven's
   standing laws, never shelved; what the cap did not reach
   carries to Dec 2. The full run record stands in
   gating-2026-12-01/ beside this house's design files. */

/* Build 2026.12.02.43 — THE DEC 2 GATING (Steven's orders of
   2026-12-01: the Dec 1 run's carry-over gated on the Dec 2
   reset — a fresh 500 scans, the standing queue resumed where
   the cap landed). The 500 scans were spent inside hunt-34's
   growth lanes, in file order: the group-b feet tail the Dec 1
   cap stopped inside. 350 films passed all six gates; one of
   them — a BLACKEDRAW print — is a BLACKED-brand film the desk
   hold-out's /^blacked\b/ pattern could not see (no word
   boundary inside "BLACKEDRAW"), so it was held out at
   assembly under Steven's BLACKED pause, never shelved, and
   349 films shelve here in catalog-seed-53..58. The house
   stands at 2,700 live / 0 deck and 51 series. Thirty-one of
   the new films carry company names on their own titles, and
   their filings followed the build-.33 derivation, as they
   must: Massage Rooms 19 → 33, Brazzers 17 → 23, Footsie
   Babes 12 → 16, TUSHY 14 → 16, PureMature 12 → 13, VIXEN
   8 → 9, Reality Kings 7 → 8, LetsDoeIt 6 → 7, 21 Sextury
   5 → 6 (281 filings over 278 distinct films). The run's
   first pass lost 339 gate runs to this VM's node-fetch
   transport (UND_ERR_SOCKET, ~45% of first attempts; curl
   unaffected) — those runs were recorded UNKNOWN, never as
   kills, and re-gated through a retrying fetcher inside the
   same 500-scan budget; the final ledger is 500 completed
   gate runs, zero transport verdicts. What the cap did not
   reach — hunt-34's femdom and women-and-women lanes and
   hunts 35, 36 and 37 whole, 5,205 units — carries to Dec 3.
   The device-pass / SSO bridge code of builds .41/.42 rides
   untouched. The full run record stands in
   gating-2026-12-02/ beside this house's design files. */

/* Build 2026.12.02.44 — THE NO-KEY PASS (Steven's no-key
   standard of 2026-12-01, the finisher's prepared Reel pass,
   shipped the moment the Dec 2 gating build .43 landed). The
   sign-in page is reordered and cleaned: the Gatekeeper hub
   door stands FIRST, labeled with Steven's named words
   "Sign in with Face ID"; email + password is the second
   door; the Gatekeeper Member Key card — the last member-key
   form on any house — is removed whole. /recover is reframed
   to formless honest copy: no key-typed form, no reset email
   promised (this house sends none); lost access runs through
   the keeper, who verifies the member from the Member Key
   standing on their account as its recovery identifier. The
   /signin/gk-key and /recover POST handlers stand server-side
   per the hub precedent; the gk standing door, the gate
   landing, device-pass consumption and the age gate's first
   place are untouched. The catalog does not move: the house
   stands at 2,700 live / 0 deck and 51 series. */

/* Build 2026.12.03.45 — THE DEC 3 GATING (Steven's order of
   2026-12-03 ~02:07 ET: "Add the 500 more and approve all the
   new videos" — on the Reel; approved with the run's cost
   named). The fresh 500 scans resumed the standing queue
   where the Dec 2 cap landed and were spent whole inside
   hunt-34's growth lanes, in the standing group order: the
   group-b feet tail (44 gate runs), then the group-c femdom /
   worship lane entire (301), then the first 155 of the
   group-d women-and-women lane. 455 films passed all six
   gates and shelve here in catalog-seed-59..66; 45 were
   killed at the gates (Truth 32 — thin frame counts,
   shouting and spam titles, forbidden wording; Life 12 —
   dead embeds and a vanished record; Quality 1 — a
   three-hour compilation risk). No POV record shelved, no
   BLACKED title shelved in any form — the assembly guard
   now matches the bare prefix, closing the BLACKEDRAW blind
   spot the Dec 2 run named, and needed no hold-out today.
   The two series-line prints among the survivors (a Women
   Seeking Women Vol 8 print and the 1984 Lesbian Adventures
   feature) shelve as standalones: neither line has a
   beginning on the sources, and no line is built from the
   middle — the places stay open. The house stands at 3,155
   live / 0 deck and 51 series. Forty of the new films carry
   company names on their own titles, and their filings
   followed the build-.33 derivation, as they must: Brazzers
   23 → 28, Footsie Babes 16 → 38, Adult Time 9 → 12,
   21 Sextury 6 → 10, Whiteboxxx 5 → 11 (321 filings over
   318 distinct films). What the cap did not reach — hunt-34's
   women-and-women remainder (1,264) and hunts 35, 36 and 37
   whole, 4,705 units — carries forward. The device-pass /
   SSO bridge code of builds .41/.42 and the no-key pass of
   .44 ride untouched. The full run record stands in
   gating-2026-12-03/ beside this house's design files. */

/* Build 2026.12.03.46 — THE FULL-QUEUE GATING (Steven's order of
   2026-12-03 ~17:11 ET: offered two readings of "add everything
   in the gate to the reel", he picked the gating queue — "gate
   the remaining 4,705 and add what passes to the live Reel" —
   lifting the standing 500-scans-a-day cap for this run only).
   All 4,705 remaining units were gated under the standing desk
   law, in the standing order: hunt-34's women-and-women
   remainder (1,264), then hunts 35 (1,538), 36 (1,589) and 37
   (314) whole. 3,957 films passed all six gates; six of them —
   BLACKEDRAW titles all — were held out at assembly by the
   bare-prefix guard, never shelved, so 3,951 films shelve here
   in catalog-seed-67..132. 748 were killed at the gates (Truth
   427 — thin frame counts, shouting and spam titles, forbidden
   wording; Life 286 — dead or inactive embeds, vanished
   records; Quality 34 — three-hour compilation risks; Taste
   1). No POV record shelved; the desk exclusions stand where
   they stood (1,432 POV hold-outs, 160 bondage desk kills, 15
   BLACKED desk hold-outs — none of them touched). The
   series-line prints among the survivors — Taboo American
   Style's fifteen (its beginning among them), Pure Taboo's
   thirty-seven, Kurea Hasumi's third volume among them —
   shelve as standalones under the Dec 2/Dec 3 precedent: no
   line is built from the middle, and the places stay open.
   The house stands at 7,106 live / 0 deck and 51 series. The
   company filings followed the build-.33 derivation, as they
   must: Girlsway 6 → 327, Adult Time 12 → 58, Brazzers 28 →
   51, Massage Rooms 33 → 47, Twistys 5 → 24 among them (782
   filings over 777 distinct films). The queue stands empty.
   The device-pass / SSO bridge code of builds .41/.42 and the
   no-key pass of .44 ride untouched. The full run record
   stands in gating-full-queue-2026-12-03/ beside this house's
   design files. */

/* Build 2026.12.04.47 — HUNT 38, DAY ONE (Steven's orders of
   2026-12-03: the deep-hunt brief ~20:18 ET, the Twistys
   addition ~20:22, the mix and midnight start ~21:05, and the
   revision ~21:08 — "just add 500 to the reel a day from your
   list before": 500 adds a day, the staged list first). The
   staged list stood EMPTY when the run opened — the Dec 3
   full-queue gating had gated all 4,705 of its units and the
   queue closed at zero — so day one is fresh scouting, stated
   plainly: 5,615 records pulled from Eporner / RedTube with
   Pornhub as fallback, 1,216 staged after the desk laws (845
   POV, 334 bondage and 12 BLACKED turned away at the desk;
   1,260 already home; 1,368 under the Ten-Minute Law), and the
   gate ran in the brief's order — the 80% lanes first — until
   500 films stood live: 538 scans, 503 passed all six gates,
   the first 500 in gating order shelve here in
   catalog-seed-133..141 and the 3 surplus passers stay
   gated-live and unshelved for day two. 35 died at the gates
   (Truth 31, Quality 4) and 2 more at the gate-run desk
   (bondage). The shelved mix, honestly: all 500 from the 80%
   side — vintage 234, lesbian 148, feet 54, lesbian series 41,
   feet series 23 — because the gate walks the brief's order
   and the 80% lanes' staged pool ran past the day's number;
   the 20% lanes (Twistys 129 staged among them) stand ungated
   in the pool with the dark and rare-feet lanes: 676 ungated
   plus the 3 surplus passers carry to day two. No POV record
   shelved, no BLACKED in any form; the series-place prints
   among the survivors shelve as standalones under the
   Dec 2/Dec 3 precedent and the places stay open. The house
   stands at 7,606 live / 0 deck and 51 series. The company
   filings followed the build-.33 derivation: Massage Rooms
   47 → 54, Girlsway 327 → 329 among them (794 filings over
   789 distinct films). The full run record stands in
   hunt-38-deep-2026-12-03/ beside this house's design files. */

/* Build 2026.12.05.48 — HUNT 38, DAY TWO (Steven's orders of
   2026-12-03: 500 adds a day from the staged list until the
   pool is worked through). Day two shelved the 3 surplus
   gate passers day one left unshelved first, then gated the
   pool's remainder in file order until 500 more films stood
   shelved: 539 scans today (1,077 across the hunt), 500
   passed all six gates and 39 died — Truth 31 (shouting
   titles 14, titles too short 8, too few preview frames
   4, forbidden wording 3, spam patterns 2), Life 3
   (records gone at the source), Quality 5 (over three
   hours, every one). The
   shelved mix: dark 147, creampie-eating 125, Twistys 122,
   rare-feet-deep 51, squirt 43, lesbian 12 — 210 from the
   80% bucket and 290 from the 20% bucket, the reverse of
   day one, because day one's walk through the 80% lanes
   left the 20% lanes standing in the pool. The batch
   shelves here in catalog-seed-142..150; 3 of today's
   passers stay gated-live and unshelved, and 137
   candidates stand ungated — the pool is NOT empty, so
   the daily continuation stands for day three. No POV
   record shelved, no bondage, no BLACKED in any form;
   the series-place prints among the survivors shelve as
   standalones and the places stay open. The house stands
   at 8,106 live / 0 deck and 51 series. The company
   filings followed the build-.33 derivation: Twistys
   24 → 95 among them (875 filings over 870 distinct
   films). The full run record stands in
   hunt-38-deep-2026-12-03/ beside this house's design
   files. */

/* Build 2026.12.06.49 — HUNT 38, DAY THREE AND LAST (Steven's
   orders of 2026-12-03: 500 adds a day from the staged list
   until the pool is worked through). Day three shelved the
   3 surplus gate passers day two left unshelved first, then
   gated the pool's last 137 candidates in file order: 137
   scans today (1,214 across the hunt), 128 passed all six
   gates and 9 died — Truth 6 (too few preview frames 5,
   forbidden wording 1), Life 3 (records gone at the source
   2, embed gone 1). Shelved today: 131 films — taboo 49,
   kinky 37, pee 29, squirt 16, every one from the 20%
   bucket, because days one and two had already worked the
   80% lanes through. The pool is now EMPTY: no ungated
   candidates and no surplus passers remain, so the Hunt 38
   run stands COMPLETE at 1,131 adds over three days
   against a 1,216-candidate staged pool (the rest died at
   the desk or the gate, honestly counted in the run
   record). The day's 131 fall 369 short of the daily 500 —
   the pool could not produce more and the gate was never
   lowered to make the number. The batch shelves here in
   catalog-seed-151..153. No POV record shelved, no
   bondage, no BLACKED in any form; the series-place
   prints among the survivors shelve as standalones and
   the places stay open. The house stands at 8,237 live /
   0 deck and 51 series. The company filings followed the
   build-.33 derivation: 883 filings over 878 distinct
   films. The full run record stands in
   hunt-38-deep-2026-12-03/ beside this house's design
   files. */

/* Build 2026.12.18.57 — THE REAL SEX HUNT (Steven's order of
   2026-12-17 ~22:10 ET — "find the hbo real sex series or other
   series I would love hbo showtime where ever" — re-confirmed
   23:09 ET, "Run the search for real sex and add it to the
   reel", and widened 23:11 ET: "What ever you can get go ahead
   and add it" — partial runs ship, gaps honest; the standing
   Dec 11 auto-approve law covers the adds). An ordered-series
   hunt under the standing gates: 4,538 raw pulls across seven
   named runs. REAL SEX, the primary: 3,791 pulls and NOT ONE
   vouched episode print on Eporner or RedTube — every "real
   sex" record in either index is the generic phrase (JAV "real
   sex education", amateur tapes, scenes), none carries an
   episode number with an HBO marker; the Pornhub fallback
   carried none either. The series does NOT stand on the Reel
   and no shelf is faked for it; the hunt says so plainly.
   TAXICAB CONFESSIONS, PORNUCOPIA and G STRING DIVAS likewise
   stand in no primary index under their own names; FAMILY
   BUSINESS and SEXUAL HEALING surface only as other works
   trading on the same titles, none vouched as the Showtime
   series. CATHOUSE alone answered: 57 pulls, 9 prints carried
   an episode place on their own records, all 9 passed the six
   gates (9 scans of Dec 18's fresh 500 cap; Dec 17's cap was
   spent by the earlier hunt) and the keeper's review — each
   hydrated record carries its episode's own broadcast title in
   its tags. The nine shelve here in catalog-seed-174 as the
   Cathouse series (Season 1: Episodes 1, 5, 8, 9, 10; Season
   2: Episodes 2, 3, 5, 6), typed threesomes (all nine) and
   lesbian (eight) from their own records. The house stands at
   9,405 live / 0 deck, 52 series. No POV, no bondage, no
   BLACKED, no Traci Lords in any form. The full record stands
   in hunt-realsex-2026-12-17/ beside this house's design
   files. */

/* Build 2026.12.17.56 — THE DEC 17 HUNT (Steven's order of
   2026-12-17 ~21:37 ET: "find more of ginger lynn and some other
   stuff for the reel — rare foot ones and creampie also"; the
   standing Dec 11 auto-approve law covers the adds). Three
   threads under the standing gates. GINGER LYNN: the four Dec 15
   blockers re-checked and her whole findable filmography swept
   again — 2,272 raw pulls; the title law still holds the bare
   "Ginger" prints, the only full prints of Blame It on Ginger
   and Slumber Party still credit no cast, and New Wave Hookers
   stands in no index: she adds NOTHING and is NOT complete; her
   page stands at 45 films with no completeness claimed. RARE
   FEET: 9,540 raw pulls, 250 gate scans, 55 past the gates, the
   keeper's review shelved 11 and set 44 aside with reasons.
   CREAMPIE: 6,780 raw pulls, 250 gate scans, 198 past the gates,
   the keeper shelved 159 and set 39 aside with reasons. The 500
   scans spent the day's cap exactly. The 170 shelve here in
   catalog-seed-173: the feet typed foot-fetish with their proven
   sub-shelves and the Rare Finds shelf, the creampie typed under
   their proven sub-shelves (amateur-creampie, milf-creampie)
   with the creampie parent. The house stands at 9,396 live /
   0 deck, 51 series. No POV, no bondage, no BLACKED, no Traci
   Lords in any form. The full record stands in hunt-2026-12-17/
   beside this house's design files. */

/* Build 2026.12.15.54 — THE MARILYN CHAMBERS HUNT (Steven's order
   of 2026-12-15 ~12:27 ET, from her model page itself: "add more
   of her videos please" — the standing Dec 11 auto-approve law
   covers the adds). She stood at 2 films; the hunt went to the
   house's usual sources (Eporner and RedTube primary, Pornhub
   fallback). 612 raw pulls across the name sweep and a title
   sweep for her two famous missing features; 196 gate scans
   inside the day's 500 cap: 18 passed all six gates with her
   name credited on the record itself, and the keeper's review
   shelved 2 — Private Fantasies 2 and Private Fantasies 4 (both
   1984, her own series) — and set 16 aside with their reasons
   (3 prints of films already home, 3 compilations, 5 scenes and
   clips, 4 unverifiable prints, 1 Green Door-adjacent remaster
   the doubt resolved against). The Resurrection of Eve (1973)
   and Inside Marilyn Chambers (1976) were hunted by title on
   both primaries and on the fallback: no print of either exists
   in any of the three indexes — she is NOT complete, and no
   completeness is claimed for her page. The 2 shelve here in
   catalog-seed-172, typed as her home features are typed
   (old-classics / full-features / classics-80s / classic-stars).
   Her page stands at 4 films; the house at 9,226 live / 0 deck,
   51 series. No POV, no bondage, no BLACKED, no Traci Lords in
   any form. The full record stands in
   hunt-marilyn-chambers-2026-12-15/ beside this house's design
   files. */

/* Build 2026.12.14.53 — THE COMEBACK THREE (Steven's decision of
   2026-12-14 ~02:17 ET, on the Ginger Lynn hunt's one open item:
   "Add all three comeback-era films to her page"). The hunt had
   gated Torn (1999), Passion Play (1998) and Crime and Passion
   (2002) LIVE and held them, NOT killed, on the single question
   of whether post-classic comeback features file on the Old
   Classics shelf. Steven's word settles it: they belong on her
   page. Before shelving, each was re-hydrated at its source and
   re-run through the law checks and all six gates against the
   standing catalog (3 more scans — 151 of the day's 500 spent in
   all); all three passed again with the same prints the hunt
   verified. They shelve here in catalog-seed-171, typed as her
   home features are typed (old-classics / full-features /
   classic-stars + facets) WITHOUT the classics-80s decade shelf —
   a 1998-2002 film does not file under the eighties. Her page
   stands at 45 films; the house at 9,224 live / 0 deck, 51
   series. No POV, no bondage, no BLACKED, no Traci Lords in any
   form. The full record stands in hunt-ginger-lynn-2026-12-14/
   beside this house's design files. */

/* Build 2026.12.14.52 — THE GINGER LYNN HUNT (Steven's order of
   2026-12-14 ~01:43 ET, from her model page itself: "Add more of
   her movies to the reel too and stuff and approve everything
   for everything" — blanket approval for this hunt, on top of the
   Dec 11 auto-approve law). She stood at 4 films; the hunt went
   to the house's usual sources (Eporner and RedTube primary;
   Pornhub fallback never needed — Eporner supplied every print).
   832 raw pulls, 328 unique; the desk killed the namesakes, the
   POV/bondage floor kills and two Traci-adjacent prints; 203
   staged; the keeper's review then cut the scene excerpts, the
   clip-store clips, the compilations (Musical Taboo among them),
   the modern scenes wearing her name as a tag, and every second
   print of a film already chosen. 148 gate scans (inside the
   day's 500 cap): 72 passed all six gates with her name credited
   on the record itself; the review held 38 of those for the
   shelves and set 34 aside — 31 review kills with their reasons
   and 3 comeback-era features (Torn 1999, Passion Play 1998,
   Crime and Passion 2002) held for an era-filing decision, NOT
   killed. The 38 shelve here in catalog-seed-170: 36 golden-age
   features typed as her home films are typed (old-classics /
   full-features / classics-80s / classic-stars + facets) and 2
   Suze Randall stag loops (stag-era). Her page stands at 42
   films; the house at 9,221 live / 0 deck, 51 series. No POV, no
   bondage, no BLACKED, no Traci Lords in any form — one print
   (Those Young And Beautiful Girls) died at review on a "tracie"
   tag alone. The full record stands in
   hunt-ginger-lynn-2026-12-14/ beside this house's design
   files. */

/* Build 2026.12.11.51 — HUNT 39, DAY TWO (Steven's orders of
   2026-12-11: film adds that pass the gates are AUTO-APPROVED,
   and "get more rare ones" — the day's queue was re-sorted
   rarity-first from the discovery record itself: non-mainstream
   first, most rarity criteria first, fewest source views first,
   so the cap would run out on the mainstream tail or not at
   all). Today's fresh 500-scan allowance was spent in full
   (cumulative ledger 1,000): 466 passed all six gates and 34
   died — Life 10 (gone at source 9, embed 404 1), Truth 18
   (title too short 12, shouting title 4, spam pattern 1,
   forbidden wording 1), Quality 6 (over 3 hours, every one).
   Every one of the 466 is non-mainstream on its discovery
   record (mainstream adds: 0 — the cap never reached the
   mainstream tail) and 189 are discovery gems. Shelved today:
   466 films in catalog-seed-162..169 — mature 126, lesbian
   125, solo 71, creampie-eating 70, massage 23, kinky 13,
   rare-feet-deep 12, dark 11, squirt 11, pee 4. No POV record
   shelved, no bondage, no BLACKED in any form; the 10
   series-place prints among the survivors shelve as
   standalones and the places stay open. The house stands at
   9,183 live / 0 deck and 51 series. The hunt stands at 946
   of the 1,000 ordered — 54 adds still owed, with 1,015
   ungated candidates waiting in the pool for day three. The
   company filings followed the build-.33 derivation: 888
   filings over 883 distinct films (Vixen +1 to 17, LetsDoeIt
   +1 to 14). The full run record stands in
   hunt-39-2026-12-08/ beside this house's design files. */

/* Build 2026.12.08.50 — HUNT 39, DAY ONE (Steven's order of
   2026-12-08: add 1,000 more films to the Reel). Fresh
   scouting in the Hunt 38 lane pattern with new terms,
   deduped against the whole live catalog and every prior
   candidates pool and gate/desk key from hunts 31-38 and
   the Dec 1-3 gating runs (9,096 prior ids eaten), staged
   2,017 candidates. Today's 500-scan budget was spent in
   full: 500 scans, 480 passed all six gates and 20 died
   — Truth 12 (too few preview frames 10, shouting title
   1, title too short 1), Life 5 (embed with no player 3,
   inactive at source 2), Quality 3 (over 3 hours, every
   one) — plus 2 bondage kills at the desk before the gate.
   Shelved today: 480 films in catalog-seed-154..161 —
   series-lesbian 207, vintage 193, feet 60, series-feet
   20, every one from the 80% bucket, because the gate
   walks the brief's lane order and the day's scans ran
   out inside the vintage lane. No POV record shelved, no
   bondage, no BLACKED in any form; the 6 series-place
   prints among the survivors shelve as standalones and
   the places stay open. The house stands at 8,717 live /
   0 deck and 51 series. The pool still holds 1,515
   ungated candidates for day two (520 adds still owed to
   the 1,000). The company filings followed the build-.33
   derivation: 886 filings over 881 distinct films. The
   full run record stands in hunt-39-2026-12-08/ beside
   this house's design files. */

/* Build 2026.12.01.41 — THE ONE MEMBERSHIP ARRIVES (Steven's
   orders of 2026-12-01: ONE MEMBERSHIP ACROSS ALL HOUSES, the
   memberships held at the Gatekeeper, and Stage 2's house-by-
   house adoption, Ember first and the Reel in its turn). The
   Reel's gate at the hub (/s/47c651c41129/, enrolled in hub
   build .42) now means something on this side of the door: a
   member signed in once at the Gatekeeper arrives carrying
   the gate's signed pass and is landed signed in here — no
   second login — and the sign-in page's key form accepts the
   Gatekeeper member key against the hub's signed verify
   answer. The hub standing (rank + paidMultiplier) is read
   live from the hub on every arrival and carried on the
   member's record; the Reel is a FREE house with no metered
   allowance and no paid shelf, so the standing is carried and
   shown on the profile, exactly as the Academy and the Arena
   carry theirs. The catalog does not move at this build: the
   house stands at 2,351 live / 0 deck, 51 series, 19
   companies, 87 shelves. No member record was touched by the
   build itself; the vault's three records ride through the
   redeploy as they always do. */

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
  { slug: 'rare-finds',    name: 'Rare Finds',    status: 'active' },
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
/* Build .28: the Rare Finds shelf order — rarest first, on the
   hunts' own evidence (assemble-rare-roster.py): each hunt's
   five-rarest honorees lead by their in-hunt rank, then the
   most-marked films (provenance criteria count), then the
   lowest circulation (views per day), then title. The shelf
   page renders in exactly this order. */
const RARE_ORDER = [
  'v2221de0ec01bd9', 'vb5191d9905fac7', 'v4f00b0bbe5a7d5', 'vfaf2f833027ee6', 'v7a6f2053903303', 'v60c4c5fd1f9206',
  'v7cc25f651681ae', 'v42cbe3d634b67f', 'v3a3e39140dda4b', 'v55191f38f70941', 'v8a2f5e169ca3e5', 'vf89484951afae1',
  'v1b19957321798f', 'vf0faac174cb8c9', 'vdfb1251a927e16', 'v0dd87b62d30a29', 'v903b2d9662c03a', 'vcfc847c9cb4573',
  'v4e9389436ed334', 'vd0fc20e28b27b2', 'vee21afa393b7f4', 'v9a663240133e05', 'v6628d3321b2ac3', 'vc761b68acdc014',
  'v6862da623a09bb', 'vfdeef958ae9b43', 'v55c5449348a880', 've793576d2519c4', 'v96056d36a6ebd8', 'v014ef2c720ee2c',
  'v8d2c15473370b7', 'v1d9a7901edb289', 'vc4693957f3fdeb', 'v0797aabf943d7a', 'vd98bd3eddac2e9', 'v4962103b35ff83',
  'v7b20020587d21d', 'v69c3ea667db392', 'v03388998f8cb06', 'v1e20380e435d91', 'vee02275b329dea', 'v4cba3a46a46fd5',
  'v9a422717c57e81', 'v654cac1bd32760', 'vd1012bd0c7d0c6', 'v4f643c95a805bb', 'v0541a22ef2e299', 'v5b4d992113f39d',
  'vd62ea2928ab425', 'v6de9c4e10be124', 'vb0c77fd08734d8', 'vc2e0395fd9fe9a', 'v2c278a992315e1', 'vf7d98fab74eae3',
  'vb43bf81e7d0136', 'v07579dbfea3f90', 'vf85ef0d0e861a6', 'v45a04e3b48dc5b', 'vd44bf50bfb8463', 've04845dd73c427',
  'v72c0b73be7646b', 'vdeb9f5622e0281', 'v6d00592ee53255', 'v5f1fada7db98cc', 'v362e47678e105f', 'veec91d1c69c8d3',
  'vfa1767501be751', 'v4e9dec7c93cc76', 'v29a2322412d0c2', 'v417d37c1d334e6', 'vec428f608e615a', 'v3d76eec36d5c2b',
  'v63cf9db64f4294', 'v08ddf14d83cc45', 'va0ff19071d27cb', 'vefd8957201782a', 'vdbf600772af4c2', 'v6eade73ff8d122',
  'v51dfb1b3ad59ef', 'vfffb5adbf49935', 'va31ff2128cc407', 'v6f235a5722a4ee', 'v4ee26dd498ee84', 'v54631975c823c4',
  'vb9113b30c9ec3f', 'va3537b5d7adea0', 'vb7327793ff0197', 'v7c3848a31948ce', 'v0c9385e84ca165', 'vb3eb63f4661d06',
  'v583c5405832a17', 'v693cdabd50ed6b', 'v5b752dc90cd21c', 'v04bae8bfe78c41', 'v5c9f4ed8531c93', 'v2157650ca26497',
  'v7cf844db168926', 'vf6f1b4f0461ea4', 'v5b638ddc80d52b', 've35096c1f0c592', 'v5ec29603f2b715', 'vbea0487180fa72',
  've078e41a8b1480', 'v21b02a2b0b09fb', 'v03b659888a7f97', 'v241f3e8682ae21', 'v02e1866370c434', 'vbfde78d39b0898',
  'v3168d1b634c5de', 'va5bab11a8aa757', 've66a8ae7a73708', 'v3883769ef299b5', 'vd6346612f7f21b', 'v1f721e023e3838',
  'v0a0510e155668d', 'v8a5dda9df8f1f3', 'v1ecddd7b9f6113', 'vaad2166bafc689', 'vbbf78fe9098a72', 'v750966b7ea041b',
  'va76bd2d91d66e6', 'v8918caa1494a02', 'v56495313d64889', 'v728b536282d884', 've8b6560d6f4549', 'v111effbab4a69a',
  'v5c3deb05bc8dda', 'vb829c9bc464e16', 'v601758eab06d42', 'v00cae6deacc565', 'vc83bb68e015cab', 'vdb6c2f21b87a37',
  'vd77fd5eae0b95c', 'vad14ad365b55e0', 'v0a4100dab4a961', 'v06c1e94588ee9f', 'v43bc6c8b6ff96d', 've1473ae5a1606f',
  'vbbc08374f386aa', 'v704e6876ef9985', 'v42397ed9db5f26', 'v5899d2faf3e3c9', 'v7266cd7f1bfa5f', 'v8098bc2d0119ef',
  've0847c911ac3bf', 'vf037c64e09b0ba', 'v656ca055aff511', 'v048fd785416577', 'vac8a28aeefc780', 'v3a3f1e650f3217',
  'v7d270e9cbb7900', 'vc04c5640bd576e', 'v25ff4e7e9ff54d', 'vc4121d676f7ed9', 'va54852e48d7860', 'v4036cc03dc2604',
  'vf218c7c5481549', 'v57bd0ea2c86d80', 'vb5e39285637297', 'vf9a8396b3bab5a', 'vccb7b2b60e3457', 'v7980764ec94e7e',
  'vff6528f9121c56', 'v126ce0f17e04e6', 'v7c164eb98a3080', 'v91d6f6bb72de76', 'vc5655ef2de2bf8', 'v00f9d56dfda7da',
  'v248f329041abb6', 'vd9dd71345fb365', 'v7df4174910b8a9', 've752a93ea97ba5', 'v7129cbbb4f2c3b', 'va76c95b0e90e5c',
  'v11472731901ca6', 'v6dbbdbcc9ad776', 'v6efcf44f813d3c', 'v942cd6f1fcfeda', 'vdea90a182ccb98', 've96719f68f6adc',
  'vfebee37d895083', 'v2e04e2ba47da3a', 'vfc05b58e760674', 'v0980dc664bceaf', 'v73ed3206a32c3c', 'v5f9886427f7ec1',
  'v28c31f28f9c0ea', 've46287a7773f3d', 'va15a954d5d0aab', 'v51248c86770d4d', 'va3742e70410bbd', 'v1121d032f4d638',
  'vd49cae164a3f2c', 'vce2346c0da2ecc', 'v78e3484d1c1b7a', 'v756d32b5ba59fb', 'v437af632ccd4a1', 'v7ff12419ccf515',
  'v46a27ee26f3547', 'vdcc0e0af6312e6', 'vc04f71abab0594', 'vfa232570db7bbe', 'v33f00d0a53b587', 'vfe79651ddecf9d',
  'vaeebb817e75b12', 'v180825056a0044', 'v8a0ab34cc3fbe3', 'v4c5a79faec7add', 'vb04ff4dfa72db1', 'vf7e5534ae964bb',
  'v090a9d44aca762', 'v5b4774c8aab53a', 'v4015ecea79a2b0', 'vd30f69217fdf30', 'vc85ea241fbf37f', 'v681ff0fbb792d4',
  'v391ca1082359da', 'v2b5e39b09c7627', 'v04a46297c1d8ff', 'v9517a5dd5ff9f2', 'v9d691c77158bf2', 'v432f5394cddef3',
  'vc91018b518ce3f', 'vd5832bf987299f', 'vf9997a6717af12', 'v67ea91bbbe802e', 'vbaf41ac1464d8f', 'v82ffa430798522',
  'v9964a077b69707', 'v8509bb5b4bd7e0', 've6ee361d50e09b', 'v96b8899a2b53b8', 'v1b08830d81cd5c', 'v3c87a6c0eeebe2',
  'v048787313e1c6e', 'vc60cd1d5995ae6', 'v710f18e6b00ebf', 'v2371bdf369066f', 'v806c2dee219c58', 'v2d36b4f6ed6739',
  'vaf95c1f0549f02', 'vbb181f1658418c', 'v7bd1c5740965bf', 'v36433e17db8cda', 'v60acb2e855ad48', 'v236c813cab917c',
  'va2429b246f1f90', 'v904fa666abc197', 'vd292c3037ed3b7', 'v88fc51f982145b', 'v8b457c9e50163f', 'vd2de5173af836b',
  'v24525970b07961', 'v0eb4c7486fe2fc', 'v854f4a4258fce6', 'vde3a721695f55d', 'v7e856a37060190', 'vab5aedd00763ed',
  've7afaf56aec711', 'vc4a717aa67f78c', 'vad945b5b3e5199', 'v7f683a6e55f516', 'v24856b6f7762cc', 'vf724b58afb546b',
  'v5110f7cac94304', 'vf04629991cd4a2', 'vd07fdfbc8c577f', 'v265fa2f8c06fe7', 'v5eea4e76e92666', 'v4194ba9ca23b5c',
  'vf13511f621bd70', 'v671eae95c4a3fc', 'vbd9b13dc4e5057', 'v30d3619e9c2286', 'vecc0c2cd3a1615', 'vc99da0ef9f331d',
  'v35960510c32704', 'v39d134d9e78eed', 'vfbdbd5f10cba74', 've278a127f315d9', 'v00f6f30efc0932', 'v3916dfeb34be08',
  'vf0b665867ab933', 'v9279b9d0b168b1', 'vfaf69db53b0631', 'v7d4538184e85bb', 'vb0853103c84af1', 'v2d3d3cb858ae1b',
  'v1e8a840d71e8e0', 've6d75358107340',
  'vfd485b3cc05778', 'v250f6159c7dfd8', 'v0829c27c9b87dd', 'v355e2744ab89c8', 'vae010db97a1049', 'vebf5ffef37374f',
  'v42b9f5ff582c99', 'v71fcde5c84731c', 'v80674e56b3e41d', 've080f231e77272', 'va611c21850aa5a',
];

if (RARE_FINDS_REC) RARE_FINDS_REC.intro = 'Every film in the house whose own hunt record proves it rare, gathered from every shelf into one place, rarest first. A film stands here only on evidence — two or more marks of rarity in its provenance: a vintage print, a full feature where shorts rule, a title barely carried anywhere, a circulation so low it nearly vanished. Each one keeps its home shelves too; this is their common room. Nothing is here on a nickname; the evidence is in each film\u2019s record.';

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
  { slug: 'taboo', name: 'Taboo', kind: 'movies', note: 'The classic line stands complete as the sources carry it — Volumes 1 through 5, the last two found by hunt-33 and passed through the house\u2019s gates on Dec 1 (build .40).' },
  { slug: 'aunt-peg', name: 'Aunt Peg', kind: 'movies' },
  { slug: 'devil-in-miss-jones', name: 'The Devil in Miss Jones', kind: 'movies' },
  { slug: 'debbie-does-dallas', name: 'Debbie Does Dallas', kind: 'movies' },
  { slug: 'behind-the-green-door', name: 'Behind the Green Door', kind: 'movies' },
  { slug: 'insatiable', name: 'Insatiable', kind: 'movies' },
  { slug: 'deep-throat', name: 'Deep Throat', kind: 'movies', note: 'The second film\u2019s place stands open: the only print the sources surfaced for it (a ten-minute scene print trading on the name) passed the gates as a film on Dec 1 and shelves as a standalone — a marker alone does not make a scene print a feature installment, so it takes no place here.' },
  { slug: 'emmanuelle', name: 'Emmanuelle', kind: 'movies', note: 'The second film\u2019s place stands open on the same footing as Deep Throat\u2019s: the print the sources surfaced under its name is a scene print, not the feature, and shelves as a standalone.' },
  { slug: 'pirates', name: 'Pirates', kind: 'movies', note: 'Part 2 — the full feature, 138 minutes — was found by hunt-33 and passed the house\u2019s gates on Dec 1 (build .40); the run stands on Parts 1 and 2.' },
  { slug: 'barefoot-confidential', name: 'Barefoot Confidential', kind: 'movies', note: 'The run stands complete as the sources carry it: Parts 20, 40, 60, 68 and 79 are the only numbered installments of Barefoot Confidential on any of the house\u2019s sources — a dedicated hunt proved no other part was ever carried there, so nothing is missing that the record could fill.' },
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
  { slug: 'chica-webcam', name: 'Chica Webcam', kind: 'movies', note: 'Volume 1 was found by hunt-33 and passed the house\u2019s gates on Dec 1 (build .40) — the run stands complete at Volumes 1 and 2, as the sources carry it.' },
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
  { slug: 'blacked-obsession-kendra-sunderland', name: 'BLACKED — Obsession (Kendra Sunderland)', kind: 'movies' },
  /* build 2026.11.30.31 (hunt 30): the series-completion haul.
     Membership is each record's own S{season}:E{episode} marker,
     exactly as hunted — places stand in (season, episode) order
     and every gap, episode or whole season, is marked, never
     renumbered. Bratty Sis and MomsTeachSex stand from the
     earliest season the sources carry in verifiable form; their
     Season 1s are four-pass not-founds and their pages say so.
     Step Siblings Caught stands on its one verified Season 1
     episode under the My Family Pies precedent. */
  { slug: 'bratty-sis', name: 'Bratty Sis', kind: 'show', note: 'The Reel\u2019s run of Bratty Sis begins at Season 2 — a single Season 2 episode (E5) reached the Reel in verifiable form at the Dec 1 gating (build .40), and the run stands from Season 3 in force. Season 1 does not exist on the house\u2019s sources in any form a record will vouch for: the eight Season 1 prints hunt-33 staged were judged at the Truth gate on Dec 1 and every one failed it — the brand unvouched on the record\u2019s own tags, or the print a POV repost under Steven\u2019s standing exclusion — so no Season 1 place is filled, and none is renumbered over.' },
  { slug: 'moms-teach-sex', name: 'MomsTeachSex', kind: 'show', note: 'The Reel\u2019s run of MomsTeachSex begins at Season 7 — three episodes of Seasons 7 and 8 reached the Reel in verifiable form at the Dec 1 gating (build .40), with four more episodes filed from prints the house already held. Season 1 was hunted the same way, more than once, and does not exist on the house\u2019s sources in a form a record will vouch for: its three staged prints were judged at the Dec 1 Truth gate and failed it the same way Bratty Sis\u2019s did, so the run starts where the verifiable record starts, and says so plainly.' },
  { slug: 'cathouse', name: 'Cathouse', kind: 'show', note: 'HBO\u2019s Cathouse \u2014 the Moonlite Bunny Ranch, filmed as it worked. Steven named the premium-cable series for the Reel on Dec 17, 2026, and the hunt found nine episodes the sources could vouch, standing in their places: Season 1, Episodes 1, 5, 8, 9 and 10; Season 2, Episodes 2, 3, 5 and 6. The places with no vouched print stand open on this page as gaps, never papered over. Real Sex \u2014 the first series named in the same hunt \u2014 could not be vouched in any index the house searches, so it does not stand on the Reel; the hunt says so plainly rather than fake a shelf.', gaps: [] },
  { slug: 'step-siblings-caught', name: 'Step Siblings Caught', kind: 'show', note: 'The run stands on Season 1, Episode 9 — the one episode the sources carry with its place on its own record, verified through the Pornhub fallback. The eight places before it stand marked as gaps, the way My Family Pies stands: a season stands on the episodes that verify.' },
  /* build 2026.11.30.32 (hunt 32): the numbered-volume lines the
     audit found standing in the house's own records — each line's
     held volumes take their places on their records' own title
     markers. A line's `gaps` names the volumes its numbering
     implies and a hunt has already sought: those places render
     as honest gap markers on the series page (the episodic
     pattern of builds .27/.31, carried to these short runs).
     Lines whose numbers run sparse by nature carry no `gaps`
     and keep the standing rendering — a place, not a promise. */
  { slug: 'dp-dolls', name: 'DP Dolls', kind: 'movies', gaps: [], note: 'The run stands complete as the sources carry it: Volumes 1–4 are every volume of DP Dolls the sources hold — a hunt for a fifth volume found nothing, so nothing is missing that the record could fill.' },
  { slug: 'cream-queens', name: 'Cream Queens', kind: 'movies', gaps: [], note: 'The run stands complete as the sources carry it: Parts 1 and 2 are the whole run the sources hold — a hunt for a third part found nothing, so nothing is missing that the record could fill.' },
  { slug: 'demon-in-pants', name: 'Demon In Pants', kind: 'movies', gaps: [], note: 'The run stands complete as the sources carry it: Volumes 1 and 2 are the whole run the sources hold — a hunt for a third volume found nothing, so nothing is missing that the record could fill.' },
  { slug: 'house-of-ass', name: 'House Of Ass', kind: 'movies', gaps: [2], note: 'Volume 2 was hunted on all three of the house\u2019s sources and not found on any of them; its place stands as a gap, honestly marked, until a print surfaces.' },
  { slug: 'black-cherry-co-eds', name: 'Black Cherry Co Eds', kind: 'movies', gaps: [1], note: 'Parts 2 and 4 were found at the sources and passed the house\u2019s gates on Dec 1 (build .40), so the run now stands on Parts 2, 3, 4 and 5. Part 1 was hunted on all three sources and not found on any of them; its place stands as a gap, honestly marked.' },
  { slug: 'mmtn-megane-succubus-and-lotion', name: 'MMTN Megane Succubus And Lotion', kind: 'movies', gaps: [], note: 'Volume 1 was found at the sources and passed the house\u2019s gates on Dec 1 (build .40) — the run stands complete at #1, #2 and #3, as the sources carry it.' },
  { slug: 'american-ass', name: 'American Ass', kind: 'movies', gaps: [], note: 'The second volume found at the sources passed the house\u2019s gates on Dec 1 (build .40); the run stands on Volumes 1 and 2.' },
  { slug: 'cunt-gushers', name: 'Cunt Gushers', kind: 'movies', gaps: [], note: 'Volume 1 stands here as two scene records from the disc — both carry the volume\u2019s own marker in their titles, so they share the one place. The second volume passed the house\u2019s gates on Dec 1 (build .40), so the run stands on Volumes 1 and 2.' },
  { slug: 'kurea-hasumi-lesbian-uncensored', name: 'Kurea Hasumi Lesbian Uncensored', kind: 'movies', gaps: [], note: 'The second volume found at the sources passed the house\u2019s gates on Dec 1 (build .40); the run stands on Volumes 1 and 2.' },
  { slug: 'classic-retro-orgy-best-of', name: 'Classic Retro Orgy Best Of', kind: 'movies', gaps: [] },
  { slug: 'cum-catchers', name: 'Cum Catchers', kind: 'movies', gaps: [] },
  { slug: 'girlfriend-auditions', name: 'Girlfriend Auditions', kind: 'movies', gaps: [] },
  { slug: 'kamikaze-anal-cum-lovers', name: 'Kamikaze Anal Cum Lovers', kind: 'movies', gaps: [] },
  { slug: 'trailer-park-taboo', name: 'Trailer Park Taboo', kind: 'movies', gaps: [] },
  /* Build .40 (the Dec 1 gating): hunt-31's three unnumbered feet lines
     stood on the records the sources vouch for, and hunt-32's eight
     beginnings-found volume lines stood on their first volumes. An
     unnumbered line's films carry no places, so they claim none. */
  { slug: 'foot-fetish-daily', name: 'Foot Fetish Daily', kind: 'movies', note: 'An unnumbered line — its films carry no volume numbers on their own records, so they stand as members of the line in the order they landed, claiming no places. The line stood at the Dec 1 gating (build .40) on 52 records the sources vouch for.' },
  { slug: 'love-her-feet', name: 'Love Her Feet', kind: 'movies', note: 'An unnumbered line, on the same footing as Foot Fetish Daily: its films carry no volume numbers on their own records and claim no places. The line stood at the Dec 1 gating (build .40) on 24 records the sources vouch for.' },
  { slug: 'bratty-foot-girls', name: 'Bratty Foot Girls', kind: 'movies', note: 'An unnumbered line, on the same footing as Foot Fetish Daily: its films carry no volume numbers on their own records and claim no places. The line stood at the Dec 1 gating (build .40) on the two records the sources vouch for.' },
  { slug: 'abrindo-a-porteira', name: 'Abrindo a Porteira', kind: 'movies', gaps: [3, 4, 8, 12, 14, 16], note: 'A Brazilian numbered line that stood at the Dec 1 gating (build .40) on its first volume, the way every run in this house stands: only where the verifiable record starts. The run stands on the volumes the record vouches for; the missing numbers stand as gaps, honestly marked.' },
  { slug: 'ass-brand-new', name: 'Ass Brand New', kind: 'movies', gaps: [], note: 'The line stood at the Dec 1 gating (build .40) on its first volume — the only volume the sources surfaced in verifiable form.' },
  { slug: 'ass-cream-pies', name: 'Ass Cream Pies', kind: 'movies', gaps: [7, 10], note: 'The line stood at the Dec 1 gating (build .40) on its first volume, and the run stands on the volumes the record vouches for; Volumes 7 and 10 stand as gaps, honestly marked.' },
  { slug: 'internal-cumbustion', name: 'Internal Cumbustion', kind: 'movies', gaps: [6, 11, 12, 14, 16, 17, 18], note: 'The line stood at the Dec 1 gating (build .40) on its first volume, and the run stands on the volumes the record vouches for; the missing numbers stand as gaps, honestly marked.' },
  { slug: 'lewd-conduct', name: 'Lewd Conduct', kind: 'movies', gaps: [], note: 'The line stood at the Dec 1 gating (build .40) on its first volume — the only volume the sources surfaced in verifiable form.' },
  { slug: 'lots-of-loads-cumshot-compilation', name: 'Lots of Loads Cumshot Compilation', kind: 'movies', gaps: [], note: 'The line stood at the Dec 1 gating (build .40) on its first volume — the only volume the sources surfaced in verifiable form.' },
  { slug: 'ex-girlfriends-in-happier-times', name: 'Ex-girlfriends in Happier Times', kind: 'movies', gaps: [], note: 'The line stood at the Dec 1 gating (build .40) on its first volume — the only volume the sources surfaced in verifiable form.' },
  { slug: 'planet-of-the-gapes', name: 'Planet of the Gapes', kind: 'movies', gaps: [], note: 'The line stood at the Dec 1 gating (build .40) on its first volume — the only volume the sources surfaced in verifiable form.' }
];


/* Companies (build 2026.11.30.33, Steven’s order: "have
   collection by the company also nice"). A company stands
   here where five or more live films carry its name on their
   own records — the brand leading the film’s title as its
   attribution, the brand as the title’s trailing credit, or
   (BLACKED) the brand in the names of its standing series.
   Membership is the film-id list below, derived from the
   records by the audit’s own rules and re-derived by the
   proof suite on every run, so a filing can never drift from
   its evidence. A film files under a company IN ADDITION to
   its shelves, series and performer collection — nothing is
   moved. The audit, its rules and its near-miss roll stand in
   company-audit-33/ beside this house’s design files. */
const COMPANIES = [
  { slug: 'blacked', name: 'BLACKED', films: [
    've80d2757ab67fc', 'v1b207a9848b9c5', 'v748c76da99b7a0', 'v391f6bda743c4b', 'va6bd2c3006b006', 'v26d1a77dd8d974',
    'v787c7649fcc6d8', 'v8eb678ce83cd0d', 'v9997552af5425b', 'v70c3574333988a', 've1a8758c77b26e', 'vce33d0f8154dc2',
    'vb89d452ea934c0', 'vc6a5e83608950a', 'v20ea19918301f0', 'v23731eeceed157', 'vb8a6c416818289', 'v2bb9e1b16b9fde',
    'vb283ce8d2201ea', 'va5b5a127346b58', 'vf7293207637f00', 'vc90962bc5f2528', 'vcb75840a18b7b5', 'v140021006f04ca',
    'v2f6bfb4cb495e8', 'v6a58bd48582b4f', 'v234587dbf1ea85', 've7648bb83426a6', 'vf50e9b3b3722b4', 'vdf9dcdb8477af8',
    'v2ea4ccd3e0ade6'
  ] },
  { slug: 'fake-taxi', name: 'Fake Taxi', films: [
    'v45f16844d43335', 'v2b35306870529c', 'vb7921ce2955600', 'v493944ab9d5b41', 'v20b78dfac6e438', 'v5209ea1322ca16',
    'v8301a47d3256f3', 'v08445feca8e621', 'v0bd50ab3410a92', 'vd5e1e483249fec', 've872cfe4f7f63a', 'vf28d82ef35f93e',
    'v2f668d5572cdae', 'v1f5f958d7a0a9f', 'va5d865b84be0d1', 'v5388f30aa3069d', 'v4944f90ba27b53', 'vdbea069dc6b95c',
    'va204fae5aa5f6e', 'v74bf106bac8e20', 'vb5184c8097a4ec', 've06cbdcd4e7bbf', 'va14f5c0abb4376', 'v14e94888fc8bf9',
    'v55cb09b21688e6', 'vfcc4ea09b0b158', 'v199926ebf287e3', 'vaa63b0ec021ae8', 'vc5596660bc20d7', 'v5b828e54868ca9',
    'v184c152ec22906', 'v01f7d02e0089f3', 'v132614d039165e', 'v4749b5a792b197', 'vad13a6f38bee84', 'vadcfb0cf6fb71f', 'vae96a8f28eebf6'
  ] },
  { slug: 'public-agent', name: 'PublicAgent', films: [
    'va9a4f9ebf18c9c', 'v0c0e64ff00b830', 'v915de56e1ba721', 'v206d75eb1916cc', 'v50b3492d0ff0a6', 'v65c6c983286ae2',
    'v39525c139f8cbb', 'v17b754aba31841', 'vce15c7102cc89b', 'v55b80f746af54f', 'vfa9309918fc814', 'v572bcceabdcd33',
    'v22b96b37a3e9a8', 'vc89089d28639f2', 'v348515c8a51c03', 'vcb074984cb8d65', 'v8e21c3942d31de', 'v69853830d4fe6b',
    'vc63f0c953d2cc4', 've2cb7766d6920b', 'v689af8f32f907f', 've072e9ec3e6f75', 'vc7dee65332309c', 'vf47e1e26dfbb47',
    'vfbdbd5f10cba74', 'v24856b6f7762cc', 'vab5aedd00763ed', 'v5e50336d709866', 'vd082b7fae1c6e8'
  ] },
  { slug: 'bangbros', name: 'BangBros', films: [
    'v1cf38f9ee50ee3', 'v187c6edac6027c', 'v116bcbd52405e4', 'vbd57a4519534a1', 'v6a9c5f496da7c9', 'v7c85fe638a1bc7',
    'v702df65521af3f', 'v02ddd813b64768', 've5803186f8ee33', 'v41bd3b4c73fdee', 'v41b27185b942c2', 'vea3d576e5cac3b',
    'vb64cf9bc74b909', 'v5150cd034b0985', 'v7b378c5ae969e1', 'v2d2448a0b8c9e1', 'v11737a2d0651ee', 'v68216782934b9d',
    'v78d78c0cf16cd7', 'v9caf9a5fc50b01', 'v07cca9b2de2c01', 'v19d5d961625d51', 'v2c8e11ed1db93e', 'v3c2cfdf7af851a', 'v6a4aa6dfd2632f', 'v78046962f7a5e7', 'v8a35727e44fd94', 'vc46706f20061f9', 'vfb2c0e6c0b42f4', 'vc5fe4af79404d0', 'v2c3962cc534d9c'
  ] },
  { slug: 'massage-rooms', name: 'Massage Rooms', films: [
    'vf43a59a35fe662', 'v4e0477385d5744', 'v12283e4e66e055', 'v4d35ebff349ae0', 'vfdb4142f8e5998', 'vcdb8d13375ec9a',
    'vd785360edeb5ea', 'v72b4a94c383a66', 'v065ebc3ea0d185', 'v513a7a0fe42b0d', 'v803e0f51f8ab91', 'v59889f7109a4e1',
    'v702b95cf294f3d', 'v763ad0c28c1041', 'v94736fd77eafdf', 'v3865f107c11ac7', 'v2fbfc848e7edf8', 'v6de6a93d3c6236',
    'v48d12002a55654', 'v0541ca261203de', 'v0ee78d2bc70995', 'v253deee2e8a952', 'v81ca9453140eec', 'v8718ceef52b04f', 'v8c737db31ac864', 'v8cf600d04495f7', 'v947c740dcaf2ff', 'v9da9a446cbadf7', 'va8ca3b4490d0c9', 'vaec7a1f1679c46', 'vc3b29ae275e0b3', 'veb6e25dc36452e', 'vf28f6c34f62942', 'v0757454d569763', 'v07818cc65dcd5d', 'v0be89cc191cb66', 'v18c0f7c54c7db2', 'v1d08c30dd5133d', 'v1d7c4a9e7c30f8', 'v243f365faf3e26', 'v4d9a9c6dd9fb02', 'v4d9eeaada318bc', 'v5e18ad3ad4dec6', 'v9e45efa3eb5d55', 'va31aa6f6e3a3ff', 'vec3dca9e941494', 'vf421762408e668', 'v3141f64814550a', 'v94f2313ba7a3d9', 'va897ebc36d016c', 'vbd3e7be990fd11', 'vd4ed98235b91ba', 've1e54ba1ec9f24', 'vef53b07c5c3f48', 'v627c7071918f4e', 've6bd2dc689c556'
  ] },
  { slug: 'brazzers', name: 'Brazzers', films: [
    'vbde19fe3a0e46c', 'v3eb3d0e33cfab9', 'v8f5fa4dae1dc8d', 'v7b597b8f550d32', 've032aafcca4b32', 'v127e5cd4f62d47',
    'v492884d617f6ca', 'v153af9af140eee', 'v6f6f5e064c989d', 'v1a1dc7050551e4', 'v9e18cfc849ff50', 'v4d6f0b4dbe2535',
    'vc4a0b3dab6a646', 'v000dd4e70fe410', 'vaeb342ec7315b1', 'v16523a9333c3a5', 'vbfdd36ec85e21d', 'v23d163d5127c81', 'v4d8a278fc4863c', 'v90fdd0868a5da9', 'v9e5aa3de90d312', 'vb7580f42da4abc', 've4aa5f72e3a110', 'v72ba1017878de1', 'va98fb03a7b8103', 'vb44b66e9f3780e', 'vef64906075f055', 'vfc5c041ec0d80c', 'v094c43572f9ab9', 'v123759c23767dd', 'v18fe37cd1abe6c', 'v24ed485bfe017e', 'v2df11030b967cf', 'v310f0e3d3c79b2', 'v3d13587d2bfaa0', 'v54f4acd33dc808', 'v58c3f937b47117', 'v60fd4b56992fc7', 'v7e1cf076c5f096', 'v7f1b2e75b95dcc', 'v8a8566a7a9776e', 'v9560ca01f8986f', 'va4cbe0bf7e50e5', 'va613bc7695cbfe', 'vaa4050ec8e9c44', 'vbc904188fc0a9e', 'vc5a1fcc0ee7d36', 'vcc4ba384e88f07', 've0c2d01c9662ec', 've68cea76a21ed0', 'vf992506b7d4c2d', 'v41feb213f52041', 'v595b6586db8b9c', 'vc95817152a51c7', 'vfab68b00a91671', 'v742f3dcf7e16d2', 'v9a2f042c4782c3'
  ] },
  { slug: 'tushy', name: 'TUSHY', films: [
    'v1d6c5ea64543d8', 'vdec952db7f7ed3', 'vc9146f8eb1012f', 'v6f736977772919', 'v1a2194d7cf73ba', 'v43c0e8bad6c50c',
    'v7952a017333469', 'v6ad477dd966be0', 'vc3d834ab9be88f', 'v083234f7180cf1', 'v107f9c190ab32f', 'vae1a696f89aad8',
    'v017186032c625f', 'v308739c5a74c5c', 'v4e22133c3ad7e9', 've000050297b453', 'v45a05c5396ff8b', 'v8ececbc5fddf45', 'v9dc5a60174d259', 'vddaed9a5957d42', 'v0ce5866f6bade2', 'v26e8281e21488c', 'v473ae628588c04', 'vde47a2d5472ebb'
  ] },
  { slug: 'footsie-babes', name: 'Footsie Babes', films: [
    'v6488c4309af288', 'v03e551b6d1c342', 'v9753c41d9b35c4', 'v82a5ac1146e981', 'v6f5203739200b9', 'v333c104171beb0',
    'v965ef254d81fae', 'v838bb42fe807e9', 'vc8357d979f1b58', 'vb22d9e34993bec', 'v2d6230216864cc', 'v5d3c5e868bab65', 'v0aed7db9ce17b5', 'v8a261315f4ccd8', 'v9426d360759dd4', 'vd573e3b50c436f', 'v02de4cf816366d', 'v04bffa5060298e', 'v1b098c83a97636', 'v2fd6981c5d5bde', 'v36fc9f8e4d7a18', 'v60d7920680db21', 'v689383c254e6b6', 'v7d43d9d475cc24', 'v80c7d0d08d57e4', 'v8e10dfc30fe491', 'v90f78851b236b3', 'v9f529a19ca16ca', 'vaf3d5f729d6ee6', 'vb85ad8f322c27c', 'vcab4a8067f8ffd', 'vcf4eb9e03fad74', 've3e75abfd465db', 've634b7e91cc7a9', 've6b1b8c9869a6f', 'veab461fc959705', 'vfe538caa98b3dc', 'vff34b42de2547d', 'v018842f5f841e9', 'vc7a3d3f254c07f'
  ] },
  { slug: 'pure-mature', name: 'PureMature', films: [
    'v1d43bdfea65c80', 'vd5097ed1adb4d8', 'v3f34e298273a21', 'v08aa958b7c4d1e', 'vf5fa7d63ee3659', 'v2f98752aa2563a',
    'v5aa07189b10f03', 'v37245467f578f4', 'vf3a0ae65339540', 'v9d41aaebad717f', 'v2b420f776b0efc', 'v8e23479195cdf5', 'vcf6cdeeef67d73', 'v3276e957e86398', 'va99a589b77e069'
  ] },
  { slug: 'property-sex', name: 'PropertySex', films: [
    'v60483321957e8f', 'v6b991134dfb579', 'vb3d6571d0e7e2e', 'v6238dd0c708d0b', 'v4ca72bfc542f31', 'vdc8a1431cf5539',
    'v44de02fcc84bf4', 'v5df6d522ea4010', 'v904fa666abc197'
  ] },
  { slug: 'vixen', name: 'VIXEN', films: [
    'vb83903ed7c452b', 'v2288931fc24e08', 'v0eded736342845', 'v0f89a2fa1ec3e7', 'vb1d80c6903273c', 'v5f9dad81f1e5eb',
    'v19e3bf52902c29', 'v3868d4bd0d2b5f', 'vd7fae0abad755b', 'v3fb04a356d6ce1', 'v4428fb9d426e7d', 'v50aec1c83bcdd1', 'v8bb80cef39e63f', 'vcee371eae9ab8c', 'vf6bc33955f1518', 'va99daf8ed39837', 'v87a89b87398ef4'
  ] },
  { slug: 'reality-kings', name: 'Reality Kings', films: [
    'ved64eb38931a01', 'v4f6249810139a5', 've42a2fc00dfcf1', 'v7c8f66a820ee87', 'vac91d6177c50a2', 'v696e285e84c63c',
    'v4ebce9ee51914d', 'v09e67ccbc048d9', 'v2582d19493a62b', 'v7b52fbf6ee95b5', 've8c13525f3e058', 'v429911420f1d9e', 'vef6076f4994f35'
  ] },
  { slug: 'adult-time', name: 'Adult Time', films: [
    'vb25f7086a3ab67', 'v81c183ebde1566', 'v880d0f0bb50939', 'v58391f4ab66be7', 've49598cc157afb', 'v765867221228f6', 'v37be63c95e8e3d', 'vc15ae5a42b669c', 'vfa4a2d386957d5', 'v83d37b15bca1ed', 'vbc3d8a85ce7d7d', 'vd17c5b80a4a608', 'v092b445edbde5f', 'v0c87b9f77498c9', 'v11303729407808', 'v1255e6cc3bd693', 'v18cddc260d5c65', 'v2b781195287086', 'v3bd05a1955ba86', 'v3fc69404c15888', 'v3fd3b6a20daba6', 'v4b457dbd0b79f4', 'v55d31961890776', 'v65cbabd30eecfd', 'v69d600ff4d97fe', 'v6aef9da78f6929', 'v6b82f5ef835291', 'v6c43241e19a315', 'v6dfc5b35aea2bd', 'v743bafee0a2cb8', 'v7bcb0d7e9d3eac', 'v7c6e5bc73a71b3', 'v7e6f606d9a4486', 'v94b72fdb917612', 'v988fe0ccc1f6dc', 'v9d0e076a492c89', 'v9efdf85cd4df20', 'v9f354ebca755c7', 'va2eddc3c0e69d7', 'va44fc2f274df66', 'vb28486f82b5fd5', 'vb82057dcb3b3e0', 'vb94bac25e0d89b', 'vbc7007f53c65f6', 'vc22ac8bf33ef93', 'vc3e5ef5096920c', 'vc749cff841df45', 'vc9bedbedf5b66a', 'vcc55e5d139cd68', 'vcd07cf3e2de911', 'vd07efae609c46d', 'vd35fddb70e3801', 'veb29e300025637', 'vebef5d01c6012b', 'vf123639e8926b1', 'vf3455cf028e12f', 'vf8d01a553fe6fb', 'vfb52d5c3c16eb1', 'v26cb78d098566a', 'v8c446da4f88302'
  ] },
  { slug: 'girlsway', name: 'Girlsway', films: [
    'v089a89d1bad663', 'v12621b0e6dfaf7', 'v9aa1403b6fa624', 'v42948bd32ed478', 'vb9500347e49355', 'v78ec1116de3636', 'v00b16fc6c31a97', 'v01fdfa91c0d0e3', 'v0278e626fe0a08', 'v03751bdddb4cd2', 'v049131109403ac', 'v057ffb08aecc20', 'v07f1336ac334e0', 'v08799503593bd4', 'v08d1bec40b60db', 'v08d30b3cd274df', 'v0ab13a9d3f0d15', 'v0acc0a0a560499', 'v0c873229f70f58', 'v0ce71009e57514', 'v0dcc5636f263d8', 'v0ee50aec3dd071', 'v0ef245f6bb4d3c', 'v10bb1dbc2e2560', 'v1113c2e1a0ca9d', 'v11db7415506de4', 'v124cba37615d0e', 'v12f2c16c0ecdd9', 'v12fedcb2691dfe', 'v13844394571ed5', 'v152091ef1a87e1', 'v15833251af9e46', 'v15e3d0b21aa2cb', 'v173b4f31845440', 'v17ca1e30550b0b', 'v19299dc2b719cc', 'v1b2041c5055aaf', 'v1c437dba8a42eb', 'v1c841cdebaf225', 'v1ed151709bb6e5', 'v207d6b9effc5e4', 'v215275f5a46e79', 'v21653916f01c40', 'v2165c576813bae', 'v21eec707c5f338', 'v227e89ed4c81e9', 'v22b60fb2b93bb9', 'v22c6e0072576f4', 'v23a8884db8dd04', 'v272f4142e0542d', 'v2918a3f7ac405b', 'v2b997dbbbd0c69', 'v2bd2c717dfea51', 'v2be242522113c8', 'v2bea06e7fc3eee', 'v2c0217802d6199', 'v2c4268c4e0730f', 'v2d16a9aecb89bb', 'v2d35885ea67828', 'v2df3c49cf191c7', 'v2e751743f815c0', 'v2ec1647ca244d0', 'v2ec917b1446f42', 'v2f4e8e11f23b87', 'v3099ae750b67dc', 'v31875e0c4fff9e', 'v32bd47bed47323', 'v32f27ce33871cb', 'v33334d68bc49d3', 'v337e50c0b6d1dc', 'v33878d42f61d18', 'v3415f396563df0', 'v34e1bbf232212c', 'v35b8aab5555580', 'v3623a4b8ea2a89', 'v37b0ba97e3231a', 'v38bf31664dabcd', 'v39b6e9259b9a7a', 'v3a88bd27b1ad13', 'v3b2c2bee2cb769', 'v3b8a33d1def86f', 'v3bc88b3b166559', 'v3c0026a3678772', 'v3c15d7abc3c497', 'v3c5d077c07903c', 'v3caf7f4ee86dee', 'v3e0c7db4ebe7c4', 'v40c24260edf3ae', 'v4206c197345ed2', 'v446fef6cc2f075', 'v451a924fccc2bd', 'v4588c298375e24', 'v468b5c827c66e3', 'v47bbbdd8930d47', 'v47f5d80fe27dd6', 'v492347c0f03c1b', 'v4af251206aa9a6', 'v4b8c8a4dfce12b', 'v4ca75adc537c0c', 'v4cff43510b4440', 'v4e8876e3afebc9', 'v4eaeaf3430a0d5', 'v4eb4b80410a577', 'v50df3a1e8b004e', 'v5279569f981947', 'v531eb4b86d16ea', 'v54783181d471f9', 'v55137a7081226a', 'v55b01773c8451e', 'v56031a5e86d455', 'v563103078bdcc8', 'v590bb405e17fe7', 'v5928f2bc5914cc', 'v59335055124d67', 'v5945f23feb34c6', 'v5947d3000a099f', 'v5a1f32e2901897', 'v5a67bd1ae22237', 'v5c45173f2797c5', 'v5cc0507ffc3e79', 'v5dd8e57ae864a7', 'v5eda77a522b9cd', 'v621abb29153510', 'v622db58d77d476', 'v62459f5208db63', 'v659dc6d83f07be', 'v67075adac10ddf', 'v68536fbb5ae457', 'v6aa56c3725d682', 'v6ac0a3462aacf6', 'v6aee64062e3a37', 'v6babd72cbc89d0', 'v6db681bb622a91', 'v6e9c177e595d58', 'v6edc8c60f129b6', 'v6fab953e1624df', 'v70f81e74f40d15', 'v71de5bb6c5682c', 'v751e9e04f923bf', 'v752aaab381e032', 'v760b5e5b0b8900', 'v765fe64828d9bd', 'v7771a8ba2a8004', 'v78522a39c12ca0', 'v788ce2132a3335', 'v7897fbd07a4f23', 'v78bbc21c2c5ef8', 'v79802c4ff5f296', 'v7abe88a697c593', 'v7b25decd74170c', 'v7b3645855e5bdb', 'v7bad3deb4cbf98', 'v7c9a6ef6f7612e', 'v7e29ca7760129b', 'v7f3358874890c6', 'v7f4cf3e33b2f01', 'v7f6cf00052c4b4', 'v7faf22eb8c99f1', 'v80610d222d495c', 'v80913c06ebd38c', 'v8196fe539cd141', 'v81b467e52f258c', 'v828f22f52574b1', 'v83592e2328c04e', 'v83d921934b4adc', 'v84e5802287a524', 'v858b4ed6a9d239', 'v85f72a7261880a', 'v8690cbc31cf49f', 'v86c794825d3a03', 'v86d5a0c1fe4540', 'v8812e0eab6eeb0', 'v881d229540714f', 'v8869fbac8abe63', 'v89c1b5dda1905c', 'v8a924f82fd4a13', 'v8a93016257533b', 'v8da5f4a2af1b2e', 'v8f16978e27bc20', 'v921858c2f016ed', 'v925e8516d0b4ad', 'v93ec0a96590d6b', 'v94ab5196c6aab4', 'v94e76e5712c839', 'v9611dba58a5c43', 'v97ad28b14579a7', 'v97bf29fd6c6fed', 'v983b3692deb051', 'v98900be5f0c6f5', 'v98a21a622bda7f', 'v98c1a7b82d524c', 'v98d31b68f967d1', 'v99037002fd1529', 'v9a0b27fea98374', 'v9a45f68c137f7f', 'v9a54f40bf99cbf', 'v9bcb77929d1db9', 'v9cf496f8e16ca6', 'v9d8c39816a41e7', 'v9db20becede0ee', 'v9e0f1f6c046c1c', 'v9e7cb71e1a897b', 'v9fcf067e9199c7', 'v9fd00689ca2e83', 'va0509fe59c61ab', 'va0bd85f39584dd', 'va1052986547082', 'va23604c5f11191', 'va248fbb07d934f', 'va2db1fe0acb59b', 'va3ec10cb8488c9', 'va3f0bb1430e2cc', 'va4443eeab31f2a', 'va5c893bba2225e', 'va64e1d3b2fd5e8', 'va78c9f351ad711', 'va86c63fdc7b0d4', 'vaaa86df956ddcd', 'vab7b9f695d9124', 'vac243b2d0be3c7', 'vac3bdce2a9acad', 'vacdcf62218a451', 'vacff89a0c2367d', 'vad099ab4870418', 'vae0955f71adf40', 'vae34d406cd3da7', 'vae6c343ebc2260', 'vafa237eb79e4f6', 'vafe5fed624218f', 'vb11af0f83e56f3', 'vb12acaeecc94c3', 'vb183063c29c57e', 'vb286956cd4516b', 'vb2c9e9f3287c86', 'vb3d821660e0d75', 'vb3f07911b26661', 'vb5726c6e53c379', 'vb7ca9e552f53bf', 'vb85f1bcab1b6b7', 'vb87e4153aea218', 'vb9ee9985440584', 'vba3b8705160d96', 'vbbcc27d4f8c7ab', 'vbc6d83fe7f1c6d', 'vc05dedbe116cd6', 'vc1273c1acd2a3f', 'vc1572cd2142cbb', 'vc1c38f85e44288', 'vc271b92e81f4ed', 'vc2ba5306b76b5d', 'vc37ead7f7276a3', 'vc38a3838ddb768', 'vc3c4bb3b926dc0', 'vc3e7039d6e0691', 'vc43a8b5dce53b0', 'vc49771b5edf461', 'vc5944628880954', 'vc71124e28cce77', 'vc8200233f27cdd', 'vc88aae2527c908', 'vc95fa72ca8c88b', 'vc9b1bac8b657ed', 'vcd4c79cbd885d3', 'vcec68c7eab7b50', 'vcf562de7ed9b69', 'vcf80cae8bfe534', 'vd0557b9c0fe2ea', 'vd0cf354c69c1aa', 'vd7a76dc240cfb5', 'vd870b34b7080ca', 'vd92a07800366af', 'vd94e1e272143c4', 'vd9f4e803bb437c', 'vd9f58c96bb9609', 'vda8d13b0989410', 'vdc1fc13a31e257', 'vdc411d79bf413a', 'vddcc51a337802a', 'vddccc54bd653e2', 'vde530814673477', 'vdf8ffe52de342b', 'vdfa686a0465c82', 've0df0600ff823e', 've0f645cdb19e5b', 've2580afb8a5756', 've2629f3d7757df', 've2b0659a31b2fc', 've504c28c05cf28', 've5d4c2c4ff65c8', 've64e8812801ccf', 've6ff4df900ce7e', 've7d1481dbe617c', 'vea6cd455b8cefb', 'vea7d3316c0c663', 'veb7ef728b3ffaa', 'vebfa931a7dfb95', 'ved9bbeeb86144b', 'veede8d85a93ab6', 'vefde39bb947d8c', 'vf14098a482e995', 'vf173fe9189a3d8', 'vf1c8c49f0a44b2', 'vf2932d6e40af31', 'vf2933388ad88a8', 'vf2f326734e4e81', 'vf3510a9f9c611d', 'vf3598c210de151', 'vf474e7ccb559bd', 'vf52246a700957c', 'vf58380d1b82a74', 'vf5fb021610e382', 'vf62a943384f16a', 'vf6c6ab14c951a6', 'vf725f966e18346', 'vf8013ae309430b', 'vf8dd79b2652ba0', 'vf9153989eb5498', 'vf995de59d0941c', 'vf996c56fc652e2', 'vfa1a732b1ccaa3', 'vfa95f1662b6d9e', 'vfab0b4c2ccffac', 'vfad171cd64173f', 'vfbec0e17365bf1', 'vfc691605fdb3d2', 'vfd6af075448b77', 'vff50267f28ed35', 'v9e512db162fc47', 'vf0175a5af99cc0'
  ] },
  { slug: 'letsdoeit', name: 'LetsDoeIt', films: [
    'vbd399df814a694', 'vf1011fc8c213d1', 'v130f1441350b4c', 'v519cf7c1b1bead', 'vd76438f0049868', 'v468feb617c2318', 'v7218438cf0929d', 'v01a7955ddb0838', 'v6e301e0ac4e058', 'v71b5a3d5f21631', 'v97729f91b2f935', 'va208eccbc693c4', 'va6e6f12160552b', 'v32817abed59af4'
  ] },
  { slug: '21-sextury', name: '21 Sextury', films: [
    'v055e29f9b1adce', 'v19b1e102ab1fc2', 'v01554e3ab3e1dd', 'v88c7dbb8c70928', 'v8ef9643f196993', 'v44b47426cd0558', 'va509f4b463fac6', 'vca8afed7e6093c', 'vcfd9bc5673bd49', 'vd536b79134430e', 'v5b15a39eb028a2'
  ] },
  { slug: 'moms-bang-teens', name: 'Moms Bang Teens', films: [
    'v304ad27e1fceb2', 'vff7aed17d32ec0', 'v35525d546dd527', 'v5b98e2180fe094', 'vee73ab26c00f5b'
  ] },
  { slug: 'twistys', name: 'Twistys', films: [
    'v525ba996f44bca', 'v127ea75c3aa0be', 'v00dae534613823', 'v2d7929c958187b', 'veda8570f03983f', 'v04c1a6c5815582', 'v08c1bd6590b3c4', 'v0ade59e43be2b2', 'v19676fb2d3e9ee', 'v35713c143f0b2a', 'v3e482c43874818', 'v41c6d850053c57', 'v6e46454bc6754d', 'v74c7f3a43cf12a', 'v80ced64564f607', 'v9e076f6d61cb50', 'vb2b86965b8a1b9', 'vb4d619b60f1cf3', 'vc09627d4d76610', 'vc8eb4e05e51b16', 'vd1d90928de6e18', 'vdd054676fcd97c', 'vec9c78dd47965c', 'vffcb48ccfdc686', 'v0c47b74b79c732', 'v107c2e585ccdb2', 'v10b3827a7aaccf', 'v1fd124b86fd52a', 'v2072825901ef42', 'v2348f0f9d9c4d6', 'v239913639d514c', 'v27f53563ab56e3', 'v2b9738cb3b4918', 'v2d8463e6d53c63', 'v2ea1146fb81172', 'v3173dd0448024b', 'v32a9da1ad772a4', 'v33c03a9df51acb', 'v36416f0745c0f7', 'v45126b54bed15d', 'v48488478ec7add', 'v48737f6c78bd3f', 'v498c67fca858b0', 'v4a0ca6299385e9', 'v4da53deb43cf75', 'v5a7d377fbd5ba1', 'v5c007bf0a41d1d', 'v5d7bb5d8996138', 'v5f0337c24e11f1', 'v6150428ccf04ad', 'v6340ff16f7a6d6', 'v66a6aa914640c8', 'v68db2f42e7453e', 'v6a536ef6f22345', 'v7061736396c283', 'v70f79f66d202b8', 'v755bee94561c00', 'v81485c4d25ddb0', 'v83c0b7e7677911', 'v84e00c716a808c', 'v9eddee240ce1c9', 'va2f679ecfa61f3', 'va610861e6f02b2', 'va9547dee7ec376', 'vac3f0dbdd118bc', 'vac43059d6b4dd8', 'vb0b8cdbcf1d2aa', 'vb0fd4e994607a9', 'vb589948ff51ed2', 'vb9e4bee407c649', 'vbb085ee0a4bbb9', 'vbd292a099a31fd', 'vbe0e3a608917c5', 'vbe8df5e28aaccb', 'vc10f49434b2c3c', 'vc1dbd051609eff', 'vc27e094e63e4da', 'vcc525108cbf12b', 'vccf25934b1c62e', 'vcde520506accbf', 'vd14f1f8cc1b852', 'vd2e1656976db17', 'vda9216929d0493', 'vdb42fce219967d', 'vdc637e87ec3063', 'vdd84238739bd60', 'vddd986db9cc9c7', 've15a013a8eeb7c', 've44283cb79e1bf', 've817313acabdb8', 've86a4d95eacf45', 'vee4a994110a394', 'vf50508e05f0292', 'vfb7eadc71b2908', 'vfe3cd9a9238b15'
  ] },
  { slug: 'whiteboxxx', name: 'Whiteboxxx', films: [
    'vbd399df814a694', 'v8444283a75b4af', 'vf1011fc8c213d1', 'v962477267745bf', 'vd76438f0049868', 'v1eaf44613af881', 'v794a62819d64f0', 'vb84dc30a5c4642', 'vc6fcff24a97765', 'vf04c763ee44856', 'vf0a731c9476175', 'v4077963b4b1d90', 'v5ef553e309be95', 'va208eccbc693c4', 'va6e6f12160552b'
  ] }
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

/* Complete collections (build 2026.12.15.55) — Steven's order of
   2026-12-15: "When you get all of a model's films put a notice
   on it please." A model is entered here ONLY when a hunt record
   in this workspace affirmatively establishes that her or his
   full findable filmography under the house's gates stands on
   the Reel — the record itself must say the hunt closed with
   nothing findable left out. A big film count is NOT evidence,
   and a hunt that names even one findable film left off the Reel
   (or still in flight) leaves the model OUT of this table. Each
   entry carries its evidence, the way MODEL_FACTS carries its
   sources. As of this build the table stands EMPTY, honestly:
   the Ginger Lynn hunt (hunt-ginger-lynn-2026-12-14/RUN-RECORD.md)
   documents a findable feature — "Ginger" (1985) — that no gated
   print could shelve, and the Marilyn Chambers hunt
   (hunt-marilyn-chambers-2026-12-15/) closes by naming two of her
   features no hunted index carries. No other model has a
   filmography hunt record at all. The notice renders on the
   model page from this table alone; an empty table, no notices. */
const COMPLETE_MODELS = {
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

module.exports = { BUILD, SETTINGS, ROSTER, RARE_ORDER, PERFORMER_HUNTS, SERIES, COMPANIES, MODEL_FACTS, COMPLETE_MODELS, CATALOG, MEMBERS };
