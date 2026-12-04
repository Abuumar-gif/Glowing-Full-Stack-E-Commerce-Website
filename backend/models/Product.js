const mongoose = require('mongoose');

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    oldPrice: { type: Number, min: 0, default: null },
    image: { type: String, required: true },
    section: { type: String, enum: ['bestseller', 'under999', 'offer'], required: true, index: true },
    description: { type: String, default: '' },
    benefits: [{ type: String }],
    ingredients: { type: String, default: '' },
    howToUse: { type: String, default: '' },
    size: { type: String, default: '' },
    ratingAvg: { type: Number, default: 5, min: 0, max: 5 },
    reviewCount: { type: Number, default: 0 },
    position: { type: Number, default: 0 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

productSchema.index({ name: 'text' });

module.exports = mongoose.model('Product', productSchema);
