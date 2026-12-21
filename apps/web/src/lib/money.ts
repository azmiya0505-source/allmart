/**
 * Shared INR money formatting helper for AllMart.
 * Prices are stored and passed as integer paise (never floating point).
 */
export function formatInrPaise(paise: number): string {
  const rupees = Math.round(paise) / 100;
  const hasFraction = paise % 100 !== 0;

  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: hasFraction ? 2 : 0,
  }).format(rupees);
}
