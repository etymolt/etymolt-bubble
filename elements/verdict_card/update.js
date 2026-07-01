/**
 * Bubble visual element: Etymolt Verdict Card — update.js
 *
 * Called after initialize.js, and again on every property change. Reads
 * `properties.verdict_json` (preferred) or `properties.verdict_id`
 * (fetched from the read-only /v1/verdicts/{id} endpoint), then renders
 * the card and publishes exposed states.
 *
 * NOTE: Bubble does not permit a visual element to make server-side HTTP
 * requests directly. When only a verdict_id is supplied, we call a small
 * Bubble runtime helper (`instance.publishFn`) that in turn triggers the
 * server-side companion action. If your app pipes the full verdict JSON
 * (from the "Clear a name" action's Full verdict output), no fetch is
 * needed and rendering is synchronous.
 */

function(instance, properties, context) {
  var $root = instance.canvas.find('.etymolt-vc');
  var showSignature = properties.show_signature !== false;
  var showFindings = properties.show_findings !== false;
  var compact = !!properties.compact;

  $root.toggleClass('etymolt-vc--compact', compact);

  // Precedence: verdict_json > verdict_id > empty state.
  var verdict = null;

  if (properties.verdict_json) {
    try {
      verdict = JSON.parse(String(properties.verdict_json));
    } catch (e) {
      renderError($root, 'Provided verdict_json is not valid JSON.');
      publishError(instance, 'invalid_verdict_json');
      return;
    }
  }

  if (!verdict && properties.verdict_id) {
    // No JSON supplied, only an ID. The visual element has no HTTP powers,
    // so we render a loading state and depend on the app-builder wiring a
    // "Get verdict by ID" companion server action into the workflow. Until
    // then, show a hint and the deep-verify link.
    renderIdOnly($root, String(properties.verdict_id), showSignature);
    instance.publishState('verdict_id', properties.verdict_id);
    instance.publishState('verify_url', buildVerifyDeepLink(properties.verdict_id));
    instance.publishState('loaded', false);
    return;
  }

  if (!verdict) {
    renderEmpty($root);
    instance.publishState('loaded', false);
    return;
  }

  renderVerdict($root, verdict, { showSignature: showSignature, showFindings: showFindings });
  publishStates(instance, verdict);
  instance.data.currentVerdict = verdict;
  instance.data.currentVerdictId = verdict.verdict_id || null;
  try { instance.triggerEvent('verdict_loaded'); } catch (_) {}
}

// ---------- Render helpers ----------

function renderEmpty($root) {
  $root.attr('data-verdict', '').attr('data-state', 'loading');
  $root.find('[data-role="badge"]').text('Awaiting verdict');
  $root.find('[data-role="score"]').text('');
  $root.find('[data-role="name"]').text('');
  $root.find('[data-role="findings"]').empty();
  $root.find('[data-role="meta"]').text('Pipe a verdict from the "Clear a name" action into this element.');
  $root.find('[data-role="verify"]').attr('href', 'https://www.etymolt.com/verify').text('Learn how verdicts work →');
  $root.find('[data-role="keyid"]').text('');
}

function renderError($root, message) {
  $root.attr('data-verdict', '').attr('data-state', 'error');
  $root.find('[data-role="badge"]').text('Error');
  $root.find('[data-role="score"]').text('');
  $root.find('[data-role="name"]').text(message);
  $root.find('[data-role="findings"]').empty();
  $root.find('[data-role="meta"]').text('');
  $root.find('[data-role="footer"]').hide();
}

function renderIdOnly($root, verdictId, showSignature) {
  $root.attr('data-verdict', '').attr('data-state', 'loading');
  $root.find('[data-role="badge"]').text('Verdict ' + verdictId.slice(0, 12));
  $root.find('[data-role="score"]').text('');
  $root.find('[data-role="name"]').text('Verdict ID ' + verdictId);
  $root.find('[data-role="findings"]').empty();
  $root.find('[data-role="meta"]').text('Pass the full verdict JSON into this element (from the "Clear a name" action) to render the full card here.');
  $root.find('[data-role="verify"]').attr('href', buildVerifyDeepLink(verdictId)).text('Verify this verdict →');
  $root.find('[data-role="keyid"]').text('');
  $root.find('[data-role="footer"]').toggle(showSignature);
}

function renderVerdict($root, verdict, opts) {
  var name = verdict.name || '';
  var v = verdict.verdict || 'UNKNOWN';
  var score = typeof verdict.score === 'number' ? verdict.score : null;
  var findings = Array.isArray(verdict.findings) ? verdict.findings : [];
  var verdictId = verdict.verdict_id || '';
  var keyId = verdict.signature_key_id || '';
  var issuedAt = verdict.issued_at || '';
  var validUntil = verdict.valid_until || '';

  $root.attr('data-verdict', v).attr('data-state', 'ready');

  $root.find('[data-role="badge"]').text(verdictLabel(v));
  $root.find('[data-role="score"]').text(score !== null ? ('Score ' + score + ' / 100') : '');
  $root.find('[data-role="name"]').text(name);

  var $findings = $root.find('[data-role="findings"]');
  $findings.empty();
  if (opts.showFindings && findings.length) {
    var $ul = jQuery('<ul class="etymolt-vc__findings"></ul>');
    findings.slice(0, 3).forEach(function (f) {
      $ul.append(jQuery('<li></li>').text(String(f)));
    });
    $findings.append($ul);
  }

  var metaParts = [];
  if (issuedAt) metaParts.push('Issued ' + shortDate(issuedAt));
  if (validUntil) metaParts.push('Re-verify by ' + shortDate(validUntil));
  $root.find('[data-role="meta"]').text(metaParts.join(' · '));

  $root.find('[data-role="footer"]').toggle(opts.showSignature).show();
  $root.find('[data-role="verify"]').attr('href', buildVerifyDeepLink(verdictId));
  $root.find('[data-role="keyid"]').text(keyId ? ('Signed by ' + keyId) : '');
}

// ---------- Bubble state publishers ----------

function publishStates(instance, verdict) {
  instance.publishState('verdict', verdict.verdict || '');
  instance.publishState('score', typeof verdict.score === 'number' ? verdict.score : 0);
  instance.publishState('verdict_id', verdict.verdict_id || '');
  instance.publishState('signature_key_id', verdict.signature_key_id || '');
  instance.publishState('name', verdict.name || '');
  if (verdict.issued_at) instance.publishState('issued_at', new Date(verdict.issued_at));
  if (verdict.valid_until) instance.publishState('valid_until', new Date(verdict.valid_until));
  instance.publishState('verify_url', buildVerifyDeepLink(verdict.verdict_id));
  instance.publishState('loaded', true);
  instance.publishState('error', '');
}

function publishError(instance, code) {
  instance.publishState('loaded', false);
  instance.publishState('error', code);
  try { instance.triggerEvent('load_error'); } catch (_) {}
}

// ---------- Utilities ----------

function verdictLabel(v) {
  switch (v) {
    case 'PROCEED': return 'PROCEED';
    case 'PROCEED_STRATEGIC': return 'PROCEED — STRATEGIC';
    case 'ABANDON': return 'ABANDON';
    default: return v || 'UNKNOWN';
  }
}

function shortDate(iso) {
  try {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    // e.g. "Jul 1, 2026"
    return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  } catch (_) {
    return iso;
  }
}

function buildVerifyDeepLink(verdictId) {
  if (!verdictId) return 'https://www.etymolt.com/verify';
  return 'https://www.etymolt.com/verify#' + verdictId;
}
