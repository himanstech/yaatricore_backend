# YatraCore Complete API Documentation

Base URL (local): `http://localhost:5001`

### Postman Quick Import
1. Open Postman → **Import** → select both files:
   - `YatraCore_API.postman_collection.json` (all routes, sample payloads, saved example responses & auto-token scripts)
   - `YatraCore_Local.postman_environment.json` (environment variables template)
2. Fill in `userEmail`, `userPassword`, `adminEmail`, and `adminPassword` in the **YatraCore Local** environment (values from your `.env`).
3. Run **Customer Login** or **Admin Login** once — test scripts automatically save `userToken` and `adminToken` into collection variables for every protected route.

### Auth Headers
| Scope | Header |
| --- | --- |
| Public | None |
| Customer | `Authorization: Bearer {{userToken}}` |
| CMS Admin | `Authorization: Bearer {{adminToken}}` |

---

## 1. Health, Meta & Home

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | MongoDB + Cloudinary live status |
| `GET` | `/api/docs` | Public | JSON index of all endpoints |
| `GET` | `/api/config/meta` | Public | Cities, categories, subcategories, tips, trip styles, mood cards, FAQ tabs, statuses |
| `GET` | `/api/home?city=Mumbai` | Public | Full homepage bundle (hero slides, sections, testimonials, grouped FAQs, featured blogs) |

---

## 2. Customer Auth (`/api/auth`)

| Method | Endpoint | Auth | Body / Notes |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | `{ fullName, email, phone, password, gender?, city?, state? }` → returns `{ token, user }` |
| `POST` | `/api/auth/login` | Public | `{ email, password }` → returns `{ token, user }` |
| `GET` | `/api/auth/me` | User | Returns current user |
| `PUT` | `/api/auth/profile` | User | JSON **or** `multipart/form-data` with file field `avatar` (uploaded to Cloudinary) |
| `PUT` | `/api/auth/password` | User | `{ currentPassword, newPassword, confirmPassword? }` |
| `PUT` | `/api/auth/settings` | User | `{ preferences: { emailNotifications, whatsappNotifications, marketingEmails }, city?, state? }` |
| `POST` | `/api/auth/forgot-password` | Public | `{ email }` → generates 6-digit OTP (`devOtpPreview` returned when `NODE_ENV !== "production"`) |
| `POST` | `/api/auth/reset-password` | Public | `{ email, otp, newPassword }` |
| `GET` | `/api/auth/recent-searches` | User | Returns up to 6 recent search strings |
| `POST` | `/api/auth/recent-searches` | User | `{ term }` |
| `DELETE` | `/api/auth/recent-searches/:term` | User | Removes one term |
| `DELETE` | `/api/auth/recent-searches` | User | Clears all recent searches |
| `DELETE` | `/api/auth/account` | User | Soft-deletes account and cleans Cloudinary avatar |

---

## 3. CMS Admin Auth & Dashboard (`/api/admin`)

| Method | Endpoint | Auth | Body / Notes |
| --- | --- | --- | --- |
| `POST` | `/api/admin/auth/login` | Public | `{ email, password }` → returns `{ token, admin }` |
| `POST` | `/api/admin/auth/logout` | Public | Clears session message |
| `GET` | `/api/admin/auth/me` | Admin | Returns current admin |
| `PUT` | `/api/admin/auth/profile` | Admin | JSON **or** `multipart/form-data` with `avatar` (Cloudinary) |
| `PUT` | `/api/admin/auth/password` | Admin | `{ currentPassword, newPassword, confirmPassword? }` |
| `POST` | `/api/admin/auth/forgot-password` | Public | `{ email }` |
| `POST` | `/api/admin/auth/reset-password` | Public | `{ email, otp, newPassword }` |
| `GET` | `/api/admin/dashboard` | Admin | KPIs, revenue, GST, category breakdown, recent bookings/leads/tickets |

---

## 4. Events (`/api/events`)

| Method | Endpoint | Auth | Notes |
| --- | --- | --- | --- |
| `GET` | `/api/events` | Public / Admin | Query: `category`, `subcategory`, `city`, `status` (admin sees Drafts), `search`, `featured`, `sort`, `page`, `limit` |
| `GET` | `/api/events/:id` | Public / Admin | Accepts `evt-1`, `slug`, or Mongo `_id` |
| `POST` | `/api/events` | Admin | Creates event (defaults to `Draft`). Fields: `title`, `description`, `category`, `subcategory`, `city`, `venue`, `startDate`, `endDate`, `duration`, `startTime`, `price`, `malePrice`, `femalePrice`, `capacity`, `coverImage`, `coverImagePublicId`, `galleryImages`, `dayList`, `inclusions`, `exclusions`, `otherInfo`, `faqs`, `seoTitle`, `seoDesc`, `policy`, `featured` |
| `PUT` | `/api/events/:id` | Admin | Partial or full update |
| `PATCH` | `/api/events/:id/status` | Admin | `{ status: "Live" | "Draft" | "Sold Out" | "Closed" }` |
| `DELETE` | `/api/events/:id` | Admin | Deletes event and linked Cloudinary assets |

---

## 5. Bookings & Payments (`/api/bookings`)

| Method | Endpoint | Auth | Body / Notes |
| --- | --- | --- | --- |
| `POST` | `/api/bookings/calculate-price` | Public | `{ eventId, qty, maleCount?, femaleCount? }` → `{ baseAmount, platformFee (5%), gstOnFee (18% of fee), gstAmount (5% legacy), roundOff, totalAmount }` |
| `POST` | `/api/bookings` | User / Public | `{ eventId, pax, maleCount?, femaleCount?, customer?, email, phone?, method?, paymentId?, razorpayOrderId? }` (atomically decrements `seatsLeft`) |
| `GET` | `/api/bookings/my?tab=upcoming` | User | `tab`: `upcoming` \| `past` \| `cancelled` |
| `GET` | `/api/bookings/:id` | Owner / Admin | Single booking record |
| `POST` | `/api/bookings/cancel-request` | Owner / Admin | `{ bookingId, reason, note }` (exact website route) |
| `POST` | `/api/bookings/:id/cancel-request` | Owner / Admin | RESTful alias |
| `DELETE` | `/api/bookings/:id/cancel-request` | Owner / Admin | Withdraws cancellation request |
| `GET` | `/api/bookings` | Admin | Query: `status`, `eventId`, `search`, `page`, `limit` + revenue `summary` |
| `GET` | `/api/bookings/export/csv` | Admin | Downloads `yatracore_payment_records.csv` |
| `POST` | `/api/bookings/:id/refund` | Admin | `{ amount?, note? }` — marks Refunded & restores `seatsLeft` |
| `PATCH` | `/api/bookings/:id/status` | Admin | `{ status }` |
| `POST` | `/api/bookings/bulk-message` | Admin | `{ bookingIds: [], channel: "email" | "whatsapp", subject?, message? }` |
| `DELETE` | `/api/bookings/:id` | Admin | Removes unpaid booking & restores `seatsLeft` |

---

## 6. Blogs (`/api/blogs`)

| Method | Endpoint | Auth | Notes |
| --- | --- | --- | --- |
| `GET` | `/api/blogs` | Public / Admin | Query: `category`, `city`, `status` (admin sees Drafts), `featured`, `tag`, `search`, `page`, `limit` |
| `GET` | `/api/blogs/:idOrSlug` | Public / Admin | Returns blog + computed `seo` score breakdown |
| `POST` | `/api/blogs` | Admin | Accepts Markdown `content` and/or structured `contentBlocks`, `takeaways`, `table`, `coverImage`, SEO fields |
| `PUT` | `/api/blogs/:idOrSlug` | Admin | Updates post & recalculates SEO score |
| `PATCH` | `/api/blogs/:idOrSlug/status` | Admin | `{ status: "Published" | "Draft" }` |
| `DELETE` | `/api/blogs/:idOrSlug` | Admin | Deletes post & Cloudinary images |

---

## 7. FAQs & Tabs (`/api/faqs`)

| Method | Endpoint | Auth | Body / Notes |
| --- | --- | --- | --- |
| `GET` | `/api/faqs?tab=` | Public | Returns `{ tabs, tabRecords, count, data, grouped }` |
| `POST` | `/api/faqs/tabs` | Admin | `{ name }` |
| `DELETE` | `/api/faqs/tabs/:name` | Admin | Optional `?moveTo=General` to reassign FAQs |
| `POST` | `/api/faqs` | Admin | `{ tab, q, a, order?, isActive? }` |
| `PUT` | `/api/faqs/:id` | Admin | `{ tab?, q?, a?, order?, isActive? }` |
| `DELETE` | `/api/faqs/:id` | Admin | Deletes FAQ |

---

## 8. Testimonials (`/api/testimonials`)

| Method | Endpoint | Auth | Body / Notes |
| --- | --- | --- | --- |
| `GET` | `/api/testimonials` | Public / Admin | Query: `status`, `category`, `eventId`, `location` |
| `GET` | `/api/testimonials/:id` | Public / Admin | Single review |
| `POST` | `/api/testimonials` | Admin | `{ customerName, quote, avatarType?, avatarUrl?, category?, eventId?, eventTitle?, location?, rating?, status? }` |
| `PUT` | `/api/testimonials/:id` | Admin | Partial or full update |
| `DELETE` | `/api/testimonials/:id` | Admin | Deletes review & Cloudinary avatar |

---

## 9. Leads / Custom Trips (`/api/crm/leads` & `/api/leads`)

| Method | Endpoint | Auth | Body / Notes |
| --- | --- | --- | --- |
| `POST` | `/api/crm/leads` | Public | Accepts website nested payload (`contact.{name,email,phone}`, `tripStyles`, `budgetPerPerson`) **or** flat CMS payload (`fullName`, `email`, `mobile`, `styles`, `budget`) |
| `POST` | `/api/leads` | Public | Alias |
| `GET` | `/api/leads` | Admin | Query: `status`, `search`, `page`, `limit` |
| `GET` | `/api/leads/:id` | Admin | Single lead |
| `PATCH` | `/api/leads/:id/status` | Admin | `{ status: "New" | "Contacted" | "In Progress" | "Quoted" | "Booked" | "Closed", note? }` |
| `POST` | `/api/leads/:id/message` | Admin | `{ channel: "email" | "whatsapp", subject?, message? }` |
| `DELETE` | `/api/leads/:id` | Admin | Removes lead |

---

## 10. Support Tickets (`/api/support`)

| Method | Endpoint | Auth | Body / Notes |
| --- | --- | --- | --- |
| `POST` | `/api/support` | Public / User / Admin | `{ type: "Complaint" | "Suggestion", subject, details, customerName?, email?, mobile? }` |
| `GET` | `/api/support/my` | User | Logged-in customer's tickets |
| `GET` | `/api/support` | Admin | Query: `type`, `status`, `search` |
| `GET` | `/api/support/:id` | Owner / Admin | Single ticket |
| `PATCH` | `/api/support/:id/status` | Admin | `{ status: "Open" | "In Progress" | "Resolved", adminReply? }` |
| `DELETE` | `/api/support/:id` | Admin | Removes ticket |

---

## 11. Newsletter & Notifications

| Method | Endpoint | Auth | Body / Notes |
| --- | --- | --- | --- |
| `POST` | `/api/newsletter/subscribe` | Public | `{ email, city? }` |
| `POST` | `/api/newsletter/unsubscribe` | Public | `{ email }` |
| `GET` | `/api/newsletter` | Admin | Query: `status` |
| `POST` | `/api/notifications/admin-email` | Public | `{ to?, from?, subject, body, context?, relatedId? }` |
| `GET` | `/api/notifications` | Admin | Query: `channel`, `context` |

---

## 12. Cloudinary Uploads & Media Library

| Method | Endpoint | Auth | Body / Notes |
| --- | --- | --- | --- |
| `POST` | `/api/uploads/image` | User / Admin | `multipart/form-data`: `image` (file), `folder?` (`events|blogs|avatars|testimonials|media`), `label?`, `tags?` |
| `POST` | `/api/uploads/file` | User / Admin | Same as above using field name `file` |
| `POST` | `/api/uploads/images` | Admin | `multipart/form-data`: `images` (up to 10 files), `folder?` |
| `POST` | `/api/uploads/from-url` | Admin | `{ url, folder?, label?, tags? }` — mirrors remote image into Cloudinary |
| `DELETE` | `/api/uploads/:publicId` | Admin | URL-encoded Cloudinary `publicId`; deletes from Cloudinary + DB |
| `GET` | `/api/media` | Admin | Query: `folder`, `search` |
| `POST` | `/api/media` | Admin | `{ label, url, publicId?, folder?, tags? }` |
| `DELETE` | `/api/media/:id` | Admin | Removes DB record + Cloudinary asset |
