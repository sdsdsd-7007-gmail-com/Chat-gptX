#!/usr/bin/env node
// Fixes Node.js 24 JUnit XML: wraps bare <testcase> elements that appear as direct
// children of <testsuites> into proper <testsuite> wrappers grouped by file attribute.
// XML that already contains <testsuite> elements is passed through unchanged.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const [inputPath, outputPath] = process.argv.slice(2);
if (!inputPath || !outputPath) {
  process.stderr.write('Usage: fix-junit-xml.mjs <input> <output>\n');
  process.exit(1);
}

if (!existsSync(inputPath)) {
  process.stderr.write(`fix-junit-xml: input not found: ${inputPath}\n`);
  process.exit(0);
}

const xml = readFileSync(inputPath, 'utf8');

// Already valid: has <testsuite> wrapper elements — pass through.
if (/<testsuite[\s>]/.test(xml)) {
  writeFileSync(outputPath, xml, 'utf8');
  process.exit(0);
}

const lines = xml.split('\n');
const out = [];
let inTestsuites = false;
const pending = [];   // { file, lines }
let currentTc = null;
let currentFile = '';
const trailing = [];  // comments and blank lines after last <testcase>

for (const line of lines) {
  const trimmed = line.trim();

  if (!inTestsuites) {
    out.push(line);
    if (trimmed === '<testsuites>') inTestsuites = true;
    continue;
  }

  if (trimmed === '</testsuites>') {
    const groups = new Map();
    for (const { file, lines: tcLines } of pending) {
      if (!groups.has(file)) groups.set(file, []);
      groups.get(file).push(tcLines);
    }
    for (const [file, cases] of groups) {
      const name = file.split('/').pop();
      out.push(`\t<testsuite name="${name}" tests="${cases.length}">`);
      for (const tcLines of cases) {
        for (const tcLine of tcLines) out.push('\t' + tcLine);
      }
      out.push('\t</testsuite>');
    }
    out.push(...trailing);
    out.push(line);
    continue;
  }

  if (currentTc !== null) {
    currentTc.push(line);
    if (trimmed === '</testcase>' || trimmed.endsWith('</testcase>')) {
      pending.push({ file: currentFile, lines: currentTc });
      currentTc = null;
      currentFile = '';
    }
    continue;
  }

  if (trimmed.startsWith('<testcase ')) {
    const m = trimmed.match(/file="([^"]+)"/);
    currentFile = m ? m[1] : 'unknown';
    if (trimmed.endsWith('/>') || trimmed.endsWith('</testcase>')) {
      pending.push({ file: currentFile, lines: [line] });
    } else {
      currentTc = [line];
    }
    continue;
  }

  trailing.push(line);
}

writeFileSync(outputPath, out.join('\n'), 'utf8');
