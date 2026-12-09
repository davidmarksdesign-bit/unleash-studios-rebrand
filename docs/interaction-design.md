# Unleash Studios interaction design

This is the interaction inventory for [unleashstudios.dev](https://unleashstudios.dev/) after [PR #7](https://github.com/davidmarksdesign-bit/unleash-imac-g3/pull/7). It records what the homepage does and why. This document does not change the implementation.

## Motion hierarchy

The iMac is the signature interaction. The two marquees and CRT give the hero a sense of activity without asking visitors to do anything. Navigation and CTA states give smaller, direct feedback. The transition into contact gives the page a distinct ending.

| Interaction | Behavior and intent |
| --- | --- |
| **Scroll-driven iMac** | The Mac follows the viewport on a sticky stage. Its eased flip is tied to page progress: front at the top, roughly halfway through the turn at the scroll midpoint, and back to the starting rotation by the end. Scrolling back reverses the motion. A shallow arc and a lift near the bottom clear the CTA without shrinking the Mac. |
| **Desktop pointer tilt** | Within the surrounding interaction area, the Mac leans away from the cursor. The response falls off toward the edge and eases back when the pointer leaves. Touch does not trigger tilt. |
| **Contact transition** | When Contact enters the top 30% of the viewport, the shared page background fades from Chalk to Mint over roughly one second. Crossing the threshold in reverse reverses the fade. Scroll triggers the change; it doesn't set the color frame by frame. The soft glow follows the Mac and becomes more visible near Contact. |
| **Counter-moving hero marquees** | The studio name moves right to left in front of the Mac; the process and reference imagery moves left to right behind it. Both move at the same pixel speed in opposite directions, slower on narrower screens. Individual items recycle offscreen so the visible row doesn't restart as a unit. |
| **Live CRT** | The wordmark rocks gently inside the display. The curved screen treatment, faint scanlines, light falloff, and angle-dependent reflection make it feel like part of the object, not a graphic pasted on top. |
| **Mobile poster handoff** | A still shows first. On mobile, it crossfades to 3D once the render is ready, with matching size and placement. Render quality balances sharper detail at rest against smoother motion during scrolling. If 3D is unavailable, the still remains. |

## Navigation and microinteractions

- **Sticky header:** Home and the centered Passage mark return to the hero. Work jumps to the hero image strip; the nav's Book a Call jumps to the final CTA.
- **Clay hover sweep:** On a fine-pointer desktop, the nav labels fill left to right and the Clay underline grows with the same leading edge. Both reverse together when the pointer leaves. The center Passage mark subtly fades on hover rather than rotating. The marquee keeps its asterisks.
- **Closing CTA:** The large Book a Call link scales up with a slight spring on desktop hover. Activating it opens an email draft, not a booking calendar.
- **Pause/Resume:** The hero control toggles between pause and play and updates its accessible label. It pauses both marquees and, when available, the 3D animation and scroll-linked motion.
- **Keyboard, touch, and reduced motion:** Links and the motion control retain visible keyboard focus. Touch doesn't rely on hover states. Reduced motion shows a still Mac, makes the image strip manually scrollable, and removes the hover animation rather than removing the hover state.

## Review checklist

- Scrub from top to bottom and back: the iMac should turn reversibly, stay at a consistent scale, and clear the final CTA.
- Cross the Contact trigger slowly and quickly: the full backdrop should finish fading either way.
- Watch more than one full marquee cycle: the visible text and images should keep moving without a reset flash.
- Hover and leave each desktop nav label: the text fill and underline should share one moving edge. Check visible keyboard focus separately.
- Cold-load on a phone, then scroll: look for a stable poster-to-3D handoff and smooth rotation. Check Pause/Resume and the reduced-motion fallback as separate cases.

## Open design question

The Work link points to the hero strip, and the images don't open individual projects. A featured case study would give visitors somewhere to go for evidence. Keep Services quieter than the hero so the offers can be read and compared. Neither is part of this change.

Implementation references: [HTML](../public/index.html), [CSS](../public/site.css), [iMac and scroll behavior](../src/app.js), [marquee engine](../src/marquee.mjs), and [render quality](../src/render-quality.mjs).
