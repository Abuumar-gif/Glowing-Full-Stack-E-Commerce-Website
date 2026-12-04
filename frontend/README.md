# Glowing – skincare store (Express + MongoDB)

## Folder structure

```
glowing/
├── package.json        root shortcuts: npm start / npm run seed
├── backend/            Node.js API (Express + Mongoose)
│   ├── server.js
│   ├── seed.js         resets the products in MongoDB
│   ├── data/products.js  the product list
│   ├── config/ models/ routes/ middleware/ utils/
│   └── .env.example
└── frontend/           your website
    ├── index.html  style.css  placeholder.svg
    └── assets/js/  api.js  script.js (menu/scroll)  store.js (cart, wishlist, orders...)
```

## Setup

1. **Images**: copy all your images (`logo.png`, `hero-banner-*.jpg`, `product-01.jpg` ... `product-11.jpg`, `face mask.png`, `collection-*`, `banner-*`, `feature-*`, `offer-banner-*`, `blog-*`, `pay.png`, `favicon.svg`) into `frontend/`, next to `index.html`. Until then, products show a grey placeholder.
2. **MongoDB**: install it locally, or create a free MongoDB Atlas cluster and copy its connection string.
3. **Config**: in `backend/`, copy `.env.example` to `.env`, then set `MONGODB_URI` and `JWT_SECRET`.
4. **Install and start** (from the project root):
   ```
   npm run install:all
   npm start
   ```
5. Open <http://localhost:5000>. On the first start the 13 products are added to MongoDB automatically (`npm run seed` resets them any time).

## How the files connect

```
index.html ──► style.css
           ──► assets/js/api.js     fetch wrapper, adds the login token
           ──► assets/js/script.js  menu, sticky header, scroll animation
           ──► assets/js/store.js   products, cart, wishlist, orders (uses api.js)
                    │  fetch /api/...
                    ▼
backend/server.js ──► routes/*  ──► models/*  ──► MongoDB
        │                 └─► middleware/auth.js (JWT), utils/pricing.js
        └─► serves frontend/ at http://localhost:5000
backend/data/products.js ──► used by server.js (auto-seed) and seed.js
```

## What is stored in MongoDB

| Collection    | Data                                                        |
| ------------- | ----------------------------------------------------------- |
| `users`       | name, email, hashed password, wishlist                      |
| `products`    | name, price, oldPrice, image, section, rating               |
| `carts`       | one cart per user (product + quantity)                      |
| `orders`      | items snapshot, address, subtotal, shipping, total, status  |
| `subscribers` | newsletter emails                                           |

## API

| Method | Path | Login | Purpose |
| ------ | ---- | :---: | ------- |
| POST | `/api/auth/register`, `/api/auth/login` | – | returns `{ token, user }` |
| GET | `/api/auth/me` | yes | current user |
| GET | `/api/products?section=bestseller\|under999\|offer&q=` | – | product list / search |
| GET | `/api/cart` | yes | cart with subtotal, shipping, total |
| POST | `/api/cart/items` `{productId, quantity}` | yes | add to cart |
| PATCH / DELETE | `/api/cart/items/:productId` | yes | set quantity (0 removes) / remove |
| GET | `/api/wishlist` | yes | wishlist products |
| POST | `/api/wishlist/:productId` | yes | toggle wishlist |
| POST | `/api/orders` `{address, paymentMethod:"cod"}` | yes | place order from cart |
| GET | `/api/orders` | yes | my orders |
| PATCH | `/api/orders/:id/cancel` | yes | cancel (only while status is `placed`) |
| POST | `/api/newsletter` `{email}` | – | subscribe |

Shipping is free for subtotals of ₹250 or more, otherwise ₹40 (`backend/utils/pricing.js`).
Prices are always read from the database when an order is placed, never from the browser.

## Changing an order's status

There is no admin panel yet. To mark an order as shipped or delivered, edit the `status`
field (`placed`, `shipped`, `delivered`, `cancelled`) in MongoDB Compass or Atlas.
