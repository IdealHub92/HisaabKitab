import { createLocalAnalytics } from './analytics-local.js';

const key = 'hk-analytics-preferences';
const version = 1;
const opener = document.getElementById('hk-analytics-preferences');
const main = document.getElementById('hk-main');
const banner = document.getElementById('hk-consent-banner');
const dialog = document.createElement('dialog');
const withdrawalKey = key + '-withdrawal-uncertain';
const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel(key) : null;
let storageBlocked = false;
let epoch = null;

function parseChoice(raw) {
  try {
    const value = JSON.parse(raw);
    if (value?.version === version && ['granted', 'denied'].includes(value.choice)) {
      return value.choice;
    }
  } catch {
    // Invalid preferences never grant consent.
  }
  return 'unknown';
}

function readChoice() {
  if (storageBlocked) return 'unknown';
  try {
    if (sessionStorage.getItem(withdrawalKey)) return 'unknown';
  } catch {
    // A failed write is still covered by the in-memory state for this document.
  }
  try {
    return parseChoice(localStorage.getItem(key));
  } catch {
    return 'unknown';
  }
}

export const analytics = createLocalAnalytics(readChoice);

dialog.className = 'hk-consent-dialog hk-foundation';
dialog.setAttribute('aria-labelledby', 'hk-consent-title');
dialog.innerHTML = `
  <h2 id="hk-consent-title" tabindex="-1" autofocus>Analytics preferences</h2>
  <p>Choose whether to allow optional calculator usage measurements. Collection is currently disabled, and your choice does not affect the calculators.</p>
  <p class="hk-consent-status" role="status"></p>
  <div class="hk-consent-actions">
    <button class="hk-button hk-button--secondary" type="button" data-choice="granted">Accept analytics</button>
    <button class="hk-button hk-button--secondary" type="button" data-choice="denied">Reject analytics</button>
    <button class="hk-button hk-button--secondary" type="button" data-close>Close</button>
  </div>
  <p><a href="/privacy.html">Privacy Policy</a></p>`;
document.body.append(dialog);

const dialogStatus = dialog.querySelector('[role="status"]');
const bannerStatus = banner.querySelector('[role="status"]');
let message = '';

function sync() {
  const choice = readChoice();
  const granted = choice === 'granted';
  const currentEpoch = analytics.sync();
  banner.hidden = choice !== 'unknown';
  dialog.querySelector('[data-choice="denied"]').textContent = granted ? 'Withdraw analytics consent' : 'Reject analytics';
  bannerStatus.textContent = message;
  dialogStatus.textContent = message || (granted ? 'Your preference is to allow analytics.' :
    choice === 'denied' ? 'Your preference is to reject analytics.' : 'You have not made a choice.');
  if (epoch !== currentEpoch) {
    epoch = currentEpoch;
    window.dispatchEvent(new Event('hk-analytics-consent-changed'));
  }
}

function suspendAfterFailedWithdrawal() {
  storageBlocked = true;
  analytics.invalidate();
  try {
    sessionStorage.setItem(withdrawalKey, '1');
  } catch {
    // This document remains suspended even without session storage.
  }
}

function select(choice) {
  const focusWasInBanner = banner.contains(document.activeElement);
  try {
    localStorage.setItem(key, JSON.stringify({ version, choice }));
    try {
      sessionStorage.removeItem(withdrawalKey);
    } catch {
      // A surviving suspension marker still takes precedence over a grant.
    }
    storageBlocked = false;
    message = '';
  } catch {
    storageBlocked = true;
    message = 'Your preference could not be saved. Analytics is disabled on this page.';
    if (choice === 'denied') {
      suspendAfterFailedWithdrawal();
      channel?.postMessage('withdrawal-uncertain');
      try {
        localStorage.removeItem(key);
      } catch {
        // Keep the current document disabled even if the previous choice cannot be removed.
      }
    }
  }
  sync();
  if (dialog.open && !message) dialog.close();
  if (focusWasInBanner && banner.hidden) main.focus({ preventScroll: true });
}

for (const region of [banner, dialog]) {
  for (const button of region.querySelectorAll('[data-choice]')) {
    button.addEventListener('click', () => select(button.dataset.choice));
  }
}

opener.hidden = false;
opener.addEventListener('click', () => {
  sync();
  dialog.showModal();
});
dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
dialog.addEventListener('close', () => opener.focus());
window.addEventListener('storage', (event) => {
  if (event.key === key || event.key === null) {
    if (parseChoice(event.newValue) !== 'granted') analytics.invalidate();
    sync();
  }
});
channel?.addEventListener('message', event => {
  if (event.data !== 'withdrawal-uncertain') return;
  suspendAfterFailedWithdrawal();
  message = 'Analytics is disabled because a withdrawal could not be saved in another tab.';
  sync();
});
window.addEventListener('pageshow', sync);
window.addEventListener('focus', sync);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) sync();
});
sync();
