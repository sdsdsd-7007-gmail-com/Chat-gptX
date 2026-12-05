/**
 * Custom JUnit reporter that generates valid XML: testcase elements are
 * wrapped in a testsuite element inside testsuites.
 *
 * The Node.js 24 built-in `junit` reporter emits testcase elements directly
 * inside testsuites, which is rejected by CircleCI's XML parser with:
 *   "invalid testsuites element: testcase"
 */
export default async function* junitValidReporter(source) {
  const passed = [];
  const failed = [];

  for await (const { type, data } of source) {
    if (data?.details?.type !== 'test') continue;
    if (type === 'test:pass') {
      passed.push(data);
    } else if (type === 'test:fail') {
      failed.push(data);
    }
  }

  const all = [...passed, ...failed];
  const totalTime = all.reduce((s, d) => s + (d.details?.duration_ms ?? 0) / 1000, 0);

  const esc = (s) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  yield '<?xml version="1.0" encoding="utf-8"?>\n';
  yield '<testsuites>\n';
  yield `  <testsuite name="tests" tests="${all.length}" failures="${failed.length}" time="${totalTime.toFixed(3)}">\n`;

  for (const d of passed) {
    const time = ((d.details?.duration_ms ?? 0) / 1000).toFixed(6);
    yield `    <testcase name="${esc(d.name)}" classname="test" time="${time}" file="${esc(d.file)}"/>\n`;
  }

  for (const d of failed) {
    const time = ((d.details?.duration_ms ?? 0) / 1000).toFixed(6);
    const msg = d.details?.error?.message ?? d.details?.error?.code ?? 'Test failed';
    yield `    <testcase name="${esc(d.name)}" classname="test" time="${time}" file="${esc(d.file)}">\n`;
    yield `      <failure message="${esc(msg)}"/>\n`;
    yield `    </testcase>\n`;
  }

  yield '  </testsuite>\n';
  yield '</testsuites>\n';
}
