<p align="center">
  <img src="icon.png" alt="RAWALAKING emblem" width="112" height="112">
</p>

<h1 align="center">RAWALAKING</h1>

<p align="center"><strong>Rice and land, kept by one family.</strong></p>

<p align="center"><a href="https://rawalaking.com.lk/"><strong>Visit the live website →</strong></a></p>

<p align="center">
  A family rice-growing story from Yakkaduwa, Sri Lanka — told through the land, the work, and the rice to come.
</p>

<p align="center">
  <img alt="HTML5" src="https://img.shields.io/badge/HTML5-static%20site-E76F3C?logo=html5&logoColor=white">
  <img alt="CSS3" src="https://img.shields.io/badge/CSS3-responsive%20design-3977B8?logo=css3&logoColor=white">
  <img alt="JavaScript" src="https://img.shields.io/badge/JavaScript-vanilla-F0C94A?logo=javascript&logoColor=222222">
  <img alt="Dependencies" src="https://img.shields.io/badge/dependencies-none-3F684B">
</p>

---

## Overview

RAWALAKING is a small family rice-growing business in Yakkaduwa. This website introduces the family’s history, the paddy land and the work behind each season, with a preview of the first planned product: Basmati rice.

The design keeps the story close to its source: real field photography, a palette drawn from the land and the RAWALAKING emblem. The site is built as a single, self-contained HTML page with no framework or build step.

## Highlights

- Story sections about the family, its fields and its next product
- Responsive layouts for phones, tablets and desktop screens
- Full-screen photo gallery with touch gestures and keyboard navigation
- Reduced-motion support for visitors who request it in their device settings
- Mobile navigation, reading progress indicator and back-to-top control
- Embedded browser favicon and a project icon in `icon.png`

## Technology

| Layer | Implementation |
| --- | --- |
| Markup | HTML5 |
| Styling | CSS |
| Interactions | Vanilla JavaScript |
| Build | None |
| Runtime dependencies | None |

## Project structure

```text
Website/
├── index.html             Page content
├── styles.css             Styles
├── main.js                Gallery, menu and scroll effects
├── README.md              Project documentation
├── icon.png               RAWALAKING project icon
└── assets/
    ├── hero-rawalaking-place.jpg
    ├── fullscreen-green-field.jpg
    ├── field-flooded-stake.jpg
    ├── field-golden-sign.jpg
    ├── field-river-canal.jpg
    ├── field-green-sprayer.jpg
    ├── field-dawn-yellow.jpg
    ├── rawalaking-logo.png
    └── gallery/            Gallery image files
```

The HTML includes its favicon as embedded image data, so the page icon does not depend on a separate network request.

## Run locally

Open `index.html` in a modern browser. The site itself runs without a server or build process. Gallery tiles expect their corresponding image files under `assets/gallery/`.

## Gallery images

Add gallery photos to `assets/gallery/` using the filenames referenced by the gallery in `index.html` (`gallery-01.jpg` through `gallery-08.jpg`, then `gallery-10.jpg` through `gallery-20.jpg`). The current markup intentionally skips `gallery-09.jpg`. Keep the names and `.jpg` extension unchanged, or update the matching image references in `index.html`.

## Launch notes

- The email form currently validates an address in the browser and displays an on-page confirmation. It does not save or send subscriptions; connect a mailing-list service before collecting sign-ups.
- Confirm the historical “Est.” date and “1900s” references with family records before launch.
- Update the deployment link here once the site has a public URL.

## Contact

**RAWALAKING** · Yakkaduwa, Sri Lanka · [rawalaking@gmail.com](mailto:rawalaking@gmail.com)

---

© 2026 RAWALAKING. All rights reserved.

