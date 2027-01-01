import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const scholarships = read("src/scholarships.tsx");
const executions = read("src/executions.tsx");
const app = read("src/App.tsx");
const customSelect = read("src/custom-select.tsx");
const v118 = read("src/v118.css");
const positioning = read("src/positioning.ts");
const workerExecutions = read("worker/executions.js");

test("slice C 1: scholarship prices and checkout gate on verified live offer", () => {
  assert.match(scholarships, /offerState, setOfferState\] = useState<'checking' \| 'verified' \| 'unavailable'>\('checking'\)/);
  assert.match(scholarships, /offerResponse\.ok && liveDb && liveBundle \? 'verified' : 'unavailable'/);
  assert.doesNotMatch(scholarships, /SCHOLARSHIP_PRICE_LABELS/);
  assert.doesNotMatch(executions, /SCHOLARSHIP_PRICE_LABELS/);
  assert.match(scholarships, /Checking live price/);
  assert.match(scholarships, /directProduct === 'database' && databaseHeld/);
  assert.match(scholarships, /disabled=\{paying \|\| !offerVerified\}/);
  assert.match(scholarships, /if \(offerState !== 'verified'\) \{ setCheckoutError/);
  // Christmas pill only when the live offer confirms the window.
  assert.match(scholarships, /offerVerified && offer\?\.christmasWindow &&/);
  // Landing and catalog show checking state, never a bundled price.
  assert.match(executions, /scope\?\.display \|\| 'Checking live price'/);
  assert.match(executions, /prices\?\.database\?\.display \|\| checking/);
});

test("slice C 2: scholarship bundle first, catalog View goes to detail for all four", () => {
  const choices = executions.slice(executions.indexOf("function ScholarshipChoices"), executions.indexOf("function LandingPursuits"));
  assert.ok(choices.indexOf("Full Access + Preparation Workflows") < choices.indexOf("Database only")); assert.doesNotMatch(choices, /Scholarship Preparation Sprint|scholarship-sprint-3d/);
  assert.match(choices, /scope=scholarship-full-access-applications/); assert.match(choices, /scope=database-only/);
  assert.match(choices, /href=\{`\$\{detailHref\}/);
  const catalog = executions.slice(executions.indexOf("function CatalogPage"), executions.indexOf("function DetailPage"));
  assert.doesNotMatch(catalog, /scholarship-operator' && variant !== 'app' \? '\/scholarships'/);
  assert.match(catalog, /canonicalExecutionUrl\(offer\)/);
  const landing = executions.slice(executions.indexOf("function LandingPursuits"), executions.indexOf("const HOW_STAGE_WORDS"));
  assert.doesNotMatch(landing, /ScholarshipChoices|non-flagship/i); assert.match(landing, /Choose access/);
  // Detail scopes filter removed sprint and sort bundle first.
  assert.match(executions, /scope\.id !== 'scholarship-sprint-3d'/);
  assert.match(executions, /Number\(b\.id === 'scholarship-full-access-applications'\) - Number\(a\.id === 'scholarship-full-access-applications'\)/);
});

test("slice C 3: one capacity model, inline request, no waitlist buyer copy", () => {
  for (const src of [app, scholarships, executions]) {
    assert.doesNotMatch(src, /Waitlist when|Join the waitlist|waitlist open|queued until an agent is ready|Leave your details/);
  }
  assert.match(app, /Four agents carry the work/);
  assert.match(app, /No request or place confirmation before payment/);
  assert.match(scholarships, /id="request-execution"/);
  assert.match(scholarships, /openRequest\('scholarship-full-access-applications'\)/);
  assert.doesNotMatch(scholarships, /window\.location\.href = '\/contact'/);
  assert.match(executions, /function RequestExecutionForm/);
  assert.match(executions, /All four agent places are busy/);
  assert.match(workerExecutions, /\/api\/executions\/waitlist/);
  assert.doesNotMatch(workerExecutions, /Join the waitlist|waitlist open/);
});

test("slice C 4: airdrop bundled fallback is a closed stub only", () => {
  const line = executions.split("\n").find((l) => l.includes('"slug":"airdrop-hunting-operator"'));
  assert.ok(line);
  assert.doesNotMatch(line, /"purchasable":true/);
  assert.match(line, /"purchasable":false/);
  assert.match(line, /"scopes":\[\]/);
  assert.match(line, /Closed to new buyers\. Existing orders keep their rights\./);
  assert.doesNotMatch(executions, /3-Day Airdrop Sprint|We monitor programmes/);
  assert.doesNotMatch(positioning, /airdrop-hunting-operator/);
  // Existing-order brief pack stays so paid orders still render.
  assert.match(executions, /'airdrop-hunting-operator': \{ later:/);
});

test("slice C 5: strict core once in spec pills, hidden until live, no stale breakdown", () => {
  assert.equal((scholarships.match(/strict core<\/span>/g) || []).length, 1);
  assert.match(scholarships, /strictCoreCount !== null && <span>\{strictCoreCount\.toLocaleString\(\)\} strict core<\/span>/);
  assert.doesNotMatch(scholarships, /strictCoreLabel|'Live' strict|Live strict core/);
  assert.doesNotMatch(scholarships, /7,871|2,120|5,196|1,315|strict-signalled/);
  assert.match(scholarships, /SCHOLARSHIP_COUNTS\.snapshotLabel/);
  assert.doesNotMatch(app, /'Live'\}<\/dd><dt>Strict core/);
});

test("slice C 6: one new-password minimum, 10, client and server", () => {
  assert.doesNotMatch(executions, /password\.length < 8|at least 8 characters/);
  assert.match(executions, /password\.length < 10/);
  assert.match(executions, /newPassword\.length < 10/);
  assert.equal((executions.match(/At least 10 characters\./g) || []).length, 2);
  assert.match(workerExecutions, /password\.length >= 10/);
});

test("slice C 7: contact category validates with inline error, focus, aria value", () => {
  assert.match(app, /setCategoryError\('Choose an execution category/);
  assert.match(app, /document\.getElementById\('contact-category'\)\?\.focus\(\)/);
  assert.match(app, /id="contact-category"[^>]*error=\{categoryError\}/);
  assert.match(customSelect, /aria-label=\{label \? `\$\{label\}: \$\{selected\?\.label \|\| placeholder\}` : placeholder\}/);
  assert.match(customSelect, /role="alert"/);
  assert.doesNotMatch(customSelect, /<input type="hidden"[^>]*required/);
});

test("slice C 8: trailing-slash legal routes and unknown start slug", () => {
  assert.match(app, /rawPath\.length > 1 \? rawPath\.replace\(/);
  assert.match(executions, /path\.startsWith\('\/start\/'\)[\s\S]*?Execution unavailable\./);
  assert.doesNotMatch(executions, /: <CatalogPage offers=\{offers\} onNavigate=\{navigate\} \/> \}/);
});

test("slice C 9: login card has no citron strip or tab underline, orb untouched", () => {
  const loginStart = v118.indexOf(".buyer-app .login-card{");
  const login = v118.slice(loginStart, v118.indexOf("Desk agent scope editor", loginStart));
  assert.doesNotMatch(login, /border-top:6px solid #D7E64B/);
  assert.doesNotMatch(login, /inset 0 -3px 0 #D7E64B/);
  assert.match(login, /button\[aria-selected="true"\]\{\s*background:#090A0D!important;color:#D7E64B!important/);
});
