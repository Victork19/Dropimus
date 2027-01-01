import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CATALOG_STRATEGY, START_MODELS, startModelFor, validateInputPack } from "../worker/pricing.js";
import { OPERATOR_PACKS, SHARED_RULES } from "../worker/doctrine.js";
import { DOCTRINE_VERSION } from "../worker/doctrine-identity.js";

test("client acquisition alone requires buyer data before hunting", () => {
  assert.equal(DOCTRINE_VERSION, "1.27.0");
  for (const [slug, entry] of Object.entries(CATALOG_STRATEGY)) {
    const expected = slug === "client-acquisition-operator" ? "client_data_first" : "inventory_match";
    assert.equal(entry.startModel, expected, slug);
    assert.equal(startModelFor(slug).id, expected, slug);
  }
  assert.equal(START_MODELS.inventory_match.buyerDataBeforeHunting, false);
  assert.equal(START_MODELS.client_data_first.buyerDataBeforeHunting, true);
  assert.match(START_MODELS.inventory_match.detail, /prebuilt public inventory and start immediately/);
  assert.match(START_MODELS.client_data_first.detail, /only execution that needs your data before hunting/);
});

test("client pack gates hunting on offer ideal market proof pricing", () => {
  const base = { service_offered: "Website redesign for private clinics that lifts bookings", ideal_client: "Private clinics with 10 plus staff", target_market: "Private clinics in Lagos and Abuja", channel: "Email from our domain and WhatsApp business number", exclusions: "No current clients, no competitors, no purchased lists" };
  assert.deepEqual(validateInputPack("client-acquisition-operator", base).missing, ["proof_or_assets", "offer_pricing"]);
  const full = { ...base, proof_or_assets: "12 clinic websites delivered, portfolio link, bookings up 40 percent", offer_pricing: "NGN 300,000 per website" };
  assert.equal(validateInputPack("client-acquisition-operator", full).ok, true);
  assert.equal(validateInputPack("client-acquisition-operator", { ...base, proof: full.proof_or_assets, pricing: full.offer_pricing }).ok, true);
});

test("doctrine and intake copy carry the start model", () => {
  assert.match(SHARED_RULES.join("\n"), /Client Acquisition alone requires buyer data before hunting/);
  assert.match(OPERATOR_PACKS["client-acquisition-operator"].hardRules.join("\n"), /No prospect hunting until service offer, ideal client, target market, proof and pricing/);
  for (const slug of ["job-application-operator", "scholarship-operator", "grant-hunter-operator", "airdrop-hunting-operator"]) {
    assert.match(OPERATOR_PACKS[slug].hardRules.join("\n"), /Inventory match start:.*start (immediately|monitoring immediately)/, slug);
  }
  const ui = readFileSync(new URL("../src/executions.tsx", import.meta.url), "utf8");
  assert.match(ui, /only execution that needs your data before hunting begins/);
  assert.match(ui, /key: 'proof_or_assets'.*Required before hunting/);
  assert.match(ui, /key: 'offer_pricing'.*Required before hunting/);
  assert.match(ui, /match your CV and brief to ready public inventory and start immediately/);
});
