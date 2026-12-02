(function (root) {
  "use strict";

  const MIN_PAYMENT_BTC = 0.001;
  const MAX_PAYMENT_BTC = 0.01399999;
  const MIN_FEE_RATE_SAT_PER_VBYTE = 1;
  const MAX_FEE_RATE_SAT_PER_VBYTE = 200;
  const TOTAL_INPUT_SATS = 1400000;
  const ESTIMATED_VSIZE = 209;

  function calculateBitcoinFee(amountValue, feeRateValue) {
    const amountBTC = Number(amountValue);
    const feeRateSatPerVbyte = Number(feeRateValue);
    const valid =
      Number.isFinite(amountBTC) &&
      amountBTC >= MIN_PAYMENT_BTC &&
      amountBTC <= MAX_PAYMENT_BTC &&
      Number.isInteger(feeRateSatPerVbyte) &&
      feeRateSatPerVbyte >= MIN_FEE_RATE_SAT_PER_VBYTE &&
      feeRateSatPerVbyte <= MAX_FEE_RATE_SAT_PER_VBYTE;

    if (!valid) return { valid: false };

    const paymentSats = Math.round(amountBTC * 100000000);
    const feeSats = ESTIMATED_VSIZE * feeRateSatPerVbyte;
    const changeSats = TOTAL_INPUT_SATS - paymentSats - feeSats;

    return {
      valid: true,
      paymentSats,
      feeRateSatPerVbyte,
      totalInputSats: TOTAL_INPUT_SATS,
      estimatedVsize: ESTIMATED_VSIZE,
      feeSats,
      changeSats
    };
  }

  const api = Object.freeze({
    MIN_PAYMENT_BTC,
    MAX_PAYMENT_BTC,
    MIN_FEE_RATE_SAT_PER_VBYTE,
    MAX_FEE_RATE_SAT_PER_VBYTE,
    TOTAL_INPUT_SATS,
    ESTIMATED_VSIZE,
    calculateBitcoinFee
  });

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.ATLAS_CH5_TRANSACTION = api;
})(typeof window !== "undefined" ? window : null);
