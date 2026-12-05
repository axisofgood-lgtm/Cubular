# Cubular

A playful photo gallery that floats over your website as a cube overlay and unfolds with a click.

- **Floats:** a wireframe cube drifts over your page like an old DVD logo.
- **Unfolds:** click it and it opens into a flat cross of photos.
- **Flips:** swipe sideways for the other six. Six inside, six outside.
- **Lightbox:** tap a photo to pull it forward. Swipe through all twelve, swipe down to close.

## Install

Paste this just before `</body>` on any page you want the cube on, with your own photos:

```html
<script src="https://cdn.jsdelivr.net/gh/axisofgood-lgtm/Cubular@1/cubular.js"
        data-photos="1.jpg, 2.jpg, 3.jpg, 4.jpg, 5.jpg, 6.jpg, 7.jpg, 8.jpg, 9.jpg, 10.jpg, 11.jpg, 12.jpg"></script>
```

List twelve file names or links, separated by commas. Photos 1–6 go inside the cube, 7–12 outside. Names are read relative to your page, so `1.jpg` means the 1.jpg next to it. Full links work too. Walls without a photo keep a generated placeholder.

That's it. There's nothing to download, and it works on any site where you can paste code, including Squarespace, Wix and Shopify.

## Photos

Photos are shown as large as the screen allows, so bigger files look sharper. Aim for at least 1600 pixels along the longest side, or 2000 pixels for large or high-resolution screens. Landscape, portrait and square photos all work, and the lightbox takes the shape of each one. Save them as JPG or WebP at around 500KB each, because all twelve load when the page opens.

## Options

Add these to the script tag:

| Attribute | What it does | Default |
|---|---|---|
| `data-line="#111111"` | Colour of the cube's lines. Use a dark colour on light pages. | white |
| `data-backdrop="#1b1b3a"` | Colour of the layer behind the open gallery. Darker colours work best. | near-black |
| `data-backdrop-opacity="0.7"` | How see-through that layer is, from `0` (clear) to `1` (solid). | `0.88` |

To open the gallery from your own button or link, add `data-cubular-open` to it:

```html
<button data-cubular-open>View gallery</button>
```

From JavaScript: `Cubular.open()`, `Cubular.close()` and `Cubular.setPhotos([...urls])`.

## Versions

`@1` in the link always gives you the latest 1.x release, so fixes arrive automatically. To pin an exact version, use for example `@1.0.0`.

## Hosting it yourself

Prefer not to use the CDN? Download `cubular.js`, put it next to your pages and use `src="cubular.js"` instead.

---

Made in BedStuy by [Axis of Good](https://www.axisofgood.com). MIT licence.

Enjoying Cubular? [Buy us a coffee](https://ko-fi.com/axisofgood).
