#!/usr/bin/env node
/**
 * Rewrap Node.js 24 JUnit XML output into JUnit 4 format.
 *
 * Node.js --test-reporter=junit places <testcase> elements directly inside
 * <testsuites>, which violates the JUnit 4 schema (each <testcase> must live
 * inside a <testsuite>). This script reads the flat XML, groups test cases by
 * their `file` attribute, wraps each group in a <testsuite> element, and
 * writes the corrected XML back to the same file.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { relative } from 'node:path';

const [, , filePath] = process.argv;
if (!filePath) {
  process.stderr.write('Usage: fix-junit-xml.mjs <junit-xml-file>\n');
  process.exit(1);
}

const xml = readFileSync(filePath, 'utf8');

// Match both self-closing <testcase .../> and element-form <testcase ...>...</testcase>
const tcPattern = /<testcase([^>]*)>([\s\S]*?)<\/testcase>|<testcase([^>]*)\/>/g;

const cases = [];
let m;
while ((m = tcPattern.exec(xml)) !== null) {
  const attrs = m[1] ?? m[3];
  const inner = m[2] ?? '';
  cases.push({ attrs, inner });
}

function parseAttrs(str) {
  const out = {};
  const re = /(\w+)="([^"]*)"/g;
  let a;
  while ((a = re.exec(str)) !== null) out[a[1]] = a[2];
  return out;
}

// Group by file
const groups = new Map();
for (const c of cases) {
  const { file = 'unknown' } = parseAttrs(c.attrs);
  if (!groups.has(file)) groups.set(file, []);
  groups.get(file).push(c);
}

function countAttr(list, tag) {
  return list.filter(c => c.inner.includes(`<${tag}`)).length;
}

function suiteTime(list) {
  let total = 0;
  for (const { attrs } of list) {
    const { time } = parseAttrs(attrs);
    if (time) total += parseFloat(time);
  }
  return total.toFixed(6);
}

let out = '<?xml version="1.0" encoding="utf-8"?>\n<testsuites>\n';

for (const [file, cs] of groups) {
  const name = file.replace(/.*\//, '');
  const relFile = (() => { try { return relative(process.cwd(), file); } catch { return file; } })();
  const tests = cs.length;
  const failures = countAttr(cs, 'failure');
  const errors = countAttr(cs, 'error');
  const skipped = countAttr(cs, 'skipped');
  const time = suiteTime(cs);

  out += `\t<testsuite name="${name}" file="${relFile}" tests="${tests}" failures="${failures}" errors="${errors}" skipped="${skipped}" time="${time}">\n`;
  for (const { attrs, inner } of cs) {
    if (inner.trim()) {
      out += `\t\t<testcase${attrs}>\n${inner}\t\t</testcase>\n`;
    } else {
      out += `\t\t<testcase${attrs}/>\n`;
    }
  }
  out += '\t</testsuite>\n';
}

out += '</testsuites>\n';

writeFileSync(filePath, out, 'utf8');
