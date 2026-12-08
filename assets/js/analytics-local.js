const events = new Set(['calculator_view', 'calculator_start', 'calculator_result']);
const standalone = new Set(['car_loan', 'home_loan', 'percentage', 'discount', 'break_even', 'profit_margin']);
const homepage = new Set([...standalone, 'emi', 'currency']);
['emi', 'savings_goal', 'compound_growth', 'monthly_budget']
  .forEach(id => standalone.add(id));

export function createLocalAnalytics(readChoice) {
  let epoch = 0;
  let active = false;
  const measurements = [];

  function sync() {
    const granted = readChoice() === 'granted';
    if (granted !== active) {
      active = granted;
      epoch += 1;
      measurements.length = 0;
    }
    return active ? epoch : null;
  }

  return Object.freeze({
    sync,
    invalidate() {
      active = false;
      epoch += 1;
      measurements.length = 0;
    },
    record(token, name, parameters) {
      const current = sync();
      if (current === null || token !== current || !events.has(name)) return false;
      if (!parameters || typeof parameters !== 'object' || Reflect.ownKeys(parameters).length !== 2 ||
          !Object.hasOwn(parameters, 'calculator_id') ||
          !Object.hasOwn(parameters, 'calculator_location')) return false;
      const { calculator_id, calculator_location } = parameters;
      const ids = calculator_location === 'homepage' ? homepage :
        calculator_location === 'standalone' ? standalone : null;
      if (!ids?.has(calculator_id)) return false;
      measurements.push({ name, calculator_id, calculator_location });
      return true;
    },
    takeMeasurements() {
      sync();
      return measurements.splice(0);
    }
  });
}
