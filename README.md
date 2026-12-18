# Unleash Studios

[View the live site](https://unleashstudios.dev/)

I designed and built my studio site around a scroll-driven 3D iMac. I wanted the page to feel alive, but visitors still had to be able to skim the services, browse the work, or jump straight to getting in touch.

## A detailed 3D hero without the wait

I refined the iMac in Blender and brought it into the browser with Three.js. The challenge was keeping the iMac’s detail without slowing down the page, especially on phones. I compressed the model to under 650 KB and showed a lightweight still in the same position until the live model was ready. On phones, I prioritized smooth movement during scrolling and sharper detail when the page was still.

## Services that keep up with the reader

I wanted the offers to open as you reached them, without making you read each one on the way past. I used JavaScript to tell a slow scroll from a quick flick by measuring how much of the screen you travelled and how quickly. That decides whether a panel opens. GSAP handles the reveal itself, bringing in the intro, deliverable, and list in three beats. Keeping those jobs separate meant I could change the pace of the reveal without moving the text someone was reading, shifting the Work shortcut, or making the iMac jump.

## A project card that actually turns

I wanted Selected Work to feel like turning one physical card, not swapping between images. GSAP ScrollTrigger tracks where you are in the section, and CSS turns the card in 3D. JavaScript uses that same scroll position to time the title separately, so the outgoing title clears as the card turns. I spread bigger scroll jumps across several frames so a quick flick still shows the turns between projects. One smoothing change passed the tests but lost the flip on my device, so I reverted it. The turn was the point.

## Tools and local setup

Blender, Three.js, GSAP ScrollTrigger, JavaScript, HTML, and CSS. Built with esbuild and hosted on Vercel. The site supports pause and reduced motion.

With Node.js, npm, and Python 3 installed, run `npm ci`, `npm run build`, then `npm run dev`. Open `http://localhost:4173`. Run `npm run check` for the automated checks.

## What I’d carry into the next build

The live site keeps the 3D hero, scroll-revealed Services, and rotating project cards without making visitors follow a fixed pace. The biggest challenge was getting those interactions to coexist: opening one panel could affect what someone was reading, where a shortcut landed, and how the iMac moved. Next time, I’d prototype those handoffs together on a real phone before polishing each section. I’d test a slow scroll, a fast flick, a reversal, and a nav jump early, while it’s still easy to change how the page behaves.

## Usage and attribution

You’re welcome to learn from and adapt the original scroll-interaction code in this repo. If you reuse or adapt that code in a project you share, credit **David Marks / Unleash Studios** and link back to this repository in your README or project credits. This permission applies only to the scroll-interaction code, not the rest of the site or any third-party assets.

© 2026 David Marks. This repository is provided as a portfolio showcase. Except for the scroll-interaction permission above and what GitHub’s terms or applicable law allow, please get my written permission before reusing or redistributing my original code, design, or assets. Third-party materials remain subject to their own licenses.
