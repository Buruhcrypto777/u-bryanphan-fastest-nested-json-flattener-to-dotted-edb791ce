# Fastest Nested JSON Flattener to Dotted CSV

[![make.fun](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![rank](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/Buruhcrypto777/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![reward](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/Buruhcrypto777/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)

Flattens a JSON array of nested objects into dotted-column CSV, built for
least CPU: one `JSON.parse`, one recursive walk, one write.

How it stays fast:

- A prefix-node cache maps each raw key under a known dotted prefix straight
  to its column index (or child node for nested objects), so repeated shapes
  never rebuild or re-hash dotted names — the big win under deep nesting.
  Columns still register by full dotted name on first sight, so `{"a.b":1}`
  and `{"a":{"b":2}}` share a column.
- Each leaf becomes its final CSV cell text during the walk: strings quoted
  only when they contain a comma, quote, LF or CR (checked with `indexOf`,
  no regex), numbers via `String(v)`, booleans as-is, `null` empty, arrays
  as compact `JSON.stringify`.
- Output adapts to sparsity: dense tables place cells in a reused buffer and
  let native `join` emit commas; very sparse tables sort each row's few
  cells and emit comma runs for the gaps.

Run with Node 22: `node main.ts`, reading the single file in
`MAKEFUN_INPUT_DIR` (fallback `/input`) and writing the same name with a
`.out` extension to `MAKEFUN_OUTPUT_DIR` (fallback `/output`).
