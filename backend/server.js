require('dotenv').config();

const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const connectDB = require('./config/db');
const Product = require('./models/Product');
const seedProducts = require('./data/products');

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is not set (check your .env file)');
  process.exit(1);
}

const app = express();

// CSP is left off because the page loads ionicons from unpkg and fonts from Google
app.use(helmet({ contentSecurityPolicy: false }));

const origins = (process.env.CLIENT_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean);
app.use(cors({ origin: origins.length ? origins : true }));
app.use(express.json({ limit: '10kb' }));

app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, max: 300, standardHeaders: true, legacyHeaders: false }));
app.use(
  '/api/auth',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    message: { message: 'Too many attempts, please try again later' },
  })
);

app.use('/api/auth', require('./routes/auth'));
app.use('/api/products', require('./routes/products'));
app.use('/api/cart', require('./routes/cart'));
app.use('/api/wishlist', require('./routes/wishlist'));
app.use('/api/newsletter', require('./routes/newsletter'));
app.use('/api/orders', require('./routes/orders'));

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api', (req, res) => res.status(404).json({ message: 'Not found' }));

// serve the frontend from the same server (no CORS needed this way)
app.use(express.static(path.join(__dirname, '..', 'frontend')));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'Invalid JSON' });
  res.status(500).json({ message: 'Something went wrong on the server' });
});

const PORT = process.env.PORT || 5000;

connectDB()
  .then(async () => {
    // first run: fill an empty database so the shop is never blank
    if ((await Product.countDocuments()) === 0) {
      await Product.insertMany(seedProducts);
      console.log(`Auto-seeded ${seedProducts.length} products`);
    }
  })
  .then(() => app.listen(PORT, () => console.log(`Glowing running at http://localhost:${PORT}`)))
  .catch((err) => {
    console.error('Failed to start:', err.message);
    process.exit(1);
  });
