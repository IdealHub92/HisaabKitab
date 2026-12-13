const squareMetresPerSquareFoot = 0.09290304;
const verifiedFactors = new Map([['lahore', 225], ['ict', 272.25]]);

const nonnegative = value => Number.isFinite(value) && value >= 0;
const positive = value => nonnegative(value) && value > 0;

export function convertArea(area, unit, convention, customFactor) {
  const factor = convention === 'custom' ? customFactor : verifiedFactors.get(convention);
  if (!nonnegative(area) || !positive(factor)) return null;

  const factors = new Map([
    ['sqft', 1], ['sqyd', 9], ['sqm', 1 / squareMetresPerSquareFoot], ['marla', factor]
  ]);
  if (convention !== 'custom') factors.set('kanal', factor * 20);
  if (!factors.has(unit)) return null;
  const from = factors.get(unit);
  const results = Object.fromEntries([...factors].map(([target, to]) => [
    target, target === unit || area === 0 ? area : area * (from / to)
  ]));
  return Object.values(results).every(value => nonnegative(value) && (area === 0 || value > 0))
    ? results : null;
}

export function estimateFuel(distance, multiplier, efficiency, price) {
  if (!nonnegative(distance) || ![1, 2].includes(multiplier) ||
      !positive(efficiency) || !nonnegative(price)) return null;
  const totalDistance = distance * multiplier;
  const litres = totalDistance / efficiency;
  const perKm = price / efficiency;
  const cost = litres * price;
  if (![totalDistance, litres, perKm, cost].every(Number.isFinite) ||
      (distance > 0 && litres === 0) || (price > 0 && perKm === 0) ||
      (distance > 0 && price > 0 && cost === 0)) return null;
  return { distance: totalDistance, litres, cost, perKm };
}

export function comparePurchase(cash, deposit, payment, count, final, fees) {
  if (![cash, deposit, payment, final, fees].every(nonnegative) ||
      !Number.isSafeInteger(count) || count < 0 || (count === 0 && payment !== 0)) return null;
  const total = deposit + payment * count + final + fees;
  const delta = total - cash;
  // Avoid reporting a false premium for equal decimal quotes represented as floats.
  const difference = Math.abs(delta) <= Number.EPSILON * Math.max(total, cash) * 2 ? 0 : delta;
  const percent = cash > 0 ? difference / cash * 100 : 'Undefined for a zero cash price';
  if (!Number.isFinite(total) || (cash > 0 && !Number.isFinite(percent))) return null;
  const lower = difference === 0 ? 'Same nominal cost' : difference < 0 ? 'Installment quote' : 'Cash quote';
  return { total, difference, percent, lower };
}

export function simpleROI(proceeds, investment) {
  if (!nonnegative(proceeds) || !positive(investment)) return null;
  const gain = proceeds - investment;
  const roi = gain / investment * 100;
  return Number.isFinite(roi) ? { gain, roi } : null;
}

const goldUnits = new Map([['g', 1], ['10g', 10], ['tola', 11.6638], ['kp', 12.5], ['oz', 31.1034768]]);
const purityScales = new Map([['karat', 24], ['fineness', 1000]]);

export function estimateGold(weight, weightUnit, itemPurity, itemScale, quote, quoteUnit, quotePurity, quoteScale) {
  const item = itemPurity / purityScales.get(itemScale);
  const reference = quotePurity / purityScales.get(quoteScale);
  if (!nonnegative(weight) || !nonnegative(quote) || !positive(item) || item > 1 ||
      !positive(reference) || reference > 1 || weightUnit === '10g') return null;
  const grams = weight * goldUnits.get(weightUnit);
  const fineGrams = grams * item;
  const referenceFineGrams = goldUnits.get(quoteUnit) * reference;
  const pureRate = quote / referenceFineGrams;
  const value = fineGrams * pureRate;
  if (![grams, fineGrams, pureRate, value].every(nonnegative) ||
      (weight > 0 && fineGrams === 0) || (quote > 0 && pureRate === 0) ||
      (weight > 0 && quote > 0 && value === 0)) return null;
  return { grams, fineGrams, pureRate, value };
}

const formatter = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 8 });
const moneyFormatter = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 2 });
const format = value => value > 0 && (value < 0.000001 || value >= 1e12)
  ? value.toExponential(6) : formatter.format(value);

function setup(form) {
  const result = document.querySelector('[data-calculator-results]');
  const status = form.querySelector('[role=status]');
  const fields = form.elements;
  const tool = form.dataset.extraCalculator;
  const land = tool === 'marla-converter';
  const number = name => fields.namedItem(name).valueAsNumber;
  const option = name => fields.namedItem(name).value;

  function clear() {
    result.hidden = true;
    status.classList.remove('hk-visually-hidden');
    status.textContent = '';
  }

  function updateConvention(convention = option('convention')) {
    const custom = convention === 'custom';
    document.getElementById('custom-wrap').hidden = !custom;
    fields.namedItem('custom-factor').disabled = !custom;
    fields.namedItem('custom-factor').required = custom;
    const unit = fields.namedItem('unit');
    const kanal = unit.querySelector('[value=kanal]');
    kanal.disabled = !verifiedFactors.has(convention);
    if (kanal.disabled && unit.value === 'kanal') unit.value = 'marla';
  }

  form.addEventListener('input', () => {
    clear();
    if (land) updateConvention();
  });
  form.addEventListener('reset', () => {
    clear();
    if (land) updateConvention('');
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    clear();
    const optional = name => option(name) === '' ? 0 : number(name);
    let values;
    let invalidField;
    let error = 'Check the inputs. These values cannot be calculated within the supported range.';
    switch (tool) {
      case 'marla-converter':
        values = convertArea(number('area'), option('unit'), option('convention'), number('custom-factor'));
        if (option('convention') === 'custom' && number('custom-factor') === 0) {
          invalidField = 'custom-factor';
          error = 'Enter a square-foot factor greater than zero.';
        }
        break;
      case 'fuel-cost-calculator':
        values = estimateFuel(number('distance'), Number(option('trip')), number('efficiency'), number('price'));
        if (number('efficiency') === 0) {
          invalidField = 'efficiency';
          error = 'Enter fuel efficiency greater than zero.';
        }
        break;
      case 'cash-vs-installment-calculator':
        values = comparePurchase(number('cash'), number('deposit'), number('payment'), number('count'), optional('final'), optional('fees'));
        if (number('count') === 0 && number('payment') > 0) {
          invalidField = 'count';
          error = 'Enter a regular installment count, or enter zero as the regular installment amount.';
        }
        break;
      case 'roi-calculator':
        values = simpleROI(number('proceeds'), number('investment'));
        if (number('investment') === 0) {
          invalidField = 'investment';
          error = 'Enter an investment cost greater than zero.';
        }
        break;
      case 'gold-value-calculator':
        values = estimateGold(number('weight'), option('weight-unit'), number('item-purity'), option('item-scale'),
          number('quote'), option('quote-unit'), number('quote-purity'), option('quote-scale'));
        for (const prefix of ['item', 'quote']) {
          const field = prefix + '-purity';
          const max = purityScales.get(option(prefix + '-scale'));
          if (number(field) <= 0 || number(field) > max) {
            invalidField = field;
            error = 'Enter a purity greater than zero and no greater than ' + max + '.';
            break;
          }
        }
        break;
    }
    if (!values) {
      status.textContent = error;
      if (invalidField) fields.namedItem(invalidField).focus();
      return;
    }

    const summary = [];
    for (const output of result.querySelectorAll('[data-result]')) {
      const value = values[output.dataset.result];
      output.closest('[data-result-row]').hidden = value === undefined;
      output.textContent = typeof value === 'number'
        ? (output.hasAttribute('data-money') ? moneyFormatter.format(value) : format(value))
        : (value ?? '');
      if (value !== undefined) summary.push(output.previousElementSibling.textContent + ' ' + output.textContent);
    }
    result.hidden = false;
    status.classList.add('hk-visually-hidden');
    status.textContent = summary.join('. ') + '.';
  });
  if (land) updateConvention();
  form.inert = false;
}

if (typeof document !== 'undefined') {
  const form = document.querySelector('[data-extra-calculator]');
  if (form) setup(form);
}
