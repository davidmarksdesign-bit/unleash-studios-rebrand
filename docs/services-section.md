# Services: packages, layout, and interaction

## What changed

The homepage now has a **What We Do** section between the iMac hero and **Book a Call**. It describes a sprint package and separately bookable à la carte work for each discipline.

| Entry | Offer | Typical total time | Deliverable |
| --- | --- | --- | --- |
| Strategy | Digital Triage | 1 week | Prioritized plan for what to keep, change first, or rebuild |
| Design | Brand to Prototype | 2–3 weeks | Conversion-focused UX, responsive page designs, and a clickable prototype ready for development |
| Development | Zero to One | 4–6 weeks | Live, tested website and an editing walkthrough |

Design includes Strategy; Zero to One includes Strategy, Design, and Development. À la carte options sit below the package deliverable and are separately bookable. Timelines describe each sprint as a whole, not additional weeks to add together.

## Interaction

- One service reveals its copy and photo when it reaches the reading position; reversing scroll reverses the reveal. Click and keyboard controls also work. The scroll is never pinned.
- Each photo is centered on its own copy row and sits above the rotating iMac. Photos do not add to the row height or pull the image away from the final entry.
- The service headings reuse the navigation's synchronized Clay text and underline sweep. The title mask leaves room for the last glyph without moving the disclosure icon.
- Reduced motion leaves the service disclosures manually operable. The existing iMac fallback, hero assets, and production metadata stay in place.

## Review

This release carries the approved Services preview from [draft PR #11](https://github.com/davidmarksdesign-bit/unleash-imac-g3/pull/11) forward without changing its implementation. Checks in preview covered forward and reverse reveals, row-aligned photography through Development, the three package scopes, and the service heading sweep. Browser checks without WebGL use the existing still; check the live iMac overlap separately on a WebGL-capable device.
