import mongoose from "mongoose";
import { BLOG_STATUSES } from "../config/constants.js";

const blogTableSchema = new mongoose.Schema(
  {
    title: { type: String, default: "" },
    headers: { type: [String], default: [] },
    rows: { type: [[String]], default: [] },
  },
  { _id: false }
);

const contentBlockSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["p", "h2", "h3", "list", "table", "cta", "image"],
      required: true,
    },
    text: { type: String },
    items: { type: [String] },
    headers: { type: [String] },
    rows: { type: [[String]] },
    title: { type: String },
    subtitle: { type: String },
    buttonLabel: { type: String },
    targetEventId: { type: String },
    targetCategory: { type: String },
    url: { type: String },
    caption: { type: String },
  },
  { _id: false }
);

const blogSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, trim: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 220 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    excerpt: { type: String, default: "" },
    content: { type: String, default: "" },
    contentBlocks: { type: [contentBlockSchema], default: [] },
    takeaways: { type: String, default: "" },
    keyTakeaways: { type: [String], default: [] },
    table: { type: blogTableSchema, default: null },
    coverImage: { type: String, default: "" },
    coverImagePublicId: { type: String, default: "" },
    coverAlt: { type: String, default: "" },
    fallbackColor: { type: String, default: "#10172A" },
    authorName: { type: String, default: "Raghavendra Thakur" },
    authorInitials: { type: String, default: "RT" },
    authorRole: { type: String, default: "Trip Captain" },
    avatarType: { type: String, enum: ["male", "female", "neutral"], default: "male" },
    avatarUrl: { type: String, default: "" },
    avatarPublicId: { type: String, default: "" },
    status: {
      type: String,
      enum: BLOG_STATUSES,
      default: "Draft",
      index: true,
    },
    featured: { type: Boolean, default: false, index: true },
    publishDate: { type: String, default: () => new Date().toISOString().slice(0, 10), index: true },
    publishedDate: { type: String, default: "" },
    readTime: { type: String, default: "3 min read" },
    city: { type: String, default: "" },
    category: { type: String, default: "Guides", index: true },
    tags: { type: [String], default: [] },
    focusKeyword: { type: String, default: "" },
    metaTitle: { type: String, default: "" },
    metaDesc: { type: String, default: "" },
    seoScore: { type: Number, default: 0 },
  },
  {
    timestamps: true,
    collection: "blogs",
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (_doc, ret) => {
        ret.author = {
          name: ret.authorName,
          initials: ret.authorInitials,
          role: ret.authorRole,
          avatarUrl: ret.avatarUrl,
          avatarType: ret.avatarType,
        };
        if (!ret.publishedDate) ret.publishedDate = ret.publishDate;
        return ret;
      },
    },
  }
);

blogSchema.index({ title: "text", excerpt: "text", content: "text", tags: "text", category: "text" });

export const Blog = mongoose.model("Blog", blogSchema);
export default Blog;
