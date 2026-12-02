(function (root) {
  "use strict";

  const MIN_GAS_USED = 21000;
  const MAX_GAS_USED = 1000000;
  const GAS_USED_STEP = 1000;
  const MIN_BASE_FEE_GWEI = 0;
  const MAX_BASE_FEE_GWEI = 1000;
  const MIN_PRIORITY_FEE_GWEI = 0;
  const MAX_PRIORITY_FEE_GWEI = 100;
  const FEE_STEP_TENTHS = 1;

  function hasValue(value) {
    return value !== undefined && value !== null && String(value).trim() !== "";
  }

  function isTenthsStep(value) {
    const tenths = value * 10;
    return Number.isFinite(tenths) && Math.abs(tenths - Math.round(tenths)) < 1e-8;
  }

  function calculateEthereumGasFee(gasUsedValue, baseFeeValue, priorityFeeValue) {
    if (!hasValue(gasUsedValue) || !hasValue(baseFeeValue) || !hasValue(priorityFeeValue)) {
      return { valid: false };
    }

    const gasUsed = Number(String(gasUsedValue).trim());
    const baseFeeGwei = Number(String(baseFeeValue).trim());
    const priorityFeeGwei = Number(String(priorityFeeValue).trim());

    const valid =
      Number.isInteger(gasUsed) &&
      gasUsed >= MIN_GAS_USED &&
      gasUsed <= MAX_GAS_USED &&
      (gasUsed - MIN_GAS_USED) % GAS_USED_STEP === 0 &&
      Number.isFinite(baseFeeGwei) &&
      baseFeeGwei >= MIN_BASE_FEE_GWEI &&
      baseFeeGwei <= MAX_BASE_FEE_GWEI &&
      isTenthsStep(baseFeeGwei) &&
      Number.isFinite(priorityFeeGwei) &&
      priorityFeeGwei >= MIN_PRIORITY_FEE_GWEI &&
      priorityFeeGwei <= MAX_PRIORITY_FEE_GWEI &&
      isTenthsStep(priorityFeeGwei);

    if (!valid) return { valid: false };

    // Work in tenths of a gwei to avoid avoidable floating-point drift.
    const baseFeeTenths = Math.round(baseFeeGwei * 10);
    const priorityFeeTenths = Math.round(priorityFeeGwei * 10);
    const totalPriceTenths = baseFeeTenths + priorityFeeTenths;
    const totalFeeGweiTenths = gasUsed * totalPriceTenths;
    const gweiTenthsToEth = 1e-10;

    return {
      valid: true,
      gasUsed,
      baseFeeGwei: baseFeeTenths / 10,
      priorityFeeGwei: priorityFeeTenths / 10,
      totalPriceGwei: totalPriceTenths / 10,
      totalFeeGwei: totalFeeGweiTenths / 10,
      totalFeeEth: totalFeeGweiTenths * gweiTenthsToEth,
      baseFeeBurnedEth: gasUsed * baseFeeTenths * gweiTenthsToEth,
      priorityFeeEth: gasUsed * priorityFeeTenths * gweiTenthsToEth
    };
  }

  const api = Object.freeze({
    MIN_GAS_USED,
    MAX_GAS_USED,
    GAS_USED_STEP,
    FEE_STEP_TENTHS,
    calculateEthereumGasFee
  });

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.ATLAS_CH6_GAS = api;
})(typeof window !== "undefined" ? window : null);
