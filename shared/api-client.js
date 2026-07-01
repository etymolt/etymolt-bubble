/**
 * Shared HTTP helper for calling the Etymolt API from a Bubble plugin
 * server-side runner. Uses Bubble's `context.request` HTTP client (a thin
 * wrapper around Node's `http`/`https`) when available, falling back to the
 * global `fetch` in newer Bubble runtimes.
 *
 * All calls are made from Bubble's server sandbox — the API key is never
 * exposed to the browser.
 *
 * Usage from a plugin action's server.js:
 *
 *   const { verify } = require('../../shared/api-client');
 *   const result = verify(context, {
 *     apiKey: context.keys.api_key,
 *     baseUrl: context.keys.api_base_url,
 *     payload: { name: properties.name, business_description: properties.business_description }
 *   });
 *
 * The Etymolt API contract (see https://etymolt.com/docs):
 *
 *   POST /v1/verify
 *   Headers: Authorization: Bearer <api_key>, Content-Type: application/json
 *   Body:    { name, business_description?, nice_classes? }
 *   Response 200: signed EVP/1.x verdict envelope
 *   Response 401: { error: "invalid_api_key" }
 *   Response 402: { error: "quota_exceeded" }
 *   Response 429: { error: "rate_limited", retry_after_seconds }
 *   Response 4xx/5xx: { error: <machine-readable code>, message: <human> }
 */

'use strict';

const DEFAULT_BASE_URL = 'https://api.etymolt.com';
const DEFAULT_NICE_CLASSES = [9, 42];
const USER_AGENT = 'etymolt-bubble/0.1.0';
const TIMEOUT_MS = 15000;
const VERIFY_WIDGET_URL = 'https://www.etymolt.com/verify';

function parseNiceClasses(value) {
  if (value === null || value === undefined || value === '') return null;
  if (Array.isArray(value)) {
    const nums = value
      .map(function (v) { return typeof v === 'number' ? v : parseInt(String(v).trim(), 10); })
      .filter(function (n) { return Number.isInteger(n) && n >= 1 && n <= 45; });
    return nums.length ? nums : null;
  }
  var parts = String(value).split(',');
  var nums = parts
    .map(function (p) { return parseInt(p.trim(), 10); })
    .filter(function (n) { return Number.isInteger(n) && n >= 1 && n <= 45; });
  return nums.length ? nums : null;
}

function normalizeBaseUrl(value) {
  var raw = (value && String(value).trim()) || DEFAULT_BASE_URL;
  return raw.replace(/\/+$/, '');
}

function buildVerifyUrl(baseUrl) {
  return normalizeBaseUrl(baseUrl) + '/v1/verify';
}

function buildVerifyDeepLink(verdictId) {
  if (!verdictId) return VERIFY_WIDGET_URL;
  return VERIFY_WIDGET_URL + '#' + verdictId;
}

function buildRecentVerdictUrl(baseUrl, verdictId) {
  return normalizeBaseUrl(baseUrl) + '/v1/verdicts/' + encodeURIComponent(verdictId);
}

function serializePayload(payload) {
  var out = {};
  Object.keys(payload || {}).forEach(function (key) {
    var val = payload[key];
    if (val === null || val === undefined || val === '') return;
    if (Array.isArray(val) && val.length === 0) return;
    out[key] = val;
  });
  return out;
}

/**
 * Issue a synchronous HTTPS POST via Bubble's runtime context.request client.
 *
 * Bubble server-side actions receive a `context` object exposing `request`,
 * a Node-flavored HTTP client that returns { statusCode, body, headers } and
 * is safe to call synchronously inside an action handler. We fall back to a
 * promise-shaped fetch for local unit tests.
 */
function httpRequest(context, opts) {
  if (context && typeof context.request === 'function') {
    var resp = context.request({
      url: opts.url,
      method: opts.method,
      headers: opts.headers,
      body: opts.body,
      timeout: TIMEOUT_MS
    });
    return {
      statusCode: resp.statusCode || resp.status || 0,
      body: typeof resp.body === 'string' ? resp.body : JSON.stringify(resp.body || {}),
      headers: resp.headers || {}
    };
  }

  if (typeof fetch === 'function') {
    return fetch(opts.url, {
      method: opts.method,
      headers: opts.headers,
      body: opts.body
    }).then(function (r) {
      return r.text().then(function (body) {
        var headers = {};
        try {
          r.headers.forEach(function (v, k) { headers[k] = v; });
        } catch (_) {}
        return { statusCode: r.status, body: body, headers: headers };
      });
    });
  }

  throw new Error('etymolt-bubble: no HTTP client available in this runtime');
}

/**
 * Call POST /v1/verify with the given inputs and return the parsed verdict
 * envelope. Throws a structured Error on non-2xx responses.
 */
function verify(context, opts) {
  if (!opts || !opts.apiKey) {
    throw makeError('missing_api_key', 'Etymolt API key is not set in the plugin config.');
  }
  if (!opts.payload || !opts.payload.name || !String(opts.payload.name).trim()) {
    throw makeError('missing_name', 'The "name" input is required.');
  }

  var url = buildVerifyUrl(opts.baseUrl);
  var body = JSON.stringify(serializePayload(opts.payload));

  var resp = httpRequest(context, {
    url: url,
    method: 'POST',
    headers: {
      'Authorization': 'Bearer ' + opts.apiKey,
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'User-Agent': USER_AGENT
    },
    body: body
  });

  if (resp && typeof resp.then === 'function') {
    return resp.then(handleResponse);
  }
  return handleResponse(resp);
}

function handleResponse(resp) {
  var parsed = null;
  try {
    parsed = resp.body ? JSON.parse(resp.body) : {};
  } catch (e) {
    throw makeError('malformed_response', 'Response was not valid JSON: ' + String(resp.body).slice(0, 200));
  }

  if (resp.statusCode >= 200 && resp.statusCode < 300) {
    return parsed;
  }

  var code = (parsed && parsed.error) || ('http_' + resp.statusCode);
  var message = (parsed && (parsed.message || parsed.detail)) || ('Etymolt API returned ' + resp.statusCode);
  var err = makeError(code, message);
  err.statusCode = resp.statusCode;
  err.response = parsed;
  throw err;
}

/**
 * Fetch a signed verdict envelope by verdict_id from the read-only endpoint.
 * Used by the Verdict Card visual element to hydrate itself from an ID alone.
 */
function fetchVerdict(context, opts) {
  if (!opts || !opts.verdictId) return null;
  var url = buildRecentVerdictUrl(opts.baseUrl, opts.verdictId);
  var resp = httpRequest(context, {
    url: url,
    method: 'GET',
    headers: {
      'Accept': 'application/json',
      'User-Agent': USER_AGENT
    }
  });
  if (resp && typeof resp.then === 'function') {
    return resp.then(function (r) { return r.statusCode === 200 ? JSON.parse(r.body) : null; });
  }
  if (resp.statusCode === 200) {
    try { return JSON.parse(resp.body); } catch (_) { return null; }
  }
  return null;
}

function makeError(code, message) {
  var err = new Error(message);
  err.code = code;
  return err;
}

module.exports = {
  DEFAULT_BASE_URL: DEFAULT_BASE_URL,
  DEFAULT_NICE_CLASSES: DEFAULT_NICE_CLASSES,
  USER_AGENT: USER_AGENT,
  VERIFY_WIDGET_URL: VERIFY_WIDGET_URL,
  parseNiceClasses: parseNiceClasses,
  normalizeBaseUrl: normalizeBaseUrl,
  buildVerifyUrl: buildVerifyUrl,
  buildVerifyDeepLink: buildVerifyDeepLink,
  buildRecentVerdictUrl: buildRecentVerdictUrl,
  serializePayload: serializePayload,
  verify: verify,
  fetchVerdict: fetchVerdict
};
