import { createHash, randomUUID } from 'node:crypto';

const DOI_PATTERN = /^10\.\d{4,9}\/[^\s?#]+$/i;
const CROSSREF_BASE = 'https://api.crossref.org';
const DATACITE_BASE = 'https://api.datacite.org';
const USER_AGENT = 'QQQ-DOI-Validator/1.0';

function sleep(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }

function safeDoiPath(doi) {
  return encodeURIComponent(doi).replaceAll('%2F', '/');
}

export function normalizeDoi(input) {
  if (typeof input !== 'string' || input.trim() === '') throw new TypeError('DOI must be a non-empty string');
  let candidate = input.trim();
  if (/^https?:\/\//i.test(candidate)) {
    let parsed;
    try { parsed = new URL(candidate); } catch { throw new TypeError('DOI URL is malformed'); }
    if (!['doi.org', 'www.doi.org', 'dx.doi.org'].includes(parsed.hostname.toLowerCase())) {
      throw new TypeError('Only doi.org DOI resolver URLs are accepted');
    }
    candidate = decodeURIComponent(parsed.pathname.replace(/^\/+/, ''));
  } else {
    candidate = candidate.replace(/^doi:\s*/i, '');
  }
  candidate = candidate.replace(/^<|>$/g, '').trim().replace(/[.,;:!?]+$/g, '');
  if (!DOI_PATTERN.test(candidate)) throw new TypeError('DOI format is invalid; expected 10.<registrant>/<suffix>');
  return candidate;
}

function normalizeText(value) {
  return String(value ?? '').normalize('NFKC').toLocaleLowerCase('en')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\s+/g, ' ');
}

function getYear(dateParts) {
  const year = dateParts?.[0]?.[0];
  return Number.isInteger(year) ? year : null;
}

function crossrefMetadata(message) {
  const authors = Array.isArray(message.author)
    ? message.author.map((a) => [a.given, a.family].filter(Boolean).join(' ').trim()).filter(Boolean)
    : [];
  return {
    doi: message.DOI ?? null,
    title: Array.isArray(message.title) ? (message.title[0] ?? null) : null,
    authors,
    publisher: message.publisher ?? null,
    container_title: Array.isArray(message['container-title']) ? (message['container-title'][0] ?? null) : null,
    publication_year: getYear(message.issued?.['date-parts'])
      ?? getYear(message['published-online']?.['date-parts'])
      ?? getYear(message['published-print']?.['date-parts']),
    resource_type: message.type ?? null,
    url: message.URL ?? null,
    updates: Array.isArray(message['update-to']) ? message['update-to'] : [],
  };
}

function dataciteMetadata(attributes) {
  return {
    doi: attributes.doi ?? null,
    title: Array.isArray(attributes.titles) ? (attributes.titles[0]?.title ?? null) : null,
    authors: Array.isArray(attributes.creators) ? attributes.creators.map((c) => c.name).filter(Boolean) : [],
    publisher: attributes.publisher ?? null,
    container_title: Array.isArray(attributes.container) ? (attributes.container[0]?.title ?? null) : null,
    publication_year: Number.isInteger(attributes.publicationYear) ? attributes.publicationYear : null,
    resource_type: attributes.types?.resourceTypeGeneral ?? null,
    url: attributes.url ?? null,
    related_identifiers: Array.isArray(attributes.relatedIdentifiers) ? attributes.relatedIdentifiers : [],
  };
}

function evaluateExpected(metadata, expected = {}) {
  const checks = {};
  checks.title = expected.title
    ? (normalizeText(expected.title) === normalizeText(metadata.title) ? 'MATCH' : 'MISMATCH')
    : 'NOT_PROVIDED';
  checks.author = expected.author
    ? (metadata.authors.some((a) => normalizeText(a) === normalizeText(expected.author)) ? 'MATCH' : 'MISMATCH')
    : 'NOT_PROVIDED';
  checks.year = expected.year !== undefined && expected.year !== null
    ? (Number(expected.year) === metadata.publication_year ? 'MATCH' : 'MISMATCH')
    : 'NOT_PROVIDED';
  return checks;
}

function updatesAssessment(metadata, agency) {
  if (agency === 'crossref') {
    const records = metadata.updates.map((item) => ({
      type: item.type ?? null,
      updated_doi: item.DOI ?? null,
      updated_at: item.updated?.['date-time'] ?? null,
      label: item.label ?? null,
    }));
    const retracted = records.some((item) => /retract/i.test(item.type ?? '') || /retract/i.test(item.label ?? ''));
    return {
      status: retracted ? 'RETRACTION_RECORDED' : (records.length ? 'UPDATE_RECORDED' : 'NO_UPDATE_RECORDED_IN_CROSSREF'),
      records,
      limitation: 'No Crossref update record does not prove that no correction, expression of concern or retraction exists. Check the publisher record and current Retraction Watch data for consequential claims.',
    };
  }
  return {
    status: 'NOT_COMPREHENSIVELY_CHECKED',
    records: metadata.related_identifiers ?? [],
    limitation: 'DataCite related identifiers are not a comprehensive correction/retraction register. Check publisher notices and other relevant registries.',
  };
}

async function requestJson(url, options) {
  const headers = {
    accept: 'application/json',
    'user-agent': options.contactEmail ? USER_AGENT + ' (mailto:' + options.contactEmail + ')' : USER_AGENT,
  };
  for (let attempt = 0; attempt <= options.maxRetries; attempt += 1) {
    const response = await options.fetchImpl(url, {
      method: 'GET', headers, signal: AbortSignal.timeout(options.timeoutMs), redirect: 'error',
    });
    if (response.status === 404) return { notFound: true, url };
    const retryable = [429, 500, 502, 503, 504].includes(response.status);
    if (retryable && attempt < options.maxRetries) {
      const retryAfter = Number(response.headers?.get?.('retry-after'));
      const delay = Number.isFinite(retryAfter) && retryAfter > 0
        ? Math.min(retryAfter * 1000, 5000)
        : Math.min(250 * (2 ** attempt), 2000);
      await options.sleepImpl(delay);
      continue;
    }
    if (!response.ok) throw new Error('Registry API returned HTTP ' + response.status);
    const raw = await response.text();
    let body;
    try { body = JSON.parse(raw); } catch { throw new Error('Registry API returned invalid JSON'); }
    return { body, raw, sha256: createHash('sha256').update(raw).digest('hex'), url };
  }
  throw new Error('Registry request exhausted its retry budget');
}

export async function validateDoi(input, options = {}) {
  const retrievedAt = new Date().toISOString();
  let doi;
  try { doi = normalizeDoi(input); } catch (error) {
    return {
      schema_version: '1.0', validator: 'QQQ-DOI-Validator', run_id: randomUUID(),
      requested_doi: input ?? null, normalized_doi: null, status: 'INVALID_INPUT',
      retrieved_at_utc: retrievedAt, error: error.message,
      limitations: ['Input rejected before any network request was made.'],
    };
  }

  const config = {
    fetchImpl: options.fetchImpl ?? globalThis.fetch,
    timeoutMs: options.timeoutMs ?? 8000,
    maxRetries: options.maxRetries ?? 2,
    sleepImpl: options.sleepImpl ?? sleep,
    contactEmail: options.contactEmail ?? process.env.QQQ_CONTACT_EMAIL ?? null,
  };
  const path = safeDoiPath(doi);
  const mailto = config.contactEmail ? '?mailto=' + encodeURIComponent(config.contactEmail) : '';

  try {
    const agencyResult = await requestJson(CROSSREF_BASE + '/works/' + path + '/agency' + mailto, config);
    let agency = null;
    let metadataResult;
    let metadata;

    if (!agencyResult.notFound) {
      agency = agencyResult.body?.message?.agency?.id?.toLowerCase() ?? null;
      if (agency === 'crossref') {
        metadataResult = await requestJson(CROSSREF_BASE + '/works/' + path + mailto, config);
        if (metadataResult.notFound) {
          return {
            schema_version: '1.0', validator: 'QQQ-DOI-Validator', run_id: randomUUID(),
            requested_doi: input, normalized_doi: doi, registration_agency: agency,
            status: 'REGISTRY_RECORD_NOT_FOUND', retrieved_at_utc: retrievedAt,
            evidence: { agency_endpoint: agencyResult.url },
            limitations: ['Crossref identified the registration agency but the metadata record could not be retrieved.'],
          };
        }
        metadata = crossrefMetadata(metadataResult.body?.message ?? {});
      } else if (agency === 'datacite') {
        metadataResult = await requestJson(DATACITE_BASE + '/dois/' + path, config);
        if (metadataResult.notFound) {
          return {
            schema_version: '1.0', validator: 'QQQ-DOI-Validator', run_id: randomUUID(),
            requested_doi: input, normalized_doi: doi, registration_agency: agency,
            status: 'REGISTRY_RECORD_NOT_FOUND', retrieved_at_utc: retrievedAt,
            evidence: { agency_endpoint: agencyResult.url },
            limitations: ['Crossref identified DataCite as the registration agency but DataCite metadata could not be retrieved.'],
          };
        }
        metadata = dataciteMetadata(metadataResult.body?.data?.attributes ?? {});
      } else {
        return {
          schema_version: '1.0', validator: 'QQQ-DOI-Validator', run_id: randomUUID(),
          requested_doi: input, normalized_doi: doi, registration_agency: agency,
          status: 'UNSUPPORTED_REGISTRATION_AGENCY', retrieved_at_utc: retrievedAt,
          evidence: { agency_endpoint: agencyResult.url },
          limitations: ['Registration agency is not supported. This is not evidence that the DOI is invalid.'],
        };
      }
    } else {
      metadataResult = await requestJson(DATACITE_BASE + '/dois/' + path, config);
      if (metadataResult.notFound) {
        return {
          schema_version: '1.0', validator: 'QQQ-DOI-Validator', run_id: randomUUID(),
          requested_doi: input, normalized_doi: doi, registration_agency: null,
          status: 'NOT_FOUND_IN_SUPPORTED_REGISTRIES', retrieved_at_utc: retrievedAt,
          evidence: { crossref_agency_endpoint: agencyResult.url, datacite_endpoint: metadataResult.url },
          limitations: ['Only Crossref and DataCite public APIs were checked; other DOI registration agencies may exist.'],
        };
      }
      agency = 'datacite';
      metadata = dataciteMetadata(metadataResult.body?.data?.attributes ?? {});
    }

    const checks = evaluateExpected(metadata, options.expected ?? {});
    const mismatches = Object.values(checks).some((value) => value === 'MISMATCH');
    return {
      schema_version: '1.0', validator: 'QQQ-DOI-Validator', run_id: randomUUID(),
      requested_doi: input, normalized_doi: doi, registration_agency: agency,
      status: mismatches ? 'METADATA_MISMATCH' : 'METADATA_RECORD_FOUND',
      retrieved_at_utc: retrievedAt,
      metadata: {
        doi: metadata.doi, title: metadata.title, authors: metadata.authors,
        publisher: metadata.publisher, container_title: metadata.container_title,
        publication_year: metadata.publication_year, resource_type: metadata.resource_type, url: metadata.url,
      },
      expected_metadata_checks: checks,
      post_publication_updates: updatesAssessment(metadata, agency),
      evidence: {
        metadata_endpoint: metadataResult.url,
        metadata_response_sha256: metadataResult.sha256,
        doi_resolver: 'https://doi.org/' + doi,
      },
      limitations: [
        'The validator checks DOI registry metadata and optional expected metadata only.',
        'A DOI match does not prove that the paper supports a particular scientific claim or that its methods and results are valid.',
        'Registry metadata does not independently establish authorship, peer-review quality, data integrity or reproducibility.',
        'Correction and retraction screening is incomplete; inspect the publisher record and relevant specialist databases.',
      ],
    };
  } catch (error) {
    return {
      schema_version: '1.0', validator: 'QQQ-DOI-Validator', run_id: randomUUID(),
      requested_doi: input, normalized_doi: doi, status: 'REGISTRY_API_ERROR',
      retrieved_at_utc: retrievedAt,
      error: error?.name === 'TimeoutError' ? 'Registry API request timed out' : (error?.message ?? 'Registry API request failed'),
      limitations: ['No verification result was obtained. Record as blocked/not run, never as a pass or negative finding.'],
    };
  }
}

function parseArgs(argv) {
  const result = { doi: null, expected: {} };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--title') result.expected.title = argv[++i];
    else if (arg === '--author') result.expected.author = argv[++i];
    else if (arg === '--year') result.expected.year = Number(argv[++i]);
    else if (arg === '--help' || arg === '-h') result.help = true;
    else if (arg.startsWith('-')) throw new Error('Unknown option: ' + arg);
    else if (result.doi === null) result.doi = arg;
    else throw new Error('Only one DOI may be checked per invocation');
  }
  return result;
}

async function main() {
  try {
    const args = parseArgs(process.argv.slice(2));
    if (args.help || !args.doi) {
      console.log('Usage: node src/doi-validator.mjs <DOI-or-doi.org-URL> [--title "Expected title"] [--author "Expected author"] [--year YYYY]');
      process.exitCode = args.help ? 0 : 2;
      return;
    }
    const report = await validateDoi(args.doi, { expected: args.expected });
    console.log(JSON.stringify(report, null, 2));
    if (['INVALID_INPUT', 'METADATA_MISMATCH'].includes(report.status)) process.exitCode = 1;
    else if (['REGISTRY_API_ERROR', 'NOT_FOUND_IN_SUPPORTED_REGISTRIES', 'REGISTRY_RECORD_NOT_FOUND', 'UNSUPPORTED_REGISTRATION_AGENCY'].includes(report.status)) process.exitCode = 2;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}

if (process.argv[1]?.endsWith('doi-validator.mjs')) await main();
