# Metricate

A Firefox add-on that adds metric values next to US customary and imperial
units on web pages: "a 14- to 16-mile hike" becomes "a 14- to 16-mile
(22.5 to 26 km) hike".

Status: version 1.0.0, submitted to addons.mozilla.org. The design is in
[docs/DESIGN.md](docs/DESIGN.md).

![A recipe with metric values next to cups, ounces and °F](docs/screenshots/1-recipe.png)

## Using Metricate

There is nothing to set up. Once installed, Metricate converts every page
you open, including content that loads later as you scroll.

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
- **US or UK.** Gallons, pints, quarts, cups, fluid ounces and mpg differ
  by up to 20 % between the two. Metricate assumes US units, and UK units
  on `.uk` sites (cups stay US). A small badge after the value shows the
  assumption: "2 cups (470 mL `US cups`)". **Click the badge** to switch
  the whole page to the other system. When the text names the system
  ("3 US gallons"), there is no badge. The details are in
  [US or UK units](#us-or-uk-units).
- **Privacy.** Metricate has no settings, no account and no network
  access. It reads the text of the page in your browser and changes it
  there; nothing is stored or sent anywhere.

### Known restrictions

Metricate decides from the words around a value, not from the meaning of
the sentence or the layout of the page. That is enough for most text, but
not for these:

- **Idioms and body parts:** "killed two birds with one stone" gets 6.4 kg,
  and "put two feet on the summit" gets 61 cm.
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

## How it works

Metricate treats the job like a translation: the text is read into an
internal representation of quantities, which is then written out again in
metric units. No regular expression tries to match whole expressions.

1. **Block reader** (`extension/src/blocks.ts`): joins the text nodes of one
   paragraph, list item or table cell into one text, so "12" in a `<b>` and
   "inches" in a link are read together. Code, input fields, editable text
   and text marked as not to translate are skipped.
2. **Tokenizer** (`engine/src/tokenizer.ts`): splits the text into tokens
   such as number, unit, keyword ("to", "by", "square", "per"), word, dash,
   slash and bracket. Numbers are read first in all their forms (1,000.5,
   3½, 8+9⁄16, "two and a half"), then units ("ft", "sq. ft", "°F",
   "fl oz"). Words that may or may not be units, like "in", "F" or "stone",
   are marked as possible units.
3. **Parser** (`engine/src/parser.ts`): finds every expression the tokens
   could form, even overlapping ones: a single value, a range
   ("3 to 5 ft"), a list, a size ("13-by-5-foot"), a pair ("5 ft 10 in").
   Units are kept as terms with powers, so "ft²", "lb/in²" and "mph" all get
   a dimension.
4. **Context rules** (`engine/src/context.ts`): look at the words around
   each expression and drop the ones that are not measurements: names
   ("Boeing 747"), money, a metric value already given next to it, "in" as
   a preposition ("born in 1948"), and similar. When a doubt is not
   settled, nothing is converted.
5. **Selection**: of the remaining expressions, the longest ones that do not
   overlap win.
6. **Converter and formatter** (`engine/src/converter.ts`,
   `engine/src/formatter.ts`): convert to SI, pick a suitable metric unit
   (mm, cm, m or km, and so on) and round so the error stays under 1 %,
   keeping at least the precision of the original. Temperatures are rounded
   to whole degrees; a temperature difference ("warmer by 5 °F") follows the
   1 % rule. Where US and UK units differ, see
   [US or UK units](#us-or-uk-units).
7. **Insertion**: the value goes in brackets right after the expression,
   "6 ft (1.83 m)", but never inside a link or a superscript. A watcher
   converts content that the page adds later. Converting a page twice
   changes nothing, because the rules recognize the values already there.

## US or UK units

Length, area and mass are the same in both systems, so feet, pounds and
acres need no decision. Volumes are not:

| Unit | US | UK (imperial) | Difference |
|---|---|---|---|
| gallon | 3.785 L | 4.546 L | 20 % |
| quart, pint | 946 mL, 473 mL | 1.137 L, 568 mL | 20 % |
| cup | 237 mL | 284 mL | 20 % |
| fluid ounce | 29.6 mL | 28.4 mL | 4 % |
| mpg | 1 mpg = 0.425 km/L | 1 mpg = 0.354 km/L | 20 % |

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

### Decisions about the badge

- **No menus, settings or instructions.** The add-on should explain itself;
  the badge is the only control.
- **The badge names the unit that differs**: "US cups", "UK pint",
  "US gallons", "US mpg". "US" alone left open what it refers to, and
  "assumed US units" was longer than the value itself. "US cups" is a term
  people know from recipes, and "UK cups" is its obvious counterpart.
- **Singular for 1 and less**, plural otherwise: "1 cup" and "½ cup" give
  "US cup", "2 cups" and "1½ cups" give "US cups". Units without a plural
  stay as they are ("US fl oz", "US mpg").
- **Full words** for pint, quart and gallon, even when the page abbreviates:
  "5 gal" gives "US gallons", because the badge should be clear on its own.
- **After the value, not before**: the value is what the reader came for,
  and the badge is a note on how it was calculated. Every other inserted
  value also starts with the number.
- **A frame in the text colour**, because a frame reads as something to
  click. A dotted underline was too subtle and disappears under a link's
  own underline. The frame works in links, headings, small print and on
  dark backgrounds.
- **Page-wide switching**: most pages use one system throughout, so one
  click should fix all values. Pages that mix systems, such as comparisons
  and Wikipedia, usually name the system in the text.

### Signals that were considered and not used

- **`<html lang="en-GB">`**: most sites, British ones included, only write
  `lang="en"`. Of the UK sites checked, only the BBC set `en-GB`, and it is
  already on a `.uk` domain.
- **The browser's language**: it describes the reader, not the page.
- **Clues in the text** such as "litre", "colour" or "£": too easily wrong,
  since US pages quote British prices and Wikipedia mixes spellings.
- **Metric cups** (250 mL, used in Australia, New Zealand and Canada) and
  the Australian 20 mL tablespoon are not handled yet.

## Layout

- `engine/`: the conversion engine in TypeScript, with no browser code.
  Text goes in, quantities and metric text come out.
- `extension/`: the Firefox add-on. It reads the page, calls the engine and
  inserts the values.
- `docs/`: design notes, the text for the addons.mozilla.org listing, and
  the screenshots with their demo pages.

## Development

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

### Temporary install

For a temporary install, open `about:debugging` in Firefox, choose
**This Firefox**, then **Load Temporary Add-on**, and pick
`extension/manifest.json` after `npm run build`.

## Publishing on addons.mozilla.org

1. Raise `version` in `extension/manifest.json` and `package.json`,
   and commit.
2. `npm run package` runs the tests, the type check and both linters, then
   writes the add-on package to `web-ext-artifacts/metricate-<version>.zip`.
3. `npm run source` writes the source zip.
4. In the AMO developer hub, submit a new version "On this site", upload
   the package, answer yes to the source code question and upload the source
   zip. The listing text and the notes to the reviewer are in
   [docs/AMO-LISTING.md](docs/AMO-LISTING.md).

## Signing a test build

Release Firefox keeps only add-ons signed by Mozilla. A test build is signed
as an unlisted add-on with the same ID, `metricate@thomas10111`:

1. Raise `version` in `extension/manifest.json` and `package.json`.
   Mozilla signs each version only once.
2. Set `WEB_EXT_API_KEY` and `WEB_EXT_API_SECRET` (from
   https://addons.mozilla.org/developers/addon/api/key/) in the shell, then
   run `npm run sign`. The signed `.xpi` lands in `web-ext-artifacts/`.
3. In `about:addons`, click the gear icon, choose
   **Install Add-on From File**, and pick the `.xpi`.

## License

MIT, see [LICENSE](LICENSE).
