/**
 * Bubble plugin server-side action: "Clear a name" (Etymolt)
 *
 * Runs inside Bubble's Node.js sandbox. Called every time an app-builder's
 * workflow fires this action.
 *
 * Contract with Bubble runtime:
 *   - `properties` — the action inputs (name, business_description, nice_classes)
 *   - `context.keys` — the plugin config values (api_key, api_base_url, default_nice_classes)
 *   - `context.request` — Bubble's HTTP client (Node-like)
 *   - Return value — a flat object matching action.json `return_value` names
 *
 * We never throw on API failure — Bubble surfaces uncaught errors as broken
 * workflows. Instead, populate `error_code` + `error_message` and leave the
 * verdict fields empty. App-builders can branch on `error_code is empty`.
 */

'use strict';

var apiClient = require('../../shared/api-client');

function run(properties, context) {
  var keys = (context && context.keys) || {};
  var apiKey = keys.api_key;
  var baseUrl = keys.api_base_url || apiClient.DEFAULT_BASE_URL;
  var defaultClassesText = keys.default_nice_classes || '9,42';

  // Build the outbound payload.
  var name = properties && properties.name ? String(properties.name).trim() : '';
  var businessDescription = properties && properties.business_description
    ? String(properties.business_description).trim()
    : '';
  var niceClassesText = properties && properties.nice_classes
    ? String(properties.nice_classes).trim()
    : '';

  var niceClasses = apiClient.parseNiceClasses(niceClassesText);
  if (!niceClasses) {
    // Fall back to the plugin-config default. If nothing valid there either,
    // omit the field and let the server infer (9,42 default upstream).
    niceClasses = apiClient.parseNiceClasses(defaultClassesText);
  }

  var payload = { name: name };
  if (businessDescription) payload.business_description = businessDescription;
  if (niceClasses) payload.nice_classes = niceClasses;

  // Fire the request.
  var verdict;
  try {
    verdict = apiClient.verify(context, {
      apiKey: apiKey,
      baseUrl: baseUrl,
      payload: payload
    });
  } catch (err) {
    return emptyResult({
      code: err && err.code ? err.code : 'unknown_error',
      message: err && err.message ? err.message : 'Unknown error calling Etymolt'
    });
  }

  return mapVerdictToOutputs(verdict);
}

function mapVerdictToOutputs(verdict) {
  if (!verdict || typeof verdict !== 'object') {
    return emptyResult({ code: 'malformed_response', message: 'Empty verdict envelope' });
  }

  var sources = verdict.sources || {};
  var trademark = sources.trademark || {};
  var domain = sources.domain || {};
  var handles = sources.handles || {};

  var findings = Array.isArray(verdict.findings) ? verdict.findings.slice() : [];
  // If the server hasn't populated findings yet, synthesize a coarse summary
  // so the workflow output always has *something* meaningful to render.
  if (findings.length === 0) {
    if (trademark.us && trademark.us.status) {
      findings.push('US trademark: ' + trademark.us.status);
    }
    if (trademark.eu && trademark.eu.status) {
      findings.push('EU trademark: ' + trademark.eu.status);
    }
    if (trademark.uk && trademark.uk.status) {
      findings.push('UK trademark: ' + trademark.uk.status);
    }
    if (domain.primary) {
      findings.push('Domain ' + domain.primary + ': ' + (domain.status || 'unknown'));
    }
  }

  var verdictId = verdict.verdict_id || '';

  return {
    verdict: verdict.verdict || '',
    score: typeof verdict.score === 'number' ? verdict.score : 0,
    verdict_id: verdictId,
    signature_key_id: verdict.signature_key_id || '',
    signature_b64: verdict.signature_b64 || '',
    issued_at: verdict.issued_at || null,
    valid_until: verdict.valid_until || null,
    disclaimer: verdict.disclaimer
      || 'Perishable clearance signal, not legal advice. Re-verify before high-stakes action.',
    findings: findings,
    verify_url: apiClient.buildVerifyDeepLink(verdictId),
    trademark_status_us: (trademark.us && trademark.us.status) || 'unknown',
    trademark_status_eu: (trademark.eu && trademark.eu.status) || 'unknown',
    trademark_status_uk: (trademark.uk && trademark.uk.status) || 'unknown',
    domain_primary: domain.primary || '',
    domain_status: domain.status || 'unknown',
    open_handles: Array.isArray(handles.open) ? handles.open : [],
    taken_handles: Array.isArray(handles.taken) ? handles.taken : [],
    verdict_json: JSON.stringify(verdict),
    error_code: '',
    error_message: ''
  };
}

function emptyResult(err) {
  return {
    verdict: '',
    score: 0,
    verdict_id: '',
    signature_key_id: '',
    signature_b64: '',
    issued_at: null,
    valid_until: null,
    disclaimer: '',
    findings: [],
    verify_url: apiClient.VERIFY_WIDGET_URL,
    trademark_status_us: 'unknown',
    trademark_status_eu: 'unknown',
    trademark_status_uk: 'unknown',
    domain_primary: '',
    domain_status: 'unknown',
    open_handles: [],
    taken_handles: [],
    verdict_json: '',
    error_code: err.code || 'unknown_error',
    error_message: err.message || 'Unknown error'
  };
}

// Bubble's server-runner convention: `module.exports = function(properties, context) { ... }`
module.exports = run;
module.exports.run = run;
module.exports.mapVerdictToOutputs = mapVerdictToOutputs;
module.exports.emptyResult = emptyResult;
