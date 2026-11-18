import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeDoi, validateDoi } from '../src/doi-validator.mjs';

function response(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

test('normalizes DOI strings, doi labels and trusted resolver URLs', () => {
  assert.equal(normalizeDoi('doi: 10.1000/ABC.123'), '10.1000/ABC.123');
  assert.equal(normalizeDoi('https://doi.org/10.1000/ABC.123'), '10.1000/ABC.123');
  assert.equal(normalizeDoi('https://dx.doi.org/10.1000/ABC.123.'), '10.1000/ABC.123');
});

test('rejects invalid input and untrusted DOI-like URLs before network access', async () => {
  let calls = 0;
  const fetchImpl = async () => { calls += 1; throw new Error('must not be called'); };
  assert.throws(() => normalizeDoi('https://doi.org.evil.example/10.1000/x'), /Only doi.org/);
  const report = await validateDoi('not-a-doi', { fetchImpl });
  assert.equal(report.status, 'INVALID_INPUT');
  assert.equal(calls, 0);
});

test('retrieves Crossref metadata and checks expected title, author and year', async () => {
  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(String(url));
    if (String(url).endsWith('/agency')) return response({ message: { agency: { id: 'crossref', label: 'Crossref' } } });
    return response({ message: {
      DOI: '10.1000/example.1', title: ['A Reproducible Example'],
      author: [{ given: 'Ada', family: 'Lovelace' }], publisher: 'Example Publisher',
      'container-title': ['Example Journal'], issued: { 'date-parts': [[2025, 4, 2]] },
      type: 'journal-article', URL: 'https://example.org/paper', 'update-to': [],
    } });
  };
  const report = await validateDoi('10.1000/example.1', {
    fetchImpl, maxRetries: 0,
    expected: { title: 'A Reproducible Example', author: 'Ada Lovelace', year: 2025 },
  });
  assert.equal(report.status, 'METADATA_RECORD_FOUND');
  assert.deepEqual(report.expected_metadata_checks, { title: 'MATCH', author: 'MATCH', year: 'MATCH' });
  assert.equal(report.registration_agency, 'crossref');
  assert.equal(report.metadata.title, 'A Reproducible Example');
  assert.equal(report.evidence.metadata_response_sha256.length, 64);
  assert.equal(calls.length, 2);
});

test('flags metadata mismatch instead of accepting a DOI-only match', async () => {
  const fetchImpl = async (url) => String(url).endsWith('/agency')
    ? response({ message: { agency: { id: 'crossref' } } })
    : response({ message: { DOI: '10.1000/example.1', title: ['Actual title'], author: [], issued: { 'date-parts': [[2024]] }, 'update-to': [] } });
  const report = await validateDoi('10.1000/example.1', {
    fetchImpl, maxRetries: 0, expected: { title: 'Different title', year: 2025 },
  });
  assert.equal(report.status, 'METADATA_MISMATCH');
  assert.equal(report.expected_metadata_checks.title, 'MISMATCH');
  assert.equal(report.expected_metadata_checks.year, 'MISMATCH');
});

test('falls back to DataCite when Crossref does not manage the DOI', async () => {
  const fetchImpl = async (url) => {
    if (String(url).startsWith('https://api.crossref.org/')) return response({}, 404);
    return response({ data: { attributes: {
      doi: '10.6084/m9.figshare.21545982', titles: [{ title: 'DataCite sample record' }],
      creators: [{ name: 'Researcher One' }], publisher: 'Figshare', publicationYear: 2022,
      types: { resourceTypeGeneral: 'Dataset' }, relatedIdentifiers: [],
    } } });
  };
  const report = await validateDoi('10.6084/m9.figshare.21545982', { fetchImpl, maxRetries: 0 });
  assert.equal(report.status, 'METADATA_RECORD_FOUND');
  assert.equal(report.registration_agency, 'datacite');
  assert.equal(report.metadata.publication_year, 2022);
  assert.equal(report.post_publication_updates.status, 'NOT_COMPREHENSIVELY_CHECKED');
});

test('reports Crossref retraction updates without claiming broader coverage', async () => {
  const fetchImpl = async (url) => String(url).endsWith('/agency')
    ? response({ message: { agency: { id: 'crossref' } } })
    : response({ message: {
      DOI: '10.1000/retracted.1', title: ['Retracted sample'], author: [],
      'update-to': [{ type: 'retraction', DOI: '10.1000/retraction-notice.1', updated: { 'date-time': '2026-01-02T00:00:00Z' } }],
    } });
  const report = await validateDoi('10.1000/retracted.1', { fetchImpl, maxRetries: 0 });
  assert.equal(report.post_publication_updates.status, 'RETRACTION_RECORDED');
  assert.equal(report.status, 'METADATA_RECORD_FOUND');
});

test('returns explicit API error when the network/API fails', async () => {
  const report = await validateDoi('10.1000/example.1', {
    fetchImpl: async () => { throw new Error('network unavailable'); }, maxRetries: 0,
  });
  assert.equal(report.status, 'REGISTRY_API_ERROR');
  assert.match(report.error, /network unavailable/);
});
