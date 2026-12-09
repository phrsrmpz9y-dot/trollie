# Trollie

Scan a food barcode and see how processed it is, what's been added, and what to buy instead.

- **Scan** any UK product with the iPhone camera, type the barcode, or search by name. Product data comes from [Open Food Facts](https://world.openfoodfacts.org).
- **Score out of 100**, printed like a till receipt. Ultra-processing and seed oils cost the most, then additives by risk level, ingredients made in unusual ways and UK traffic-light nutrition.
- **Where it's from and how natural it is**: origin of the ingredients, where it was made and packed (from the oval packer code), farming like grass-fed or free-range, and whether it's straight from source, traditionally made, processed or ultra-processed. Straight-from-source, British and well-farmed food earns points back; fat from untouched meat, fish, eggs and dairy isn't marked down.
- **Vapes, nicotine pouches, snus and tobacco** get a risk level instead of a score, with strength, contents, known effects and UK law. Found through [Open Products Facts](https://world.openproductsfacts.org), a label photo, or by picking the type.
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
- `nicotine.js`: the vape, pouch, snus and tobacco library and risk levels
- `vendor/`: the barcode reader ([barcode-detector](https://github.com/Sec-ant/barcode-detector), zxing-wasm)
- `sw.js`, `manifest.webmanifest`, `icons/`: home-screen and offline support

Scores are a guide built from regulators' decisions and published research, not medical advice.
