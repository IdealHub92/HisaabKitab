(() => {


  function emi(principal, annualRate, months) {
    const rate = (annualRate / 100) / 12;
    if (months <= 0) return 0;
    if (rate === 0) return principal / months;
    const factor = Math.pow(1 + rate, months);
    return (principal * rate * factor) / (factor - 1);
  }


  globalThis.HKFinancial = Object.freeze({ emi });
})();
