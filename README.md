# Trollie

Scan a food barcode and see how processed it is, what's been added, and what to buy instead.

- **Scan** any UK product with the iPhone camera, type the barcode, or search by name. Product data comes from [Open Food Facts](https://world.openfoodfacts.org).
- **Score out of 100**, printed like a till receipt: additives by risk level, ingredients made in unusual ways, UK traffic-light nutrition and processing level.
- **Tap any ingredient or additive** to see what it is, how it's made and its possible effects.
- **Better options** from the same category, ranked by score.
- **Claude** (with your own Anthropic API key, stored only on your phone) writes a take on any product, explains ingredients, reads label photos for products that aren't in the database, and answers questions in the Ask tab.
- Warnings for things you want to avoid: allergens, palm oil, sweeteners, non-vegan or non-vegetarian ingredients.

## Put it on your iPhone

1. Open the app's address in Safari.
2. Tap Share › Add to Home Screen.
3. To be asked for the camera only once ever: turn **off** "Open as Web App" in that sheet, then in Safari tap the **aA** button › Website Settings › Camera › **Allow**. (With "Open as Web App" on, it opens full-screen but iOS asks for the camera once each time you open it.)
4. In Trollie, open Settings and paste your Anthropic API key.

## Files

- `index.html`, `styles.css`, `app.js`: the app
- `knowledge.js`: the additive table, ingredient library and scoring
- `vendor/`: the barcode reader ([barcode-detector](https://github.com/Sec-ant/barcode-detector), zxing-wasm)
- `sw.js`, `manifest.webmanifest`, `icons/`: home-screen and offline support

Scores are a guide built from regulators' decisions and published research, not medical advice.
