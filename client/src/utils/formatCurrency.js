const locales = { USD: 'en-US', INR: 'en-IN', GBP: 'en-GB', EUR: 'de-DE' };

export function formatCurrency(amount, currency = 'USD') {
  const code = Object.hasOwn(locales, currency) ? currency : 'USD';
  return new Intl.NumberFormat(locales[code], { style: 'currency', currency: code, maximumFractionDigits: 0 }).format(Number(amount));
}
