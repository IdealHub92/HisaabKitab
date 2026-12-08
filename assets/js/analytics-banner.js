(() => {
  const banner = document.createElement('section');
  banner.id = 'hk-consent-banner';
  banner.className = 'hk-consent-banner hk-foundation';
  banner.setAttribute('aria-label', 'Analytics choices');
  banner.innerHTML = `
    <div class="hk-container hk-consent-layout">
      <p>Optional analytics would help us understand which calculators people use. Collection is currently disabled. <a href="/privacy.html">Privacy Policy</a></p>
      <div class="hk-consent-actions">
        <button class="hk-button hk-button--secondary" type="button" data-choice="granted">Accept analytics</button>
        <button class="hk-button hk-button--secondary" type="button" data-choice="denied">Reject analytics</button>
      </div>
      <p class="hk-consent-status" role="status"></p>
    </div>`;
  try {
    const choice = JSON.parse(localStorage.getItem('hk-analytics-preferences'));
    banner.hidden = !sessionStorage.getItem('hk-analytics-preferences-withdrawal-uncertain') &&
      choice?.version === 1 && ['granted', 'denied'].includes(choice.choice);
  } catch {
    // An unreadable preference leaves the choice visible.
  }
  document.currentScript.before(banner);
})();
