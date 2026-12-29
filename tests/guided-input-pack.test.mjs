import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
import { validateInputPack, canonicalizeInputPack } from "../worker/pricing.js";
const ui=readFileSync(new URL("../src/outcomes.tsx",import.meta.url),"utf8");
const doc=readFileSync(new URL("../docs/private-document-storage.md",import.meta.url),"utf8");
test("guided minimum-now packs unlock research without documents",()=>{
 assert.equal(validateInputPack("scholarship-operator",{study_level:"Masters degree",intended_field:"Data science",destination_countries:"Open worldwide",current_qualification:"BSc Computer Science"}).ok,true);
 assert.equal(validateInputPack("job-application-operator",{target_role:"Designer",target_location:"Remote",experience_context:"short"}).ok,false);
 assert.equal(validateInputPack("scholarship-operator",{profile:"Victor profile",study_goals:"Masters",countries_fields:"Data science worldwide"}).ok,false);
 assert.equal(validateInputPack("scholarship-operator",{profile:"BSc Computer Science",study_goals:"Masters",countries_fields:"Data science",destination_countries:"Open worldwide"}).ok,true);
});
test("guided UI one decision review edit multi-file progress retry preserves text",()=>{
 for(const text of ["Step ${index + 1} of ${required}","Check your brief","Back to review","aria-pressed","drp_pursuit_drafts","Only the first 10 files","Needed later only","multiple","Uploading ${item.percent}%","Retry","Your typed answer stays","Using {supplied}"]) assert.ok(ui.includes(text),text);
 assert.doesNotMatch(ui,/No file chosen/); assert.match(ui,/name\.toLowerCase\(\) !== 'host'/);
});
test("exact R2 variable names documented",()=>{for(const name of ["R2_ACCOUNT_ID","R2_BUCKET","R2_ACCESS_KEY_ID","R2_SECRET_ACCESS_KEY"]) assert.ok(doc.includes(name),name)});

test("pursuit save feedback and unpaid upload gate are explicit",()=>{
 for(const text of ["Saving your brief","Brief saved. Work can start.","Brief saved. Payment pending.","Brief not saved","Finish payment","Upload opens after payment.","cmd-save-card","dropimus-toast","AbortSignal.timeout(20000)"]) assert.ok(ui.includes(text),text);
 assert.match(ui,/onUpload=\{\['Successful', 'Free'\]\.includes\(entry\.paymentStatus\)/);
});

test("legacy Goal maps into guided study level and vague profile does not invent qualification",()=>{
 const details="Goal: Undergraduate degree. Readiness: Documents ready, essays need work. Volume: Best eligibility fit first. Notes: none. Brief: ";
 const checked=validateInputPack("scholarship-operator",{},details);
 assert.equal(checked.clean.study_level,"Undergraduate degree");
 assert.deepEqual(checked.missing,["intended_field","destination_countries","current_qualification"]);
 assert.equal(canonicalizeInputPack("scholarship-operator",{profile:"Victor profile",countries_fields:"Data science, Canada"},details).intended_field,"Data science");
 assert.equal(canonicalizeInputPack("scholarship-operator",{profile:"Victor profile"},details).current_qualification,undefined);
 for(const text of ["Selected pursuit","This is the pursuit you are viewing","Answer next","jumpToBriefField","focusKey","Review or update","briefValues"]) assert.ok(ui.includes(text),text);
 assert.doesNotMatch(ui,/cmd-brief-card|cmd-facts-card/);
});
