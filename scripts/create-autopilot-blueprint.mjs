import { createAutopilotBlueprint } from '../src/autopilot-factory.mjs';

let input = '';
for await (const chunk of process.stdin) input += chunk;

try {
  if (!input.trim()) throw new TypeError('provide one issue JSON object on stdin');
  const issue = JSON.parse(input);
  const blueprint = createAutopilotBlueprint(issue);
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
