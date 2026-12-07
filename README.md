# Unleash Studios | The Studio Computer

A standalone browser study: a translucent Bondi Blue iMac, a live CRT wordmark, and a full turn driven by scrolling.

## Run locally

```sh
npm ci
npm run build
npm run check
npm run dev
```

Open http://localhost:4173. For an offline copy, run `npm run portable` after building.

## How it works

- Three.js renders the iMac and a separate CRT wordmark scene. The Blender-exported GLBs and poster are in `public/assets/`.
- GSAP ties the turn to page position. The backdrop uses a separate one-second reversible fade, triggered when the call section reaches 30% from the top of the viewport.
- CSS handles the sticky navigation, backdrop layer and reduced-motion layout. Pausing motion freezes the animations; touch does not trigger pointer tracking. Without WebGL, the hero uses a poster.
- This is a separate microsite, not the studio homepage. The call link opens an email draft rather than a calendar. Search indexing is disabled.

Motion reference: [Happy Lemon](https://happylemon.webflow.io/).

## Mobile preview

The two Meshopt-compressed GLBs total approximately 0.70 MB. Narrow and coarse-pointer devices use a lower render scale, smaller environment and CRT buffers, and a narrower GPU budget. The matching mobile poster remains visible until the first rendered frame; reduced motion and unavailable WebGL retain the poster. The headline separator is inline SVG to avoid platform emoji substitution.

The phone profile renders every available frame during scroll and uses a cheaper translucent shell without scene refraction. Idle CRT motion still uses a lower update rate. The desktop rendering profile keeps its original optics and resolution.
