# Phone rows on the shared range semantics

- `PhoneParameterList.tsx` range rows: keys use `stepKeyMove` + `stepRange`; the - and + buttons use `stepRange(value, p, -1 or 1, 'step')`; Home and End stay min and max; the value field shows and accepts `entryDecimalsOf(p)` decimals; `parseEntry` and `snapValue` get the whole parameter.
- A cyclic row's - and + stay enabled at the ends (they wrap).
- Drag decision: the raw drag value stays clamped to [min, max], then `snapValue(raw, p)` applies stops. A cyclic drag does not wrap, because a finger-relative drag that jumps from one end to the other under the finger is more surprising than stopping at the end; keys and buttons wrap. The graph stores the end 360 as 0.
- No undo for jumps exists in the rows, so `isRangeJump` is not used.
- Tests: `PhoneParameterList.semantics.test.tsx` (real Simson line and Binomial-normal graphs). Browser check: `polish/semantics-check.cjs` at 390x844 on `simson-line` and `probability/binomial-normal`.
