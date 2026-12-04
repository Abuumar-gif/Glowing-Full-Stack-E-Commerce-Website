const FC = 'Facial cleanser';
const SERUM = 'Bio-shroom Rejuvenating Serum';
const EYE = 'Coffee Bean Caffeine Eye Cream';

// Detail text shown when a customer opens a product. Edit freely (or change it in MongoDB).
const DETAILS = {
  [FC]: {
    description: 'A gentle daily face wash that lifts dirt, oil and make-up without stripping your skin. Leaves skin soft, clean and balanced.',
    benefits: ['Deep cleans pores', 'Does not dry out the skin', 'Soap-free, sulphate-free formula', 'Suitable for all skin types'],
    ingredients: 'Aloe vera, glycerin, green tea extract, vitamin E, chamomile extract',
    howToUse: 'Wet your face, massage a coin-sized amount for 30 seconds, then rinse with water. Use morning and night.',
    size: '100 ml',
  },
  [SERUM]: {
    description: 'A lightweight rejuvenating serum with mushroom extract that helps skin look fresh, plump and glowing.',
    benefits: ['Boosts natural glow', 'Hydrates and plumps', 'Softens the look of fine lines', 'Absorbs quickly, not sticky'],
    ingredients: 'Mushroom extract, hyaluronic acid, niacinamide, vitamin B5, squalane',
    howToUse: 'After cleansing, apply 3-4 drops on face and neck and pat gently. Follow with moisturiser. Use daily.',
    size: '30 ml',
  },
  [EYE]: {
    description: 'A cooling eye cream with caffeine that helps reduce the look of puffiness and tired, dull under-eyes.',
    benefits: ['Reduces puffiness', 'Brightens the under-eye area', 'Light, non-greasy texture', 'Dermatologist tested'],
    ingredients: 'Coffee bean extract, caffeine, peptides, shea butter, cucumber extract',
    howToUse: 'Dab a small amount around the eyes with your ring finger. Use morning and night.',
    size: '15 g',
  },
  'Mountain Pine Bath Oil': {
    description: 'A relaxing bath oil with the fresh scent of mountain pine that leaves skin soft and moisturised.',
    benefits: ['Relaxing pine fragrance', 'Softens dry skin', 'Non-toxic, clean ingredients'],
    ingredients: 'Pine essential oil, sweet almond oil, jojoba oil, vitamin E',
    howToUse: 'Add 1-2 capfuls to warm bath water and soak for 15 minutes.',
    size: '200 ml',
  },
};

// same products that were hard-coded in index.html
const products = [
  // Our Bestsellers
  { name: FC, price: 350, oldPrice: 600, image: 'glowing/product-01.jpg', section: 'bestseller' },
  { name: SERUM, price: 400, image: 'glowing/product-02.jpg', section: 'bestseller' },
  { name: EYE, price: 600, image: 'glowing/product-03.jpg', section: 'bestseller' },
  { name: FC, price: 550, image: 'glowing/face mask.png', section: 'bestseller' },
  { name: EYE, price: 650, oldPrice: 975, image: 'glowing/product-05.jpg', section: 'bestseller' },
  { name: FC, price: 480, image: 'glowing/product-06.jpg', section: 'bestseller' },
  // Under ₹999
  { name: FC, price: 799, oldPrice: 999, image: 'glowing/product-07.jpg', section: 'under999' },
  { name: SERUM, price: 699, image: 'glowing/product-08.jpg', section: 'under999' },
  { name: EYE, price: 599, image: 'glowing/product-09.jpg', section: 'under999' },
  { name: FC, price: 650, image: 'glowing/product-10.jpg', section: 'under999' },
  { name: EYE, price: 639, oldPrice: 799, image: 'glowing/product-11.jpg', section: 'under999' },
  { name: FC, price: 899, image: 'glowing/product-01.jpg', section: 'under999' },
  // Special Offer banner
  { name: 'Mountain Pine Bath Oil', price: 250, oldPrice: 313, image: 'glowing/offer-banner-1.jpg', section: 'offer' },
].map((p, i) => ({ ...p, ...DETAILS[p.name], position: i, ratingAvg: 5, reviewCount: 5170 }));

module.exports = products;
