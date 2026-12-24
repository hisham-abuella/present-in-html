# A deck people open from a shared link

A shared link is mostly opened on a phone, inside Facebook, WhatsApp or LinkedIn, on a slow connection. Such a browser has far less
memory than the computer the deck was made on, and closes the page when it runs out ("A problem repeatedly occurred" on an iPhone).
Measured on a real 45-slide deck: 37 full-size canvases held 700 MB and iPhones closed it; with the rules below it holds 36 MB.

**Limit: 50 MB of canvases and decoded pictures.** A pixel costs 4 bytes whatever the file size: a 1920x1080 canvas or picture is 8 MB.
`check.mjs deck.html --phone` measures it and fails above 50.

## What the engine already does (light mode)
Phones, tablets, computers with 4 GB or less, and any device where the browser closed the deck last time get `html.kp-light` and `kp.light === true`: the slide is laid out at its real size
(scaling 1920px down makes a phone paint it at 5760px first) and glass blur is off. Try it anywhere with `?light=1`; `?light=0` turns it off.
An older deck gets it with `scripts/upgrade.mjs`.

## What the deck has to do
1. **Canvases exist only on screen.** Size a canvas when its slide becomes `is-current`; when the slide leaves, set `width = height = 1`.
   Free on every slide change, not after a delay: quick swipes postpone the delay and they pile up. In light mode draw at 1440x810.
2. **3D is optional.** When `kp.light` is true do not load three.js: show a flat drawing, or a picture of the finished scene (1440x810 WebP).
3. **Load one or two slides at a time.** Write `<img data-src="...">` and set `src` for the current slide and the next; in light mode take
   it away again from the others. Never leave the picture out of the overview and print (`beforeprint`: load all).
4. **No live pages inside slides in light mode**: an iframe is a whole second page, and a deck inside a deck costs as much again.
5. **Pictures are files, not base64**, at most 1600px wide, WebP or JPEG at quality 75 to 80. Base64 keeps a slow phone on an empty
   screen until every picture has arrived. Aim for an HTML file under 700 KB. (For a deck sent as one file, base64 is right.)
6. **Say that it is loading**: a short line right after `<body>`, removed by a script at the end of the page.
7. **Voice loads when played**: `preload="metadata"` on phones.
8. **Nothing private or useless for visitors**: show camera and recording buttons only on `file:` or `localhost`.

## Wide phones
A phone held sideways is wider than 16:9, so the page shows beside the slide. A full-bleed drawing or photo then ends in a hard line; fade it:
```css
@media screen and (min-aspect-ratio:17/9){ .my-canvas{mask-image:linear-gradient(90deg,#000 95%,#0000)} }
```
Keep labels out of the last 5%. For a photo that zooms, put the mask on its slide, not on the photo.

## Open it like an app
Browser bars take a third of a sideways phone, and an iPhone gives web pages no fullscreen. Added to the home screen, the deck opens without them.
A shared link cannot do this by itself; the visitor chooses Share, then Add to Home Screen. In `<head>`:
```html
<link rel="manifest" href="deck.webmanifest"><link rel="apple-touch-icon" href="icon-180.png">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes">
```
`deck.webmanifest`: `{"name":"...","short_name":"...","start_url":"index.html","scope":"./","display":"fullscreen","orientation":"landscape",
"background_color":"#000","theme_color":"#000","icons":[{"src":"icon-512.png","sizes":"512x512","type":"image/png"}]}`.
build-site.mjs writes a clean copy of the manifest and publishes its icons (keep them next to the deck). It takes only the members above plus `id`,
`display_override`, `lang` and `dir`; with `--strip-notes` the names come from the deck's title.

## The preview card
In `<head>`: `description`, `og:title`, `og:description`, `og:url`, `og:image` (full https address, 1280x720 JPEG of the first slide, under
300 KB) with `og:image:width`, `og:image:height`, `og:image:alt`, and `<meta name="twitter:card" content="summary_large_image">`.
Also add `<link rel="image_src" href="cover.jpg">`: build-site.mjs copies the files the deck names by a relative path, and `og:image` is a full address.

## Before sending the link
- `check.mjs deck.html --phone`: no errors, under 50 MB.
- Open it once on a real phone from inside the app it will be shared in, and swipe quickly through every slide. A simulated phone on a
  computer has the computer's memory: it does not crash where a real one does.
