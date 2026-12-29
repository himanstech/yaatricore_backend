# YatraCore Backend API (ES6 Modules + Service Layer)

Complete **ES6 Module** (`"type": "module"`) Node.js + Express + **MongoDB Atlas** + **Cloudinary** REST API backend with database logic cleanly separated into `services/`.

Built for:
- **Customer Website**: https://yatra.himanstech.com/
- **CMS Admin Panel**: https://yatracms.himanstech.com/

## Project Structure

```text
index.js                 # Entry point (connects MongoDB, pings Cloudinary, starts server)
app.js                   # Express app, CORS, Helmet, rate limits, routes
config/                  # env, MongoDB, Cloudinary, constants
models/                  # 13 Mongoose schemas & indexes
services/                # All database queries, aggregations, atomic updates & Cloudinary persistence
controllers/             # Thin HTTP request/response handlers
routes/                  # Express routers
middleware/              # JWT auth (user/admin), Multer upload, error handling
utils/                   # Cloudinary stream helpers, JWT, pricing, SEO, CSV helpers
scripts/
  initDb.js              # Creates MongoDB database, collections & indexes by code
  seed.js                # Idempotent seed script for both sites
```

## Quick Start

1. **Install dependencies** (includes `nodemon` as a devDependency)
   ```bash
   npm install
   ```

2. **Configure environment**
   Copy `.env.example` to `.env` and fill in your MongoDB URI, Cloudinary credentials, and JWT secrets.

3. **Create database, collections & indexes by code**
   ```bash
   npm run db:init
   ```

4. **Seed all initial data**
   ```bash
   npm run seed
   # or reset and re-seed from scratch:
   npm run seed:reset
   ```

5. **Run the server**
   ```bash
   npm run dev    # runs: nodemon index.js
   npm start      # runs: node index.js
   ```

Once running:
- Health Check: `GET http://localhost:5001/api/health`
- Endpoint Index: `GET http://localhost:5001/api/docs`

## MongoDB Collections (13)

`users`, `admins`, `events`, `bookings`, `blogs`, `faq_tabs`, `faqs`, `testimonials`, `leads`, `support_tickets`, `newsletter_subscribers`, `media`, `notification_logs`
