# Metricate

Firefox add-on that adds metric values next to US customary and imperial
units. Design: `docs/DESIGN.md`.

## Rules

- **Written from scratch.** Do not copy code or test files from
  `../Everything-Metric-Firefox`: that project has no license, so its code
  is not ours to reuse. Ideas, behaviour and real-page examples are fine.
- **Engine has no browser code.** Everything under `engine/` must run in
  Node; DOM access belongs in `extension/`.
- **Every fix or feature comes with a test** in `engine/test/`.
- **TypeScript only with erasable syntax** (no enums, namespaces or
  parameter properties): Node runs the tests by stripping types, and
  `tsc` only type checks (`noEmit`).
- Node is at `C:\Program Files\nodejs`; in Git Bash run
  `export PATH="/c/Program Files/nodejs:$PATH"` first.
- The user enters the addons.mozilla.org API key and secret themselves;
  never ask for or store them.
