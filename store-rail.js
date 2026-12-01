'use strict';
/* THE VELVET REEL — store-rail. The data behind the home page's
   "New from the Store" rail (build 2026.11.30.37, Steven's order
   2026-11-30: "Add all new ones to the reel also" — extended the
   same night: "add ALL to the reel", the rail carries ALL of the
   night's releases). The Reel hosts no audio and sells nothing:
   each card is the keeper's own audiobook cover, its title and
   its price, stepping OUT to its Payhip page — the Ember door's
   spirit, in a rail.

   HOW TO ADD A CARD: add ONE entry to STORE_RAIL below (title,
   kind, price, url, cover) and, if its cover is new, one source
   line in ../build-37-store-covers.py + a re-run of it (that
   regenerates store-covers.js). An entry renders ONLY when its
   url is a verified-live Payhip page — url: null means "not yet
   verified; do not render". No placeholder or guessed links,
   ever: a card joins the rail the night its page verifies, by
   filling in its url and nothing else. Entries stand in release
   order; new cards append in the order they verify.
   VOLUME entries also carry members: the cover keys of ALL the
   singles inside the volume, in book order (build 2026.11.30.38,
   Steven's order: "Be sure that they have all their volume
   covers also all their single in their too" — The Mint's law,
   carried here). A volume card renders its members as a cover
   strip under the card; singles and box sets carry no members
   and stay single-cover. Member keys are <volkey>-m<NN>,
   generated with the covers (see ../build-37-store-covers.py). */
const STORE_RAIL = [
  { title: 'What the Silence Filed — Part 1', kind: 'The Chain · Horror', price: '$5', url: 'https://payhip.com/b/xqNYe', cover: 'silence-filed-part-1' },
  { title: 'What the Silence Filed — Part 2', kind: 'The Chain · Horror', price: '$5', url: 'https://payhip.com/b/HY5Nu', cover: 'silence-filed-part-2' },
  { title: 'What the Silence Filed — The Complete Chain (Parts 1 & 2)', kind: 'The Chain · Horror, both parts', price: '$9.99', url: 'https://payhip.com/b/AsX5n', cover: 'silence-filed-complete-chain' },
  { title: 'Leave a Light', kind: 'Starlight Diner — Season 1, Episode 8', price: '$5', url: 'https://payhip.com/b/XhT9D', cover: 'leave-a-light' },
  { title: 'Almost', kind: 'Velvet After Midnight — Season 1, Episode 7 (18+)', price: '$5', url: 'https://payhip.com/b/lKpLz', cover: 'almost' },
  { title: 'Yours, After Midnight', kind: 'Velvet After Midnight — Season 1, Episode 8 (18+)', price: '$5', url: 'https://payhip.com/b/A5NSt', cover: 'yours-after-midnight' },
  { title: 'Daily Horror — November 2026 · Sound Horror · Volume One (Books 25–29)', kind: 'Daily Horror — the November volumes', price: '$9.99', url: 'https://payhip.com/b/7qZrX', cover: 'daily-horror-nov-vol-1', members: ['daily-horror-nov-vol-1-m01', 'daily-horror-nov-vol-1-m02', 'daily-horror-nov-vol-1-m03', 'daily-horror-nov-vol-1-m04', 'daily-horror-nov-vol-1-m05'] },
  { title: 'Daily Horror — November 2026 · Sound Horror · Volume Two (Books 30–34)', kind: 'Daily Horror — the November volumes', price: '$9.99', url: null, cover: 'daily-horror-nov-vol-2', members: ['daily-horror-nov-vol-2-m01', 'daily-horror-nov-vol-2-m02', 'daily-horror-nov-vol-2-m03', 'daily-horror-nov-vol-2-m04', 'daily-horror-nov-vol-2-m05'] },
  { title: 'Daily Horror — November 2026 · Sound Horror · Volume Three (Books 35–39)', kind: 'Daily Horror — the November volumes', price: '$9.99', url: null, cover: 'daily-horror-nov-vol-3', members: ['daily-horror-nov-vol-3-m01', 'daily-horror-nov-vol-3-m02', 'daily-horror-nov-vol-3-m03', 'daily-horror-nov-vol-3-m04', 'daily-horror-nov-vol-3-m05'] },
  { title: 'Daily Horror — November 2026 · Sound Horror · Volume Four (Books 40–44)', kind: 'Daily Horror — the November volumes', price: '$9.99', url: null, cover: 'daily-horror-nov-vol-4', members: ['daily-horror-nov-vol-4-m01', 'daily-horror-nov-vol-4-m02', 'daily-horror-nov-vol-4-m03', 'daily-horror-nov-vol-4-m04', 'daily-horror-nov-vol-4-m05'] },
  { title: 'Daily Horror — November 2026 · Sound Horror · Volume Five (Books 45–46)', kind: 'Daily Horror — the November volumes', price: '$9.99', url: null, cover: 'daily-horror-nov-vol-5', members: ['daily-horror-nov-vol-5-m01', 'daily-horror-nov-vol-5-m02'] },
  { title: 'Kanawa — November 2026 · Food · Volume One (Books 1–5)', kind: 'Kanawa — the November volumes', price: '$9.99', url: null, cover: 'kanawa-nov-vol-1', members: ['kanawa-nov-vol-1-m01', 'kanawa-nov-vol-1-m02', 'kanawa-nov-vol-1-m03', 'kanawa-nov-vol-1-m04', 'kanawa-nov-vol-1-m05'] },
  { title: 'Kanawa — November 2026 · Food · Volume Two (Books 6–10)', kind: 'Kanawa — the November volumes', price: '$9.99', url: null, cover: 'kanawa-nov-vol-2', members: ['kanawa-nov-vol-2-m01', 'kanawa-nov-vol-2-m02', 'kanawa-nov-vol-2-m03', 'kanawa-nov-vol-2-m04', 'kanawa-nov-vol-2-m05'] },
  { title: 'Kanawa — November 2026 · Food · Volume Three (Books 11–15)', kind: 'Kanawa — the November volumes', price: '$9.99', url: null, cover: 'kanawa-nov-vol-3', members: ['kanawa-nov-vol-3-m01', 'kanawa-nov-vol-3-m02', 'kanawa-nov-vol-3-m03', 'kanawa-nov-vol-3-m04', 'kanawa-nov-vol-3-m05'] },
  { title: 'Kanawa — November 2026 · Food · Volume Four (Books 16–20)', kind: 'Kanawa — the November volumes', price: '$9.99', url: null, cover: 'kanawa-nov-vol-4', members: ['kanawa-nov-vol-4-m01', 'kanawa-nov-vol-4-m02', 'kanawa-nov-vol-4-m03', 'kanawa-nov-vol-4-m04', 'kanawa-nov-vol-4-m05'] },
  { title: 'Kanawa — November 2026 · Food · Volume Five (Books 21–23)', kind: 'Kanawa — the November volumes', price: '$9.99', url: null, cover: 'kanawa-nov-vol-5', members: ['kanawa-nov-vol-5-m01', 'kanawa-nov-vol-5-m02', 'kanawa-nov-vol-5-m03'] },
  { title: 'Starlight Diner — Season 1: The Complete Season', kind: 'Starlight Diner — the musical, the whole season', price: '$29', url: null, cover: 'starlight-season-1-box' },
  { title: 'Velvet After Midnight — Season 1: The Complete Season (18+)', kind: 'Velvet After Midnight — the musical, the whole season', price: '$29', url: null, cover: 'velvet-season-1-box' }
];

module.exports = { STORE_RAIL };
