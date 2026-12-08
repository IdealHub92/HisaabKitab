(() => {
  const el = id => document.getElementById(id);

  function note(anchor, id, className) {
    let node = el(id);
    if (!node) {
      node = document.createElement('p');
      node.id = id;
      node.className = className;
      node.setAttribute('role', 'status');
      node.hidden = true;
      anchor.after(node);
    }
    return node;
  }

  function message(node, text) {
    if (node.textContent !== text) node.textContent = text;
    node.hidden = text === '';
  }

  function fieldError(id, text) {
    const field = el(id);
    let status = el(id + '-error');
    if (!status && text) {
      status = note(field.closest('.field-row') || field.closest('.field-box') || field, id + '-error', 'hk-financial-error');
      const describedBy = new Set((field.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean));
      describedBy.add(status.id);
      field.setAttribute('aria-describedby', [...describedBy].join(' '));
    }
    if (status) message(status, text);
    if (text) field.setAttribute('aria-invalid', 'true');
    else field.removeAttribute('aria-invalid');
  }

  function read(fields) {
    const values = [];
    for (const [id, label, rules = {}] of fields) {
      const field = el(id);
      const raw = field.value;
      const value = Number(raw);
      let error = '';
      if (field.validity.badInput || !Number.isFinite(value)) error = 'Enter a valid ' + label + '.';
      else if (raw === '' && !rules.optional) error = 'Enter a ' + label + '.';
      else if (value < (rules.min ?? 0)) error = label[0].toUpperCase() + label.slice(1) + ' must be at least ' + (rules.min ?? 0) + '.';
      else if (value > (rules.max ?? Infinity)) error = label[0].toUpperCase() + label.slice(1) + ' must be at most ' + rules.max + '.';
      else if (rules.integer && !Number.isInteger(value)) error = 'Enter a whole number for ' + label + '.';
      fieldError(id, error);
      values.push(error ? null : value);
    }
    if (values.includes(null)) {
      const overflow = el(fields[0][0] + '-overflow');
      if (overflow) message(overflow, '');
      return null;
    }
    return values;
  }

  function invalidate(result, outputIds, tool, mode) {
    if (result) el(result).classList.remove('show');
    for (const id of outputIds) el(id).textContent = '—';
    window.hkCalculatorMeasurement?.render(tool, false, mode);
  }

  function finite(values, anchor, result, outputIds, tool, mode) {
    const valid = values.every(Number.isFinite);
    const id = anchor + '-overflow';
    const status = el(id) || (!valid && note(el(anchor).closest('form') || el(anchor), id, 'hk-financial-error'));
    if (status) message(status, valid ? '' : 'These entries produce a result outside the supported numeric range.');
    if (!valid) invalidate(result, outputIds, tool, mode);
    return valid;
  }

  globalThis.HKInputs = Object.freeze({ read, fieldError, invalidate, finite });
})();
