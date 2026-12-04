// Shipping rule shown in the site banner: "Free Shipping On All Orders ₹250+"
const FREE_SHIPPING_MIN = 250;
const SHIPPING_FEE = 40;

const round2 = (n) => Math.round(n * 100) / 100;

// lines: [{ price, quantity }]
function totals(lines) {
  const subtotal = round2(lines.reduce((sum, l) => sum + l.price * l.quantity, 0));
  const shipping = subtotal === 0 || subtotal >= FREE_SHIPPING_MIN ? 0 : SHIPPING_FEE;
  return { subtotal, shipping, total: round2(subtotal + shipping) };
}

module.exports = { FREE_SHIPPING_MIN, SHIPPING_FEE, totals };
