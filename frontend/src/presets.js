export const PRESETS = {
  "College ERP": [12, 10, 9, 8, 8, 10, 18, 35, 58, 72, 65, 50, 42, 48, 62, 70, 56, 38, 24, 18, 15, 13, 12, 10],
  "Food Delivery": [8, 6, 5, 5, 6, 10, 18, 28, 35, 32, 29, 34, 45, 50, 43, 40, 55, 78, 95, 88, 65, 42, 25, 14],
};

export const DEFAULT_WORKLOAD = {
  users: 800,
  rps: PRESETS["College ERP"],
  storageGb: 100,
  transferOutGb: 250,
  needsOsControl: false,
  onCampusData: false,
};
