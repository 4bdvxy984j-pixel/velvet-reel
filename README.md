# THE VELVET REEL

An 18+ adult-video **discovery** house. It hosts, downloads, and re-hosts
nothing: a Scout finds films at sources that permit embedding (v1:
RedTube's official webmaster API), deep-scans every candidate through six
gates (Source → Truth → Quality → Life → Playback → Taste), and brings
only survivors to the keeper's deck. Approved films play in the source's
own embed.

**Membership is free** — free to join, no paid tier, no prices anywhere.
Members get profiles with private shelves: Favorites, Watch Later,
My Types (followed types reshape the home page), and Continue Watching.

## Run it

```
node server.js          # PORT env or 3000
node proof.js           # full proof suite (scratch data dir)
node run-scout.js 500   # a Scout round + pin survivors to catalog-seed.json
```

## Pieces

- `server.js` — the house: age gate, shelves, watch pages, members, deck.
- `scout.js` — the Scout + Deep Scan engine (daily cap 500 scans).
- `store.js` — state: memory + write-through disk; pinned boot seed.
- `seed.js` / `catalog-seed.json` — roster, settings, verified catalog.
- `render.yaml` — Render Blueprint (free web service).

## Persistence truth

Free Render has no permanent disk. State survives restarts on the
service disk; a redeploy reseeds from the pinned seed (roster, settings,
pinned catalog return; members and later approvals return when the seed
is re-pinned from the deck's seed download).

## Owner deck

`/deck`, opened by the owner key in the `REEL_OWNER_KEY` env var (never
stored in this repo). If the env var is unset, the first boot mints a
key and prints it once in the service logs.
