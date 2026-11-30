# Metricate

A Firefox add-on that adds metric values next to US customary and imperial
units on web pages: "a 14- to 16-mile hike" becomes "a 14- to 16-mile
(22.5 to 25.8 km) hike".

Status: early development. The design is in [docs/DESIGN.md](docs/DESIGN.md).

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
