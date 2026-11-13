import { assessLearningCycle } from './learnability-assessor.mjs';

let input = '';
for await (const chunk of process.stdin) input += chunk;

try {
  const cycle = JSON.parse(input);
  const result = assessLearningCycle(cycle);
  process.stdout.write(JSON.stringify(result, null, 2) + '\n');
  if (result.status === 'BLOCKED') process.exitCode = 1;
} catch {
  process.stderr.write('Input must be one valid JSON learnability-cycle record.\n');
  process.exitCode = 1;
}
