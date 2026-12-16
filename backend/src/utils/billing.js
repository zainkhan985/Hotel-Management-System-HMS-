/**
 * Computes consistent billing totals using integer-cent arithmetic so floating-point
 * noise (e.g. 5000.0000001) never causes an off-by-one overcharge, and rounds the final
 * net total UP to the nearest integer currency unit once after tax and discounts.
 */
export function calculateInvoiceAmounts({ subtotal = 0, taxRate = 0.1, discountAmount = 0 }) {
  const subtotalCents = Math.max(0, Math.round(Number(subtotal || 0) * 100));
  const taxCents = Math.max(0, Math.round(subtotalCents * Number(taxRate || 0)));
  const discountCents = Math.max(0, Math.round(Number(discountAmount || 0) * 100));

  const netCents = Math.max(0, subtotalCents + taxCents - discountCents);
  const totalAmount = netCents === 0 ? 0 : Math.floor((netCents + 99) / 100);

  return {
    subtotal: subtotalCents / 100,
    taxAmount: taxCents / 100,
    discountAmount: discountCents / 100,
    totalAmount,
  };
}

/**
 * Rounds a raw pre-tax/post-tax total up to the nearest integer currency unit
 * using integer-cent arithmetic to avoid floating-point drift.
 */
export function ceilCurrency(amount) {
  const cents = Math.max(0, Math.round(Number(amount || 0) * 100));
  return cents === 0 ? 0 : Math.floor((cents + 99) / 100);
}
