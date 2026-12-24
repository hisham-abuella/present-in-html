# Keynote Pro manual (the engine behind present-in-html)

Paths below are the engine's. In this skill: `check.mjs` and `tools/*.mjs` are in `scripts/`; `template.html`,
`library/` and `examples/` are in `assets/`. Build tools and the sample decks mentioned here are not shipped with the skill.

- 1. Write a deck in 60 seconds
- 2. Layout cheat-sheet (shortest working snippet for each)
- 3. Deck recipes (theme, fonts, sequence, builds)
- 4. Theme design plans (DESIGN.md format)
- 5. Builds, transitions, Magic Move
- 6. Diagrams that draw
- 6a. Boards and plots: figures you can edit while you present
- 6b. Images
- 7. Presenter keys and tools
- 8. PDF and print
- 9. Right-to-left and Arabic
- 9a. A second language at the press of a button
- 10. Checker
- 12. Checklist before you present
- 12a. Narration (recorded voice per slide)
- 12b. Slides that run
- 12c. Light mode
- 13. Known limits

## 1. Write a deck in 60 seconds

1. Copy `template.html`. Set `data-theme` (and optionally `data-fonts`) on `<html>`, and the title in `<title>` and `data-title` on `<main class="deck">`.
2. Delete the sample slides. Add `<section class="slide" data-layout="...">` blocks (cheat-sheet below).
3. Add `<aside class="notes"><p>...</p></aside>` inside any slide for presenter notes.
4. `node check.mjs my-deck.html`, fix what it lists, open it, press **P**.

Rules of thumb: one idea per slide; at most 5 bullets; say the number, not the paragraph. Layouts auto-fit
(type shrinks to 78% before content would leave the safe area, and short content grows, up to 1.25x on bullets and 1.5x on statements, so a slide is never half empty), lists balance their wrapping, images crop with
`object-fit: cover`. You never tune CSS to make text fit; if `check.mjs` still complains, cut words.

## 2. Layout cheat-sheet (shortest working snippet for each)

Every snippet goes inside `<section class="slide" data-layout="NAME"> ... </section>`. Optional extras are in comments.

```html
<!-- title -->       <h1>Title with <em>one accent</em></h1><p class="sub">Subtitle</p>
                      <!-- <p class="label">Event</p> <p class="meta"><span>Name</span><span>Date</span></p> -->
<!-- section -->     <h2>Part two</h2>   <!-- <p class="label">Part two</p> <span class="num">2</span> <p>One-line promise</p> -->
<!-- statement -->   <h2>One huge sentence with an <em>accent</em>.</h2>
<!-- agenda -->      <h2>Agenda</h2><ol><li>Results <small>10 min</small></li><li>Plan</li></ol>   <!-- aria-current on an li dims the rest -->
<!-- bullets -->     <h2>Title</h2><ul data-build="list"><li><strong>Lead.</strong> Support.</li><li>Two</li><li>Three</li></ul>
<!-- two-column -->  <h2>Title</h2><div class="col"><h3>A</h3><p>Text</p></div><div class="col"><h3>B</h3><ul><li>x</li></ul></div>
<!-- image-left -->  <figure><img src="a.jpg" alt=""></figure><h2>Title</h2><p>Text</p>      <!-- empty <figure></figure> = placeholder art -->
<!-- image-right --> (same markup, mirrored)
<!-- full-bleed -->  <h2>Title on a photo</h2>   <!-- data-bg="photo.jpg" on the section, or <img class="bleed" src alt=""> -->
<!-- big-number -->  <div class="big" data-build="count">98<small>%</small></div><p>One honest caption.</p>  <!-- <p class="src">Source</p> -->
<!-- stats -->       <h2>Title</h2><div class="stat"><b>4.2M</b><span>Users</span></div> ...2 to 4 of these
<!-- chart -->       <h2>Title</h2><p class="lede">Takeaway</p>
                     <figure class="chart" data-chart="column" data-values="Q1:12,Q2:18,Q3:21"></figure>
                     <!-- data-chart: column | bar | line.  Multi-series: put a <table> inside (header row + label column).
                          data-prefix="$" data-unit="M" data-decimals="1" data-highlight="3" (1-based or a label)
                          data-min="92" (line charts only) data-build="draw" (bars grow, lines draw)
                          data-wide on the section = full-width plot; <figcaption>Source</figcaption> -->
<!-- comparison -->  <h2>Title</h2><table><thead><tr><th></th><th>A</th><th class="rec" data-tag="Recommended">B</th></tr></thead>
                     <tbody><tr><th>Price</th><td>$1</td><td>$2</td></tr></tbody></table>
<!-- timeline -->    <h2>Title</h2><ol class="timeline" data-build="list"><li><time>Q1</time><h3>Step</h3><p>Detail</p></li>...</ol>   <!-- class="now" marks today -->
<!-- process -->     <h2>Title</h2><ol class="steps" data-build="list"><li><h3>Capture</h3><p>Detail</p></li>...</ol>  <!-- 3 to 5 steps -->
<!-- quote -->       <blockquote>The quote with an <em>accent</em>.</blockquote><cite><b>Name</b>Title, Company</cite>
<!-- code -->        <h2>Title</h2><pre data-lang="js" data-focus="1-2;4-6;*">  code  </pre>   <!-- indent freely; focus steps light lines per click -->
<!-- team -->        <h2>Team</h2><div class="people"><figure class="person" data-initials="AK"><figcaption><b>Ann</b><span>Role</span></figcaption></figure>...</div>
<!-- diagram -->     <h2>Title</h2><figure class="dg"><svg viewBox="0 0 1680 400">...</svg></figure>   <!-- see Diagrams -->
<!-- case -->        <p class="label">Case</p><h2>Title</h2><div class="pt"><h3>History</h3><p>Summary</p></div>
                     <div class="vitals"><div class="vital" data-flag="high"><span>BP</span><b>162/94</b></div><div class="vital"><span>HR</span><b>96</b></div></div>
                     <ol class="course" data-build="list"><li><time>00:06</time>Event</li></ol>   <!-- summary left; 2 to 4 vitals; timed course. data-flag marks an abnormal value -->
<!-- ask -->         <h2>Raising a seed round</h2><div class="amount"><b data-build="count">$2.5<small>M</small></b><span>What it buys</span></div>
                     <ul class="use"><li style="--w:50"><b>Engineering</b><span>50%</span><i></i></li></ul><dl class="terms"><div><dt>Instrument</dt><dd>SAFE</dd></div></dl>
<!-- rows -->        <h2>Title</h2><ol class="rows"><li data-k="Issue"><p>Text</p></li><li data-k="Conclusion" data-hot><h3>Bold line</h3><p>Text</p></li></ol>
                     <!-- labelled rows: issue / rule / application / conclusion; situation / complication / resolution; claim / evidence / caveat. data-hot highlights one -->
<!-- quiz -->        <h2>Question?</h2><ol class="opts" data-build="reveal"><li>A</li><li data-correct>B</li><li>C</li><li>D</li></ol>   <!-- the click marks the data-correct option -->
<!-- bento -->       <h2>Title</h2><div class="bento"><div class="tile"><b>32</b><h3>Themes</h3><p>Line</p></div><div class="tile"><h3>Two</h3></div><div class="tile wide"><h3>Three</h3></div></div>
                     <!-- 3 to 6 tiles; the first is large, .wide spans two columns, an <img> in a tile becomes its background -->
<!-- materials -->   <h2>Title</h2><div class="board"><figure class="mat" style="--sw:#9a9892"><figcaption><b>Concrete</b><span>Where it goes</span></figcaption></figure>...</div>   <!-- or an <img> in each figure; --tx adds a texture gradient -->
<!-- formula -->     <h2>Title</h2><div class="eq"><i>P<sub>r</sub></i> = <i>P<sub>t</sub></i> &minus; <span class="hot"><i>L</i></span></div><dl class="terms"><div><dt><i>P<sub>t</sub></i></dt><dd>Meaning</dd></div></dl>
<!-- two-column x3 -> add data-cols="3" to the section for three columns (now / next / later) -->
<!-- closing -->     <h2>Thank you</h2><p class="contact"><span><b>Web</b> example.com</span><span>me@example.com</span></p>
```

Extras: `<p class="label">` is the small mono kicker above a title (use it on some slides, not all). `.chip` is a boxed token; `.chip.hot`
highlights one. `.lede`, `.src` and `<small>` are secondary text. `data-footer="off"` hides the footer, `data-fit="off"` stops auto-fit,
`data-tone="hero"` (or `"plain"`) swaps a slide into (or out of) the theme's hero palette.

## 3. Deck recipes (theme, fonts, sequence, builds)

Fonts: `data-fonts` is optional; leave it empty to use the theme's own pairing.

| Need | Theme | Sequence of layouts | Builds |
|---|---|---|---|
| **Product launch** | `keynote-black` (cinematic) or `keynote-white` | title, statement, statement + big-number (Magic Move on the number), stats, full-bleed, image-left, chart or comparison, quote, timeline, closing | `count` on stats, `list` on timeline, magic on the hero number |
| **Quarterly / board review** | `boardroom` | title, agenda, big-number, chart (actual vs plan), stats, chart (line with `data-min`), section, comparison (mark `rec`), two-column (risks / mitigations), timeline, bullets (decisions), closing | `count` on KPIs, `draw` on charts, `list` on decisions |
| **Tech talk** | `swiss` (or `studio`) | title, statement + big-number (problem), diagram (before), section, diagram (after), process, code (`data-focus`), chart (line), comparison, two-column (worked / didn't), stats, closing | `draw` + `fade` on diagram groups, focus on code |
| **Training / course** | `studio` (or `editorial`) | title, agenda, statement, diagrams, process, big-number, chart, comparison, code, quote, timeline (where we are), closing | `list`, `draw`, one `count` |
| **Investor pitch** | `keynote-white` + `data-fonts="grotesk"` | title, statement (problem), big-number (market), image-left (solution), stats (traction), chart (growth), comparison (vs alternatives), team, timeline (use of funds), closing | `count` on traction, `draw` on the growth chart |
| **Weekly status update** | `editorial` or `keynote-white` | title, bullets (done), stats (health), chart (trend), timeline (next), two-column (risks / asks), closing | `list` only; keep it quiet |

Authoring order that works in one pass: write the title and the one-sentence story, pick the recipe, write each slide's single
claim as its `<h2>`, then add the supporting snippet, then notes, then run `check.mjs`.

## 4. Theme design plans (DESIGN.md format)

Each theme is a real, shippable look. One accent, hairline rules, big type. All body text is at least 4.5:1.

### keynote-white
- **Overview.** Apple-clean. Mostly white, enormous tightly-tracked headlines, one blue phrase per slide. Fits launches, pitches, status decks.
- **Colors.** bg `#ffffff`, surface `#f5f5f7`, ink `#1d1d1f`, ink2 `#5f5f64`, rule `#d2d2d7`, brand `#0066cc` (on-brand `#fff`), hero = same as page.
- **Typography.** Display and body Inter (700 display, -0.035em), mono JetBrains Mono for labels and code.
- **Shape.** Radius 14 px (panels), 6 px bars, 1 px rules.
- **Signature.** Whitespace and scale; the accent `<em>` is the only colour on a title.
- **Do / Don't.** Do keep slides sparse. Don't add boxes around everything.

### keynote-black
- **Overview.** Cinematic dark for reveals and demos; the same system on pure black.
- **Colors.** bg `#000`, surface `#161618`, ink `#f5f5f7`, ink2 `#a1a1a6`, rule `#38383a`, brand `#2997ff`, em gradient `#2997ff` to `#c58bff`.
- **Typography.** Inter 700 display; JetBrains Mono.
- **Shape.** 14 px radius, 6 px bars.
- **Signature.** Gradient-filled headline accent, the only gradient in the system. Code panel `#1c1c1e` with Xcode-dark colours.
- **Do / Don't.** Do use for rooms with dim light. Don't print it (use keynote-white for PDF handouts).

### boardroom
- **Overview.** PowerPoint-corporate done well: navy, serif titles, gold accent, rules above the footer.
- **Colors.** bg `#fff`, surface `#eef1f6`, ink `#0b2545`, ink2 `#46576f`, rule `#c8d0dc`, brand `#c19a3d` (text version `#7a5a0a`); hero bg navy `#0b2545` with gold `#e2b658`.
- **Typography.** Source Serif 4 (600) titles, Source Sans 3 body, JetBrains Mono.
- **Shape.** 2 px radius, square bars, 1 px rules.
- **Signature.** Gold spine on title and closing slides; gold left bar on every title; navy code panel.
- **Do / Don't.** Do put the decision on the last slide. Don't use more than one chart per slide.

### swiss
- **Overview.** International typographic style: hard grid, black rules, one red.
- **Colors.** bg `#fff`, surface `#f0f0f0`, ink `#111`, ink2 `#555`, rule `#cfcfcf`, strong rule `#111`, brand `#d7000f`; hero slides are solid red with white type.
- **Typography.** Inter Tight 700 (-0.03em) display, Inter body, JetBrains Mono.
- **Shape.** Zero radius everywhere, 2 px black rule above the footer.
- **Signature.** A 96x20 red tab on the top margin and full-red hero slides.
- **Do / Don't.** Do align everything to the grid. Don't round corners.

### editorial
- **Overview.** A printed essay: paper, ink, oxblood, italic emphasis.
- **Colors.** bg `#f4efe6`, surface `#ebe4d6`, ink `#1c1a17`, ink2 `#5a5347`, rule `#cfc5b2`, brand `#8f2d17`; hero is ink `#1c1a17` with terracotta `#e49467`.
- **Typography.** Newsreader 400 display (italic for `<em>`), Inter body, JetBrains Mono.
- **Shape.** Zero radius, 1 px rules.
- **Signature.** A masthead double rule across the top of every slide.
- **Do / Don't.** Do write full sentences as titles. Don't use all-caps.

### studio
- **Overview.** Deep teal and amber, the look of the Wireless 101 courses: for teaching and talks.
- **Colors.** bg `#0a2a2f`, surface `#0f3a40`, ink `#efe8d8`, ink2 `#a9c0bd`, rule `#2c5a5f`, brand `#f0a93b` (on-brand `#0a2a2f`); hero `#061c20`.
- **Typography.** Instrument Serif display (italic amber `<em>`), DM Sans body, Space Mono labels.
- **Shape.** 4 px radius, 2 px bars.
- **Signature.** An amber dot starts every label.
- **Do / Don't.** Do keep diagrams to the amber and cream. Don't add a second accent.

Press **S** in any deck to switch theme and font pairing live; hovering an option previews it on the slide, a click keeps it (remembered per deck in localStorage).

**Font library** (9 core pairings below live in the template; the profession pairings live in `library/fonts/` and are copied into a deck with `tools/add-look.mjs`. The settings panel groups them as Core and Library, and picking a library theme selects its own pairing; `fonts.html` shows them all as specimens with your own headline): Inter (neo-grotesk), Sora/Inter (geometric), Space Grotesk/Inter (grotesk with character), IBM Plex Sans/Plex Mono (technical), Fraunces/Inter, Playfair/Source Sans,
Spectral/Public Sans, Cormorant Garamond/Source Sans (set at 1.15x via `--display-scale`), and system fonts. Type sizes come from one scale: `--t-display --t-h1 --t-h2 --t-h3 --t-body --t-small` (164/132/84/48/36/28 px; 28 px is the floor for anything the audience reads).
Set one with `data-fonts="sora"` on `<html>`. To recolour any theme, add one line: `html{--brand:#7c3aed;--brand-text:#7c3aed}`.

## 5. Builds, transitions, Magic Move

**Builds** reveal parts of a slide one click at a time. Right arrow / space / click reveals the next build, then the next slide; left steps back.

| Attribute | Effect |
|---|---|
| `data-build="fade"`, `rise`, `scale`, `wipe` | the element appears |
| `data-build="list"` on a `ul`/`ol` | children appear one by one (`data-item="fade"` to change the style) |
| `data-build="draw"` on an SVG shape or `<g>` | strokes draw themselves (every shape inside is staggered) |
| `data-build="count"` | the number counts up from 0 (`$4.2M`, `38.4%`, `1,840` all work); markup holds the final value |
| `data-build="draw"` on a chart figure | bars grow, lines draw, labels arrive |
| `data-focus="1-3;5-7;*"` on a `pre` | each click lights the next range of lines (`*` = all) |
| `data-order="2"` | builds with the same order arrive together; give all builds an order or none |
| `data-delay="200"` | extra delay in ms |
| `data-build="flap"` | split-flap board: each letter flips through characters and lands, left to right (titles, short codes, dates) |
| `data-build="scramble"` | random glyphs settle into the text (a reveal, a decode, a security claim) |
| `data-build="type"` | typed with a caret (a command in `pre.code`, a prompt, a search) |
| `.fx-swap` around 2+ children | each click replaces the shown child with the next (testimonials, quotes, before/after captions) |

Print, overview thumbnails and `check.mjs` always show every build; the presenter window's Next pane shows the next one. Charts take `data-target="200"` (a dashed target line), `data-delta="pct"` or `"abs"` (a delta label on two-series columns), `data-muted="2"` (which series is the muted reference; with two bar series the second is one by default, `data-equal` turns that off) and `data-highlight` (also on line charts). Chart data is exposed to screen readers as a hidden table. Use builds where order matters; most slides need none.

**Skip, appendix and the end.** `data-skip` on a slide keeps it in the overview, outline and PDF but jumps over it in play (Keynote's Skip Slide); use it for backup slides. A slide with `data-layout="appendix"` renders as a section divider and it and every slide after it are skipped in play. Pressing next on the last slide shows an "End of show" screen (`data-end="off"` on the deck turns it off). Cite sources with `<sup class="cite">[1]</sup>` and list them on a `references` slide (`<ol class="refs"><li><div><cite>Title</cite> <span>Detail</span></div></li></ol>`). Recipes: an agenda that returns at each section break, with `aria-current` on the current item; a Q&A slide is a `closing` slide whose label says Questions.

**Effects.** All are optional, use plain CSS and JS, work offline, and have a still state: print, thumbnails and
reduced motion show the final text, the last `.fx-swap` child and still backgrounds. Arabic text in `flap`, `scramble` or
`type` simply fades in (its letters join, so they are never split). Use one effect per slide, on the slide that earns it.

| Markup | Effect |
|---|---|
| `<span class="fx-cycle" data-words="teams\|schools\|you">teams</span>` | the word changes every 2.2 s while its slide is shown (the space is sized to the longest word) |
| `<figure class="fx-swap"><figure><blockquote>..</blockquote><cite>..</cite></figure>...</figure>` | a quote carousel on the `quote` layout, one click per quote |
| `<figure class="fx-compare"><img before alt><img after alt></figure>` | drag the divider (or Tab to it and use the arrow keys) to compare two images; put it in the `figure` of `image-left`/`image-right` |
| `class="fx-tilt"` / `class="fx-spot"` on a card or `.tile` | the card leans toward the pointer / lights up under it (pointer devices) |
| `data-bgfx="dots"`, `grid`, `lines`, `beams`, `noise` on a slide | a moving background in the theme's colours; best on title, section and closing slides |

**3D scenes.** Try CSS 3D first: a card flip, a cube or a tilted panel is `transform` with `perspective` and costs nothing
(see `examples/scenes-3d.html`, slide 2). For data in depth, a globe or an object to take apart, `node tools/add-3d.mjs deck.html`
inlines three.js r188 (MIT; pinned by SHA-256 and security-reviewed; about 2.1 MB, so only decks that use it pay for it;
`--remove` takes it out). Then put a figure in a slide, usually on the `chart` or `diagram` layout:

| Markup | Scene |
|---|---|
| `<figure class="kp-3d" data-scene="bars" data-values="Q1:12,Q2:18" data-highlight="2" data-unit="M" data-prefix="$">` | 3D bar chart with value and axis labels |
| `<figure class="kp-3d" data-scene="globe" data-points="Cairo:30.0 31.2;Oslo:59.9 10.7" data-steps="2">` | globe with labelled points; each click turns to the next |
| `<figure class="kp-3d" data-scene="exploded" data-layers="Glass,Display,Battery,Case" data-steps="1">` | stacked layers that a click pulls apart |
| `<figure class="kp-3d" data-scene="model" data-shape="knot">` | a turning object: `knot`, `torus`, `cube`, `sphere`, `icosahedron` |

Add `data-fly` and the camera flies in when the slide opens: from a wide view, or, when the previous 3D slide has the same
`data-world="name"`, on from that slide's camera, so a run of 3D slides plays as one fly-through. Every scene needs `aria-label` (it is the still picture's alt text). WebGL runs only on the slide being shown and is freed when you
leave; colours come from the theme and follow the S panel; labels are HTML text in the theme's fonts. Print, PDF, PPTX, the overview
and reduced motion show a still picture of the final state. The checker fails a 3D figure in a deck without three.js, a scene that
did not render, and a scene without `aria-label`. Scenes take no URLs and load nothing from the network.

**Transitions.** Default is a quick dissolve. `data-transition="push"`, `"move-in"` or `"none"` per slide (the incoming slide's setting wins).

**Magic Move.** Give an element on one slide and an element on the next the same `data-magic="id"` and they morph: position, size, colour,
opacity. If the typeface differs between the two (sentence to chip, serif to mono) it cross-fades while it travels. It works on text, boxes
and SVG; use a `<span>` rather than `<em>` for text that changes colour. A slide pair with no shared ids just dissolves.

## 6. Diagrams that draw

Author the SVG with `viewBox="0 0 1680 H"` (so 1 unit is 1 px at full width) and use the engine classes so it follows the theme:
`dg-box` (outline), `dg-hot` (accent outline), `dg-line` and `dg-line hot`, `dg-dot`, text classes `dg-t` (label), `dg-s` (small), `dg-m` (mono), `dg-b` (accent).
Wrap groups in `<g data-build="fade" data-order="1">` for boxes and `<g data-build="draw" data-order="2">` for arrows (stroke-only paths, arrowheads as part of
the path). Crop the viewBox to the content (`viewBox="0 150 1680 330"`) so the diagram fills the slide. See `examples/src/gen_diagrams.py` for generators.

## 6a. Boards and plots: figures you can edit while you present

For boxes and arrows, write a **board** instead of hand-made SVG: the data is JSON in the slide, the engine draws it, and
during the show you can either present it as it is or press **D** (or the pencil on the figure) to edit it live. Add the
runtime once with `node tools/add-figures.mjs deck.html` (our own code, about 45 KB, no third-party libraries; `--remove`
takes it out). Then, usually on the `diagram` layout:

```html
<figure class="dg kp-board" aria-label="Browser to API over HTTPS, API to the database">
  <script type="application/json">
{
 "style": "sketch",
 "nodes": [
  {"id": "web", "x": 0, "y": 120, "w": 300, "h": 140, "text": "Browser"},
  {"id": "api", "x": 560, "y": 120, "w": 320, "h": 140, "text": "API server", "color": "brand", "shape": "round"},
  {"id": "db", "x": 1200, "y": 120, "w": 300, "h": 170, "text": "Database", "shape": "cylinder", "step": 1}
 ],
 "edges": [
  {"from": "web", "to": "api", "text": "HTTPS"},
  {"from": "api", "to": "db", "dash": true, "step": 1}
 ]
}
  </script>
</figure>
```

- **Canvas.** 1680 units wide (1 unit is 1 px at full content width); `x`, `y`, `w`, `h` place a node, and the view crops to
  the content. Keep about 260 units between columns and 120 between rows; 3 to 7 nodes per slide.
- **Nodes.** `shape`: `box` (default), `round`, `ellipse`, `diamond`, `cylinder` (a store), `text` (words only).
  `color`: `ink` (default), `ink2`, `brand`, `hot`, `s1`, `s2`, `s3`, `muted`, all from the theme, so the S panel recolours them.
  `fill`: `soft` (default), `none`, `solid`. `size`: text size, 24 to 72 (default 30). `\n` in `text` breaks a line.
- **Edges.** `from` and `to` are node ids; `text` labels the line; `route`: `straight` (default), `elbow` (one bend), `curve`;
  `dash`; `head`: `end` (default), `both`, `none`; `color` as for nodes.
- **Look.** `"style": "sketch"` (hand-drawn, hatched fills) or `"clean"`; `"route"` sets the default line for the board.
- **Builds.** `"step": n` on a node or edge shows it on the n-th click (nodes fade in, solid lines draw on).
- **Editing live.** Select, Box, Round, Ellipse, Diamond, Store, Text and Arrow tools (V R U O I Y T A); drag to move, the
  corner square to resize, a blue dot to draw a line (let go on empty space and a new box appears); double-click to type
  (Enter keeps it, Esc cancels); Delete, Ctrl/Cmd+Z, Alt-drag or Ctrl/Cmd+D to duplicate, arrow keys to nudge.
  Done or Esc closes. Live edits stay in that browser until **Reset**; **Copy JSON** gives the new data to paste back, and
  `editor.html` saves them into the file. `data-edit="off"` on a figure keeps it fixed.
- **Kept in the browser.** Live edits are stored per browser and are visible to every page on the same origin (on
  `file://`, every local file you open), so treat them as a scratch copy, not a private one; save the ones you keep into
  the file. An edited figure shows its pencil all the time. `?kpreset` at the end of the address drops a deck's stored
  edits before anything is drawn, and an edit that stops a load is dropped on the next one.
- **Write `<` as `\u003c` inside figure JSON.** The browser reads the script element before JSON does, so a raw `<` from
  source material (`</script>`, `<!--`) could end the data and become markup. The runtime and `editor.html` already write
  it this way; `check.mjs` fails a deck whose figure JSON holds a raw `<`. Limits: 400 boxes and 800 lines per board,
  24 series and 2,000 points per series, 5,000 values per plot in all (400 categories for bars, columns, waterfall, pie,
  donut and radar), 80 by 80 heatmap cells.

**Plots.** The same runtime draws charts from JSON, with hover tooltips, a legend that hides and shows a series, and an
entrance animation. Press **D** on a plot to open a data grid beside it: type a number and the chart redraws as you type;
add or remove rows and series, or switch the chart type. Use a plot when the numbers may change during the talk or you need
more than the built-in `chart` layout's column, bar and line; it fits the `chart` layout in place of `figure.chart`.

```html
<figure class="kp-plot" aria-label="Weekly active users, web and mobile, weeks 1 to 12">
  <script type="application/json">
{"type": "line", "x": ["W1", "W2", "W3", "W4"],
 "series": [{"name": "Web", "y": [42, 44, 49, 58]}, {"name": "Mobile", "y": [20, 22, 26, 33], "dash": true}],
 "unit": "k", "annotations": [{"x": "W4", "series": 0, "text": "launch"}]}
  </script>
</figure>
```

- `type`: `column`, `bar`, `line`, `area`, `waterfall`, `scatter`, `bubble`, `pie`, `donut`, `heatmap`, `radar`.
- Category charts: `x` (labels) and `series: [{name, y: [numbers or null], color, dash}]`; `stack: true` (column, bar,
  area), `smooth: true` (line, area). `color`: `s1`, `s2`, `s3`, `brand`, `hot`, `muted`, `ink`, `ink2` or `#hex`.
- Scatter and bubble: `series: [{name, points: [[x, y, size]]}]` with `xlabel`, `xaxis: {min, max, log}`, `xunit`, `sizeLabel`.
- Heatmap: `x` (columns), `yCats` (rows), `z: [[row values]]`; the colour ramp keeps every number readable in every theme.
- Pie and donut: `x` holds the slice labels, one series; `center` is the text in a donut's middle; `colors: {0: "s1"}`.
- Waterfall: the first value is the start; `totals: [indices]` marks running-total bars; `colors: {up, down, total}`.
- Shared: `unit`, `prefix`, `decimals`, `locale`; `y: {min, max, log, label, zero}`; `highlight: [{series, index}]` (the
  rest go muted, a pie slice pulls out); `annotations: [{x, y, series, text}]`; `lines: [{y, text}]` reference lines;
  `legend: false`; `steps: true` (one series per click); `title`.

Colours come from the theme, so the S panel restyles plots and boards; print, PDF, PPTX, thumbnails and reduced motion show the
final state, and a hidden data table reads the numbers to screen readers. The checker fails a board or plot in a deck without
the runtime, data that is not valid JSON, a figure that did not draw and a figure without `aria-label`. See
`examples/boards.html` and `examples/plots.html`.

## 6b. Images

Photos and illustrations go in `<img>` inside `image-left`, `image-right`, `team`, or as `data-bg` / `<img class="bleed">` on `full-bleed` (cropped with `object-fit: cover`, scrim added for legibility).
Always give `alt` text. Re-encode photos without EXIF/GPS (Pillow: open, convert, save; `sips` alone keeps metadata).

Local generation (nothing leaves the machine): `tools/gen-images.sh` renders the illustrations in `assets/` with the Draw Things CLI (`z_image_turbo`), strips metadata through Pillow and
writes JPEGs of about 70 to 110 KB; `tools/gen-images.sh name "prompt" seed WxH` renders one more. Rules that came from the Wireless 101 pipeline: generated images are **illustrative only**; never ask
for text, numbers, charts or diagrams (models garble them, so those stay SVG); no real people or brands; judge each render and drop the bad ones.
The four examples use `assets/aria-hero.jpg`, `aria-market.jpg` and `warehouse.jpg`; `abstract-teal.jpg` is a spare for dark decks.

## 7. Presenter keys and tools

| Key | Action |
|---|---|
| right, down, space, PageDown, N, click | next build / slide |
| left, up, PageUp, Backspace, Shift+space | previous |
| Home / End | first / last slide |
| number + Enter | jump to slide (a toast shows what you typed; works in the presenter window too) |
| **G** | overview (light table; arrows move, Enter opens). **Esc** only closes panels, the overview, the laser or the marker; it never opens anything, so a clicker's Esc cannot put the grid on the projector |
| **P** | presenter view in a new window (this is the presenter view, not PDF export): current slide, a Next pane that previews the next build (or the next slide when builds are done), notes (A- / A+ or + / - change their size), timer (click or T pauses; `data-duration="20"` on the deck makes it a countdown that turns amber for the last two minutes), clock, an AUDIENCE SCREEN badge when the projector is blanked. Every key above works there too, and it reconnects if the audience window is reloaded (allow pop-ups) |
| **M** | marker: draw on the slide with mouse, pen or finger. **1 2 3 4** red / yellow / blue / white, **H** highlighter, **E** eraser, **Ctrl/Cmd+Z** undo, **C** clear, **Esc** leave. Kept per slide, remembered per deck in localStorage, shown in the presenter window, never printed |
| **L** | laser pointer: a red dot follows the mouse and leaves no trace |
| **D** | edit the board or plot on this slide live (decks with `add-figures.mjs`; see 6a). Esc or Done closes; edits stay in this browser until Reset |
| **O** | outline: every slide with title, link, layout, build count, notes flag; click to jump, filter, Copy as text; `#` copies one slide's link, Links copies them all |
| **K** | copy a link to this slide (also the link button in the toolbar) |
| **A** | play or pause the voice, when the deck has `data-narration` clips (see 12a). Paused, it stays quiet when you change slides |
| **R** | the voice of this slide again, from the start |
| **J** | second language on/off, when the deck has a `kp-i18n` block (see 9a) |
| **V** | camera bubble on/off, when the deck has `data-camera` (see 12b). Drag it; click it for a larger one |
| **S** | theme and font panel; hover or focus a theme or pairing to preview it live on the slide, click to keep it |
| **B** or **.** / **W** | black / white screen |
| **F** or **F5** | fullscreen (F5 so a clicker's start button does not reload the page) |

The toolbar at the bottom fades when idle (and the cursor hides). Every slide has a link: `deck.html#pricing`, from `data-id="pricing"` on the section, else from its title, else `#slide-7` (`#/7` and `#7` work too); the address bar follows the current slide. Touch: swipe left/right; tap the
left 22% to go back (the rest advances); the toolbar stays visible while it has keyboard focus. `prefers-reduced-motion` is honoured in JS: no transitions, builds appear instantly, counters show the final value.

## 8. PDF and print

Open the deck in Chrome, **Cmd/Ctrl+P**, destination "Save as PDF", margins "None", turn on "Background graphics". `@page` is 1920x1080 px, one slide per
page, all builds shown, backgrounds kept, toolbar and marker hidden. Headless: `page.pdf({preferCSSPageSize: true, printBackground: true})`.

## 9. Right-to-left and Arabic

Set `dir="rtl" lang="ar"` on `<html>` (the lang drives chart number formatting: Arabic-Indic digits for `ar`, and `data-build="count"` accepts Arabic-Indic digits) or on a single `<section>`. See `examples/arabic-sample.html`. Serif themes carry `--f-ar-d` (Noto Naskh Arabic) for Arabic headings; Arabic headings get line-height 1.25. All layout uses logical properties, so slides mirror (image-left becomes right, timelines run
right to left, the wipe direction flips). An Arabic face loads on demand. Keep code in `dir="ltr"` blocks (the code layout already is).

Arabic font pairings (`data-fonts`): `kufi-fustat` (Noto Kufi Arabic / Fustat, the Khutwa 101 set), `noto-arabic`, `cairo`, `tajawal`, `amiri` (Naskh)
and `messiri`; each sets `--f-ar-d`/`--f-ar-b` too. `node tools/add-look.mjs deck.html --fonts kufi-fustat --embed` puts the font files inside the deck
(base64 woff2, SIL OFL 1.1), so it makes no font request at all. The files and their licences are in `library/fonts/files/`, listed per pairing in
`library/fonts/embed.json`; `node tools/vendor-fonts.mjs <pairing>` downloads them (build time only).

## 9a. A second language at the press of a button

One deck, two languages, no second file. Put a JSON block among the slides; a globe button joins the toolbar (key **J**) and the words
change in place, so fullscreen, the voice and the camera carry on:

```html
<script type="application/json" id="kp-i18n">
{"lang": "ar", "label": "عربي", "layout": "mirror",
 "text":  {"One idea <em>per slide</em>": "فكرة واحدة <em>في كل slide</em>"},
 "notes": {"pricing": "ملاحظات المتحدث للـ slide دي"}}
</script>
```

- `text`: the inner HTML of a heading, paragraph, list item, cell or label, exactly as written in the slide, and its translation. The deck
  title goes in too (tab and footer). `notes`: speaker notes by `data-id`.
- `layout`: `mirror` lays a right-to-left language out from the right, like `dir="rtl"`. `keep` leaves pictures and columns where they are
  and only turns the text, for slides drawn around a picture on one side.
- Words drawn in SVG, canvas, boards, plots and code stay as they are. `data-i18n="off"` marks a text that stays on purpose.
- `"audio": "audio/ar/"` (optional): a folder of clips in that language, named like the first ones. The voice changes with the words; a
  slide without a clip there plays the first language. Without `audio` the voice stays the same in both languages.
- `deck.html?lang=ar` opens in that language, and a deck remembers the last choice.
- `node check.mjs deck.html --lang ar` checks the slides in the second language and lists every text without a translation.
- The editor shows and saves the first language only.

## 10. Checker

```
node check.mjs deck.html [more.html] [--themes] [--shots out/] [--outline] [--plan PLAN.md] [--phone] [--pdf out.pdf] [--pptx out.pptx] [--lang ar] [--offline]
```

Opens each deck at 1920x1080, shows every slide with all builds revealed and prints a short list: `slide n: element, what is wrong, fix:`. It reports
content outside the safe area (120 px sides, 96 px top/bottom) or the slide, text wider than its box, text under 20 px, text contrast under 4.5:1 (including
gradient-filled headline accents), text drawn on top of other text (an eyebrow under the title, timeline columns running together),
a combining mark the font draws beside its letter instead of over it (x̄ as x‾), a `PLAN.md` label left on a slide (`Fence:`), and console errors. Exit code 1 on failure; a 15-slide deck takes about 2 seconds. `--themes` repeats the run in every
theme the deck defines (use it before sending a deck to someone who might press S). `--shots` saves a PNG per slide. `--outline` prints the deck's outline (n, title, layout, builds, magic, and `NO NOTES` where notes are missing), handy for reviewing a generated deck without opening it,
and compares it with `PLAN.md` next to the deck: a different slide count, order (by `data-id`) or layout is an error, a different title a warning. `--plan file` names another outline file.
`--pdf out.pdf` saves the PDF from the command line (the print styles: one 1920x1080 page per slide, every build shown, links kept).
`--pptx out.pptx` saves a PowerPoint file for people who need one: each slide is a picture (builds shown) and the speaker notes are
its PowerPoint notes, so it plays and prints anywhere but is not editable as text; edit the HTML and export again. No extra install.
`--phone` also opens the deck on phones (390x844 upright, 844x390 and 667x375 sideways, touch, 3x pixels) and reports a page wider or taller than the
screen, a slide that does not fit, toolbar buttons off screen or under 24 px, `position:fixed` or oversized media inside a slide, demo controls under
24 px when sideways, console errors, and more than 50 MB of canvases and decoded pictures (iPhones close such a page); it prints how large 28 px text reads on each phone. On phones the deck plays sideways (the toolbar moves into
the side letterbox on wide phones); upright, a hint under the slide says to turn the phone.

Needs Playwright (ask before installing it on someone else's machine; it downloads a browser): `npm i playwright@1.64.1 && npx playwright install chromium`. The checker prints the Playwright version and path it uses. `--offline` blocks remote HTTP and WebSocket requests except the font hosts (not WebRTC); without it, every remote host the deck contacts is listed as a warning, and remote scripts, iframes, forms, imports and fetches in the slides are warned about. Or set `PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs` and
`CHROME_PATH=/path/to/chrome`.

## 12. Checklist before you present

- `node check.mjs deck.html --themes` is green.
- Press **G**: the sequence reads as a story; every slide has one claim.
- Press **P**: notes on every slide that needs one; the timer works.
- Try the Magic Move pairs and the builds once in presentation order.
- Print to PDF and look at page 1, the chart page and the last page.
- Open with the system's reduced-motion setting on if your audience may need it.

## 12a. Narration (recorded voice per slide)

Add `data-narration="audio/my-deck/"` to `<main class="deck">` and put one MP3 per slide in that folder, named after the
slide's link id (`data-id`, for example `audio/my-deck/pricing.mp3`). Once the first slide's clip loads, the deck says so:
a "This deck has sound" bar with a play button appears in the top corner (Arabic labels when `lang="ar"`), and a speaker
button joins the toolbar (key **A**, also from the presenter window). Browsers only play sound after a click, so the button is how a
visitor starts it; starting on the last slide goes back to the first. While the voice runs, each slide plays its clip, shows all
its builds, and moves to the next slide when the clip ends; navigating by hand keeps narrating from where you land.
The bar controls each slide's recording: play or pause (**A**), this slide again (**R**), a line to jump inside the clip, and the time.
A paused deck stays quiet when you change slides; the bar fades with the toolbar. `data-narr-stop` on a slide stops the voice after its
clip instead of moving on (a question to the room, a demo).
Jumping inside a clip needs a server that can send part of a file: a double-clicked file, GitHub Pages and `present.mjs` can, Python's `http.server` cannot.
Until the files exist the deck shows no button at all, so a deck can ship first and get its voice later.

## 12b. Slides that run

Three things need no code of your own:

- **A real page on a slide**: `<figure class="kp-site" data-src="https://example.com" data-width="1280"><img src="still.jpg" alt="…"></figure>`.
  The page loads when its slide comes up and is removed when it leaves. The picture stays under it for print, PDF, no internet, or a site
  that refuses to be framed (many do: check first). `data-width` is the width the page is drawn at; `data-allow="microphone"` passes a permission on
  (`microphone`, `camera`, `fullscreen`, `autoplay`, `clipboard-write`). A page from another site runs in a sandbox: it cannot move the deck to another address.
- **The speaker's camera**: `data-camera` on `<main class="deck">` adds a camera button (**V**). It starts only when asked, and the picture stays in this window.
- **Clicks that stay on the slide**: `data-click="off"` on `<main class="deck">`: a mouse click no longer changes the slide; keys, clicker, swipe and the toolbar do.

Present from `node tools/present.mjs deck.html` when a deck uses the camera, live pages or long recordings: a small web server that only this
computer can reach. It serves the deck and its media; other `.html` pages (a local live page) need `--pages`, `.json` and `.pdf` need `--allow-data`.
Present only decks you trust this way: the browser remembers the camera permission for the address, so each deck gets its own port (`--port N` picks one).
A double-clicked file asks for the camera each time, and some pages refuse to load inside it.

A slide is a web page, so it can hold things a slide file can't: a working app screen, a calculator, a simulation you drag,
sound and speech, code you edit and run, a game, another page in an iframe, a video that plays only on its slide, a live camera.
`examples/beyond-slides.html` has one of each; its source (`examples/src/beyond-slides.html`) is the pattern to copy:
wrap widgets in `.bx-ui` (clicks there don't advance), take colours from the theme tokens, and run anything that moves or
makes sound only while the slide is current. The video in it (`assets/edit-in-browser.mp4`) is a recording of `editor.html`.

## 12c. Light mode

Phones, tablets, computers with 4 GB or less, and any device where the browser closed the deck last time get `html.kp-light` and `kp.light === true`: the slide is laid out at its real size instead of being scaled
down from 1920 px (which a phone paints at 5760 px first), and glass blur is off. Decks can read `kp.light` to leave out 3D and live pages. `?light=1` and
`?light=0` choose by hand. The rules for a deck shared by link are in the publish-deck skill, `references/sharing.md`.

## 13. Known limits

- Web fonts come from Google Fonts on demand; offline, the system fallbacks in each stack are used (set `data-fonts="system"` for fully offline decks).
- Charts are simple on purpose: column, bar and line, up to three series, no stacked or dual-axis.
- Magic Move morphs matching elements; it does not morph SVG path shapes into different paths.
- The presenter view needs pop-ups allowed and uses `postMessage`, so both windows must stay open.
- The engine fits type by shrinking to 78% (display numbers and headlines to 50%); below that the checker reports the slide instead of shrinking further.

<!-- LIBRARY:START (generated by tools/build-gallery.mjs from tools/library-data.mjs; edit the data file) -->
