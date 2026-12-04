const express = require('express');
const mongoose = require('mongoose');
const Cart = require('../models/Cart');
const Product = require('../models/Product');
const { totals, FREE_SHIPPING_MIN } = require('../utils/pricing');
const { requireAuth, asyncHandler } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

const MAX_QTY = 10;

// Builds the response shape the frontend expects: { items, itemCount, subtotal }
async function buildCart(userId) {
  const cart = await Cart.findOne({ user: userId }).populate('items.product');
  const items = (cart ? cart.items : []).filter((i) => i.product && i.product.active);
  const itemCount = items.reduce((n, i) => n + i.quantity, 0);
  const { subtotal, shipping, total } = totals(items.map((i) => ({ price: i.product.price, quantity: i.quantity })));
  return {
    items: items.map((i) => ({ product: i.product, quantity: i.quantity })),
    itemCount,
    subtotal,
    shipping,
    total,
    freeShippingMin: FREE_SHIPPING_MIN,
  };
}

const validId = (id) => mongoose.isValidObjectId(id);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    res.json({ cart: await buildCart(req.userId) });
  })
);

// add item (or increase quantity)
router.post(
  '/items',
  asyncHandler(async (req, res) => {
    const { productId } = req.body;
    const quantity = Number.parseInt(req.body.quantity ?? 1, 10);

    if (!validId(productId)) return res.status(400).json({ message: 'Invalid product' });
    if (!Number.isInteger(quantity) || quantity < 1)
      return res.status(400).json({ message: 'Quantity must be at least 1' });
    if (!(await Product.exists({ _id: productId, active: true })))
      return res.status(404).json({ message: 'Product not found' });

    const cart = (await Cart.findOne({ user: req.userId })) || new Cart({ user: req.userId, items: [] });
    const existing = cart.items.find((i) => String(i.product) === String(productId));
    if (existing) existing.quantity = Math.min(existing.quantity + quantity, MAX_QTY);
    else cart.items.push({ product: productId, quantity: Math.min(quantity, MAX_QTY) });
    await cart.save();

    res.status(201).json({ message: 'Added to cart', cart: await buildCart(req.userId) });
  })
);

// set exact quantity (0 removes the item)
router.patch(
  '/items/:productId',
  asyncHandler(async (req, res) => {
    const quantity = Number.parseInt(req.body.quantity, 10);
    if (!validId(req.params.productId)) return res.status(400).json({ message: 'Invalid product' });
    if (!Number.isInteger(quantity) || quantity < 0)
      return res.status(400).json({ message: 'Invalid quantity' });

    const cart = await Cart.findOne({ user: req.userId });
    const item = cart && cart.items.find((i) => String(i.product) === req.params.productId);
    if (!item) return res.status(404).json({ message: 'Item not in cart' });

    if (quantity === 0) cart.items = cart.items.filter((i) => i !== item);
    else item.quantity = Math.min(quantity, MAX_QTY);
    await cart.save();

    res.json({ cart: await buildCart(req.userId) });
  })
);

router.delete(
  '/items/:productId',
  asyncHandler(async (req, res) => {
    if (!validId(req.params.productId)) return res.status(400).json({ message: 'Invalid product' });
    await Cart.updateOne({ user: req.userId }, { $pull: { items: { product: req.params.productId } } });
    res.json({ cart: await buildCart(req.userId) });
  })
);

router.delete(
  '/',
  asyncHandler(async (req, res) => {
    await Cart.updateOne({ user: req.userId }, { $set: { items: [] } });
    res.json({ cart: await buildCart(req.userId) });
  })
);

module.exports = router;
