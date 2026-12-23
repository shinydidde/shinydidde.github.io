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
- **Stops**: `components/site/` — `Hero`, `About`, `Skills`, `Experience` (one stop per job), `Education`, `Contact`, plus `Nav`, `ScrollToTop`. `Stop.tsx` has the layout wrapper (`Stop`) and the swinging panel (`Swing`)
- Below 1024px and upright, each card is sticky (`.stop-card`) and parks under the menu while the walk goes on below it; `parking()` in `trail.ts` maps scroll for this. Keep cards under about half a screen there: fold extras into `More`
- `components/site/format.ts`: server-safe text helpers

### 3D Trail
- `components/three/trail.ts` — distances (metres) of each stop and `trackTrail()`, which maps scroll to a position on the trail by reading `data-d` / `data-side` from the DOM. Content on one side pushes the picture to the other
- `components/three/TrailScene.tsx` — terrain (`pathX`, `groundY`), planting, time-of-day keys (`lightKeys`), camera and light (`Director`), walkers, wildlife and camp. Job stops come from the number of Firestore experience entries
- `components/three/creatures.tsx` — all people, animals and props (stand on y=0, face +z). `gait` drives walking from scroll. `Me` is a stylised character: the face is drawn on a canvas (`faceTexture`), dress shapes in `DRESS`/`FLARED`, fabric painted by `dressTexture` (the skirt stretches with the legs each frame); `WalkingCat` takes a coat (`PALE_CAT`, `GINGER_CAT`)
- `SceneBackground.tsx` — layer order back to front: CSS sky, the name, transparent canvas. The scene writes `--sky-top`, `--sky-low` and `--trail` on `<html>`. Without WebGL the sky and name still render (`html[data-flat]`)
- `components/three/months.ts` — one `Theme` per month (land, tree, grass and flower colours, sky tint, weather), picked by `getMonth()` from the visitor's date. Preview with `?month=1..12` or `?month=october`
- `components/three/wardrobe.ts` — a new outfit every day (`outfitFor`, no exact repeat for 4524 days as long as the list lengths stay coprime) and new hair ends every month (`hairFor`), picked by `getStyle()`. Preview with `?date=` or `?outfit=40`
- `components/three/festive.tsx` — each month's `Decoration` (trailhead and camp), small `TrailTreat`s along the path, and what fills the air (`Drift` petals/leaves, `Rain`, `Butterflies`, `SkyThings`: kites, balloons, rainbow, bats). Fireworks in January and November
- `components/three/festivals.ts` — festivals that take over from the month for a few days (`FESTIVALS`; moon-based dates are listed up to 2036, extend them there) and the greeting shown in the hero. `getLook()` is what the scene reads. Preview with `?festival=ugadi` or `?date=2027-04-07`
- `components/three/FestivalPieces.tsx` — the festival decorations and the marigold garland over the path

### Splash
- `components/site/Splash.tsx` — portrait painted in colour while loading, once per session; replay with `?splash`. Sets `html[data-splash-done]`, which releases the name's rise animation. Waits for `html[data-scene-ready]` (set after the scene's first frames); on repeat visits the name does not animate
- Images in `public/images/site/` are WebP with lossless alpha

### Styling
- **Tailwind colours**: `pine` (text), `sheet` (panels), `collar` (accent), `fire`, `dawn`
- **Classes** in `app/globals.css`: `.panel`, `.title`, `.btn`, `.sky`, `.sky-name`
- Body text always sits on a solid panel (except the night contact stop) because the light behind it changes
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