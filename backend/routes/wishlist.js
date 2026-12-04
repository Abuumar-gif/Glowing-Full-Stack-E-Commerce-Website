const express = require('express');
const mongoose = require('mongoose');
const User = require('../models/User');
const Product = require('../models/Product');
const { requireAuth, asyncHandler } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.userId).populate('wishlist');
    const wishlist = (user ? user.wishlist : []).filter(Boolean);
    res.json({ wishlist, count: wishlist.length });
  })
);

// toggle: adds if missing, removes if present
router.post(
  '/:productId',
  asyncHandler(async (req, res) => {
    const { productId } = req.params;
    if (!mongoose.isValidObjectId(productId)) return res.status(400).json({ message: 'Invalid product' });
    if (!(await Product.exists({ _id: productId, active: true })))
      return res.status(404).json({ message: 'Product not found' });

    const user = await User.findById(req.userId);
    if (!user) return res.status(401).json({ message: 'Please log in to continue' });

    const idx = user.wishlist.findIndex((id) => String(id) === productId);
    if (idx >= 0) user.wishlist.splice(idx, 1);
    else user.wishlist.push(productId);
    await user.save();

    res.json({ wished: idx < 0, count: user.wishlist.length, ids: user.wishlist.map(String) });
  })
);

module.exports = router;
