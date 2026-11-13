import { assessLearningCycle } from './learnability-assessor.mjs';

let input = '';
for await (const chunk of process.stdin) input += chunk;

let cycle;
try {
  cycle = JSON.parse(input);
} catch {
  process.stderr.write('Input must be one valid JSON learnability-cycle record.\n');
  process.exitCode = 1;
}

if (process.exitCode !== 1) {
  try {
    const result = assessLearningCycle(cycle);
    process.stdout.write(JSON.stringify(result, null, 2) + '\n');
    if (result.status === 'BLOCKED') process.exitCode = 1;
  } catch (error) {
    process.stderr.write('Assessment failed: ' + error.message + '\n');
    process.exitCode = 1;
  }
}
