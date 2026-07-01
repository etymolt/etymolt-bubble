# Workflow example — "Clear a name" + Verdict Card

This example walks a Bubble app builder through wiring the Etymolt plugin
end-to-end. It assumes you have installed **Etymolt Brand Check** from the
plugin marketplace and dropped your API key into **Plugins → Etymolt →
Etymolt API Key**.

**What you'll build:** a single page with a name input, a "Check" button,
and a verdict card that appears with the result.

---

## Step 1 — Add a page

1. In the Bubble editor, create a new page called `name-check`.
2. Add three elements to the page canvas:
   - An **Input** (single-line) called `NameInput`. Placeholder: `Enter a brand name…`
   - An **Input** (single-line) called `DescriptionInput`. Placeholder: `e.g. dev tools SaaS`
   - A **Button** called `CheckBtn`. Label: `Clear this name`
   - An **Etymolt Verdict Card** (from the visual-elements toolbox) called `VerdictCard`.

## Step 2 — Add page-level state

Give the page a **custom state** called `verdict_json` of type text. This
holds the full signed verdict envelope between the workflow action and the
visual element.

Elements → Page → Custom states → Add:
- Name: `verdict_json`
- Type: `text`

## Step 3 — Wire the button workflow

Click `CheckBtn` → **Start / Edit workflow**.

**Action 1: Plugins → Clear a name (Etymolt)**
- Name: `NameInput's value`
- Business description: `DescriptionInput's value`
- Nice classes: *(leave blank — the plugin default 9,42 applies)*

**Action 2: Element actions → Set state of an element**
- Element: `Page`
- Custom state: `verdict_json`
- Value: `Result of step 1 (Clear a name)'s Full verdict (JSON)`

**Action 3 (optional): Only when Result of step 1's Error code is not empty**
- Show an alert: `"Etymolt: " + Result of step 1's Error message`

## Step 4 — Bind the Verdict Card

Click `VerdictCard` → Appearance panel.

- **Verdict JSON:** `Page's verdict_json`
- **Show signature details:** ✓ checked
- **Show findings:** ✓ checked
- **Compact mode:** unchecked

That's it. When the user types a name and clicks Check, the plugin fires
a signed verdict against the live Etymolt API and the card renders the
result in the correct color (green PROCEED, amber PROCEED_STRATEGIC, red
ABANDON). The "Verify this verdict →" link deep-links to
https://www.etymolt.com/verify with the verdict pre-loaded.

---

## Optional — persist verdicts to your database

If you want to keep a history of verdicts:

1. Create a data type in Bubble called `EtymoltCheck` with fields:
   - `name` (text)
   - `verdict` (text)
   - `score` (number)
   - `verdict_id` (text)
   - `verdict_json` (text)
   - `checked_at` (date)
   - `verify_url` (text)

2. In the button workflow, add an action **Create a new thing** of type
   `EtymoltCheck` and map each field from the "Clear a name" action's
   outputs.

3. The `verify_url` output lets you deep-link back to
   `https://www.etymolt.com/verify#<verdict_id>` at any point — the
   signature is independently checkable against Etymolt's published keyring.

---

## Optional — surface the badge in a list

Drop the Verdict Card into a **Repeating Group** row where the row's data
source is `EtymoltCheck`. Set the card's Verdict JSON property to
`Current cell's EtymoltCheck's verdict_json` and check **Compact mode**.
You'll get a color-coded verdict badge per row with the correct verify
link.

---

## Screenshots

`verdict-card-example.png` — placeholder in this folder; a real screenshot
will land after the plugin is published to the Bubble marketplace and we
can capture the editor UI. Until then, `preview.js` renders a realistic
mock in the Bubble design canvas so you can preview the card without a
live API call.

---

## Troubleshooting

**The card shows "Awaiting verdict" forever.**
Confirm the page's `verdict_json` custom state is bound to the card's
"Verdict JSON" property, and that Action 2 in the workflow actually
writes to that state. Bubble's Debugger → Step-by-step mode is your friend
here.

**Every call returns `error_code = missing_api_key`.**
The plugin config in Plugins → Etymolt → Etymolt API Key is empty or the
key was pasted with trailing whitespace. Re-paste it and save.

**`error_code = quota_exceeded`.**
Your Etymolt plan has hit its daily verdict cap. Upgrade at
https://etymolt.com/pricing or wait for the daily reset (UTC midnight).

**`error_code = rate_limited`.**
You called the API faster than your plan's per-minute cap. Bubble
workflows usually retry cleanly on the next click; if this is a
programmatic loop, add a Backend Workflow with a scheduled delay between
calls.
