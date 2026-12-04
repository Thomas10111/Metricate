# Engine tests

Run all tests (engine and extension) from the project folder with
`npm test`. To run one file or a few tests:

```
node --test engine/test/cases.test.ts
node --test --test-name-pattern="born in" engine/test/cases.test.ts
```

Why the tests work the way they do (the 1 % tolerance, exact values, the
twice check) is explained in [docs/DESIGN.md](../../docs/DESIGN.md),
section Testing. This file explains how to read and add tests.

## Files

| File | Tests |
|---|---|
| `numbers.test.ts` | Number syntax: each text must be read as one number with this value (`1,000.5`, `3½`, `8+9⁄16`) |
| `tokenizer.test.ts` | Which numbers the tokenizer finds in a text |
| `parser.test.ts` | Which quantities the parser selects, before the context rules; open doubts are shown with `?` |
| `context.test.ts` | Each context rule in both directions, as the text a reader sees |
| `formatter.test.ts` | The 1 % rounding rule digit by digit, and the choice of metric unit |
| `index.test.ts` | Inserting the values into the text |
| `cases.test.ts` | Runs every case in `cases/` (see below) |
| `../../extension/test/page.test.ts` | The block reader, page conversion and the split of a page into parts, on HTML in jsdom |
| `../../extension/test/watcher.test.ts` | The content script's page watcher: content added later, in jsdom |
| `../../extension/test/slices.test.ts` | The content script on a long page: converted in slices, top first, and completely |

Most behaviour is tested through the cases. The unit tests above are for
details that a case cannot show, such as the exact number read from a text
or the rounding of one value.

## Cases

A case is a piece of page text and the conversions Metricate should make in
it. The files in `cases/`:

| File | Cases |
|---|---|
| `basics.ts` | Each unit and each kind of expression at least once |
| `found-in-fork.ts` | Cases found while fixing the Everything Metric fork: quotation marks, ranges, hyphens and names, number syntax, volumes |
| `known-bugs.ts` | Cases the fork still got wrong; the reason Metricate uses a tokenizer and a parser |
| `real-pages.ts` | Sentences from real pages, each checked by hand, with the page as `source` |
| `found-in-use.ts` | Cases found while using the signed add-on, with the page and date as `source` |

`case.ts` defines the format and two shorthands:

```ts
// one conversion: the text, where the value goes (after this text), the exact value, the metric unit
one('a 6 ft wall', '6 ft', 1.8288, 'm'),

// a range or a size gives several values
one('S = 1×2×3 in', '1×2×3 in', [2.54, 5.08, 7.62], 'cm'),

// nothing must be converted; the note says why
none('born in 1948 in Ohio', { note: '“in” is a preposition here' }),

// with options
one('2 cups of milk', '2 cups', 568.26, 'mL', { options: { imperialCups: true } }),

// a known limitation: reported as todo, not as a failure
none('according to 6sqft', { note: 'the name of a website', limitation: 'a website name that is also a unit; too rare for a rule' }),
```

A case with several conversions, or from a real page, is written out in full:

```ts
{ text: "The 1,050-foot Empire State Building would only be", expect: [{ after: "1,050-foot", values: [320.04], unit: "m" }], source: "en.wikipedia.org/wiki/Empire_State_Building" },
```

Use `nth: 2` in an expected conversion when the `after` text occurs more
than once and the value goes after the second one.

## What every case checks

1. **The conversions**: the same number of values at the same positions,
   in the same kind of unit. Values are compared in a base unit, so
   `25.4 cm` and `254 mm` are equal, and may differ by 1 % (0.6 °C for
   temperatures), as the rounding rule allows.
2. **Exact expected values**: an expected value must match the exact
   conversion within 0.01 %. Write `1.8288` for 6 ft, not `1.83`: a value
   that is already rounded would let a wrong result pass, or a right one
   fail. Cases with a `limitation` are left out of this check, because
   Metricate cannot make their conversion yet.
3. **Converting twice changes nothing**: the converted text, converted
   again, stays the same. The page watcher may see a block twice, so the
   values Metricate added must be recognized as metric values already
   given.

A failing case prints the text, the expected and the actual conversions,
and the note:

```
  text:     a 6 ft wall
  expected: “…a 6 ft” (1.8288 m)
  actual:   nothing
```

## Adding a case

Every fix or feature comes with a case. When a page converts something
wrongly, copy the sentence into `found-in-use.ts` with the page as `source`,
write what should happen, and add a `note` saying why. Then make it pass.
