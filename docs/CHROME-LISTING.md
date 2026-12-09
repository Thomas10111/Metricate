# Chrome Web Store listing

Text and settings to paste when Metricate is submitted to the Chrome Web
Store. The package comes from
`npm run package:chromium` (`web-ext-artifacts/metricate-chromium-<version>.zip`).
Keep it in step with [AMO-LISTING.md](AMO-LISTING.md) and the README.

Images are in `docs/screenshots/chrome/`: four screenshots at
1280 × 800 (taken with the Chromium build on the demo pages in
`docs/screenshots/`) and the small promo tile at 440 × 280.

## Chrome Web Store

Developer console: https://chrome.google.com/webstore/devconsole

### Developer account (once)

- **Publisher name:** Thomas10111
- **Contact email:** the store account's own address; it has to be verified,
  and it is shown on the listing.
- **Trader status (EU Digital Services Act):** non-trader. Metricate is free
  and there is no business behind it; a trader has to publish name, address
  and phone number.

### Package

New item, upload `metricate-chromium-<version>.zip`.

### Store listing

- **Description** (plain text, no Markdown):

```
Metricate adds metric values next to US and imperial units on any page: 6 ft (1.83 m), 350 °F (177 °C), 2 cups (470 mL). It writes the metric value in brackets right after each measurement. Nothing is replaced, so you can still see what the page said.

What it converts
• Length, area and volume: inches, feet, yards, miles, square feet, acres, cubic feet
• Weight: ounces, pounds, stone
• Cooking: cups, pints, quarts, gallons, fluid ounces
• Temperature: °F to °C
• Speed, fuel economy, pressure and power: mph, mpg, psi, horsepower

It understands how people really write measurements: ranges ("14 to 16 miles"), sizes ("10 x 12 ft"), feet and inches ("5 ft 10 in"), fractions ("1½ cups"), numbers in words, and values split across links and formatting. It leaves alone what is not a measurement: "born in 1948", "a Boeing 747", prices in pounds, code, input fields, and values the page already gives in metric. Pages in other languages stay as they are.

US or UK?
A US gallon, pint or cup is about 20 % smaller than a British one. Metricate assumes US units, and UK units on .uk sites (cups stay US, because British recipes rarely use them). The assumption is always visible as a small badge after the value, such as "US cups". Click the badge to switch the whole page to the other system. When the text says which system it means ("3 US gallons", "2 imperial pints"), Metricate follows the text.

Private by design
Metricate has no settings, no account and no network access. It works only on the text of the page in your browser and never sends anything anywhere.

Metricate is open source under the MIT license: https://github.com/Thomas10111/Metricate
```

- **Category:** Tools (under Productivity). If the list has no Tools, pick
  the closest fit for a page utility; Shopping is the second choice.
- **Language:** English
- **Store icon:** `extension/icons/icon-128.png`
- **Screenshots:** in this order, `1-article.png`, `2-product.png`,
  `3-recipe.png`, `4-recipe-uk.png` (the store shows no captions).
- **Small promo tile:** `promo-tile-440x280.png`
- **Marquee promo tile:** leave empty.
- **Official URL:** none (it needs a verified domain).
- **Homepage URL:** https://github.com/Thomas10111/Metricate
- **Support URL:** https://github.com/Thomas10111/Metricate/issues
- **Mature content:** no.

### Privacy practices

- **Single purpose:**

```
Metricate shows the metric equivalent next to US customary and imperial measurements in the text of web pages, for example "6 ft (1.83 m)".
```

- **Host permission justification** (the content script matches all URLs;
  Chrome counts that as a host permission):

```
Measurements in US or imperial units can appear on any web page, so the content script runs on all pages to find them and write the metric value next to them. It only reads and changes the text of the page. It makes no network requests and stores nothing.
```

- **Remote code:** No, I am not using remote code. Everything is in the
  package.
- **Data usage:** tick none of the data types. Tick all three
  certifications (no selling, no use unrelated to the single purpose, no use
  for creditworthiness or lending).
- **Privacy policy URL:** not needed, as no data is collected. If the form
  insists: https://github.com/Thomas10111/Metricate#readme

### Distribution

- **Payments:** free
- **Visibility:** Public
- **Regions:** all regions

### Test instructions (optional)

```
No account or setup needed. Open any page with US units, for example a US recipe or a product page, and the metric values appear in brackets after the measurements. Where a US and a UK unit differ (cups, pints, gallons), a small badge such as "US cup" follows the value; click it to switch the page to UK units.
```
