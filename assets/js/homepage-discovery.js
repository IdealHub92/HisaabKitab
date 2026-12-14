
(() => {
  const calculators = [
  {
    "id": "carloan",
    "label": "Car loan",
    "fallback": "/car-loan-calculator.html",
    "terms": "car loan car finance vehicle auto bank markup installments"
  },
  {
    "id": "homeloan",
    "label": "Home loan",
    "fallback": "/home-loan-calculator.html",
    "terms": "home loan home finance housing property mortgage markup installments"
  },
  {
    "id": "percentage",
    "label": "Percentage",
    "fallback": "/percentage-calculator.html",
    "terms": "percentage percent ratio increase decrease of"
  },
  {
    "id": "margin",
    "label": "Profit margin",
    "fallback": "/profit-margin-calculator.html",
    "terms": "profit margin markup business revenue selling price"
  },
  {
    "id": "emi",
    "label": "EMI",
    "fallback": "#emi-tab",
    "terms": "emi installments instalment qist monthly payment principal interest"
  },
  {
    "id": "discount",
    "label": "Discount",
    "fallback": "/discount-calculator.html",
    "terms": "discount saving sale price off"
  },
  {
    "id": "breakeven",
    "label": "Break-even",
    "fallback": "/break-even-calculator.html",
    "terms": "break even breakeven cost units business contribution"
  },
  {
    "id": "currency",
    "label": "Currency conversion",
    "fallback": "#calculator-workspace",
    "terms": "currency conversion exchange rate forex fx usd dollar rupee pkr sar aed"
  },
  { id: "savings-goal-calculator", label: "Savings goal calculator", fallback: "/savings-goal-calculator/", terms: "savings goal target contribution monthly" },
  { id: "compound-growth-calculator", label: "Compound growth calculator", fallback: "/compound-growth-calculator/", terms: "compound growth recurring contribution compounding" },
  { id: "monthly-budget-calculator", label: "Monthly budget calculator", fallback: "/monthly-budget-calculator/", terms: "monthly budget income spending savings balance" },
  { id: "marla-converter", label: "Marla and land area converter", fallback: "/marla-converter/", terms: "kanal plot property square feet yards metres" },
  { id: "fuel-cost-calculator", label: "Fuel cost calculator", fallback: "/fuel-cost-calculator/", terms: "fuel petrol diesel trip travel mileage commute litres" },
  {"id": "cash-vs-installment-calculator", "label": "Cash vs installment calculator", "fallback": "/cash-vs-installment-calculator/", "terms": "cash installment instalment qist cash price down payment fees"},
  {"id": "roi-calculator", "label": "Business ROI calculator", "fallback": "/roi-calculator/", "terms": "roi investment return business proceeds gain loss"},
  {"id": "gold-value-calculator", "label": "Manual gold value calculator", "fallback": "/gold-value-calculator/", "terms": "gold value tola gram troy ounce karat fineness jewellery"}
];
  const form = document.getElementById('home-calculator-search');
  const input = document.getElementById('home-search');
  const status = document.getElementById('home-search-status');
  const results = document.getElementById('home-search-results');
  const clear = document.getElementById('home-search-clear');
  const workspace = document.getElementById('calculator-workspace');
  const discovery = form.closest('.hk-home-discovery');
  const tabs = new Map([...workspace.querySelectorAll('.pill-tab')].map(tab => [tab.dataset.tab, tab]));

  function render() {
    const query = input.value.toLowerCase().trim().replace(/[-\s]+/g, ' ');
    results.replaceChildren();
    clear.hidden = !input.value;
    if (!query) {
      results.hidden = true;
      status.textContent = '';
      return;
    }

    const words = query.split(' ');
    const matches = calculators.filter(item => {
      const terms = (item.label + ' ' + item.terms).toLowerCase().replace(/[-\s]+/g, ' ');
      return words.every(word => terms.includes(word));
    });

    for (const item of matches) {
      const entry = document.createElement('li');
      const link = document.createElement('a');
      link.href = item.fallback;
      link.dataset.calculator = item.id;
      link.textContent = item.label;
      entry.append(link);
      results.append(entry);
    }

    results.hidden = matches.length === 0;
    status.textContent = matches.length
      ? `${matches.length} calculator${matches.length === 1 ? '' : 's'} found.`
      : 'No calculators found. Try another term or browse by category.';
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    render();
  });
  input.addEventListener('input', render);
  clear.addEventListener('click', () => {
    input.value = '';
    render();
    input.focus();
  });

  discovery.addEventListener('click', event => {
    const link = event.target.closest('a[data-calculator]');
    if (!link || event.defaultPrevented || event.button !== 0 ||
        event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const tab = tabs.get(link.dataset.calculator);
    if (!tab) return;
    event.preventDefault();
    tab.click();
    tab.focus({ preventScroll: true });
    workspace.scrollIntoView({ block: 'start' });
  });

  window.addEventListener('pageshow', render);
  form.hidden = false;
  render();
})();
