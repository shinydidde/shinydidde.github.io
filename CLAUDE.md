# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a personal portfolio website built with Next.js 15. Scrolling walks the visitor along "the trail": one continuous low-poly 3D landscape (React Three Fiber) from dawn to a night campfire, with hero, about, skills, experience, education and contact as stops along it.

## Key Commands

- **Development**: `npm run dev` - Start development server on localhost:3000
- **Build**: `npm run build` - Create production build with static export
- **Lint**: `npm run lint` - Run ESLint checks
- **Production**: `npm start` - Start production server

## Architecture

### Data Layer
- **Firebase/Firestore**: All content is stored in Firestore collections (`hero`, `about`, `skills`, `experience`, `projects`, `education`, `footer`)
- **Data Service**: `lib/firestoreService.ts` provides typed fetch functions for each collection
- **Static Generation**: Page data is fetched at build time using Next.js server components

### Component Structure
- **Layout**: `app/layout.tsx` sets up fonts (Bricolage Grotesque display with width axis, Hanken Grotesk body) and SEO metadata
- **Main Page**: `app/page.tsx` fetches all data (server component), renders the name (`h1.sky-name`) and the stops
- **Stops**: `components/site/` — `Hero`, `About`, `Skills`, `Experience` (one stop per job), `Education`, `Contact`, plus `Nav`, `ScrollToTop`. `Stop.tsx` has the layout wrapper (`Stop`) and `More` (folds details away below 1024px)
- No cards or boxes: they hid the scene. Each stop's words sit straight on the sky (`.stop-card`, sticky under the menu) over haze in `--sky-low`, while the walk goes on below; `trackTrail()` fades them with `--show`, and the introduction with `--intro`. `parking()` in `trail.ts` maps scroll for this. Keep the words within about the top half of the screen
- `components/site/format.ts`: server-safe text helpers; `highlight()` turns a job's bullet into the big number shown for it

### 3D Trail
- `components/three/trail.ts` — distances (metres) of each stop and `trackTrail()`, which maps scroll to a position on the trail by reading `data-d` / `data-side` from the DOM. Content on one side pushes the picture to the other
- `components/three/TrailScene.tsx` — terrain (`pathX`, `groundY`), planting, time-of-day keys (`lightKeys`), camera and light (`Director`), walkers, wildlife and camp. Job stops come from the number of Firestore experience entries
- `components/three/animals.tsx` — every animal (stands on y=0, faces +z), each a `make…` recipe of soft shapes, joints and fur plus a small animation. `Dog` is Cherry (an Alsatian's build; coat after the owner's photo: bright white, long and silky with a big ruff, no visible clumps, hence `soft: 1`); `WalkingCat` takes a coat (`PALE_CAT`, `GINGER_CAT`). `quad()` gives the trunk and legs shared by four-legged ones
- `components/three/sculpt.ts` — turns those recipes into one skinned mesh (surface nets over a distance field) with fur layers, eyes, ears, noses. Animals are sculpted one at a time (`inTurn`); `trailheadReady()` holds the splash until the first screen's are done
- `components/three/play.ts` — how the owner and Cherry walk. Calm on purpose (visitors called the old version a "cat dog tour"; spinning and playing distracted from the work): side by side; a normal scroll is a walk, a fast one a run (`RUN`), and scrolling back turns both round to walk back. One wave at the trailhead; Cherry sits when the visitor stops. Do not bring back tricks, big wild animals or cats on the walk; the cats sit at the camp
- The work leads: each job's signpost shows its best result (`results` in `app/page.tsx`, from `highlight()`), the first screen shows role, years and results
- `components/three/creatures.tsx` — shared helpers (`mat`, `seeded`), Cherry's collar, rocks, Christmas tree
- `components/three/Wish.tsx` — pointing at (or tapping) a decoration shows its greeting, from `getWish()` in `festivals.ts`. Wrap anything that should greet in `Wished`
- `SceneBackground.tsx` — layer order back to front: CSS sky, the name, transparent canvas. The scene writes `--sky-top`, `--sky-low` and `--trail` on `<html>`. Without WebGL the sky and name still render (`html[data-flat]`)
- Realistic, not low-poly: strong sun and dark shade (`contrast`), ground broken up in the shader (`weather`), plants in patches, muted greens (`natural`), mountains in `Ridges` fading into mist
- `components/three/Campfire.tsx` — the fire: flame, smoke and spark shaders on sheets that turn to the camera, ember bed, charred logs, stones
- `components/three/climate.ts` — the year where the visitor is: `YEARS` has twelve `Season`s (theme, decoration, wish) for each climate (`cold`, `mild`, `india`, `tropical`, `monsoon`, `desert`, `south`), picked from the browser's time zone by `climateOf()`; no location prompt, no network. Snow only in `cold`. Preview with `?climate=india` or `?place=Asia/Kolkata`, together with `?month=`
- `components/three/worlds.ts` — the worlds a visitor can choose from the menu (`Worlds` in `Nav.tsx`, kept in localStorage, `?world=maredumilli`). Same way, signs and words; land, plants and weather differ. `SceneBackground` makes a new `TrailScene` per world, which sets the module variable `world` that `groundY` and the planting read. `maredumilli` follows the owner's clips: tar road, thick green forest, bamboo, `Stream` (own shader: stony bed seen through clear water, current, foam round the `boulders()` that stand out) with `Boulders`, `Mist`, round `HILLS`; seasons and month decorations stay in the forest, festivals show in both. Menu pictures: `public/images/site/worlds/`
- `components/three/city.tsx` — the world `city`: `City` (houses, shops named after skills, lamps, benches, bicycles, cafés, merged into a few meshes per 14 m by `Yard`), `Skyline`, and `paving` (slabs, kerb, green strip and cobbles, drawn in the ground shader). Evening falls earlier there (`lightKeys`), so the lit windows show; `roomFor` keeps the roofs below the name
- `components/three/fantasy.tsx` — the world `fantasy`: stone arches with ivy (just before a stop, so no pillar stands in front of the signs), great blossom trees with hanging strands, lanterns, `Isles` (rise only after the trailhead, so they never cover the name), `Castle` (follows the camera like `Ridges`), `Aurora` and `Glimmer` at night; `OLD_STONES` draws the way in the ground shader. Always its own season (`FANTASY` in `worlds.ts`), festivals still show. `isle.ts` has the floating islands and waterfalls, shared with the game. No crystals, no mushrooms
- `Butterflies` (`festive.tsx`) take fixed `homes` in the world: they stay by their flowers and never follow the camera
- `components/three/months.ts` — the twelve basic `Theme`s (land, tree, grass and flower colours, sky tint, weather) the climates are built from; `getMonth()` reads the visitor's date. Preview with `?month=1..12` or `?month=october`
- `components/three/me.tsx` — `Me`, modelled from photos (1 unit tall, scaled by `SIZE`): face drawn by `faceTexture`, its features traced from the splash portrait, straight hair only (round the face traced from the portrait too: `SWEPT` and `TUCKED` locks falling from `PARTING` through `combed`; cut straight across at the back in `hairLayer`; dark roots into chestnut with the month's colour at the ends from `hairTexture`), one fitted shape `FITTED` for every dress and skirt with fabric from `dressTexture`, arm poses in `ARMS`, tattoo from `public/images/site/tattoo.webp` on the right upper arm. Arms bend at the elbow by blending `relaxed` into `bent` (`bendable`). `Necklace`: one gold chain with a small "Shiny" locket
- `components/three/nature.tsx` — the pond (shader water that mirrors the sky, reeds, lotus) and the clouds
- `components/three/flora.ts` — trees, grass, flowers and ground: leaf/needle cards with painted textures (smaller copies keep their coverage, see `shrink`, so far trees don't sparkle); `leafTree(cards, seed, spread)` grows a different branching tree per seed, `bush` the undergrowth; `firTree` winds single boughs up the trunk and `firMaterial` lays snow on them in the shader, so there is no second snow mesh; `natural()` pulls theme colours toward real foliage. `Instances` in `TrailScene` splits planting into 14 m stretches and hides those out of range
- `components/three/wardrobe.ts` — a new outfit every day (`outfitFor`, two dress cuts and two skirts with a tucked-in top in `CUTS`, hems in `SHAPES` in `me.tsx`, all fitted and above the knee; no exact repeat for 4524 days as long as the list lengths stay coprime) and new hair every month (`HAIR`, 30 entries ordered so lookalikes stay months apart), picked by `getStyle()`. Always sleeveless (the tattoo shows), never yellow, orange, red or checks. Preview with `?date=` or `?outfit=40`
- `components/three/festive.tsx` — the season's `Decoration` (trailhead and camp), small `TrailTreat`s along the path, and what fills the air (`Drift` petals/leaves, `Rain`, `Butterflies`, `SkyThings`: kites, balloons, rainbow, bats). Months stay generic (`FlowerCart`, picnic, harvest…); hearts, Holi colours, eggs, pumpkins, rangoli, bats, kites and fireworks appear only on their festival's days, and only Christmas has a whole month. Fireworks at the camp on festivals that ask for them; on 31 December and 1 January also over the trailhead
- `components/three/fireworks.tsx` — `Fireworks`: every streak is a thin ribbon bent along its own path in the vertex shader (air brakes it, it droops, cools and flickers); `KINDS` = peony, chrysanthemum, willow; smoke and flash in one sheet, at night only. They burst far behind the trees, left and right of the words
- The November/Diwali `Rangoli` follows the ground (`land` from `World`), and `swept` keeps grass off it
- `components/three/festivals.ts` — festivals that take over from the month for a few days (`FESTIVALS`; moon-based dates are listed up to 2036, extend them there) and the greeting shown in the hero. `getLook()` is what the scene reads. Preview with `?festival=ugadi` or `?date=2027-04-07`
- `components/three/FestivalPieces.tsx` — the festival decorations and the marigold garland over the path

### Splash
- Reloads: `components/three/still.ts` keeps a picture of the scene in sessionStorage when the page is left and shows it (`.trail-still`) before the first paint, until the live scene covers it. Without a picture that fits (other window size, day or query) the splash plays instead
- `components/site/Splash.tsx` — a pop-up picture in CSS 3D layers (cut-outs in `public/images/site/splash/` are renders of the scene's own models), portrait painted in colour while loading, then a flight through the layers, once per session; replay with `?splash`. Sets `html[data-splash-done]`, which releases the name's rise animation. Waits for `html[data-scene-ready]` (set after the scene's first frames); on repeat visits the name does not animate
- Images in `public/images/site/` are WebP with lossless alpha

### The game (`/play`, linked from the Worlds menu)
- `components/game/` — side-on run and jump with the site's own models. `stages.ts` lays the ten stages out (`Pen`: `land`, `gap`, `shelf`, `cross` for shelves that sink, crumble or blink, `wind`, `frozen`, `block`, `weak` rocks for bombs, `spring`, `critter`, `foe`, `bone`, `flag`; `ride()` is the magic carpet), `run.ts` has the rules (no drawing, no browser), `Scene.tsx` draws them
- First screen is the map (`map.tsx`): ten islands, a small model of a stage on each, rope bridges between them; the page's real buttons are projected under the islands. `isles.ts` makes the land (`LANDS`: hills, colours, course of the stream), the water (one ribbon from the spring over the lip into the fall) and the cloud tufts. Where ten islands do not fit (upright or low windows, `scrolls`) they stay large and the map scrolls: `pan` carries the finger's way from `Game.tsx`
- Phones: check 375x554, 390x844 and sideways (740x360). Tailwind variants `low:` (held sideways) and `short:` (small upright phone) are in `tailwind.config.js`
- A stage opens only when the one before it is finished (`openIn`); closed ones lie in cloud. Progress is kept by stage id in localStorage `game` (`won`: cherries, bones, hardest level; the first version's `best` list is carried over). `?stage=snow` opens any stage in development only
- Countries: the forest-like ones share `Ground`/`Country`/`Verge` with colours and plants from `looks.ts` (`tall`, `mix`, `snow`); `country.tsx` river, palms, ice; `castle.tsx` the last stage; `rooftops.tsx`, `islands.tsx`, `arabia.tsx`; `shelves.tsx` everything to stand on between the lands
- Difficulty (`LEVELS` in `run.ts`): hearts, pace of the enemies, how long branches hold; `from` on a `foe` says from which level it is there
- Enemies are never animals (`foes.tsx`): stone trolls (hop on them), balls of thorns (jump over or bomb), storm clouds (flicker, then strike) and the giant at the castle (three hits). Animals are friends and never hurt: hopping on one only sends it to sleep, and bombs leave them alone
- After changing a stage or a rule run `node scripts/game-check.ts`: a robot has to finish every stage on every level (`node scripts/game-check.ts x` prints where it falls). Leave at least 2.5 m between a block and the next gap, and put a spring 1.6 m before a high step
- A fall or a bump costs a heart (`EXTRA` cherries make one more); out of hearts it goes on from the last flag passed (`again` in `createRun`). Golden boxes are hit from below, a pole ends the stage. Three golden bones are hidden in every stage. Outfits come from the lists in `wardrobe.ts`, so nothing the owner dislikes can be picked. Cherry is a he
- Powers come from boxes: `wings` (jump again, glide), `star` (nothing hurts) and `nose` (Cherry fetches cherries) run out (`LASTS`); `bombs` are counted, `guard` is a bubble that takes one knock. On the carpet (`fly`, `glide()`) it goes forward by itself: hold to rise, let go to sink
- No mushrooms and no squashing animations (the owner dislikes them). My jump, fall and landing are the poses `rise`, `drop` and `bend` in `play.ts`; `wind` lifts my hair. The carpet stage is a folk-tale city: nothing from films

### Hidden page (`/hidden`, for the Instagram bio)
- `components/hidden/` — phone first, no three.js. `Hidden.tsx` (the page), `mist.ts` (fluid simulation on the CPU, drawn in WebGL; the words are part of the mist and get carried off by the finger), `places.ts` (`PLACES` = the opening, wiped free one by one; `DRIVE` = the stops in Maredumilli, where scrolling closes and opens the mist through `Mist.tide()` and counts the km; `hint` = 9x16 colours shining through the mist). Say no more about where a spot is than the owner did. `Me.tsx` = photos of the owner and the Follow ending; the photos' backgrounds are not places from the trips, so never mix them in
- Phones only play video after a touch is *lifted*, remembered per `<video>`: `Hidden.tsx` therefore reuses two players and allows both on every touch. Do not go back to one `<video>` per clip
- `song.m4a` is our own (written by `scripts/hidden-song.js`), so it needs no licence; it plays only when tapped. No released songs or covers without permission
- Each clip starts on its best moment, because that frame shows while it loads
- Clips in `public/images/hidden/` are small silent loops without any metadata. Never add the originals: they can carry the location
- Without WebGL the places show without mist; with `prefers-reduced-motion` the mist stays calm

### Styling
- **Tailwind colours**: `pine` (text), `sheet` (menu), `collar` (accent), `fire`, `dawn`
- **Classes** in `app/globals.css`: `.title`, `.btn`, `.sky`, `.sky-name`
- Text on the sky needs the haze behind it to stay readable; use `berry` rather than `collar` for small red text there
- Respects `prefers-reduced-motion`

### Static Export
- **Configuration**: `next.config.ts` enables static export with unoptimized images
- **Deployment**: Built to `/out` directory for static hosting (GitHub Pages)
- **Images**: Stored in `/public` with Firebase Storage as fallback for dynamic content

## Key Files
- `lib/firestoreService.ts` - Type-safe Firestore data fetching
- `components/three/TrailScene.tsx` - the scroll-driven 3D trail
- `app/admin/` + `components/AdminPage.tsx` - Firestore JSON editor (auth-gated)
- `tailwind.config.js` - Custom color scheme and font configuration