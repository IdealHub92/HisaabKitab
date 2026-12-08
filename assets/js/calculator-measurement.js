import { analytics } from './analytics-preferences.js';

const path = location.pathname;
const homepage = path === '/' || path === '/index.html';
const standalone = {
  '/car-loan-calculator.html': 'carloan',
  '/home-loan-calculator.html': 'homeloan',
  '/percentage-calculator.html': 'percentage',
  '/discount-calculator.html': 'discount',
  '/break-even-calculator.html': 'breakeven',
  '/profit-margin-calculator.html': 'margin'
};
const tools = {
  emi: ['emi', ['e-principal', 'e-rate', 'e-months']],
  carloan: ['car_loan', ['c-price', 'c-down', 'c-rate', 'c-years']],
  homeloan: ['home_loan', ['h-price', 'h-down', 'h-rate', 'h-years']],
  percentage: ['percentage', {
    find: ['f-x', 'f-y'],
    change: homepage ? ['pc-from', 'pc-to'] : ['c-from', 'c-to'],
    apply: ['a-num', 'a-pct']
  }],
  discount: ['discount', ['d-price', 'd-pct']],
  breakeven: ['break_even', ['be-fixed', 'be-price', 'be-cost']],
  margin: ['profit_margin', ['p-cost', 'p-sell']],
  currency: ['currency', ['fx-amount', 'fx-from', 'fx-to']]
};
const buttonTools = new Set(['emi', 'carloan', 'homeloan']);
let epoch = null;
let activation;
let gesture;
let pendingRequest;
let switchingControl = false;

function inputs(state) {
  const ids = tools[state.tool][1];
  return (state.mode ? ids[state.mode] : ids).map(id => document.getElementById(id));
}

function revision(state) {
  return JSON.stringify(inputs(state).map(field =>
    field.type === 'number' && field.value !== '' ? field.valueAsNumber : field.value
  ));
}

function emit(state, name) {
  return analytics.record(epoch, name, {
    calculator_id: tools[state.tool][0],
    calculator_location: homepage ? 'homepage' : 'standalone'
  });
}

function sync() {
  const nextEpoch = analytics.sync();
  if (epoch !== nextEpoch) {
    epoch = nextEpoch;
    activation = undefined;
    gesture = undefined;
  }
  const tool = homepage ? document.querySelector('.pill-tab[aria-selected="true"]')?.dataset.tab : standalone[path];
  if (epoch === null || !Object.hasOwn(tools, tool)) return;
  const mode = tool !== 'percentage' ? '' : homepage
    ? document.querySelector('.mini-tab[aria-selected="true"]')?.dataset.mode
    : document.querySelector('.pill-tab[aria-selected="true"]')?.dataset.tab;
  if (tool === 'percentage' && !mode) return;
  if (activation?.tool !== tool) {
    activation = { tool, mode, started: false, renderCount: 0, committed: new Map() };
    activation.last = revision(activation);
    emit(activation, 'calculator_view');
  } else if (activation.mode !== mode) {
    Object.assign(activation, { mode, edited: undefined, rendered: undefined, pending: undefined });
    activation.last = revision(activation);
  }
  return activation;
}

function eligible(state) {
  const fields = inputs(state);
  if (fields.some(field => !field.validity.valid ||
      (field.type === 'number' && field.value !== '' && !Number.isFinite(field.valueAsNumber)))) return false;
  const [a, b, c, d] = fields.map(field => Number(field.value));
  const present = index => fields[index].value !== '';
  switch (state.tool) {
    case 'emi': return a > 0 && b >= 0 && Number.isInteger(c) && c > 0;
    case 'carloan':
    case 'homeloan': return a > 0 && b >= 0 && b <= a && c >= 0 && d > 0;
    case 'percentage': return present(0) && present(1) && (state.mode === 'apply' || (state.mode === 'find' ? b : a) !== 0);
    case 'discount': return present(0) && present(1) && a >= 0 && b >= 0 && b <= 100;
    case 'breakeven': return fields.every(field => field.value !== '' && Number(field.value) >= 0) && b > c;
    case 'margin': return a > 0 && b > 0;
    case 'currency': return present(0) && a >= 0;
    default: return false;
  }
}

function start(state) {
  if (!state.started) state.started = emit(state, 'calculator_start');
}

function edit(state, control) {
  const key = revision(state);
  if (key === state.last) return false;
  state.last = key;
  state.edited = control;
  state.pending = undefined;
  start(state);
  return true;
}

function commit(state, key) {
  if (sync() !== state || revision(state) !== key || !eligible(state) ||
      state.rendered?.key !== key || !state.rendered.eligible ||
      (state.rendered.validUntil !== undefined && Date.now() > state.rendered.validUntil) ||
      state.committed.get(state.mode) === key) return;
  start(state);
  if (emit(state, 'calculator_result')) state.committed.set(state.mode, key);
}

function commitEdit(state) {
  const key = revision(state);
  if (key !== state.last || !eligible(state)) return;
  if (state.tool === 'currency' && pendingRequest !== undefined) {
    state.pending = { request: pendingRequest, key };
    return;
  }
  commit(state, key);
}

document.addEventListener('input', event => {
  if (!event.isTrusted || event.inputType === 'insertReplacementText') return;
  const state = sync();
  if (state && inputs(state).includes(event.target)) edit(state, event.target);
}, true);

document.addEventListener('pointerdown', event => {
  switchingControl = Boolean(event.target.closest('.pill-tab,.mini-tab,a[data-calculator],#fx-swap'));
  if (switchingControl) setTimeout(() => { switchingControl = false; }, 0);
}, true);

function commitField(event) {
  if (!event.isTrusted || switchingControl) return;
  const state = sync();
  if (state && !buttonTools.has(state.tool) && state.edited === event.target && event.target.type === 'number') {
    commitEdit(state);
  }
}

document.addEventListener('focusout', commitField);
document.addEventListener('keydown', event => {
  if (event.key === 'Enter') commitField(event);
});
document.addEventListener('change', event => {
  if (!event.isTrusted) return;
  const state = sync();
  if (state?.tool === 'currency' && event.target instanceof HTMLSelectElement && state.edited === event.target) {
    commitEdit(state);
  }
});

document.addEventListener('click', event => {
  gesture = undefined;
  if (!event.isTrusted) return;
  const state = sync();
  const control = event.target.closest('button');
  if (!state || !control) return;
  const swap = state.tool === 'currency' && control.id === 'fx-swap';
  const form = homepage ? document.querySelector('#page-' + state.tool + ' form') : document.querySelector('main form');
  const button = buttonTools.has(state.tool) && control.matches('button[type="button"][onclick]') && control.form === form;
  if (swap || button) gesture = { state, control, swap, count: state.renderCount, before: swap ? revision(state) : undefined };
}, true);

document.addEventListener('click', event => {
  if (!event.isTrusted || !gesture) return;
  const { state, control, swap, count, before } = gesture;
  gesture = undefined;
  if (event.target.closest('button') !== control || sync() !== state) return;
  if (swap) {
    if (revision(state) !== before && edit(state, control)) commitEdit(state);
  } else {
    start(state);
    if (state.renderCount > count) commit(state, revision(state));
  }
});

window.hkCalculatorMeasurement = Object.freeze({
  render(tool, finite, mode = '') {
    const state = sync();
    if (!state || state.tool !== tool || state.mode !== mode) return;
    state.renderCount++;
    state.rendered = { key: revision(state), eligible: finite && eligible(state) };
  },
  fxLoading(request) {
    pendingRequest = request;
    const state = sync();
    if (state?.tool === 'currency') {
      state.pending = undefined;
      state.rendered = undefined;
    }
  },
  fxUnavailable(request) {
    if (request === pendingRequest) pendingRequest = undefined;
    const state = sync();
    if (state?.tool === 'currency') {
      state.pending = undefined;
      state.rendered = undefined;
    }
  },
  fxRendered(request, eligibleResult, validUntil) {
    const wasPending = pendingRequest === request;
    if (wasPending) pendingRequest = undefined;
    const state = sync();
    if (state?.tool !== 'currency') return;
    const key = revision(state);
    state.rendered = { key, eligible: eligibleResult && eligible(state), validUntil };
    if (wasPending && state.pending?.request === request) {
      const pending = state.pending;
      state.pending = undefined;
      if (pending.key === key) commit(state, key);
    }
  }
});

new MutationObserver(sync).observe(document.querySelector('main'), {
  attributes: true, subtree: true, attributeFilter: ['aria-selected']
});
window.addEventListener('hashchange', sync);
window.addEventListener('pageshow', sync);
window.addEventListener('hk-analytics-consent-changed', sync);
window.addEventListener('pagehide', () => {
  if (activation) {
    activation.edited = undefined;
    activation.pending = undefined;
  }
  gesture = undefined;
});
sync();
