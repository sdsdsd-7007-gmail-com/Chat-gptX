import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import {
  AUTOPILOT_FACTORY_VERSION,
  createAutopilotBlueprint
} from '../src/autopilot-factory.mjs';

let input = '';
for await (const chunk of process.stdin) input += chunk;

try {
  if (!input.trim()) throw new TypeError('provide one issue JSON object on stdin');

  const args = process.argv.slice(2);
  let options = {};
  if (args.length > 0) {
    if (args.length !== 2 || args[0] !== '--config') {
      throw new TypeError('usage: node scripts/create-autopilot-blueprint.mjs [--config <json-path>]');
    }
    options = JSON.parse(await readFile(resolve(args[1]), 'utf8'));
    if (options.schemaVersion !== '1.0') {
      throw new TypeError('config schemaVersion must be 1.0');
    }
    if (options.factoryVersion !== AUTOPILOT_FACTORY_VERSION) {
      throw new TypeError('config factoryVersion must match ' + AUTOPILOT_FACTORY_VERSION);
    }
  }

  const issue = JSON.parse(input);
  const blueprint = createAutopilotBlueprint(issue, options);
  process.stdout.write(JSON.stringify(blueprint, null, 2) + '\n');
  if (blueprint.status === 'BLOCKED') process.exitCode = 2;
  else if (blueprint.status === 'PARTIAL') process.exitCode = 3;
} catch (error) {
  process.stdout.write(JSON.stringify({
    status: 'INVALID_INPUT',
    error: error instanceof Error ? error.message : 'unknown error'
  }) + '\n');
  process.exitCode = 1;
}
