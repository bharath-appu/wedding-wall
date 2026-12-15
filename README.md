# Bala & Keerthana — a wedding wall

A two-page wedding site built around a draggable, scrolling **depth wall** of photographs, plus a longer editorial album for the day itself.

Everything is plain HTML, CSS and JavaScript. There is no build step and no dependencies to install.

**Live sites:**

- Vercel — https://wedding-wall-psi.vercel.app
- GitHub Pages — https://bharath-appu.github.io/wedding-wall/

```
index.html          the depth wall (home)
album.html          the scroll album
css/base.css        shared tokens, pills, menu, lightbox
css/wall.css        the wall itself
css/album.css       the editorial album
js/config.js        names, date, copy, chapters and every photograph
js/wall.js          wall physics, loader, glow, minimap, auto drift, hover scrub
js/viewer.js        the shared photograph lightbox
js/menu.js          the full-screen menu
js/album.js         album rendering, reveals, parallax, deep links
assets/photos/      the photographs
assets/favicon.svg  the monogram
```

## View it locally

Browsers block some image and font behaviour on `file://`, so run a tiny local server from this folder:

```powershell
cd "D:\A BALLS wedding"
python -m http.server 8080
```

Then open <http://localhost:8080>. On the wall:

- **drag** anywhere, or use the **scroll wheel / trackpad**
- move the pointer to the **left or right edge** to drift
- **hover a photograph** to preview its series; if it has several frames, sweep across it to scrub
- **click a photograph** to open it
- the wall drifts by itself when the page opens; press the **Auto** pill above the dot grid to stop or restart it
- drag the **dot grid** in the bottom-right corner to jump around the wall
- press **Escape** or click the close circle to leave the lightbox

## Make it yours

### The words

Open `js/config.js`. The whole site reads from this one object.

- `coupleA`, `coupleB`, `displayName` — the names. The wall splits `displayName` over two lines.
- `date`, `dateShort`, `year`, `venue`, `city` — used in the corner pill, album facts, menu and closing section.
- `albumTitle`, `albumKicker`, `intro`, `quote`, `quoteBy`, `closing` — album copy.
- `credit` — photo credit line, also used in the menu and album footer.
- `menuNote`, `menuDetails` — the right-hand column of the menu.
- `chapters` — the album's three movements. Each needs an `id`, `index`, `title` and `note`.

The names, date and venue are set in `js/config.js`. If you add a time later, put it in the album's closing line in `js/album.js`.

Browser tab titles are generated from the config, but the static `<title>` and social-preview (`og:`) tags in `index.html` and `album.html` are not. Update those by hand if you change the names or date — they are only used before the page loads and by link previews.

### The photographs

Put your photographs in `assets/photos/`, then edit the `photos` array in `js/config.js`.

```js
{
  id: "first-light",       // used for album anchors and deep links
  chapter: "before",       // must match a chapter id
  title: "First Light",    // tile caption / album title
  type: "Morning",         // small caption line
  place: "The villa",
  wide: false,             // true for landscape, false for portrait
  frames: [
    {
      src: "assets/photos/first-light.jpg",
      label: "First Light",
      alt: "A bride in a veil holding a bouquet…",
      caption: "Keerthana, an hour before the ceremony.",
    },
  ],
}
```

**One series = one tile on the wall = one place in the album.** A series can hold several frames. Hover-scrubbing and the thumbnail strip in the lightbox only appear when a series has more than one frame (see `vows` and `the-table` in the current config).

**Aspect ratios.** `wide: true` is treated as a 3:2 landscape; `wide: false` as a 2:3 portrait. The wall and album crop to those shapes with `object-fit: cover`, so photographs with slightly different ratios still fit cleanly. The lightbox uses each file's true ratio. For the calmest layout, export portraits near 2:3 and landscapes near 3:2.

**Size.** Keep the long edge around 1600–2000px and files under roughly 600KB. The first eighteen wall images are decoded before the wall reveals; very large files will make the opening slower.

**Suggested filenames.** Use lowercase, hyphenated names (`first-look.jpg`) and update `src` if you rename anything. The current files in `assets/photos/web/` are resized web copies of the originals in `assets/photos/balls/` — the originals are untouched.

**The finale.** A photo with `finale: true` is used as the full-bleed closing image of the album and is left out of the chapter stack. Use one wide, atmospheric frame there.

### The wall

The opening frame is controlled in `js/config.js`:

```js
wall: {
  paper: "#9D9B95",
  look: 0.34,     // how far the layers lean toward the pointer
  steer: 200,     // edge-drift strength
  glow: 0.5,      // ambient colour wash behind the wall
  spread: 2.4,    // size of the glow
  veil: 0.16,     // how much paper grey is laid over the glow
  startX: -170,   // opening camera position
  startY: -30,
}
```

`startX` and `startY` are in units of `k`, where `k = min(viewportHeight, viewportWidth × 1.25) / 100`. Smaller / more negative values pan the wall. Nudge these if you want a different first impression after swapping photographs.

Layer composition lives near the top of `js/wall.js` (the `layerPlan` array): the near, mid and far layers, their speeds, tile counts and depth blur. The wall repeats the full photo set across all three layers so scrolling never runs out of pictures. Sizes are in `k` units, so the wall scales with the viewport.

### The opening

`index.html` opens with a Rowan-style camera loader: a pink (`#F49FCD`) screen, thin viewfinder corners, EXIF meta (`F/1.8 · 1/250 · ISO 100` / `FRAME 001`), the couple's names drawn in **Mynerve** (outline first, then filled), and then a seven-blade aperture that turns open to reveal the wall.

The names come from `displayName` in `js/config.js`. The loader skips itself for `prefers-reduced-motion`, and waits for the first wall images before opening. Timing and colour live in the `.intro` block at the bottom of `css/wall.css`; the reveal is wired up in `playIntro()` in `js/wall.js`.

Colours and type live at the top of `css/base.css`.

## Notes on the album

The album is deliberately quiet: three chapters, large frames, slow parallax, then a dark full-bleed closing section. Each frame links to the shared lightbox, and every frame has an `id` so you can send someone a link straight to a photograph:

```
album.html#vows
album.html#vows-2
album.html#end
```

The page renders on the client, so `js/album.js` includes a small amount of code to honour those hashes after the frames exist.

## Hosting

Upload the whole folder to any static host — Netlify Drop, Vercel, Cloudflare Pages, GitHub Pages, or ordinary web hosting. There is nothing to compile. Keep `index.html` at the site root.

If the photographs are private, put the site behind the host's password protection (or a simple auth layer) rather than relying on the filenames being obscure.

## Credits

- Photography: the couple's wedding photographs, resized for the web.
- Typefaces: Instrument Serif, DM Mono, Mynerve and Schibsted Grotesk, via Google Fonts.
- The depth-wall interaction is a custom recreation of the scroll-and-drag gallery pattern popularised by the Catchlight Framer template. The opening is a custom recreation of the Rowan Monroe loader. All code here is hand-written for this site.

With love, for the two of them.
