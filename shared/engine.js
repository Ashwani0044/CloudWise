import { CLOUDWISE_CONFIG as config } from "../config/cloudwise.config.js";

const iaasTiers = Object.values(config.rateCard.iaas);

export function validateWorkload(input) {
  const errors = [];
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return ["Request body must be a JSON object."];
  }

  if (!Number.isInteger(input.users) || input.users < 0 || input.users > 10000000) {
    errors.push("users must be a non-negative integer no greater than 10000000.");
  }
  if (!Array.isArray(input.rps) || input.rps.length !== config.simulation.trafficHours) {
    errors.push(`rps must contain exactly ${config.simulation.trafficHours} numeric values.`);
  } else if (input.rps.some((value) => typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 10000000)) {
    errors.push("Every rps value must be a non-negative finite number no greater than 10000000.");
  }
  for (const [field, max] of [["storageGb", 1000000000], ["transferOutGb", 1000000000]]) {
    if (typeof input[field] !== "number" || !Number.isFinite(input[field]) || input[field] < 0 || input[field] > max) {
      errors.push(`${field} must be a non-negative finite number no greater than ${max}.`);
    }
  }
  for (const field of ["needsOsControl", "onCampusData"]) {
    if (typeof input[field] !== "boolean") errors.push(`${field} must be a boolean.`);
  }
  if (input.name !== undefined && (typeof input.name !== "string" || input.name.length > 100)) {
    errors.push("name must be a string of 100 characters or fewer.");
  }
  return errors;
}

function neededInstances(rps, capacity) {
  return Math.max(
    config.simulation.minInstances,
    Math.ceil(rps / (capacity * config.simulation.targetUtilization))
  );
}

export function simulateElasticity(rps, capacity) {
  const needed = rps.map((value) => neededInstances(value, capacity));
  const fixedPeakInstances = Math.max(...needed);
  let activeInstances = config.simulation.minInstances;
  const hours = rps.map((requests, hour) => {
    const active = activeInstances;
    const slaBreach = active * capacity < requests;
    const record = {
      hour,
      rps: requests,
      needed: needed[hour],
      activeInstances: active,
      fixedPeakInstances,
      slaBreach,
    };
    // Scale changes apply to the following hour; scale-down follows the same schedule.
    activeInstances = needed[hour];
    return record;
  });
  const totalNeededInstanceHours = needed.reduce((sum, count) => sum + count, 0);
  const fixedInstanceHours = fixedPeakInstances * rps.length;
  const wastePercent = fixedInstanceHours === 0
    ? 0
    : ((fixedInstanceHours - totalNeededInstanceHours) / fixedInstanceHours) * 100;
  return {
    hours,
    neededInstances: needed,
    fixedPeakInstances,
    overProvisioningWastePercent: wastePercent,
    savingsVsFixedPeakPercent: wastePercent,
    slaBreachHours: hours.filter((entry) => entry.slaBreach).map((entry) => entry.hour),
    totalNeededInstanceHours,
    fixedInstanceHours,
  };
}

function addSharedCharges(compute, workload) {
  const storage = workload.storageGb * config.rateCard.storagePerGbMonth;
  const transfer = workload.transferOutGb * config.rateCard.transferOutPerGb;
  return { compute, storage, transfer, total: compute + storage + transfer };
}

function getBestIaas(workload) {
  return iaasTiers.map((tier) => {
    const instanceCounts = workload.rps.map((value) => neededInstances(value, tier.capacityRps));
    const compute = instanceCounts.reduce((sum, count) => sum + count * tier.hourlyPrice, 0) * config.monthDays;
    return { tier, instanceCounts, peak: Math.max(...instanceCounts), compute };
  }).sort((a, b) => a.compute - b.compute || a.tier.hourlyPrice - b.tier.hourlyPrice)[0];
}

function optimizeMixedPlan(iaas) {
  let best = null;
  for (let reservedBaseInstances = 0; reservedBaseInstances <= iaas.peak; reservedBaseInstances += 1) {
    const reservedCost = reservedBaseInstances * iaas.tier.hourlyPrice *
      (1 - config.rateCard.reservedIaasDiscount) * config.monthHours;
    const onDemandPeakCost = iaas.instanceCounts.reduce(
      (sum, count) => sum + Math.max(0, count - reservedBaseInstances) * iaas.tier.hourlyPrice,
      0
    ) * config.monthDays;
    const total = reservedCost + onDemandPeakCost;
    if (!best || total < best.compute) {
      best = { reservedBaseInstances, onDemandPeakCost, reservedCost, compute: total };
    }
  }
  return { ...best, tier: iaas.tier.label };
}

function recommendationFor(workload) {
  const peakRps = Math.max(...workload.rps);
  const averageRps = workload.rps.reduce((sum, value) => sum + value, 0) / workload.rps.length;
  const bursty = peakRps > 0 && peakRps >= averageRps * 2;
  let serviceModel;
  let serviceReason;
  if (workload.needsOsControl) {
    serviceModel = "IaaS";
    serviceReason = "OS-level control was requested, so virtual machines offer the required operating-system access.";
  } else if (!bursty && peakRps <= config.rateCard.paas.capacityRps && workload.users > 0) {
    serviceModel = "SaaS";
    serviceReason = "The workload has a modest, steady profile and named users; a managed subscription minimizes operations.";
  } else {
    serviceModel = "PaaS";
    serviceReason = bursty
      ? "The traffic curve is bursty, and PaaS provides managed application instances without VM administration."
      : "Managed application instances meet this workload without requiring OS-level control.";
  }

  const deploymentModel = workload.onCampusData
    ? (bursty ? "Hybrid" : "Private")
    : "Public";
  const deploymentReason = workload.onCampusData
    ? (bursty
      ? "Data must remain on campus, while burst capacity can be served by a connected public cloud (hybrid)."
      : "The on-campus data requirement favors a private deployment."
    )
    : "No on-campus data constraint was selected, so public cloud offers the simplest elastic deployment.";
  return {
    serviceModel,
    serviceReason,
    deploymentModel,
    deploymentReason,
    peakRps,
    averageRps,
    bursty,
  };
}

function breakEvenAnalysis(onPremMonthly, cloudMonthly) {
  const points = [];
  let breakEvenMonth = null;
  for (let month = 1; month <= config.rateCard.onPrem.amortizationMonths; month += 1) {
    const onPremCumulative = config.rateCard.onPrem.oneTimeCost +
      config.rateCard.onPrem.monthlyPowerAndUpkeep * month;
    const cloudCumulative = cloudMonthly * month;
    points.push({ month, onPremCumulative, cloudCumulative });
    if (breakEvenMonth === null && onPremCumulative < cloudCumulative) breakEvenMonth = month;
  }
  return { breakEvenMonth, points };
}

export function calculateEstimate(workload) {
  const validationErrors = validateWorkload(workload);
  if (validationErrors.length) {
    const error = new Error("Invalid workload.");
    error.validationErrors = validationErrors;
    throw error;
  }

  const iaas = getBestIaas(workload);
  const reservedCompute = iaas.peak * iaas.tier.hourlyPrice *
    (1 - config.rateCard.reservedIaasDiscount) * config.monthHours;
  const paasCounts = workload.rps.map((value) => neededInstances(value, config.rateCard.paas.capacityRps));
  const paasCompute = paasCounts.reduce((sum, count) => sum + count, 0) *
    config.rateCard.paas.hourlyPrice * config.monthDays;
  const onPremMonthly = config.rateCard.onPrem.oneTimeCost /
    config.rateCard.onPrem.amortizationMonths + config.rateCard.onPrem.monthlyPowerAndUpkeep;
  const costs = {
    onDemandIaas: {
      label: "On-demand IaaS",
      ...addSharedCharges(iaas.compute, workload),
      details: `${iaas.tier.label}; elastic usage is billed at ${config.monthDays} repetitions of the 24-hour curve.`,
    },
    reservedIaas: {
      label: "Reserved IaaS",
      ...addSharedCharges(reservedCompute, workload),
      details: `${iaas.peak} ${iaas.tier.label} instance(s), reserved for all ${config.monthHours} hours at ${Math.round((1 - config.rateCard.reservedIaasDiscount) * 100)}% of on-demand price.`,
    },
    paas: {
      label: "PaaS",
      ...addSharedCharges(paasCompute, workload),
      details: `Managed ${config.rateCard.paas.capacityRps} req/s instances billed against the daily curve for ${config.monthDays} days.`,
    },
    saas: {
      label: "SaaS",
      ...addSharedCharges(workload.users * config.rateCard.saas.monthlyPricePerUser, workload),
      details: `${workload.users} user(s) × ₹${config.rateCard.saas.monthlyPricePerUser}/user/month; unlimited request capacity on this fictional card.`,
    },
    onPremise: {
      label: "On-premise",
      ...addSharedCharges(onPremMonthly, workload),
      details: `₹${config.rateCard.onPrem.oneTimeCost} / ${config.rateCard.onPrem.amortizationMonths} months + ₹${config.rateCard.onPrem.monthlyPowerAndUpkeep}/month power and upkeep.`,
      capacityWarning: Math.max(...workload.rps) > config.rateCard.onPrem.capacityRps,
    },
  };
  const simulation = simulateElasticity(workload.rps, iaas.tier.capacityRps);
  const fixedPeakCompute = simulation.fixedPeakInstances * iaas.tier.hourlyPrice * config.monthHours;
  const elasticCompute = iaas.compute;
  const elasticity = {
    ...simulation,
    savingsVsFixedPeak: fixedPeakCompute - elasticCompute,
    savingsVsFixedPeakPercent: fixedPeakCompute === 0
      ? 0
      : ((fixedPeakCompute - elasticCompute) / fixedPeakCompute) * 100,
    iaasTier: iaas.tier.label,
  };
  const mixedPlan = optimizeMixedPlan(iaas);
  const monthlyCloudOptions = ["onDemandIaas", "reservedIaas", "paas", "saas"].map((key) => costs[key].total);
  const leastCostCloud = Math.min(...monthlyCloudOptions);
  return {
    workload,
    recommendation: recommendationFor(workload),
    costBreakdown: costs,
    elasticity,
    bonuses: {
      breakEven: breakEvenAnalysis(onPremMonthly + costs.onPremise.storage + costs.onPremise.transfer, leastCostCloud),
      mixedPlan,
    },
  };
}
