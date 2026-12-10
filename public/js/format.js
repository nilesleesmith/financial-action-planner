// Display helpers. Formatting never changes stored values.

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

export function formatMoney(cents) {
  if (cents === null || cents === undefined) return 'Not known yet';
  return dollars.format(cents / 100);
}

// Parses a dollar amount typed by the user into integer cents. Returns null when blank.
export function parseMoney(text) {
  const cleaned = String(text).replace(/[$,\s]/g, '');
  if (cleaned === '') return null;
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(cleaned)) throw new RangeError('Enter an amount in dollars, such as 1250 or 1250.50.');
  const [whole, fraction = ''] = cleaned.split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}

// Parses an APR such as 24.99 into basis points. Returns null when blank.
export function parseRate(text) {
  const cleaned = String(text).replace(/[%\s]/g, '');
  if (cleaned === '') return null;
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(cleaned) || Number(cleaned) > 999) {
    throw new RangeError('Enter the interest rate as a percentage, such as 24.99.');
  }
  const [whole, fraction = ''] = cleaned.split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}

export function centsToInput(cents) {
  return cents === null || cents === undefined ? '' : (cents / 100).toFixed(2);
}

export function rateToInput(basisPoints) {
  return basisPoints === null || basisPoints === undefined ? '' : (basisPoints / 100).toFixed(2);
}

export function formatRate(basisPoints) {
  return basisPoints === null || basisPoints === undefined ? 'Not known yet' : `${(basisPoints / 100).toFixed(2)}%`;
}

export function formatDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}
