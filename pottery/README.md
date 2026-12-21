# Clay

A pottery game, all on one wheel. You throw a pot from a lump of clay, watch it dry hard in a time-lapse, then glaze it by dipping, brushing and blowing glaze bubbles, or type a few words to have a design painted on it. Last, flames engulf the pot right where it sits and it comes out finished. Sounds are rendered with [earshot](https://github.com/Leonxlnx/earshot) (`sfx/`). The room is a 360° photograph, "Brown Photostudio 05" by Sergej Majboroda from Poly Haven (CC0), in `env/`.

Open `index.html` from any static server. The game is plain ES modules plus three.js, loaded from jsDelivr, with no build step.

## Files

- `main.js`: the game (scene, wheel, clay, glaze simulation, stages).
- `design.js`: the design box. It holds the model registry, the art direction and the built-in painter.
- `style/examples/*.png`: reference images of the design style, rendered by the built-in painter.
- `style/render.html`: renders more examples, e.g. `style/render.html?p=a swan|red star`.

## The shelf

When the page runs as a Claude artifact with the `db`, `user` and `assets` capabilities, a finished pot can be put on a shared shelf (the shelf button at the end). Saving stores a still of the pot (rendered off screen, matted onto transparency) and the piece itself: its mesh and its three glaze maps, gzipped into a JSON asset. The shelf shows the stills on oak planks, with a count of pieces created, likes, and a Recent / Most liked filter. Opening a piece rebuilds it in 3D and draws it with the game's own renderer, material and lights, turning at the wheel's speed; drag to spin it. The main scene pauses while the shelf is open. Data: `shelf/<user>` holds that person's pieces and `likes/<user>` the pieces they like. Everyone signed in can read both, and each person writes only their own; people can delete their own pieces, and the artifact's owner can delete any.

### The public shelf (GitHub Pages)

Outside an artifact the shelf talks to a small Cloudflare Worker, `server/worker.js`, deployed as `clay-shelf` at `https://clay-shelf.reneedu.workers.dev` (the address is `SHELF_API` in the shelf code). One D1 database, `clay-shelf`, holds everything: pieces, likes, and the photos and models themselves (`server/schema.sql`). Visitors are anonymous: each browser keeps a random key in `localStorage` and the Worker stores only its SHA-256 fingerprint, which marks whose pieces are whose. So anyone can add pieces and like, and can delete their own pieces from the browser that made them, never anyone else's. Limits: photos up to 700 KB, models up to 1.9 MB, 40 pieces per person, 120 uploads per address a day; files from saves that never became a piece are cleaned up after an hour.

The owner can remove any piece: open the page once as `…/pottery/#admin=<key>` in a browser (the key is the Worker's `ADMIN_KEY` secret; the page saves it in that browser and drops it from the address bar). Requests from other sites are refused by CORS (`ORIGINS` in the Worker; `localhost:8765` is there for testing).

To redeploy after changing the Worker: upload `worker.js` as a module script named `clay-shelf` with a D1 binding `DB` to the `clay-shelf` database (Cloudflare dashboard, `wrangler deploy`, or the API).

## Performance

The renderer lowers its pixel ratio in steps of 0.25 (down to 1) when frames take longer than about 22 ms, so slower devices stay smooth. Add `?hq` to the URL to keep full resolution. Audio is suspended while the tab is hidden. There is no background music.

## The design box and image models

Typing in the box calls `ClayDesign.generate(text)`. If an image model is connected it is asked first. If no model is connected, or the call fails or times out (45 s), the built-in procedural painter draws the design instead, so the box always works.

### Connecting a model (Inkling 2 or any other)

The simplest way is the generic HTTP adapter. Set this before `main.js` loads, e.g. in `index.html`:

```html
<script>
  window.CLAY_DESIGN_MODEL = {
    name: 'inkling-2',
    endpoint: '/api/design',          // your server or proxy; keep API keys out of the page
    // optional:
    headers: { },                      // or (req) => ({ ... })
    body: req => ({ prompt: req.styledPrompt, negative_prompt: req.negativePrompt, width: 1024, height: 1024 }),
    pick: json => json.image,          // where the image is in the response
    sendExamples: true,                // add reference_images: [urls of style/examples] to the default body
  };
</script>
```

You can also do it from code:

```js
ClayDesign.http({ name: 'inkling-2', endpoint: '/api/design' });
```

For anything the HTTP adapter doesn't fit, such as streaming, a WebSocket or an SDK, register a model yourself:

```js
ClayDesign.register('inkling-2', {
  async generate(req) {
    // req = { prompt, styledPrompt, negativePrompt, style, examples, width, height, seed, signal }
    const out = await myClient.images.generate({ prompt: req.styledPrompt, signal: req.signal });
    return out.url;   // a URL, data URL, Blob, ImageBitmap, <img> or <canvas>
  },
}).use('inkling-2');
```

What the game does with the image:

- A white or paper background is keyed out to transparency automatically. A PNG with real transparency is used as-is.
- The image is painted onto the side of the pot facing you, as one panel at true scale. Then it melts and softens in the fire with the glaze.
- If the response has no image, a default `pick` looks in `image`, `url`, `output[0]`, `images[0]`, `data[0].url` and `data[0].b64_json`. Raw base64 is accepted. An `image/*` response body is used directly.

The model API details here are generic. I don't know Inkling 2's actual request format, so set `body` and `pick` to match it. Keep API keys on a server: anything in the page is public.

When the game runs as a claude.ai artifact, the page's security policy blocks requests to other hosts. A model only works when the game is self-hosted, for example on GitHub Pages with your own proxy.

### The art direction

`STYLE` in `design.js` holds a written art direction (`STYLE.prompt`). It is appended to whatever the player types, and goes out as `req.styledPrompt` along with `STYLE.negative` and the example images (`req.examples`). It describes the look of the reference mugs:

- Loose underglaze and wax-resist painting on thrown stoneware.
- One or two big, simple, abstract motifs in a few confident, gestural brush strokes.
- No outlines and no crisp edges. Every edge is soft and slightly blurred, as if the glaze melted over it in the kiln.
- Flat fields of colour with mottled, watery interiors that pool darker and break lighter.
- Dry-brush streaks and tapered marks.
- Sometimes a narrow halo of bare toasted clay around a shape.
- Muted ceramic-oxide colours: cobalt, plum, copper red, rust, amber, moss, celadon, turquoise, cream and tenmoku brown.
- Asked for on plain white, so the background keys out cleanly.

The built-in painter follows the same rules. It picks a motif and colours from the words (swan, horse, hibiscus, star, lily, burst, fish, waves, mountains, moon, heart, leaf, spiral, cloud, or an abstract fallback; colour names such as "blue", "plum" and "copper"), then paints a seamless band that wraps the pot.
