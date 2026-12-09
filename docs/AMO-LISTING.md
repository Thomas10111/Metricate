# addons.mozilla.org listing

Text and settings to paste into the AMO developer hub when Metricate is
submitted as a listed add-on. Keep it in step with the README.

## Name

Metricate

## Summary (250 characters at most)

Adds metric values next to US and imperial units on any page: 6 ft (1.83 m), 350 °F (177 °C), 2 cups (470 mL). The original text stays as it is. Where US and UK units differ, a small badge shows which was used; click it to switch.

## Description (AMO supports some Markdown)

Metricate reads the page the way you do and writes the metric value in brackets right after each US or imperial measurement. Nothing is replaced, so you can still see what the page said.

**What it converts**

- Length, area and volume: inches, feet, yards, miles, square feet, acres, cubic feet
- Weight: ounces, pounds, stone
- Cooking: cups, pints, quarts, gallons, fluid ounces
- Temperature: °F to °C
- Speed, fuel economy, pressure and power: mph, mpg, psi, horsepower

It understands how people really write measurements: ranges ("14 to 16 miles"), sizes ("10 x 12 ft"), feet and inches ("5 ft 10 in"), fractions ("1½ cups"), numbers in words, and values split across links and formatting. It leaves alone what is not a measurement: "born in 1948", "a Boeing 747", prices in pounds, code, input fields, and values the page already gives in metric. Pages in other languages stay as they are.

**US or UK?**

A US gallon, pint or cup is about 20 % smaller than a British one. Metricate assumes US units, and UK units on .uk sites (cups stay US, because British recipes rarely use them). The assumption is always visible as a small badge after the value, such as "US cups". Click the badge to switch the whole page to the other system. When the text says which system it means ("3 US gallons", "2 imperial pints"), Metricate follows the text.

**Private by design**

Metricate has no settings, no account and no network access. It works only on the text of the page in your browser and never sends anything anywhere.

Metricate is open source under the MIT license.

## Categories

Firefox: Language Support, Shopping (AMO allows up to 3 and has no
"Other"; Privacy & Security is meant for tracker blockers and similar tools).

## Tags

AMO offers only a fixed list; these two fit: translate, shopping. Not
privacy: that tag is for privacy tools such as tracker blockers.

## Screenshots

In `docs/screenshots/`, 1280 pixels wide (the article 620 high, the product page 400, the recipes 695),
taken in Firefox with Metricate on
the demo pages next to them (text written for Metricate, no real site):

1. `1-article.png`: "Distances, heights, areas, weights and temperatures in an article."
2. `2-product.png`: "Weight, size and area on a product page."
3. `3-recipe.png`: "A recipe in cups and °F, with the metric values next to them."
4. `4-recipe-uk.png`: "One click on a badge switches the whole page between US and UK cups."

## Other fields

- **License:** MIT
- **Privacy policy:** not needed; Metricate collects no data
  (`data_collection_permissions: none` in the manifest).
- **Homepage:** https://github.com/Thomas10111/Metricate
- **Support site:** https://github.com/Thomas10111/Metricate/issues
- **Support email:** leave empty; questions go to the issues page.
- **Source code:** yes, the content script is bundled. Upload the zip from
  `npm run source` (see "Building from source" in the README).

## Notes to reviewer

The add-on is one content script, bundled from TypeScript with esbuild (not
minified). To rebuild it from the uploaded source:

1. Node 26.13.1 with npm 11.20.0 (any Node 23.6 or newer works).
2. `npm ci`
3. `npm run build`

The result is `extension/dist/contentscript.js`, identical to the file in the
package. The add-on asks for no API permissions. Its content script runs
on all pages, which Firefox shows at install as access to all websites,
because measurements can appear on any page. It makes no network requests
and stores nothing.
