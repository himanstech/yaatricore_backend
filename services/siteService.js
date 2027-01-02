import {
  Event,
  Booking,
  Blog,
  Faq,
  FaqTab,
  Testimonial,
  Lead,
  SupportTicket,
  NewsletterSubscriber,
  NotificationLog,
  Media,
  User,
} from "../models/index.js";
import * as constants from "../config/constants.js";
import { getDbStatus } from "../config/db.js";
import { verifyCloudinary } from "../config/cloudinary.js";
import { emitAdmin, emitDashboardRefresh } from "../config/socket.js";
import { getActiveCityConfig } from "./cityService.js";
import { closePastEvents } from "./eventService.js";

export async function getHealthStatus() {
  const db = getDbStatus();
  const cloudinary = await verifyCloudinary();
  return { db, cloudinary };
}

export async function getMetaConfig() {
  const [faqTabs, cityCfg] = await Promise.all([
    FaqTab.find().sort({ order: 1, name: 1 }),
    getActiveCityConfig(),
  ]);
  return {
    siteInfo: constants.SITE_INFO,
    cities: cityCfg.cities,
    cityToState: cityCfg.cityToState,
    categories: constants.CATEGORIES,
    subcategories: constants.SUBCATEGORIES,
    subcategoryTips: constants.SUBCATEGORY_TIPS,
    tripStyles: constants.TRIP_STYLES,
    popularSearches: constants.POPULAR_SEARCHES,
    moodCards: constants.MOOD_CARDS,
    faqTabs: faqTabs.length ? faqTabs.map((t) => t.name) : constants.DEFAULT_FAQ_TABS,
    blogCategories: constants.BLOG_CATEGORIES,
    fallbackColors: constants.FALLBACK_COLORS,
    eventStatuses: constants.EVENT_STATUSES,
    bookingStatuses: constants.BOOKING_STATUSES,
    paymentFilterStatuses: constants.PAYMENT_FILTER_STATUSES,
    blogStatuses: constants.BLOG_STATUSES,
    testimonialStatuses: constants.TESTIMONIAL_STATUSES,
    leadStatuses: constants.LEAD_STATUSES,
    supportTypes: constants.SUPPORT_TYPES,
    supportStatuses: constants.SUPPORT_STATUSES,
    refundPolicy: constants.REFUND_POLICY,
  };
}

export async function getHomeBundle(city = "Mumbai") {
  await closePastEvents();
  const [events, testimonials, tabDocs, faqs, blogs] = await Promise.all([
    Event.find({ status: { $in: ["Live", "Sold Out"] } })
      .populate("host", "id name role email phone city bio avatarUrl status")
      .sort({ sortOrder: 1, startDate: 1 }),
    Testimonial.find({ status: "Published" }).sort({ order: 1, createdAt: -1 }),
    FaqTab.find().sort({ order: 1, name: 1 }),
    Faq.find({ isActive: true }).sort({ tab: 1, order: 1 }),
    Blog.find({ status: "Published" }).sort({ featured: -1, publishDate: -1 }).limit(6),
  ]);

  const tabs = tabDocs.map((t) => t.name);
  const groupedFaqs = {};
  tabs.forEach((t) => {
    groupedFaqs[t] = [];
  });
  faqs.forEach((f) => {
    if (!groupedFaqs[f.tab]) groupedFaqs[f.tab] = [];
    groupedFaqs[f.tab].push(f);
  });

  const cityEvents = events.filter(
    (e) => e.category === "Group Trips" || e.city.toLowerCase().includes(city.toLowerCase())
  );

  return {
    heroSlides: events.filter((e) => e.featured).slice(0, 5),
    moodCards: constants.MOOD_CARDS,
    popularSearches: constants.POPULAR_SEARCHES,
    events: cityEvents,
    allEvents: events,
    sections: {
      groupTrips: events.filter((e) => e.category === "Group Trips"),
      groupExperiences: cityEvents.filter((e) => e.category === "Group Experiences"),
      thingsToDo: cityEvents.filter((e) => e.category === "Things to Do"),
    },
    testimonials,
    faqTabs: tabs,
    faqs: groupedFaqs,
    featuredBlogs: blogs,
    siteInfo: constants.SITE_INFO,
  };
}

export async function subscribeNewsletter(email, city = "Mumbai") {
  const sub = await NewsletterSubscriber.findOneAndUpdate(
    { email },
    { email, city, status: "Subscribed", subscribedAt: new Date(), unsubscribedAt: null },
    { upsert: true, new: true }
  );
  emitAdmin("newsletter:subscribed", sub.toJSON());
  emitDashboardRefresh("newsletter:subscribed");
  return sub;
}

export async function unsubscribeNewsletter(email) {
  return NewsletterSubscriber.findOneAndUpdate(
    { email },
    { status: "Unsubscribed", unsubscribedAt: new Date() },
    { new: true }
  );
}

export async function listNewsletterSubscribers(status) {
  const filter = {};
  if (status) filter.status = status;
  return NewsletterSubscriber.find(filter).sort({ createdAt: -1 });
}

export async function logAdminEmail({ to, from, subject, body, relatedId = "", context = "admin_email" }) {
  return NotificationLog.create({
    channel: "email",
    to: to || constants.SITE_INFO.adminEmail,
    from: from || "noreply@yatracore.in",
    subject: subject || "YatraCore Admin Notification",
    body: body || "",
    context,
    relatedId,
    status: "Logged",
  });
}

export async function listNotificationLogs({ channel, context } = {}) {
  const filter = {};
  if (channel) filter.channel = channel;
  if (context) filter.context = context;
  return NotificationLog.find(filter).sort({ createdAt: -1 }).limit(100);
}

export async function getAdminDashboardStats() {
  await closePastEvents();
  const [
    totalEvents,
    liveEvents,
    draftEvents,
    soldOutEvents,
    totalBookings,
    paidBookingsAgg,
    pendingBookings,
    refundedBookings,
    cancelRequests,
    totalLeads,
    newLeads,
    totalTickets,
    openTickets,
    publishedBlogs,
    draftBlogs,
    publishedTestimonials,
    totalSubscribers,
    totalUsers,
    mediaCount,
    recentBookings,
    recentLeads,
    recentTickets,
    categoryBreakdown,
  ] = await Promise.all([
    Event.countDocuments(),
    Event.countDocuments({ status: "Live" }),
    Event.countDocuments({ status: "Draft" }),
    Event.countDocuments({ status: "Sold Out" }),
    Booking.countDocuments(),
    Booking.aggregate([
      { $match: { status: { $in: ["Paid", "Confirmed"] } } },
      {
        $group: {
          _id: null,
          revenue: { $sum: "$totalAmount" },
          gst: { $sum: "$gstAmount" },
          pax: { $sum: "$pax" },
          count: { $sum: 1 },
        },
      },
    ]),
    Booking.countDocuments({ status: "Pending" }),
    Booking.countDocuments({ status: "Refunded" }),
    Booking.countDocuments({ status: "Cancellation Requested" }),
    Lead.countDocuments(),
    Lead.countDocuments({ status: "New" }),
    SupportTicket.countDocuments(),
    SupportTicket.countDocuments({ status: "Open" }),
    Blog.countDocuments({ status: "Published" }),
    Blog.countDocuments({ status: "Draft" }),
    Testimonial.countDocuments({ status: "Published" }),
    NewsletterSubscriber.countDocuments({ status: "Subscribed" }),
    User.countDocuments({ status: "Active" }),
    Media.countDocuments(),
    Booking.find().sort({ createdAt: -1 }).limit(5),
    Lead.find().sort({ createdAt: -1 }).limit(5),
    SupportTicket.find().sort({ createdAt: -1 }).limit(5),
    Event.aggregate([
      {
        $group: {
          _id: "$category",
          count: { $sum: 1 },
          live: { $sum: { $cond: [{ $eq: ["$status", "Live"] }, 1, 0] } },
        },
      },
      { $sort: { count: -1 } },
    ]),
  ]);

  const paidStats = paidBookingsAgg[0] || { revenue: 0, gst: 0, pax: 0, count: 0 };

  return {
    kpis: {
      totalEvents,
      liveEvents,
      draftEvents,
      soldOutEvents,
      totalBookings,
      paidBookings: paidStats.count,
      totalSeatsBooked: paidStats.pax,
      pendingBookings,
      refundedBookings,
      cancelRequests,
      totalRevenue: paidStats.revenue,
      gstCollected: paidStats.gst,
      totalLeads,
      newLeads,
      totalTickets,
      openTickets,
      publishedBlogs,
      draftBlogs,
      publishedTestimonials,
      totalSubscribers,
      totalUsers,
      mediaAssets: mediaCount,
    },
    categoryBreakdown,
    recentBookings,
    recentLeads,
    recentTickets,
  };
}
