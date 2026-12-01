# Metricate

A Firefox add-on that adds metric values next to US customary and imperial
units on web pages: "a 14- to 16-mile hike" becomes "a 14- to 16-mile
(22.5 to 25.8 km) hike".

Status: early development. The design is in [docs/DESIGN.md](docs/DESIGN.md).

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
   to whole degrees. Gallons, pints, cups and mpg differ between US and UK:
   unless the text says which ("3 US gallons"), Metricate assumes UK on
   `.uk` sites and US elsewhere, shows the assumption in a small
   badge ("2 pints (950 mL [US pints])"), and a click on such a value
   switches the page.
7. **Insertion**: the value goes in brackets right after the expression,
   "6 ft (1.83 m)", but never inside a link or a superscript. A watcher
   converts content that the page adds later. Converting a page twice
   changes nothing, because the rules recognize the values already there.

## Layout

- `engine/`: the conversion engine in TypeScript, with no browser code.
  Text goes in, quantities and metric text come out.
- `extension/`: the Firefox add-on. It reads the page, calls the engine and
  inserts the values.
- `docs/`: design notes.

## Development

Requires Node 23.6 or newer, which runs TypeScript directly.

```
npm install
npm test            # engine tests
npm run typecheck   # TypeScript type check
npm run build       # bundle the content script into extension/dist/
npm run lint        # build, then check the add-on with Mozilla's linter
```

For a temporary install, open `about:debugging` in Firefox, choose
**This Firefox**, then **Load Temporary Add-on**, and pick
`extension/manifest.json` after `npm run build`.

## Signing

Release Firefox keeps only add-ons signed by Mozilla. Metricate is signed as
an unlisted add-on with its own ID, `metricate@thomas10111`:

1. Raise `version` in `extension/manifest.json`.
2. Set `WEB_EXT_API_KEY` and `WEB_EXT_API_SECRET` (from
   https://addons.mozilla.org/developers/addon/api/key/) in the shell, then
   run `npm run sign`. The signed `.xpi` lands in `web-ext-artifacts/`.
3. In `about:addons`, click the gear icon, choose
   **Install Add-on From File**, and pick the `.xpi`.

## License

MIT, see [LICENSE](LICENSE).
