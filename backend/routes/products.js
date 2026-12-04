const express = require('express');
const mongoose = require('mongoose');
const Product = require('../models/Product');
const { asyncHandler } = require('../middleware/auth');

const router = express.Router();
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// GET /api/products?section=bestseller|under999&q=serum
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const filter = { active: true };
    if (['bestseller', 'under999', 'offer'].includes(req.query.section))
      filter.section = req.query.section;
    else filter.section = { $ne: 'offer' }; // the special-offer product only appears in its own banner
    if (req.query.q) filter.name = new RegExp(escapeRegex(String(req.query.q).slice(0, 50)), 'i');

    const products = await Product.find(filter).sort({ position: 1, createdAt: 1 });
    res.json({ products });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id))
      return res.status(400).json({ message: 'Invalid product id' });
    const product = await Product.findOne({ _id: req.params.id, active: true });
    if (!product) return res.status(404).json({ message: 'Product not found' });
    res.json({ product });
  })
);

module.exports = router;
