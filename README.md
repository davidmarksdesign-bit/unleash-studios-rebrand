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

### Services cards

Each service heading stays outside its card. The subtitle is always visible inside the card; the existing scroll-driven disclosure reveals the package details beneath it. The same translucent surface grows with the reveal. It uses the shared page tone and extends left by the card inset so the subtitle and details align with the heading without losing internal padding.

The visual reveal does not animate document height or change the accordion’s scroll thresholds. To spot-check it, open Services on desktop and mobile, scroll through the three offers in both directions, then toggle an offer manually. Confirm the subtitle stays visible and the card returns to its closed size.

### Frosted navigation

The sticky nav has four decorative layers, each with an 85 px height and a 25% warm-white tint. Their 3, 5, 7, and 9 px blur passes fade to clear at different stops so the page shows through without a hard lower edge. The effect does not change the nav layout or add scroll work in JavaScript. Browsers without backdrop blur get a translucent gradient; reduced-transparency and forced-color settings use a solid fill instead.

To check the effect, scroll from the hero through Selected Work to the Mint footer on desktop and mobile. The nav should stay readable and clickable, with the backdrop fading into the page below it.
