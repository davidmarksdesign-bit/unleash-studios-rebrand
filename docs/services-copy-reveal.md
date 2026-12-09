# Services copy reveal

The Services panel opens and closes exactly as before. A separate GSAP timeline animates only the copy inside the opening panel, so it cannot change panel height, move a scroll cue or shift the reading position.

## Reading order

- **Scrolling down or opening a panel directly:** sprint label, title, scope and intro → Clay “You get” deliverable → À la carte label and list as one group.
- **Scrolling back up:** À la carte → “You get” → sprint intro. The bottom-first panel anchor is unchanged.
- **Closing:** no copy stagger; the existing close motion handles the panel.

## Timing

| Layout | Gap between beat starts | Duration per beat |
| --- | ---: | ---: |
| Desktop (>650px) | 225 ms | 240 ms |
| Mobile (≤650px) | 255 ms | 280 ms |

The first beat starts when the existing opening motion begins. Each group slides 10 CSS pixels in the reveal direction while fading in, using `power2.out`. The last group may finish after the panel stops moving; its timeline does not keep the panel transition or scroll logic waiting.

Paused motion and reduced motion skip the stagger. On completion or interruption, GSAP restores the text's styles, so manually closing, changing panels or toggling motion never leaves hidden copy behind.

## Review

1. Scroll down through Strategy, Design and Development. Check the sprint intro appears first and the heading stays anchored.
2. Scroll back from Book a Call. Check that À la carte leads and the list is readable.
3. Interrupt a reveal by changing panels; reopen it and confirm the copy resets. Repeat with Pause Motion or reduced motion enabled to confirm the copy remains immediately readable.
4. On mobile, try tapping a service as well as opening it by scrolling.

Implementation: `src/services.mjs`. Regression tests: `scripts/services.test.mjs`.
