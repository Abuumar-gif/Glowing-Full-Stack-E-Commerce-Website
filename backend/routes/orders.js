const express = require('express');
const mongoose = require('mongoose');
const Cart = require('../models/Cart');
const Order = require('../models/Order');
const { totals } = require('../utils/pricing');
const { requireAuth, asyncHandler } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

const clean = (v, max = 120) => String(v ?? '').trim().slice(0, max);

function readAddress(body) {
  const a = body || {};
  const address = {
    fullName: clean(a.fullName, 80),
    phone: clean(a.phone, 10),
    line1: clean(a.line1, 200),
    city: clean(a.city, 60),
    state: clean(a.state, 60),
    pincode: clean(a.pincode, 6),
  };

  if (!address.fullName) return { error: 'Full name is required' };
  if (!/^[6-9]\d{9}$/.test(address.phone)) return { error: 'Enter a valid 10-digit mobile number' };
  if (!address.line1) return { error: 'Address is required' };
  if (!address.city) return { error: 'City is required' };
  if (!address.state) return { error: 'State is required' };
  if (!/^\d{6}$/.test(address.pincode)) return { error: 'Enter a valid 6-digit pincode' };
  return { address };
}

// place an order from the logged-in user's cart
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const { address, error } = readAddress(req.body.address);
    if (error) return res.status(400).json({ message: error });

    const cart = await Cart.findOne({ user: req.userId }).populate('items.product');
    const lines = (cart ? cart.items : [])
      .filter((i) => i.product && i.product.active)
      .map((i) => ({
        product: i.product._id,
        name: i.product.name,
        image: i.product.image,
        price: i.product.price, // always the price from the database, never from the browser
        quantity: i.quantity,
      }));

    if (!lines.length) return res.status(400).json({ message: 'Your cart is empty' });

    const order = await Order.create({
      user: req.userId,
      items: lines,
      ...totals(lines),
      address,
      paymentMethod: 'cod',
    });

    cart.items = [];
    await cart.save();

    res.status(201).json({ message: 'Order placed successfully', order });
  })
);

// my orders, newest first
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const orders = await Order.find({ user: req.userId }).sort({ createdAt: -1 }).limit(50);
    res.json({ orders });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid order' });
    const order = await Order.findOne({ _id: req.params.id, user: req.userId });
    if (!order) return res.status(404).json({ message: 'Order not found' });
    res.json({ order });
  })
);

// cancel is allowed only until the order is shipped
router.patch(
  '/:id/cancel',
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid order' });
    const order = await Order.findOneAndUpdate(
      { _id: req.params.id, user: req.userId, status: 'placed' },
      { status: 'cancelled' },
      { new: true }
    );
    if (!order) return res.status(400).json({ message: 'This order can no longer be cancelled' });
    res.json({ message: 'Order cancelled', order });
  })
);

module.exports = router;
