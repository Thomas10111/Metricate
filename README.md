# Metricate

A browser add-on for Firefox and Chrome that adds metric values next to US
customary and imperial units on web pages: "a 14- to 16-mile hike" becomes
"a 14- to 16-mile (22.5 to 26 km) hike".

**Install:**
[Firefox](https://addons.mozilla.org/firefox/addon/metricate/) (desktop and Android) ·
[Chrome](https://chromewebstore.google.com/detail/metricate/ckpadkifjjpbldnemfimkphnbomobpmm)

Metricate works wherever measurements appear, for example in articles and blog
posts:

![An article with metric values next to miles, feet, square feet, pounds and °F](docs/screenshots/1-article.png)

and in product descriptions in online shops:

![A product page with metric values next to pounds and ounces, inches and square feet](docs/screenshots/2-product.png)

- **The original stays.** The metric value goes in brackets after the
  measurement: "6 ft (1.83 m)", "350 °F (177 °C)", "a 450 sq ft (42 m²)
  living room". Nothing on the page is replaced.
- **What it converts:** inches, feet, yards, miles, acres, ounces, pounds,
  stone, cups, pints, quarts, gallons, fluid ounces, °F, mph, mpg, psi and
  horsepower, and their combinations such as square feet, cubic yards, feet
  per second or pounds per square foot. Teaspoons and tablespoons stay as
  they are.
- **What it leaves alone:** values the page already gives in metric, words
  that only look like units ("born in 1948", "a Boeing 747", prices in
  pounds), code, input fields, text you are editing, and pages or passages
  in another language (by the page's `lang` attribute; pages that don't
  declare one are treated as English).
- **Privacy.** Metricate has no settings, no account and no network
  access. It reads the text of the page in your browser and changes it
  there; nothing is stored or sent anywhere.

## US or UK units

Length, area and mass are the same in both systems, so feet, pounds and
acres need no decision. Volumes are not:

<div align="center">

| Unit | US | UK (imperial) | Difference |
|---|---|---|---|
| gallon | 3.785 L | 4.546 L | 20 % |
| quart, pint | 946 mL, 473 mL | 1.137 L, 568 mL | 20 % |
| cup | 237 mL | 284 mL | 20 % |
| fluid ounce | 29.6 mL | 28.4 mL | 4 % |
| mpg | 1 mpg = 0.425 km/L | 1 mpg = 0.354 km/L | 20 % |

</div>

All of these are far beyond the 1 % rounding limit, so a wrong guess gives
a visibly wrong value. Metricate decides in this order:

1. **The text says it.** "3 US gallons", "5 U.S. gallons", "2 imperial
   pints", "12 UK cups", "36 mpg‑imp", "1 gal (US)": converted with that
   system, with no badge. A qualifier only counts before a unit that
   differs, so "3 British pounds" stays money.
2. **Otherwise the system is assumed**, by unit:
   - **Pints, quarts, gallons, fl oz and mpg:** UK on `.uk` sites, US
     everywhere else. On a British site these are imperial almost every
     time (beer and milk pints, mpg figures).
   - **Cups: US everywhere, also on `.uk` sites.** British recipes weigh in
     grams and measure in millilitres; the imperial cup (284 mL) is
     practically unused. A cup on a British page usually comes from an
     American recipe.
3. **The assumption is always visible**, as a badge after the value:
   "2 cups (470 mL [US cups])", "1 pint (570 mL [UK pint])".
4. **A click on a badge switches the whole page.** Clicking a US badge
   makes everything UK, clicking a UK badge everything US, so after a click
   the page is in one system. Values that name their system in the text
   never switch. The click is not remembered after a reload.

In a recipe in cups, each cup gets a "US cups" badge. Click a badge and the
whole recipe switches to UK cups: "1 cup (237 mL)" becomes "1 cup (284 mL)".
A click on a UK badge switches back.

![A recipe with US cups badges; a click on a badge switches every cup to UK cups](docs/screenshots/recipe-switch.gif)

## Known restrictions

Metricate decides from the words around a value, not from the meaning of
the sentence or the layout of the page. That is enough for most text, but
not for these:

- **Idioms and body parts:** "killed two birds with one stone" gets 6.4 kg,
  and "put two feet on the summit" gets 61 cm.
- **Pounds as money:** in Britain, "pounds" is also the currency. Metricate
  leaves the amount alone when a currency sign comes before it ("£500") or
  the page converts it to another currency right after it ("100 to 200
  pounds (around $130 to $260)"). Without either, as in "a fine of 500
  pounds", it adds 227 kg.
- **Product knowledge:** perfume is sold by the fluid ounce, so "EDP 1.7 oz"
  is 50 mL, but Metricate shows 48 g.
- **Labels in a separate element:** a weather page that shows "Pressure"
  above "30.23 in" gets 76.78 cm; the same text in one line, "Pressure
  30.23 in", is left alone.
- **Unusual size formats:** IKEA's corner units, "53 1/2/53 1/2x11x93 1/4"",
  get no metric value at all.
- **Two brackets in a row:** in "1.043 pounds (473.1 g) (16.69 oz)",
  Metricate adds grams to the ounces again, although the page already gives
  them.
- **Rates per area** are not converted yet: "200 pounds per acre" (about
  224 kg/ha) or a fabric weight of "8 oz per square yard" (about 271 g/m²)
  get no metric value. Pressure per square inch or foot is converted ("30 psi
  (207 kPa)").
- **Counts written with "x":** "a pack of 6 x 12 oz cans" is read as a size
  and gets "(170 × 340 g)"; "3 x 20 lb" (three weights) the same way.
- **A change and a temperature in one phrase:** "the high rose about 10 °F to
  80 °F" gets "(−12 to 27 °C)"; the first part is a change of 5.6 °C.
- **Teen numbers in words:** a paragraph whose only number is a word such as
  "fifteen" or "thousand" ("a fifteen feet drop") is skipped.
- **Pages in another language** are skipped, and pages that don't declare a
  language are treated as English.

Something converted wrongly, or a measurement missed? Please
[open an issue](https://github.com/Thomas10111/Metricate/issues) with
the sentence as it appears on the page and, if possible, the page's address.

## Layout

- `engine/`: the conversion engine in TypeScript, with no browser code.
  Text goes in, quantities and metric text come out.
- `extension/`: the Firefox add-on. It reads the page, calls the engine and
  inserts the values.
- `docs/`: design notes, the text for the addons.mozilla.org listing, and
  the screenshots with their demo pages.

## Development

Status: version 1.0.1, submitted to addons.mozilla.org. The design is in
[docs/DESIGN.md](docs/DESIGN.md).

Requires Node 23.6 or newer, which runs TypeScript directly.

```
npm install
npm test            # engine and add-on tests
npm run typecheck   # TypeScript type check
npm run build       # bundle the content script into extension/dist/
npm run lint        # ESLint, then build and check the add-on with Mozilla's linter
```

### Building from source

This is how the add-on package is made, and what addons.mozilla.org
reviewers need to check it. Releases are built with Node 26.13.1 and npm
11.20.0 on Windows 11; any Node 23.6 or newer gives the same result.

```
npm ci              # exact dependency versions from package-lock.json
npm run build       # writes extension/dist/contentscript.js
```

`extension/dist/contentscript.js` is the only generated file in the
package. esbuild bundles `extension/src/contentscript.ts` with the engine
into it, without minifying. The rest of the package (`manifest.json` and
the icons in `extension/icons/`) is used as it is.

`npm run source` writes the source zip for the AMO upload to
`web-ext-artifacts/metricate-source.zip`. It contains the last commit, so
commit first.

### Chrome

`npm run package:chromium` runs the same checks and writes the Chrome
package to `web-ext-artifacts/metricate-chromium-<version>.zip`, and the
same files unpacked to `web-ext-artifacts/metricate-chromium/` for "Load
unpacked" in `chrome://extensions`. It has the same content script, bundled
for Chrome 120 and newer, and the manifest without the Firefox settings
(`scripts/package-chromium.ts`).

## License

MIT, see [LICENSE](LICENSE).
