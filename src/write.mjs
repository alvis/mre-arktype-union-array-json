import { writeFileSync } from 'node:fs';
import { type } from 'arktype';

// serialize each schema's JSON IR so a fresh process can rebuild it
const schemas = {
  literalArray: type("('x' | 'y')[]"),
  objectUnionArray: type({ kind: "'a'" }).or({ kind: "'b'", x: 'string' }).array(),
  objectArray: type({ a: 'string' }).array(),
};

const ir = Object.fromEntries(Object.entries(schemas).map(([name, schema]) => [name, schema.json]));
writeFileSync('ir.json', `${JSON.stringify(ir, null, 2)}\n`);
for (const [name, schema] of Object.entries(schemas)) console.log(`${name.padEnd(16)} ${schema.expression}`);
