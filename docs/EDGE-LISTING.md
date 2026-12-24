# Microsoft Edge Add-ons listing

Same package and screenshots as for Chrome ([CHROME-LISTING.md](CHROME-LISTING.md)); the store logo is `docs/screenshots/edge/logo-300x300.png`.

Partner Center: https://partner.microsoft.com/dashboard/microsoftedge/overview
(registration is free; choose an individual account).
Certification can take up to seven business days.

- **Package:** the same `metricate-chromium-<version>.zip`.
- **Availability:** Public, all markets.
- **Properties:**
  - **Category:** Productivity
  - **Privacy policy:** "No, this add-on does not access, collect or
    transmit personal information"; no URL needed.
  - **Website:** https://github.com/Thomas10111/Metricate
  - **Support contact:** https://github.com/Thomas10111/Metricate/issues
  - **Mature content:** no.
- **Privacy:** the same answers as for Chrome (see "Privacy practices" in
  [CHROME-LISTING.md](CHROME-LISTING.md)):
  - **Single purpose description:** the Chrome single purpose text.
  - **Permission justification:** the manifest asks for no API permissions.
    If Partner Center asks about the content script running on all pages,
    use the Chrome host permission justification.
  - **Remote code:** No. Everything is in the package.
  - **Data usage:** tick no data types, then confirm the certifications.
  - **Privacy policy URL:** not needed, as no data is collected.
- **Store listing (English):**
  - **Description:** the same text as for Chrome.
  - **Extension store logo:** `logo-300x300.png`
  - **Small promotional tile:** `docs/screenshots/chrome/promo-tile-440x280.png`
  - **Screenshots:** the same four as for Chrome (`docs/screenshots/chrome/`, at most 6 allowed).
  - **Short description:** taken from the manifest ("Adds metric values next
    to US customary and imperial units on web pages.").
  - **Search terms** (at most 7): metric, converter, units, imperial,
    Celsius, recipes, measurements
- **Notes for certification:**

```
Metricate is one content script that adds metric values next to US and imperial measurements in the page text. It runs on all pages because measurements can appear anywhere. It asks for no API permissions, makes no network requests and stores nothing. To test: open any page with US units, for example a US recipe; the metric values appear in brackets. Source code: https://github.com/Thomas10111/Metricate
```
