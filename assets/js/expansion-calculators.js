(() => {
  function calculate(tool, values) {
    const v = values;
    switch (tool) {
      case 'emi': {
        const installment = v.principal === 0 ? 0 : HKFinancial.emi(v.principal, v.rate, v.months);
        const total = installment * v.months;
        return { principal: v.principal, installment, interest: total - v.principal, total };
      }
      case 'savings-goal': {
        const gap = Math.max(v.target - v.saved, 0);
        return { gap, monthly: gap / v.months, saved: v.saved };
      }
      case 'compound-growth': {
        const periods = v.frequency * v.years;
        const rate = (v.rate / 100) / v.frequency;
        const contributed = v.initial + v.recurring * periods;
        const interestFactor = rate === 0 || (!v.initial && !v.recurring)
          ? 0 : Math.expm1(periods * Math.log1p(rate));
        const interest = (v.initial ? v.initial * interestFactor : 0) +
          (v.recurring && rate !== 0 ? v.recurring * (interestFactor / rate - periods) : 0);
        return { contributed, interest, total: contributed + interest };
      }
      case 'monthly-budget': {
        const expenses = v.essential + v.discretionary;
        const allocated = expenses + v.saving;
        return {
          expenses, allocated, balance: v.income - allocated,
          savingsRate: v.income === 0 ? 'Unavailable at zero income' : (v.saving / v.income) * 100
        };
      }
    }
  }

  globalThis.HKExpansionCalculations = Object.freeze({ calculate });
  if (typeof document === 'undefined') return;

  const form = document.querySelector('[data-calculator-form]');
  if (!form) return;
  const fields = Array.from(form.querySelectorAll('[data-field]'));
  const results = document.querySelector('[data-calculator-results]');
  const summary = document.getElementById('expansion-message');
  const tool = form.dataset.calculatorForm;
  const money = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 2 });
  const percentages = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 2 });

  function error(field, message) {
    if (message) field.setAttribute('aria-invalid', 'true');
    else field.removeAttribute('aria-invalid');
    document.getElementById(field.id + '-error').textContent = message;
  }

  function clearResult() {
    results.hidden = true;
    summary.textContent = '';
    for (const node of results.querySelectorAll('[data-result]')) node.textContent = '';
  }

  function record(eligible) {
    form.dispatchEvent(new CustomEvent('hk-calculator-result', { bubbles: true, detail: { eligible } }));
  }

  function format(value, unit) {
    if (typeof value !== 'number') return value;
    const normalized = Object.is(value, -0) ? 0 : value;
    if (unit === 'percent') return percentages.format(normalized) + '%';
    const rounded = tool === 'emi' ? Math.round(normalized) : normalized;
    return 'PKR ' + money.format(rounded);
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    clearResult();
    const values = {};
    let invalid;
    for (const field of fields) {
      let message = '';
      if (field.tagName === 'SELECT') {
        values[field.dataset.field] = field.dataset.field === 'frequency' ? Number(field.value) : field.value;
      } else if (field.validity.badInput || field.value !== '' && !Number.isFinite(field.valueAsNumber)) {
        message = 'Enter a finite number.';
      } else if (field.required && field.value === '') {
        message = 'Enter a value.';
      } else if (field.validity.rangeUnderflow) {
        message = field.min === '1' ? 'Enter at least 1.' : 'Enter zero or a positive number.';
      } else if (field.validity.stepMismatch) {
        message = 'Enter a whole number.';
      } else {
        values[field.dataset.field] = field.value === '' ? 0 : field.valueAsNumber;
      }
      error(field, message);
      if (message && !invalid) invalid = field;
    }
    if (invalid) {
      summary.textContent = 'Check the highlighted input fields.';
      invalid.focus();
      record(false);
      return;
    }
    const output = calculate(tool, values);
    if (Object.values(output).some(value => typeof value === 'number' && !Number.isFinite(value))) {
      summary.textContent = 'These values produce a result outside the supported numeric range. Check your inputs.';
      record(false);
      return;
    }
    for (const node of results.querySelectorAll('[data-result]')) {
      node.textContent = format(output[node.dataset.result], node.dataset.unit);
    }
    results.hidden = false;
    summary.textContent = 'Results updated.';
    record(true);
  });
  form.addEventListener('input', event => {
    if (fields.includes(event.target)) {
      error(event.target, '');
      clearResult();
    }
  });
  form.addEventListener('reset', clearResult);
  form.addEventListener('reset', () => fields.forEach(field => error(field, '')));
  form.hidden = false;
})();
