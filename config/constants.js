export const CITIES = ["Mumbai", "Delhi", "Kolkata", "Bengaluru", "Shimla"];

export const CITY_TO_STATE = {
  Mumbai: "Maharashtra",
  Delhi: "Delhi",
  Kolkata: "West Bengal",
  Bengaluru: "Karnataka",
  Shimla: "Himachal Pradesh",
};

export const CATEGORIES = ["Group Trips", "Group Experiences", "Things to Do"];
export const MAX_FEATURED_PER_CATEGORY = 8;

export const SUBCATEGORIES = {
  "Group Trips": [
    "Weekend Getaway",
    "Trek & Adventure",
    "Cultural & Heritage",
    "Beach & Coastal",
    "Overnight / Camping",
    "Nature & Offbeat",
    "Custom Trip",
  ],
  "Group Experiences": [
    "Social Night & Party",
    "House Party & Mixer",
    "Listening Room & Talks",
    "Entertainment & Live",
    "Community Meetup",
    "Art & Craft Social",
    "Comedy & Open Mic",
  ],
  "Things to Do": [
    "Adventure Sports",
    "Crafts & DIY Workshop",
    "Food & Drinks",
    "Wellness & Mindfulness",
    "City Walks & Tours",
    "Entertainment & Live",
    "Outdoor & Fitness",
  ],
};

export const SUBCATEGORY_TIPS = {
  "Weekend Getaway": "Include pickup/drop timings, sightseeing stops, and free leisure hours.",
  "Trek & Adventure": "Mention trail difficulty, altitude, mandatory gear, and trek briefing.",
  "Cultural & Heritage": "Highlight heritage sites, local guides, and dress etiquette.",
  "Beach & Coastal": "Note beach activities, ferry timings, and water-safety tips.",
  "Overnight / Camping": "Specify campsite amenities, bonfire timing, and tent sharing.",
  "Nature & Offbeat": "Include terrain details, mobile network tips, and eco guidelines.",
  "Custom Trip": "Outline the customizable route, group size flexibility, and add-ons.",
  "Social Night & Party": "Add dress code, entry cutoff, music vibe, and food/drink inclusions.",
  "House Party & Mixer": "Specify BYOB policy, exact address sharing rule, and house rules.",
  "Listening Room & Talks": "Mention host/speaker info, seating vibe, and phone-free policy if any.",
  "Entertainment & Live": "Include artist/lineup details, doors-open time, and seating type.",
  "Community Meetup": "Add icebreaker format, who should join, and WhatsApp group info.",
  "Art & Craft Social": "Specify materials provided, take-home item, and beginner friendliness.",
  "Comedy & Open Mic": "Mention lineup count, seating arrangement, and age recommendation.",
  "Adventure Sports": "Include safety briefing, weight/age limits, and gear provided.",
  "Crafts & DIY Workshop": "Specify materials provided, take-home item, and beginner friendliness.",
  "Food & Drinks": "Note tasting stops, veg/non-veg options, and allergy disclaimer.",
  "Wellness & Mindfulness": "Mention mats/props provided, comfortable clothing, and arrival time.",
  "City Walks & Tours": "Add exact meeting landmark, walking distance, and hydration tip.",
  "Outdoor & Fitness": "Specify fitness level, gear included, and hydration tip.",
};

export const TRIP_STYLES = [
  "Adventure",
  "Relaxation",
  "Cultural",
  "Food & Local",
  "Nightlife",
  "Family-Friendly",
];

export const POPULAR_SEARCHES = ["Manali", "Trips", "Mumbai", "Karaoke", "Food Walk"];

export const MOOD_CARDS = [
  {
    key: "Group Trips",
    title: "Trips",
    sub: "Planned escapes & expeditions",
    img: "https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?auto=format&fit=crop&w=800&q=80",
    theme: "emerald",
  },
  {
    key: "Group Experiences",
    title: "Experiences",
    sub: "Join solo or with friends",
    img: "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=800&q=80",
    theme: "blue",
  },
  {
    key: "Things to Do",
    title: "Activities",
    sub: "Handpicked outings near you",
    img: "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?auto=format&fit=crop&w=800&q=80",
    theme: "pink",
  },
  {
    key: "Custom Trips",
    title: "Custom Trips",
    sub: "Build your own trip",
    img: "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=800&q=80",
    theme: "indigo",
  },
];

export const DEFAULT_FAQ_TABS = [
  "General",
  "Group Trips",
  "Group Experiences",
  "Things to Do",
  "Payments & Refunds",
];

export const BLOG_CATEGORIES = [
  "Guides",
  "Destinations",
  "Trekking Tips",
  "Community Stories",
  "Safety & Gear",
  "Weekend Getaways",
  "Group Trips",
  "Experiences",
  "Local Culture",
  "Travel Guides",
];

export const FALLBACK_COLORS = ["#0B1020", "#FF3D9A", "#2563EB", "#0F766E", "#92400E", "#9A3412", "#0369A1", "#14532D"];

export const EVENT_STATUSES = ["Live", "Draft", "Sold Out", "Closed"];
export const BOOKING_STATUSES = [
  "Paid",
  "Confirmed",
  "Pending",
  "Cancellation Requested",
  "Refunded",
  "Cancelled",
];
export const PAYMENT_FILTER_STATUSES = ["All", "Paid", "Confirmed", "Pending", "Cancellation Requested", "Refunded", "Cancelled"];
export const BLOG_STATUSES = ["Published", "Draft"];
export const TESTIMONIAL_STATUSES = ["Published", "Draft"];
export const LEAD_STATUSES = ["New", "Contacted", "In Progress", "Quoted", "Booked", "Closed"];
export const SUPPORT_TYPES = ["Complaint", "Suggestion"];
export const SUPPORT_STATUSES = ["Open", "In Progress", "Resolved"];

export const REFUND_POLICY = {
  currency: "INR",
  timelineText: "5–7 business days",
  gateway: "Razorpay",
  tiers: [
    {
      id: "full",
      minDaysBefore: 7,
      maxDaysBefore: null,
      percentage: 100,
      label: "7+ days before event",
      description: "Full 100% refund back to your original payment method via Razorpay.",
    },
    {
      id: "partial",
      minDaysBefore: 3,
      maxDaysBefore: 6,
      percentage: 50,
      label: "3–6 days before event",
      description: "50% refund of the booking total. Remaining 50% covers reserved logistics.",
    },
    {
      id: "none",
      minDaysBefore: 0,
      maxDaysBefore: 2,
      percentage: 0,
      label: "Less than 3 days before event",
      description: "Non-refundable window due to finalized vendor and seat commitments.",
    },
  ],
  organiserCancellation: {
    percentage: 100,
    label: "Cancelled by YatraCore / Weather",
    description: "100% full refund initiated automatically via Razorpay within 24 hours.",
  },
  notes: [
    "Refunds are always returned to the original payment method used on Razorpay (UPI, Card, Netbanking, or Wallet).",
    "Standard bank settlement takes 5–7 business days after Razorpay processes the refund.",
    "Some trips or experiences may specify custom event-specific terms on their detail page; in case of conflict, the stricter or event-specific note applies upon admin review.",
    "You can track your live Refund ID (rfnd_...) directly inside My Bookings once approved.",
  ],
};

export const SITE_INFO = {
  brandName: "YatraCore",
  tagline: "Trips, Experiences & More",
  websiteUrl: "https://yatra.himanstech.com",
  cmsUrl: "https://yatracms.himanstech.com",
  supportEmail: "contactus@yatracore.in",
  adminEmail: "admin@yatracore.in",
  helloEmail: "hello@yatracore.in",
  supportHours: "9 AM to 9 PM IST",
  supportPhone: "+91 98160 44210",
  socials: {
    facebook: "https://facebook.com",
    instagram: "https://instagram.com",
    x: "https://x.com",
    youtube: "https://youtube.com",
  },
};
