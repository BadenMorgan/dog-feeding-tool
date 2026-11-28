# Dog Feeding Tool

A simple feeding tool to determine how much food to give your dog.

Live site: https://badenmorgan.github.io/dog-feeding-tool/

## Structure

```
index.html                    page markup
assets/css/styles.css         theme tokens and layout
assets/js/main.js             theme toggle + calculator wiring
assets/data/feeding.json      breeds, brands, products, charts, and methods
assets/logo.png               brand mark used in the header
assets/favicon-*.png          browser tab icons (48/192/512)
assets/apple-touch-icon.png   home screen icon for iOS/Android
.nojekyll                     serve files as-is, no Jekyll processing
.github/workflows/deploy.yml  publishes the repo root to Pages on push to main
```

No build step and no dependencies — plain HTML, CSS and JavaScript. The page
loads `assets/data/feeding.json` and builds the selectors, fields, feeding
chart, and working from it.

## Data

`feeding.json` is the only source for what the calculator can do:

- `breeds`, `brands`, and `products` — a product lists the breeds it applies to, the brand it belongs to, and which life stages it has (`puppy`, `adult`, or both).
- `charts` — keyed by `productId:stage`. A `"status": "placeholder"` entry is listed in the selectors and has no grams. A `"status": "ready"` entry carries the printed chart and how to read it.
- `defaults` — the breed, brand, product, and stage selected on load.

Each ready chart names a `method`:

| Method | How the amount is read |
|---|---|
| `interpolate-rows` | Exact column (age). Linear read between numeric rows (expected adult weight). |
| `interpolate-columns` | Exact row (activity). Linear read between numeric columns (current weight). Optional `modes` (kibble only, or kibble alongside a pouch) and a `nearest-column` extra for pouch count. |

`meals` is either a fixed `count` or `rules` on the column value (3 meals through 5 months, then 2). `cupGrams`, `cupMl`, and `kcalPerKg` are per chart, so one bag’s cup does not transfer to another. Weights outside the printed range are clamped and flagged in the UI.

The Royal Canin Dachshund puppy and adult charts are transcribed from the packaging. Placeholder breed, Placeholder brand, Placeholder product, and Adult only are empty on purpose so the selectors show the shape before a chart exists.

### Adding a food

1. Add the breed and brand if they are not already listed.
2. Add a product with `brandId`, `breeds`, and `stages`.
3. Add a `charts` entry for each stage. Copy a ready chart of the same shape and replace the name, axes, grams, cup weight, and energy. Leave `"status": "placeholder"` until the numbers are transcribed.

## Local preview

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000. The config is fetched, so opening the HTML file directly will not load the charts.

## Deployment

Pages is configured with **Settings → Pages → Source: GitHub Actions**. Every
push to `main` uploads the repo root and deploys it.
