import { analytics } from './analytics-preferences.js';

const routes = {
  'emi-calculator': 'emi',
  'savings-goal-calculator': 'savings_goal',
  'compound-growth-calculator': 'compound_growth',
  'monthly-budget-calculator': 'monthly_budget'
};
const slug = location.pathname.split('/')[1];
const calculator = Object.hasOwn(routes, slug) ? routes[slug] : null;
const form = document.querySelector('form[data-calculator-form]');
let epoch = null;
let started = false;
let previous;
let committed;
let submission;

function revision() {
  return JSON.stringify(Array.from(form.elements)
    .filter(field => field.matches('input[type="number"], select'))
    .map(field => field.type === 'number' && field.value !== '' ? field.valueAsNumber : field.value));
}

function emit(name) {
  return analytics.record(epoch, name, { calculator_id: calculator, calculator_location: 'standalone' });
}

function sync() {
  const next = analytics.sync();
  if (epoch !== next) {
    epoch = next;
    started = false;
    previous = epoch === null ? undefined : revision();
    committed = undefined;
    submission = undefined;
    if (epoch !== null) emit('calculator_view');
  }
  return epoch !== null;
}

function start() {
  if (!started) started = emit('calculator_start');
}

if (calculator && form) {
  form.addEventListener('input', event => {
    if (!event.isTrusted || event.inputType === 'insertReplacementText' || !sync()) return;
    const current = revision();
    if (previous === current) return;
    previous = current;
    start();
  });
  document.addEventListener('submit', event => {
    if (event.target !== form) return;
    submission = undefined;
    if (!event.isTrusted || !sync()) return;
    const active = { event, revision: revision(), epoch };
    submission = active;
    setTimeout(() => {
      if (submission === active) submission = undefined;
    }, 0);
    start();
  }, true);
  form.addEventListener('hk-calculator-result', event => {
    if (event.target !== form || !sync() || !submission || submission.epoch !== epoch ||
        submission.event.eventPhase === Event.NONE) return;
    const current = revision();
    if (event.detail?.eligible !== true || current !== submission.revision || committed === current) return;
    if (emit('calculator_result')) committed = current;
    submission = undefined;
  });
  window.addEventListener('hk-analytics-consent-changed', sync);
  window.addEventListener('pageshow', sync);
  window.addEventListener('pagehide', () => { submission = undefined; });
  sync();
}
