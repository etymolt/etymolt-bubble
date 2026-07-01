/**
 * Bubble visual element: Etymolt Verdict Card — preview.js
 *
 * Runs in the Bubble editor's design canvas so the app-builder sees a
 * realistic mock of the card while dragging it around. Never runs at
 * page-render time.
 */

function(instance, properties) {
  var showSignature = properties.show_signature !== false;
  var showFindings = properties.show_findings !== false;
  var compact = !!properties.compact;

  var mockVerdict = properties.verdict_json
    ? tryParse(properties.verdict_json)
    : {
        verdict: 'PROCEED_STRATEGIC',
        verdict_id: 'v_5506abc0d1e2f3',
        score: 72,
        name: 'klasp',
        signature_key_id: 'etymolt-1779085662',
        issued_at: '2026-06-30T08:45:51.123Z',
        valid_until: '2026-07-07T08:45:51.123Z',
        findings: [
          'US trademark: caution — 1 similar Class 9 mark',
          'Domain klasp.com: registered',
          'Handles open: github, npm · taken: pypi'
        ]
      };

  var v = mockVerdict.verdict || 'PROCEED_STRATEGIC';
  var badge = v === 'PROCEED' ? 'PROCEED'
            : v === 'ABANDON' ? 'ABANDON'
            : 'PROCEED — STRATEGIC';
  var color = v === 'PROCEED' ? '#16a34a'
            : v === 'ABANDON' ? '#dc2626'
            : '#d97706';
  var bg = v === 'PROCEED' ? '#f0fdf4'
         : v === 'ABANDON' ? '#fef2f2'
         : '#fffbeb';

  var findingsHtml = '';
  if (showFindings && Array.isArray(mockVerdict.findings)) {
    findingsHtml = '<ul style="margin:0;padding:0;list-style:none;font-size:14px;color:#374151;line-height:1.5">' +
      mockVerdict.findings.slice(0, 3).map(function (f) {
        return '<li style="padding-left:14px;position:relative">• ' + escapeHtml(f) + '</li>';
      }).join('') +
      '</ul>';
  }

  var footerHtml = '';
  if (showSignature) {
    footerHtml =
      '<div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;border-top:1px solid #f3f4f6;padding-top:10px;gap:12px">' +
        '<span style="color:#2563eb;font-weight:500">Verify this verdict →</span>' +
        '<span style="color:#9ca3af;font-family:monospace;font-size:11px">Signed by ' + escapeHtml(mockVerdict.signature_key_id || '') + '</span>' +
      '</div>';
  }

  var pad = compact ? '12px 16px' : '20px';
  var titleSize = compact ? '16px' : '22px';

  instance.canvas.append(
    '<div style="box-sizing:border-box;display:flex;flex-direction:column;gap:12px;padding:' + pad + ';border-radius:12px;border:1px solid ' + color + ';background:linear-gradient(180deg,' + bg + ' 0%,#fff 60%);font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,sans-serif;color:#111827;line-height:1.4">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px">' +
        '<span style="display:inline-block;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:600;letter-spacing:.02em;text-transform:uppercase;background:' + color + ';color:#fff">' + escapeHtml(badge) + '</span>' +
        '<span style="font-size:14px;color:#6b7280">Score ' + (mockVerdict.score || 0) + ' / 100</span>' +
      '</div>' +
      '<div style="font-size:' + titleSize + ';font-weight:600;color:#111827">' + escapeHtml(mockVerdict.name || '') + '</div>' +
      findingsHtml +
      '<div style="font-size:12px;color:#6b7280">Issued ' + escapeHtml(shortDate(mockVerdict.issued_at)) + ' · Re-verify by ' + escapeHtml(shortDate(mockVerdict.valid_until)) + '</div>' +
      footerHtml +
    '</div>'
  );
}

function tryParse(s) {
  try { return JSON.parse(String(s)); } catch (_) { return {}; }
}

function shortDate(iso) {
  if (!iso) return '';
  try {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  } catch (_) { return iso; }
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
