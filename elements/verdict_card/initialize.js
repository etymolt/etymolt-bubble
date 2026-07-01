/**
 * Bubble visual element: Etymolt Verdict Card — initialize.js
 *
 * Runs once per element instance when the page first renders. Bubble
 * conventions: define `function(instance, context)`, mount DOM into
 * `instance.canvas` (a jQuery-wrapped element), and stash state on
 * `instance.data`. update.js is called next, and again on every property
 * change.
 */

function(instance, context) {
  // Inject scoped CSS once per page. Bubble runs initialize.js per element,
  // but we key the style tag so re-initializations are idempotent.
  var STYLE_ID = 'etymolt-verdict-card-styles';
  if (typeof document !== 'undefined' && !document.getElementById(STYLE_ID)) {
    var link = document.createElement('style');
    link.id = STYLE_ID;
    link.textContent = ETYMOLT_VERDICT_CARD_CSS; // provided by styles.css inline below
    document.head.appendChild(link);
  }

  // Root scaffold. The card is a single flex column; update.js fills content.
  instance.canvas.append(
    '<div class="etymolt-vc" data-etymolt-vc="1">' +
      '<div class="etymolt-vc__header">' +
        '<span class="etymolt-vc__badge" data-role="badge">Loading…</span>' +
        '<span class="etymolt-vc__score" data-role="score"></span>' +
      '</div>' +
      '<div class="etymolt-vc__name" data-role="name"></div>' +
      '<div class="etymolt-vc__findings" data-role="findings"></div>' +
      '<div class="etymolt-vc__meta" data-role="meta"></div>' +
      '<div class="etymolt-vc__footer" data-role="footer">' +
        '<a class="etymolt-vc__verify" data-role="verify" target="_blank" rel="noopener">Verify this verdict →</a>' +
        '<span class="etymolt-vc__keyid" data-role="keyid"></span>' +
      '</div>' +
    '</div>'
  );

  // Element-local state. update.js reads / writes this.
  instance.data.currentVerdict = null;
  instance.data.currentVerdictId = null;

  // Hook the verify-link click to publish the Bubble event.
  instance.canvas.on('click', '[data-role="verify"]', function () {
    try { instance.triggerEvent('verify_clicked'); } catch (_) {}
  });
}

// CSS is inlined here so a single initialize.js suffices in the Bubble editor.
// If you're editing this file locally, keep the two copies (styles.css and
// this literal) in sync — styles.css is the source of truth.
var ETYMOLT_VERDICT_CARD_CSS = "\
.etymolt-vc{box-sizing:border-box;display:flex;flex-direction:column;gap:12px;padding:20px;border-radius:12px;border:1px solid #e5e7eb;background:#fff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;color:#111827;line-height:1.4}\
.etymolt-vc[data-verdict='PROCEED']{border-color:#16a34a;background:linear-gradient(180deg,#f0fdf4 0%,#fff 60%)}\
.etymolt-vc[data-verdict='PROCEED_STRATEGIC']{border-color:#d97706;background:linear-gradient(180deg,#fffbeb 0%,#fff 60%)}\
.etymolt-vc[data-verdict='ABANDON']{border-color:#dc2626;background:linear-gradient(180deg,#fef2f2 0%,#fff 60%)}\
.etymolt-vc[data-state='error']{border-color:#dc2626}\
.etymolt-vc[data-state='loading']{border-color:#e5e7eb;background:#f9fafb}\
.etymolt-vc__header{display:flex;justify-content:space-between;align-items:center;gap:12px}\
.etymolt-vc__badge{display:inline-block;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:600;letter-spacing:.02em;text-transform:uppercase;background:#e5e7eb;color:#374151}\
.etymolt-vc[data-verdict='PROCEED'] .etymolt-vc__badge{background:#16a34a;color:#fff}\
.etymolt-vc[data-verdict='PROCEED_STRATEGIC'] .etymolt-vc__badge{background:#d97706;color:#fff}\
.etymolt-vc[data-verdict='ABANDON'] .etymolt-vc__badge{background:#dc2626;color:#fff}\
.etymolt-vc__score{font-size:14px;color:#6b7280;font-variant-numeric:tabular-nums}\
.etymolt-vc__name{font-size:22px;font-weight:600;color:#111827;word-break:break-word}\
.etymolt-vc__findings{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:6px;font-size:14px;color:#374151}\
.etymolt-vc__findings li{padding-left:16px;position:relative}\
.etymolt-vc__findings li::before{content:'';position:absolute;left:4px;top:8px;width:6px;height:6px;border-radius:50%;background:#9ca3af}\
.etymolt-vc__meta{font-size:12px;color:#6b7280;font-variant-numeric:tabular-nums}\
.etymolt-vc__footer{display:flex;justify-content:space-between;align-items:center;font-size:12px;border-top:1px solid #f3f4f6;padding-top:10px;margin-top:auto;gap:12px}\
.etymolt-vc__verify{color:#2563eb;text-decoration:none;font-weight:500}\
.etymolt-vc__verify:hover{text-decoration:underline}\
.etymolt-vc__keyid{color:#9ca3af;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:50%}\
.etymolt-vc--compact{padding:12px 16px;gap:6px}\
.etymolt-vc--compact .etymolt-vc__name{font-size:16px}\
.etymolt-vc--compact .etymolt-vc__findings{display:none}\
";
