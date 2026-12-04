#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs';

const filePath = process.argv[2];
if (!filePath) {
  process.stderr.write('Usage: fix-junit-xml.mjs <junit.xml>\n');
  process.exit(1);
}

let xml;
try {
  xml = readFileSync(filePath, 'utf8');
} catch {
  process.exit(0);
}

// Node.js built-in JUnit reporter emits <testcase> directly under <testsuites>
// when tests are not inside describe() blocks. CircleCI's parser requires all
// testcases to live inside a <testsuite>. Group by file attribute to fix this.
if (/<testsuite[\s>]/.test(xml)) process.exit(0);

const headerMatch = xml.match(/^([\s\S]*?<testsuites[^>]*>)/);
if (!headerMatch) process.exit(0);

const byFile = new Map();
const tcPattern = /<testcase([^>]*)(?:\/>([ \t]*\r?\n)?|>([\s\S]*?)<\/testcase>\r?\n?)/g;
let m;
while ((m = tcPattern.exec(xml)) !== null) {
  const attrs = m[1];
  const tail = m[3] != null ? `>${m[3]}</testcase>` : '/>';
  const fileMatch = /\bfile="([^"]*)"/.exec(attrs);
  const file = fileMatch ? fileMatch[1] : '';
  if (!byFile.has(file)) byFile.set(file, []);
  byFile.get(file).push(`<testcase${attrs}${tail}`);
}

if (byFile.size === 0) process.exit(0);

const suites = [...byFile.entries()].map(([file, cases]) => {
  const name = file ? file.replace(/^.*\//, '') : 'tests';
  return `\t<testsuite name="${name}" file="${file}" tests="${cases.length}">\n${cases.map(c => `\t\t${c}`).join('\n')}\n\t</testsuite>`;
});

writeFileSync(filePath, `${headerMatch[1]}\n${suites.join('\n')}\n</testsuites>\n`);
