# Metricate design

Metricate adds metric values next to US customary and imperial units on web
pages: "a 14- to 16-mile hike" becomes "a 14- to 16-mile (22.5 to 26 km)
hike". It is a Firefox add-on built around an engine that has no browser code.

The design treats conversion as translation. Page text is parsed into an
internal representation of quantities, the quantities are converted, and
metric text is generated from them. Regular expressions are used only to
recognize tokens such as numbers and unit names; what an expression means is
decided by a parser working on tokens.

## Why not regular expressions over the whole text

The design comes from experience with an earlier regex-based converter. Its
remaining bugs were almost all about structure, not about recognizing a
number or a unit:

- **Context is lost.** A regex finds "number + unit" and discards what is
  around it, so every rule that needs context (a range, a quotation, a
  hyphenated word, a price) has to look back into the string again. These
  checks pile up and interfere with each other.
- **Passes see each other's output.** One pass per unit family, each
  inserting text right away, means every pattern must avoid matching values
  inserted earlier, and the result depends on the order of the passes.
- **One text node at a time.** "mi<sup>3</sup>" arrives as "mi" and "3", so
  no pattern can see cubic miles.

## Pipeline

```
page text nodes
  → block reader       joins the text nodes of a block, keeps an offset map
  → tokenizer          numbers, units, keywords, words, signs, with positions
  → parser             every quantity expression the tokens can form
  → context rules      skip prices, names, arcminutes, values already given
  → selection          the longest expressions that do not overlap
  → converter          imperial quantity → metric quantity (no text involved)
  → formatter          metric unit, rounding, text
  → inserter           all values at once, into the right text node
```

Front end: block reader, tokenizer, parser, context rules. Transformation:
converter. Back end: formatter, inserter. Each stage is a pure function except
the block reader and the inserter, so each can be tested on its own.

Each stage in short:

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
   [US or UK](#us-or-uk).
7. **Insertion**: the value goes in brackets right after the expression,
   "6 ft (1.83 m)", but never inside a link or a superscript. A watcher
   converts content that the page adds later. Converting a page twice
   changes nothing, because the rules recognize the values already there.

## Internal representation

Defined in [`engine/src/types.ts`](../engine/src/types.ts).

```
Quantity {
  shape:     value | range | list | size | feetAndInches | poundsAndOunces
  values:    [{ number: { value: 14, sigFigs: 2 }, span }, ...]
  unit:      [{ unit: 'mile', power: 1 }]     pounds per square inch: [{pound, 1}, {inch, -2}]
  dimension: length | area | volume | mass | temperature | temperatureDifference | speed | ...
  span:      the whole expression; the metric value goes after its end
}
```

- **Units are algebra.** A compound unit is a list of base units with
  powers. The converter converts each base unit once and multiplies, and the
  resulting dimension picks the metric unit: volume gives L or m³, pressure
  kPa, speed km/h. Cubic miles, square yards or pounds per square inch need
  no entries of their own. Mass per area is a pressure only per square inch
  or foot; "200 pounds per acre" or "8 oz per square yard" (a rate, a fabric
  weight) is not converted.
- **Precision travels with the number.** The significant figures as written
  are kept with each value, so the formatter can show more digits when the
  source has them ("1,000.5 ft"). They never reduce the precision below the
  rounding rule (see Formatter).
- **Temperature differences are their own dimension.** "up to 15 °F warmer"
  converts by 5/9 without the 32 offset.

## Tokenizer

Every piece of text gets a token kind (see `TokenKind`). Spelling variants
become one token: "ft", "feet", "foot", ′ and ' are all the unit foot; -, –,
— and − are all a dash, and the parser decides whether it is a range, a
hyphen or a minus sign.

Number tokens settle their syntax once:

- Thousands separators: a comma, space or no-break space followed by exactly
  three digits ("2,990", "10 000"). "2 10-inch" is therefore two numbers.
- Decimal comma: "3,5" when one or two digits follow the comma.
- Sign: a minus only at the start or after a space, never glued to a digit or
  a letter ("3-5", "F-16").
- Fractions: ½, "1/2", "1 1/2", "½-1".
- Number words: two, half, a quarter, three quarters, million, and sequences
  that add up: "twenty five", "two hundred and fifty". A count before a
  hyphenated value stays a count: "twenty five-foot boats".

The keyword list is short: to, and, between, from, per, by, up to, square,
cubic, x.

## Parser

Rules are sequences of token kinds. The parser returns every expression
that fits, overlapping ones included; after the context rules, the selection
keeps the longest, so "20 feet to 35 feet" is one range and not two values.

| Expression | Rule | Example |
| --- | --- | --- |
| Value | number unit | 7 ft |
| Range | number [unit] (dash \| to) number unit | 14- to 16-mile; 2,990 - 14,000 lbs |
| Range | between number [unit] and number unit | between 100 and 200 ft |
| List | number / number ... unit | 44/44/43 mpg |
| Size | number [unit] x number [unit] [x number] unit | 3 x 4 ft; 12"W x 8"D |
| Feet and inches | number foot number inch | 5' 10"; 6 ft 2 in |
| Pounds and ounces | number pound number ounce | 1 lb 2 oz |
| Compound unit | number unit per unit; number unit-per-unit | 30 miles per hour |
| Square and cubic | number (square \| cubic) unit; unit² unit³ | 1,000 cubic yards |
| Hyphenated adjective | number-unit[-word] | a 33-foot-wide road |

"and" without "between" is not a range ("1 and 2 ft" can be a list): only
"2 ft" is converted.

## Context rules

Applied to each parsed quantity with the tokens around it. When unsure, do
not convert: a missing value is better than a wrong one.

**How the rules are built** (`engine/src/context.ts`). Each rule is a
function from a candidate and the tokens to the candidate (kept or changed)
or nothing (rejected). Rules see only tokens, never re-read the text, and do
not depend on each other's order. They run before the selection of the
longest candidates, so a rejected candidate leaves room for a shorter one.
Three rules settle the parser's doubts and run only on candidates with that
doubt; a candidate with a doubt no rule settled is dropped. The words the
rules use are lists in `engine/src/context-words.ts`, so most new cases need
a word, not code. There are twelve rules: name before the number, currency
before the number, arcminutes, metric value already given, temperature
difference, quote as feet or inches, evidence for a possible unit, word
joined to the unit, unit multiplied by another, sign written as a word, end
of a larger size, and free throws. `engine/test/context.test.ts` tests each
in both directions, and a test fails when a rule has no rows there.

A reason to reject a whole expression must also reject its shorter parts:
"2 ft 7 in (0.79 m)" must not leave "2 ft" to be converted, "65 mph to
75 mph (105 to 120 km/h)" must not leave "65 mph", and "D-5'.5"" must not
leave ".5"". Such rules (metric value already given, name before the number)
reject the expression, and every candidate overlapping it is rejected too.

| Rule | Example | Decision |
| --- | --- | --- |
| Number glued to letters by a hyphen | the F-16 ft; H-7' | skip, it is a name |
| Currency before the number | $3,750 Foot | skip, it is a price |
| ′ after a degree sign | 54°40′ | skip, arcminutes |
| Metric value in brackets right after | 2 ft 7 in (0.79 m) | skip, already given |
| Metric value right before, then `/`, `(`, `;`, "or", or a comma inside a bracket | 2,820 m or 9,250 ft; 160 km/h (100 mph); between 7,000 and 8,600 m (23,000 and 28,200 ft) | skip, already given |
| A line that starts with a metric amount, then only words and commas before the bracket | 250g of butter, softened (1 cup) | skip, already given |
| Metric value anywhere in the bracket right after | 350 miles (304 nmi; 563 km) | skip, already given |
| A distance after a slash and a unit | 26 kW⋅h/100 mi | skip, the "per" part of a unit |
| A number glued to a number and ⁄ | 181⁄2 ft (18½ without its elements) | skip, part of a fraction |
| A word such as "square" or "high" between the value and the bracket | 50 ft square (15 m); 7 feet high (2.1 m) | skip, already given |
| A unit multiplied by another with ⋅ or · | 28,537,000 acre⋅ft | skip, a different quantity |
| "minus" or "negative" before the number | minus 108 F | negative value |
| A size read only from its end, after a glued x | 53 1/2/53 1/2x11x93 1/4" | skip, better nothing than part of a size |
| FT in a text with FG | (9-12 FG, 0-1 FT) | skip, free throws |
| ’ or " closing a quotation | ‘north of 15’ votes; the “747” project | skip, a quotation mark |
| " after a number of 1000 or more | NY 10118" | skip |
| Unit joined to a word that changes it | in-flight, lb-ft, foot-pounds | skip |
| "up to", "by", "increments", "warmer" before °F | up to 15°F | temperature difference |
| A verb such as "drops", "fell", "rose" right before a single °F value | drops 5 °F; but: dropped to 20 °F, dropped around 20 °F | temperature difference |
| "below zero" or "above zero" after °F | 20 °F below zero (−29 °C) | signed value, placed after "zero" |

**Ambiguous unit words need evidence.** "in" is far more often a
preposition than inches, so it counts as inches only with evidence for it:
end of sentence or punctuation after it, a bracket, part of a size ("12 x 8
in"), glued with a hyphen ("10-in"), a dimension word after it ("3 in
wide"), "a" before the number and a noun after "in" ("a 55 in TV"), or a
decimal or fraction ("12.3 in"). Evidence against overrides it: an article,
pronoun or determiner after "in" ("in the", "in my"), a number that looks
like a year (whole, 1000 to 2100), a number after "in" ("1 in 10", "a 2-in-1
laptop"), or
"pressure" or "barometer" before it ("Pressure 30.23 in", inches of mercury).
"born in 1948 in the year of the dragon" is therefore not converted. The
same applies to ' ’ and " as feet and inches, and to number words such as
"one", and to a lone F: "212 F" with a space, or glued after "at", "preheat"
or "oven" ("roasting at 325F"), but not "the 777F". Unambiguous units such as
ft, lbs and mph need no evidence.

**Accepted limitations** (tests marked todo, or documented): "6sqft" as the
name of a website, a stress in psi written out in a headline ("18,000-Pound
Stress to the Square Inch"), and model numbers such as "Boeing 777-300 ft",
which look like "Route 66-5 miles". Each is too rare to justify a rule.

**To do later** (todo cases, and "Known restrictions" in the README): rates
per area ("200 pounds per acre" as kg/ha, "8 oz per square yard" as g/m²);
counts written with x ("6 x 12 oz cans" is read as a size; sizes other than
lengths should need a unit on every side); a change and a temperature in one
range ("rose about 10 °F to 80 °F"); and the page's quick check, which skips
blocks whose only number is a teen word or "thousand" ("fifteen feet"): its
word list should come from the tokenizer's tables, like the fraction
characters do.

**Beyond the tokens.** Some mistakes need the meaning of the sentence, not
the tokens around a value: idioms ("killed both birds with one stone" is not
6.4 kg) and feet as a body part ("the first person to put two feet on the
summit"). They are todo cases in `engine/test/cases/found-in-use.ts`; rules
for single phrases would only move the problem, so they wait for a
different approach. So does product knowledge: perfume is sold by the fluid
ounce, so "EDP 1.7 oz" is 50 mL, not 48 g. Also outside a block's text: a map
scale that shows "60km" and "37miles" in separate elements, and a label in
the block before the value ("Pressure", then "30.23 in").

## Formatter and inserter

- The metric unit is chosen from the dimension and the size of the value:
  mm, cm, m or km; g or kg; mL, L or m³; km³ for very large volumes.
- Both ends of a range use the unit of the upper end: (1.36 to 2.27 kg).
- **Rounding: at most 1 % error.** A written "3 inches" means 3 inches, not
  anything from 2.5 to 3.5, so the shown value must stay close to the exact
  one. Show at least 2 significant digits, at least as many as the source
  has, and more until the shown value is within 1 % of the exact value:

  | Imperial | Exact | Shown | Error |
  | --- | --- | --- | --- |
  | 3 in | 7.62 cm | 7.6 cm | 0.3 % |
  | 6 in | 15.24 cm | 15.2 cm | 0.3 % (15 cm would be 1.6 %) |
  | 12 in | 30.48 cm | 30.5 cm | 0.1 % |
  | 100 yards | 91.44 m | 91 m | 0.5 % |
  | 60 mph | 96.56 km/h | 97 km/h | 0.5 % |
  | 5,000 ft | 1,524 m | 1,520 m | 0.3 % (1,500 m would be 1.6 %) |
  | 1,000.5 ft | 304.9524 m | 304.95 m | the source has 5 digits |

- **Temperatures are rounded to whole degrees**, at most 0.5 °C off, because a
  percentage makes no sense near 0 °C: 52 °F gives 11 °C. A temperature
  difference uses the 1 % rule like any other value.
- The value goes after the whole expression: after "33-foot-wide", inside a
  closing bracket or quotation mark, before a colon.
- Inserted text is recognized as a metric value already given, so a later
  run, such as after the page changes, does not convert it again.

### US or UK

Gallons, quarts, pints, cups, fluid ounces, spoons and mpg differ between US
customary and imperial units, by 4 to 20 %. Length, area and mass are the
same in both.

1. **The text says it:** "3 US gallons", "5 U.S. gallons", "2 imperial
   pints", "12 UK cups", "36 mpg‑imp", "1 gal (US)". The parser reads the
   qualifier as part of the expression, and it wins over everything else.
   A qualifier is accepted only before a unit that differs, so "3 British
   pounds" stays money.
2. **Otherwise the system is assumed**: imperial on `.uk` sites, US
   everywhere else, except cups, which are US everywhere: British recipes
   weigh in grams and hardly use cups, so a cup on a UK page usually comes
   from an American recipe; the imperial cup (284 mL) is practically
   unused. The value then shows the assumption as a badge after
   the value, "2 pints (950 mL [US pints])", so a wrong guess is visible.
   The badge names the unit that differs, singular for 1 and less ("US
   cup" for 1 or ½ cup, "US cups" otherwise), with the full word for pint,
   quart and gallon even when the text abbreviates. It comes after the
   value because the value is what the reader came for; it is a frame in
   the text colour because a frame reads as something to click, without
   instructions (a dotted underline disappears under a link's underline).
3. **A click on a labelled value switches the whole page** to the other
   system: clicking a US badge makes everything UK, clicking a UK badge
   everything US, so after a click the page is in one system. Most pages use one system throughout; pages that mix them, such
   as comparisons and Wikipedia, name the system in the text, and those
   values have no label and never switch. The click is not remembered
   after a reload.

On the page, a labelled value is a `<metricate-value>` element with the
badge in a `<metricate-label>` (tags of their own, so page styles for span
or abbr do not reach them). Switching removes these
elements and converts their blocks again; values without a label stay and
are recognized as metric values already given.

#### Decisions about the badge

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

#### Signals that were considered and not used

- **`<html lang="en-GB">`**: most sites, British ones included, only write
  `lang="en"`. Of the UK sites checked, only the BBC set `en-GB`, and it is
  already on a `.uk` domain.
- **The browser's language**: it describes the reader, not the page.
- **Clues in the text** such as "litre", "colour" or "£": too easily wrong,
  since US pages quote British prices and Wikipedia mixes spellings.
- **Metric cups** (250 mL, used in Australia, New Zealand and Canada) and
  the Australian 20 mL tablespoon are not handled yet.

## Block reader

Joins the text nodes of one block element (paragraph, list item, table cell,
heading). Inline elements such as `<sup>`, `<b>` and `<a>` are part of the
block; block elements and `<br>` are boundaries that no token crosses. An
offset map from each position of the block text to its text node lets the
inserter put a value into the node where the expression ends. A
superscript 2 or 3 is read as ² or ³ (same length, so positions stay the
same). A value at the very end of a link, `<sup>` or `<sub>` goes after the
element, so it neither becomes link text nor is raised. A MutationObserver
reconverts the blocks that change; this relies on converting twice changing
nothing, which a test checks for every case (the metric value already given
is recognized). Code: `extension/src/blocks.ts`, `extension/src/page.ts`,
tests with jsdom in `extension/test/`.

`<link>` and `<meta>` count as inline: they hold no text, and Wikipedia
puts them between "570 mL" and its footnote mark. An inline element that is
hidden (`display: none` or `visibility: hidden`) is skipped and is a
boundary, so the hidden section number in "2.1 Imperial pint" (Wikipedia's
table of contents) is not read as 2.1 pints. Hidden block content, such as a
collapsed section, is still converted, so it is ready when it opens.

A whole number and a fraction in an element of its own get a space between
them in the block text: Wikipedia writes 18½ as
`18<span class="frac">1⁄2</span>`, which would otherwise read as "181⁄2".
The space exists only in the block text; a value at its position goes at the
end of the node before it.

A table with an imperial and a metric column ("151 ft 1 in" | "46 m") puts
the metric value in a cell of its own. For a block at the end of a table
cell, the engine reads the next cell as if it were in brackets after it
("151 ft 1 in (46 m)"), and for a block at the start, the previous cell
before it ("46 m (151 ft 1 in"). The existing rule for a metric value
already given then decides; only the block's own values are inserted. Only
cells of up to 40 characters count.

Text in another language is skipped like code: the nearest `lang`
attribute decides, so a German page (`<html lang="de">`) stays as it is,
an English quotation in it (`<p lang="en">`) is converted, and a German
paragraph in an English page is not. No `lang`, an empty one or `und`
counts as English. The language itself is declared reliably, unlike the
region (`en-GB`), which is why it decides here but not between US and UK
units. Found on stern.de (2026-12-02), where the closing German quotation
mark in „GEN 100“ was read as inches; the tokenizer now also knows „ and ‚
as opening quotation marks, for English pages that quote German.

### Speed

A content script reaches every page node through a wrapper, so each DOM
property read costs a few microseconds; on a long page, reading the blocks
took more time than the engine. The reader therefore reads each property
once and keeps what is the same for all text in one element (its language,
its block).

A long page is converted in parts (`conversionParts` in `page.ts`), in
slices of about 30 ms, top of the page first, so the page keeps reacting.
An element whose children are blocks is split into them, until the parts
have at most 5,000 characters. No value continues across a block boundary,
so each part reads the same as within the whole; a test and a comparison on
eight real pages (Wikipedia, Project Gutenberg, Hacker News, recipe sites)
confirm that the result is identical. One inline element between blocks,
such as Wikipedia's "Jump to content" link, is a part of its own; elements
without readable text (`<link>`, `<meta>`, a `<span>` with only a `<style>`
inside) are ignored. Text directly in the element, or two inline elements
in a row, keep it whole.

The parts wait in a queue (`PartQueue`) that holds each part at most once,
so a page that keeps changing (a clock, a ticker) cannot make it grow.
Content the page adds or changes later goes before the parts still
waiting, because it is usually what the reader is looking at. If splitting
fails, the error is logged and the root is converted whole.

Measured in Firefox on 2026-12-04, the longest freeze went from 2.4 s to
under 0.1 s on the Wikipedia article "United States" (240,000 characters),
and from 1.7 s to 0.04 s on Moby-Dick (1.2 million characters).

## Testing

- **Cases** (`engine/test/cases/`): every case collected so far, as data:
  the text, where each metric value goes, its numbers and unit. Values are
  compared in base units, so unit choices (cm or m) can change without
  breaking them, with a tolerance of 1 %, the same as the rounding rule.
  Expected values are therefore exact (within 0.01 %), not rounded: the old
  converter's rounded real-page values were replaced by exact ones, each
  only after it agreed with the old value within 3.5 %, so they still check
  the conversion factors independently. Allowing the formatter 3 % instead
  of 1 % makes about 100 cases fail (103 on 2026-12-04). Todo cases are
  left out of the exact value check: their expected value is one Metricate
  cannot produce yet. `numbers.test.ts` holds the number syntax for
  the tokenizer.
- **Formatter tests** check the rounding rule digit for digit, with the
  examples from the table under Formatter.
- **Engine unit tests** (`engine/test/`, `npm test`): tokenizer, parser,
  context rules, converter and formatter each tested on their own, plus end
  to end cases from text to text.
- **Real-page cases:** sentences from real pages (Wikipedia, USGS, recipe
  sites, car reviews, weather forecasts, gov.uk) with the expected result.
  Every bug found on a real page becomes a test.
- **Add-on tests** (`extension/test/`): the block reader, page conversion,
  conversion in parts and slices, and the page watcher on HTML pages in
  jsdom.
- **Live pages:** popular and random pages are loaded in headless Firefox
  with and without the add-on, and the inserted values are reviewed by hand.
  The scripts for this are not part of the repository; every mistake found
  becomes a case in `found-in-use.ts`.

## Build order

1. **Tokenizer** with number syntax and the unit table, fully tested.
2. **Parser** for value and range, then feet and inches, size, list.
3. **Converter** with unit algebra; **formatter** with rounding by
   significant figures. First end to end results: "7 ft (2.13 m)".
4. **Context rules.**
5. **Add-on:** block reader with offset map, MutationObserver, the US/UK
   badge. First signed release. The options page and keyboard shortcut that
   were planned here were dropped: the add-on has no settings, and the badge
   is its only control.
6. **Compound units, number words, temperature differences.**

## Cases the design must handle

Collected from real pages while working on the earlier converter. Each is
now a test; the values are as Metricate shows them, rounded by the 1 % rule.

| Text | Shown |
| --- | --- |
| The 14- to 16-mile hike | (22.5 to 26 km) after "mile" |
| between 100 and 200 ft | (30.5 to 61 m) |
| 1 and 2 ft | only 2 ft converted |
| 2,990 - 14,000 LBS | (1,360 to 6,400 kg) |
| 3-5 lbs; ½-1 cup | ranges, no minus signs |
| 2 10-inch pizzas | (25.4 cm), not 210 inches |
| about 332,500,000 cubic miles | (1,386,000,000 km³) |
| a total volume of about 4 mi<sup>3</sup> | (16.7 km³) |
| 30 miles per hour; 45-mile-per-hour | (48 km/h); (72 km/h) |
| 42 pounds per square foot | (2 kPa) |
| 1,200 feet per minute | (366 m/min) |
| 44/44/43 mpg | (5.3/5.3/5.5 L/100 km) |
| range from 20 feet to 35 feet | one range (6.1 to 10.7 m) |
| warm water (105°F-115°F) | one range (41 to 46 °C) |
| by up to 15°F | (8.3 °C), a difference |
| Elev. 7 ft | (2.13 m), the full stop is not a decimal point |
| Up to 7 3,5” harddrives | (8.9 cm), decimal comma |
| Passenger Volume, F/R: 53/46 ft³ | (1,500/1,300 L), a list, not a fraction |
| a -5 lb change | (−2.27 kg) |
| 14-16" wide | (35.6 to 41 cm) |
| widened by two feet | (61 cm) |
| about 332.5 million cubic miles | (1,386,000,000 km³) |
| the F-16 ft; $3,750 Foot; 54°40′; 6sqft | not converted |
| 2 ft 7 in (0.79 m); 860 miles (about 1,385 kilometers) | not converted, already metric |
| ‘north of 15’ votes; 1931 "gold medal"; NY 10118" | not converted, quotation marks |
| 1:200 stone-to-building; in-flight; 163 lb-ft | not converted |

## Open questions

- Where does a value go in "(105°F-115°F)": inside the brackets, as now, or
  after them?

Settled since: "1/2- to 1/4-inch" is a range from larger to smaller (1.27 to
0.64 cm); pressure is shown in kPa or MPa; inserted values are in brackets
next to the original, which is never replaced, and there is no option for
it.
