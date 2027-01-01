import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
import { validateInputPack, canonicalizeInputPack } from "../worker/pricing.js";
const ui=readFileSync(new URL("../src/executions.tsx",import.meta.url),"utf8")+readFileSync(new URL("../src/needs-info.js",import.meta.url),"utf8");
const doc=readFileSync(new URL("../docs/private-document-storage.md",import.meta.url),"utf8");
test("guided minimum-now packs unlock research without documents",()=>{
 assert.equal(validateInputPack("scholarship-operator",{study_level:"Masters degree",intended_field:"Data science",destination_countries:"Open worldwide",current_qualification:"BSc Computer Science",citizenship:"Nigeria",english_test_status:"IELTS 6.5",documents_ready_status:"not_ready",constraints_or_none:"none"}).ok,true);
 assert.deepEqual(validateInputPack("scholarship-operator",{study_level:"Masters degree",intended_field:"Data science",destination_countries:"Open worldwide",current_qualification:"BSc Computer Science"}).missing,["citizenship","english_test_status","documents_ready_status","constraints_or_none"]);
 assert.equal(validateInputPack("job-application-operator",{target_role:"Designer",target_location:"Remote",experience_context:"short"}).ok,false);
 assert.equal(validateInputPack("scholarship-operator",{profile:"Victor profile",study_goals:"Masters",countries_fields:"Data science worldwide"}).ok,false);
 assert.equal(validateInputPack("scholarship-operator",{profile:"BSc Computer Science",study_goals:"Masters",countries_fields:"Data science",destination_countries:"Open worldwide",citizenship:"Nigeria",english_test_status:"IELTS 6.5",documents_ready_status:"not_ready",constraints_or_none:"none"}).ok,true);
});
test("guided UI one decision review edit multi-file progress retry preserves text",()=>{
 for(const text of ["Step ${index + 1} of ${required}","Check your brief","Back to review","aria-pressed","drp_pursuit_drafts","Only the first 10 files","multiple","Uploading ${item.percent}%","Retry","Your typed answer stays","Using {supplied}"]) assert.ok(ui.includes(text),text);
 assert.doesNotMatch(ui,/No file chosen/); assert.match(ui,/\['host', 'content-length'\]\.includes\(name\.toLowerCase\(\)\)/);
});
test("exact R2 variable names documented",()=>{for(const name of ["R2_ACCOUNT_ID","R2_BUCKET","R2_ACCESS_KEY_ID","R2_SECRET_ACCESS_KEY"]) assert.ok(doc.includes(name),name)});

test("pursuit save feedback and unpaid upload gate are explicit",()=>{
 for(const text of ["Saving your brief","Brief saved. Work can start.","Brief saved. Payment pending.","Brief not saved","Finish payment","This selected pursuit is not paid yet. Upload opens here after payment is verified.","dropimus-toast","AbortSignal.timeout(20000)"]) assert.ok(ui.includes(text),text);
 assert.match(ui,/onUpload=\{\['Successful', 'Free'\]\.includes\(entry\.paymentStatus\)/);
});

test("legacy Goal maps into guided study level and vague profile does not invent qualification",()=>{
 const details="Goal: Undergraduate degree. Readiness: Documents ready, essays need work. Volume: Best eligibility fit first. Notes: none. Brief: ";
 const checked=validateInputPack("scholarship-operator",{},details);
 assert.equal(checked.clean.study_level,"Undergraduate degree");
 assert.deepEqual(checked.missing,["intended_field","destination_countries","current_qualification","citizenship","english_test_status","constraints_or_none"]); assert.equal(checked.clean.documents_ready_status,"ready");
 assert.equal(canonicalizeInputPack("scholarship-operator",{profile:"Victor profile",countries_fields:"Data science, Canada"},details).intended_field,"Data science");
 assert.equal(canonicalizeInputPack("scholarship-operator",{profile:"Victor profile"},details).current_qualification,undefined);
 for(const text of ["Answer next","jumpToBriefField","focusKey","Review or update","briefValues","needs-info-fields","CV and profile links","Primary stack","Countries you can work from","Salary and contract type","Notice period and start date","Exclusions","Fields needed from you"]) assert.ok(ui.includes(text),text);
 assert.ok(!ui.includes("Brief and next step below")); assert.ok(!ui.includes("(entry.operatorNote || 'Detail needed in Approvals.')"));
 assert.doesNotMatch(ui,/cmd-brief-card|cmd-facts-card/);
});

test("legacy answers map across all five executions without inventing missing answers",()=>{
 const victor=validateInputPack("scholarship-operator",{},"Goal: Undergraduate. Readiness: Essays need work. Volume: Every eligible scholarship.");
 assert.equal(victor.clean.study_level,"Undergraduate degree");
 assert.deepEqual(victor.missing,["intended_field","destination_countries","current_qualification","citizenship","english_test_status","documents_ready_status","constraints_or_none"]);
 assert.equal(validateInputPack("scholarship-operator",{study_goals:"Masters in Quantum Cryptography",countries_fields:"Canada",profile:"BTech Information Technology",citizenship:"Nigeria",english_test_status:"IELTS 6.5",documents_ready_status:"not_ready",constraints_or_none:"none"}).ok,true);
 assert.equal(validateInputPack("job-application-operator",{target_roles:"Frontend Engineer",locations:"Remote worldwide",cv_or_profile:"Six years building React and Python products"}).ok,true);
 const grant=validateInputPack("grant-hunter-operator",{project_profile:"Community project teaching youth coding in Nigeria",funding_need:"Equipment and training for youth coding programme"});
 assert.equal(grant.ok,true); assert.equal(grant.clean.sector,"Education"); assert.equal(grant.clean.operating_country,"Nigeria");
 assert.equal(validateInputPack("client-acquisition-operator",{offer:"Website redesign for private clinics that lifts bookings",buyer:"Private clinics with 10 plus staff",target_market:"Private clinics in Lagos and Abuja",channel:"Email from our domain and WhatsApp business number",exclusions:"No current clients, no competitors, no purchased lists",proof:"12 clinic websites delivered, portfolio link, bookings up 40 percent",pricing:"NGN 300,000 per website"}).ok,true);
 const vagueClient=validateInputPack("client-acquisition-operator",{offer:"Website redesign for clinics",channel:"WhatsApp"});
 assert.ok(["ideal_client","target_market","proof_or_assets","offer_pricing","channel","exclusions"].every((k)=>vagueClient.missing.includes(k)));
 assert.equal(validateInputPack("airdrop-hunting-operator",{chains:"Base and Solana",risk_limits:"Free tasks only, no spending, based in Nigeria",task_limits:"30 minutes a day"}).ok,true);
});

test("checkout consent is a big tap target and pay never silently disables", async () => {
  const ui2 = readFileSync(new URL("../src/executions.tsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("../src/v84.css", import.meta.url), "utf8");
  assert.match(css, /\.execution-consent input\[type="checkbox"\]\{[^}]*width:26px!important;height:26px!important/);
  assert.match(css, /\.execution-consent\{[^}]*min-height:64px/);
  assert.ok(ui2.includes("Tick approval above, then pay."));
  assert.ok(ui2.includes("consentRef.current?.focus()"));
  assert.ok(!ui2.includes("disabled={!consent"));
  assert.ok(ui2.includes('target="_blank" rel="noopener noreferrer">Terms'));
  assert.ok(ui2.includes("step !== 8"));
  assert.ok(ui2.includes("This new pursuit is not paid yet"));
});
