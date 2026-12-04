const express = require('express');
const Subscriber = require('../models/Subscriber');
const { asyncHandler } = require('../middleware/auth');

const router = express.Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!EMAIL_RE.test(email) || email.length > 254)
      return res.status(400).json({ message: 'Please enter a valid email address' });

    const result = await Subscriber.updateOne({ email }, { $setOnInsert: { email } }, { upsert: true });
    if (result.upsertedCount === 0)
      return res.json({ message: "You're already subscribed. Thank you!" });

    res.status(201).json({ message: 'Thanks for subscribing! Good emails are on their way.' });
  })
);

module.exports = router;
