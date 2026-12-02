# Verdure — houseplant care app

A responsive web app (desktop, tablet, phone) to manage your houseplants: collection shelves, detailed botanical sheets, care planner with calendar and reminders, discovery with favourites/wishlist, and a profile with preferences. All data is persistent.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build in dist/ (static, host anywhere)
npm run preview    # serve the production build
```

## Installable app (PWA)

Verdure is a **Progressive Web App**: it installs like a native app on phones, tablets and computers — own icon, full screen, works **offline**, app shortcuts ("Today's care", "Add a plant").

- Offline: the whole app is precached by a service worker; species photos already viewed and the cut-out model are cached too. Your data lives in IndexedDB on the device.
- Updates install automatically the next time the app is opened online.
- Profile → **App** shows the install status and lets you **protect storage** (asks the browser never to clear your plant data).

### Put it online (needed to install it on a phone)

Phones only install apps served over **HTTPS**. The build is a static site (`dist/`), so any free static host works — no server needed (the app uses hash URLs, no rewrite rules required).

**Easiest — Netlify Drop (no account setup beyond a free login):**
1. `npm run build`
2. Open https://app.netlify.com/drop and drag the `dist` folder onto the page.
3. You get an address like `https://your-name.netlify.app` — open it on your phone.

Alternatives: Vercel (`npx vercel deploy dist`), Cloudflare Pages, GitHub Pages.

### Install it

| Device | How |
|---|---|
| Android (Chrome) | Open the address → **Install** button in the app (Home or Profile), or menu ⋮ → *Install app* |
| iPhone / iPad (Safari) | Open the address → **Share** → **Add to Home Screen** |
| Windows / Mac (Chrome or Edge) | Install icon in the address bar, or the **Install** button in the app |

To try it on this computer without hosting: `npm run build && npm run preview`, then open http://localhost:4173 in Chrome or Edge and click *Install*.

**Good to know:** each device keeps its own data (no account, no cloud). To move your collection to another device, use Profile → *Export a backup* then *Restore a backup* on the other device.

## Stack

- **React 19 + TypeScript + Vite** — component-based SPA, `HashRouter` (works on any static host).
- **Dexie (IndexedDB)** — local-first persistent database; live queries keep every screen in sync.
- **lucide-react** (fine line icons), **Manrope** (self-hosted font).
- **vite-plugin-pwa** (Workbox service worker, web manifest, generated icons from `public/app-icon.svg`).
- No backend required.

## Architecture

```
src/
  types.ts              Domain model (Species ≠ Plant: botanical vs personal data)
  data/species.ts       Curated botanical reference (20 species). Unknown = null, never guessed
  db/db.ts              Dexie schema (plants, species, events, reminders, speciesPrefs,
                        locations, settings, photos, media cache)
  db/seed.ts            Defaults + optional sample collection
  services/
    care.ts             Care engine: soil-check scheduling (season, room light, home
                        temperature, humidity), feeding periods, task buckets, projections
    botanical.ts        Species search: local reference + optional Perenual API import
    media.ts            Species photos from Wikipedia/Wikimedia (cached, rate-limited)
    reminders.ts        Custom reminders + browser notifications
    recommend.ts        Transparent rule-based recommendations
    backup.ts           JSON export/import, image compression
    cutout.ts           In-browser background removal + trimming (lazy-loaded)
  hooks/data.ts         useGarden() (all live data + computed tasks), actions
  components/           PlantArt (procedural cut-out plant illustrations), PlantVisual,
                        PlantForm, species sheet & carousel, task rows, modal/toast/heart…
  pages/                Home, Plants (shelves), PlantDetail, Care, Discover, SpeciesDetail, Profile
```

### Data model

- **Species** (botanical reference): names, family, origin, type, sizes, growth, light, temperature, humidity, draughts, development, toxicity, difficulty, pests, signs, problems, pro tips, care parameters.
- **Plant** (personal): unique id, name, species link (or free-text species), photos, cut-out photo, arrival date, location, height, pot size, notes, favourite, enabled care types, custom intervals.
- **CareEvent**: history of every action (water, fertilise, clean, mist, prune, repot, roots, rotate, pests, stake, humidity, soil check, growth log with new leaves/height).
- **Reminder**, **SpeciesPref** (favourite / wishlist), **Location** (with light level), **Settings**.

### Watering logic

Watering is never a fixed schedule. The app plans a **soil check**: indicative species interval × season (winter slower, summer faster, hemisphere-aware) × room light × home temperature × indoor humidity. "Still moist" postpones the check; "Watered" records it and recalculates. Fertiliser is paused outside the species' feeding months.

## External APIs

| Service | Purpose | Key | Fallback |
|---|---|---|---|
| Wikipedia / Wikimedia REST | Species photographs | none | Plant illustration; toggle in Profile |
| [Perenual](https://perenual.com/docs/api) | Search thousands more species | free key | Built-in curated reference |

**Perenual setup:** create a free account at perenual.com, copy your API key, then either paste it in **Profile → Botanical data & photos**, or create `.env.local` with `VITE_PERENUAL_KEY=your-key` and restart `npm run dev`. Imported species are stored locally; any field Perenual does not provide is shown as "Unknown".

## Notifications

Reminders show in the app and, if permitted, as system notifications while the app is open in a tab. True background push (app closed) needs a push server + service worker (e.g. Web Push with VAPID keys) — the reminder model is ready for it.

## Design references

The interface reproduces six reference images, screen by screen:

| Screen | Reference |
|---|---|
| Onboarding (first launch) | image 3, left |
| Home — phone | images 2 / 3 / 4 / 6 (greeting, search + filter, pills, overview card, photo cards) |
| Home — desktop (≥ 1100 px) | image 5 (round icon rail, headline, giant plant with callouts and magnifier, Growth Analysis, Plant Details tiles, monitoring card) |
| My Plants | image 1, centre |
| Plant / species sheet | images 3 / 6 / 1 / 2 (plant + green spec column, white sheet, "How to water", CTA bar) |
| Plant care toggles | image 1, left |
| Care | image 4 (foliage header, assistant banner, segmented bars, gradient CTA) |
| Scan | images 2 / 4 / 6 (full photo, scan frame, thumbnails, round shutter) |
| Discover | image 6 |
| Profile | image 1 |

## Plant photographs

Plants are always shown as **real photographs with their background removed**, like in the references:

1. your own photo of the plant, detoured automatically in the browser (Scan or Edit → Cut out a photo);
2. otherwise the species' reference cut-out bundled in `public/plants/<speciesId>.webp`;
3. otherwise a Wikimedia photograph of the species (framed, not detoured).

The bundled cut-outs come from openly-licensed photos (Openverse / Flickr / Wikimedia). Credits and licences are listed in **Profile → Photo credits** and `src/data/photos.json`. Some are CC BY-NC / BY-NC-SA: fine for personal use; replace them before any commercial use.

**Replace or add a species photo** (any photo — the background is removed automatically):

```bash
npm run photos:add -- monstera-deliciosa ./my-monstera.jpg "Author" "Licence" "https://source"
```

Studio photos like those in the references (e.g. from a stock photo pack you own) give the best result.
Bulk tools: `npm run photos:find` (Openverse contact sheets) and `npm run photos:cutout` (process the chosen candidates listed in `picks.json`).

In-browser cut-outs use [@imgly/background-removal](https://github.com/imgly/background-removal-js) (AGPL-3.0); the build-time scripts use @imgly/background-removal-node. Your photos never leave the device.
