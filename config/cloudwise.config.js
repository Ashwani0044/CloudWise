export const CLOUDWISE_CONFIG = {
    problemNumber: 2,
    currency: "INR",
    currencySymbol: "₹",
    monthDays: 30,
    monthHours: 720,
  
    simulation: {
      targetUtilization: 0.7, // 70% per instance
      minInstances: 1, // at every hour
      scaleUpDelayHours: 1, // active from the next hour
      trafficHours: 24,
    },
  
    rateCard: {
      iaas: {
        small: { id: "iaas-small", label: "IaaS VM Small (2 vCPU, 4 GB)", hourlyPrice: 4, capacityRps: 100 },
        medium: { id: "iaas-medium", label: "IaaS VM Medium (4 vCPU, 8 GB)", hourlyPrice: 8, capacityRps: 200 },
        large: { id: "iaas-large", label: "IaaS VM Large (8 vCPU, 16 GB)", hourlyPrice: 16, capacityRps: 400 },
      },
      reservedIaasDiscount: 0.4, // 40% off, billed all 720 hours
      paas: { id: "paas-instance", label: "PaaS app instance", hourlyPrice: 6, capacityRps: 150 },
      saas: { id: "saas-user", label: "SaaS subscription", monthlyPricePerUser: 150, capacityRps: Infinity },
      onPrem: {
        id: "on-prem-large",
        label: "On-premise server (= VM Large)",
        oneTimeCost: 240000,
        amortizationMonths: 36,
        monthlyPowerAndUpkeep: 3000,
        capacityRps: 400,
      },
      storagePerGbMonth: 2,
      transferOutPerGb: 5,
    },
};