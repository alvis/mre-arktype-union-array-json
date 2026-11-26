# arktype: an array of a union can't be rebuilt from its own JSON

This repository reproduces a bug in `@ark/schema`. The JSON of a schema whose array element is a union can't be read back into the same schema. `type.schema(schema.json)` returns a node that prints `{}` and throws when you call `.allows()`.

Calling `type.schema` in the process that built the original schema can look correct, because the node is already cached there. Rebuild it in a new process, as anything that stores the JSON and reloads it does, and it breaks.

## Versions

- `arktype` 2.2.10 with `@ark/schema` 0.56.9. 2.2.9 (0.56.8) and 2.1.20 (0.46.0) behave the same way.
- `arktype` 3.0.0-rc.12 doesn't have the bug.
- Node.js 26.13.1

## Reproduction

```sh
npm install
npm run repro
```

`src/write.mjs` builds three array schemas and saves their `.json` to `ir.json`. `src/read.mjs` then starts as a separate process, rebuilds each one with `type.schema(json)`, and checks one valid value against it.

## Expected

Each rebuilt schema has the same expression as the original and accepts the sample value:

```text
literalArray     expression=("x" | "y")[] allows(["x"])=true
objectUnionArray expression=({ kind: "a" } | { kind: "b", x: string })[] allows([{"kind":"a"}])=true
objectArray      expression={ a: string }[] allows([{"a":"v"}])=true
```

## Actual

Only the array whose element isn't a union survives:

```text
literalArray     sequence=[{"unit":"x"},{"unit":"y"}]
                 expression={} allows(["x"])=throws TypeError: this.undefinedAllows is not a function
objectUnionArray sequence=[{"required":[{"key":"kind","value":{"unit":"a"}}],"domain":"object"},{"required":[{"key":"kind","value":{"unit":"b"}},{"key":"x","value":"string"}],"domain":"object"}]
                 expression={} allows([{"kind":"a"}])=throws TypeError: this.undefinedAllows is not a function
objectArray      sequence={"required":[{"key":"a","value":"string"}],"domain":"object"}
                 expression={ a: string }[] allows([{"a":"v"}])=true
```

The same failure happens without the write step:

```js
import { type } from 'arktype';

type.schema({ proto: 'Array', sequence: [{ unit: 'x' }, { unit: 'y' }] }).allows(['x']);
// TypeError: this.undefinedAllows is not a function
```

## Cause

The bug comes from how the JSON is written and how it's read back.

1. **Writing.** `possiblyCollapse` in `out/parse.js` shortens `{ variadic: X }` to `X` when `X` is an array. A union's JSON is the array of its branches, so a sequence whose variadic element is a union is written as `sequence: [branch, branch]`.
2. **Reading.** The structure's `sequence` key is parsed by `constraintKeyParser("sequence")` in `out/constraint.js`. That parser reads an array as a list of separate constraints. Each branch becomes its own sequence node, and the structure ends up compiled against a child that doesn't exist (`this.undefinedAllows`).

## Suggested fix

A structure has at most one sequence, so an array under `sequence` can only be a collapsed variadic union. Expanding it before handing it to the generic parser fixes all three cases above, and tuples and nested arrays still round-trip. In `out/structure/structure.js`:

```diff
         sequence: {
             child: true,
-            parse: constraintKeyParser("sequence")
+            parse: (schema, ctx) => constraintKeyParser("sequence")(Array.isArray(schema) ? { variadic: schema } : schema, ctx)
         },
```

Another fix is to stop `possiblyCollapse` from collapsing a `variadic` that is an array. That would change the JSON arktype writes.
