import { readFileSync } from 'node:fs';
import { type } from 'arktype';

// rebuild each schema from its JSON IR in a process that never built the original
const ir = JSON.parse(readFileSync('ir.json', 'utf8'));
const samples = { literalArray: ['x'], objectUnionArray: [{ kind: 'a' }], objectArray: [{ a: 'v' }] };

for (const [name, json] of Object.entries(ir)) {
  const schema = type.schema(json);
  let allows;
  try {
    allows = schema.allows(samples[name]);
  } catch (error) {
    allows = `throws ${error.constructor.name}: ${error.message}`;
  }
  console.log(`${name.padEnd(16)} sequence=${JSON.stringify(json.sequence)}`);
  console.log(`${''.padEnd(16)} expression=${schema.expression} allows(${JSON.stringify(samples[name])})=${allows}`);
}
