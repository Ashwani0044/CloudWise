import test from "node:test";
import assert from "node:assert/strict";
import { calculateEstimate, simulateElasticity, validateWorkload } from "../src/engine.js";
import { CLOUDWISE_CONFIG } from "../../config/cloudwise.config.js";

const validWorkload = {
  name: "test",
  users: 10,
  rps: Array(24).fill(0),
  storageGb: 5,
  transferOutGb: 8,
  needsOsControl: false,
  onCampusData: false,
};

test("scale-up takes effect next hour and breaches while capacity is insufficient", () => {
  const traffic = Array(24).fill(0);
  traffic[1] = 140;
  const result = simulateElasticity(traffic, 100);
  assert.equal(result.hours[1].needed, 2);
  assert.equal(result.hours[1].activeInstances, 1);
  assert.equal(result.hours[1].slaBreach, true);
  assert.equal(result.hours[2].activeInstances, 2);
  assert.equal(result.hours[2].slaBreach, false);
  assert.deepEqual(result.slaBreachHours, [1]);
});

test("reserved IaaS charges the peak for all 720 hours at a 40% discount", () => {
  const input = { ...validWorkload, rps: Array(24).fill(100) };
  const result = calculateEstimate(input);
  const expected = result.elasticity.fixedPeakInstances *
    CLOUDWISE_CONFIG.rateCard.iaas.small.hourlyPrice *
    (1 - CLOUDWISE_CONFIG.rateCard.reservedIaasDiscount) *
    CLOUDWISE_CONFIG.monthHours;
  assert.equal(result.costBreakdown.reservedIaas.compute, expected);
});

test("monthly compute repeats the daily IaaS demand curve for 30 days", () => {
  const input = { ...validWorkload, rps: Array(24).fill(0) };
  const result = calculateEstimate(input);
  assert.equal(result.costBreakdown.onDemandIaas.compute, 24 * 4 * 30);
  assert.equal(result.costBreakdown.paas.compute, 24 * 6 * 30);
  assert.equal(result.costBreakdown.onPremise.compute, 240000 / 36 + 3000);
});

test("input validation rejects malformed traffic and non-boolean controls", () => {
  const shortCurve = { ...validWorkload, rps: [1] };
  assert.ok(validateWorkload(shortCurve).some((message) => message.includes("exactly 24")));
  const invalidFlags = { ...validWorkload, needsOsControl: "false" };
  assert.ok(validateWorkload(invalidFlags).some((message) => message.includes("needsOsControl")));
  assert.ok(validateWorkload({ ...validWorkload, storageGb: -1 }).some((message) => message.includes("storageGb")));
});

test("minimum capacity and shared storage/transfer costs are included", () => {
  const result = calculateEstimate(validWorkload);
  assert.deepEqual(result.elasticity.neededInstances, Array(24).fill(1));
  assert.equal(result.costBreakdown.onDemandIaas.storage, 10);
  assert.equal(result.costBreakdown.onDemandIaas.transfer, 40);
});
