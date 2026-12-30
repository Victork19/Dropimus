import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateNeedsInfo, suppressDerivableNeedsFields } from "../worker/needs-info-policy.js";
const ctx={hasDocuments:true,hasProfile:true,hasBrief:true};
test("years CV links salary eligibility never interrupt",()=>{
 for(const note of ["1) Years of Python experience?","1) Upload your CV and LinkedIn link","1) Current salary and desired salary?","1) Confirm India eligibility for this role"]){
  assert.equal(validateNeedsInfo(note,ctx).ok,false,note);
 }
});
test("missing personal fact can interrupt once",()=>{
 assert.equal(validateNeedsInfo("1) Date of birth, required by the named application age limit",ctx).ok,true);
 assert.equal(validateNeedsInfo("1) Legal identity confirmation for the declaration",{...ctx,previousCategories:["date_of_birth"]}).ok,true);
 assert.equal(validateNeedsInfo("1) Date of birth again",{...ctx,previousCategories:["date_of_birth"]}).ok,false);
});
test("duplicate Scholarship ask rejected",()=>{
 assert.equal(validateNeedsInfo("1) Upload degree certificate document",{...ctx,siblingCategories:["specific_document"]}).ok,false);
});
test("UI suppresses derivable fields",()=>{
 const fields=[{label:"Years",question:"Years of experience"},{label:"DOB",question:"Date of birth"}];
 assert.deepEqual(suppressDerivableNeedsFields(fields,ctx).map(f=>f.label),["DOB"]);
});
test("server UI doctrine gates wired",()=>{
 assert.match(readFileSync("worker/executions.js","utf8"),/Buyer effort gate/);
 assert.match(readFileSync("src/executions.tsx","utf8"),/suppressDerivableNeedsFields/);
 assert.match(readFileSync("src/executions.tsx","utf8"),/Nothing needed from you/);
 assert.match(readFileSync("worker/doctrine.js","utf8"),/Buyer effort gate/);
 assert.match(readFileSync("worker/doctrine-identity.js","utf8"),/1\.17\.0/);
 assert.equal(readFileSync("src/needs-info-policy.js","utf8"),readFileSync("worker/needs-info-policy.js","utf8"));
});
