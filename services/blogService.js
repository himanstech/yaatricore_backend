import { Blog } from "../models/index.js";
import { BLOG_STATUSES } from "../config/constants.js";
import {
  ApiError,
  slugify,
  getInitials,
  calculateSeoMetrics,
  isValidObjectId,
} from "../utils/helpers.js";
import { deleteFromCloudinary } from "../utils/cloudinary.js";
import { emitAdmin, emitPublic, emitDashboardRefresh } from "../config/socket.js";

function broadcastBlog(type, blog) {
  if (!blog) return;
  const payload = typeof blog.toJSON === "function" ? blog.toJSON() : blog;
  const isPub = payload.status === "Published";
  if (type === "deleted") {
    emitAdmin("blog:deleted", { id: payload.id, slug: payload.slug });
    emitPublic("blog:deleted", { id: payload.id, slug: payload.slug });
  } else if (type === "created") {
    emitAdmin("blog:created", payload);
    if (isPub) emitPublic("blog:created", payload);
  } else {
    emitAdmin("blog:updated", payload);
    if (isPub) emitPublic("blog:updated", payload);
    else emitPublic("blog:deleted", { id: payload.id, slug: payload.slug });
  }
  emitDashboardRefresh(`blog:${type}`);
}

export async function findBlogByIdOrSlug(idOrSlug) {
  if (isValidObjectId(idOrSlug)) {
    const byObjId = await Blog.findById(idOrSlug);
    if (byObjId) return byObjId;
  }
  return Blog.findOne({ $or: [{ id: idOrSlug }, { slug: idOrSlug }] });
}

export async function listBlogs(query = {}, { isAdmin = false } = {}) {
  const { category, city, status, featured, tag, search, page = 1, limit = 30 } = query;
  const filter = {};

  if (isAdmin) {
    if (status && status !== "All") filter.status = status;
  } else {
    filter.status = "Published";
  }

  if (category && category !== "All" && category !== "All Stories") filter.category = category;
  if (city && city !== "All") filter.city = { $regex: city, $options: "i" };
  if (featured === "true") filter.featured = true;
  if (tag) filter.tags = { $in: [tag, tag.startsWith("#") ? tag : `#${tag}`] };

  if (search && search.trim()) {
    const q = search.trim();
    filter.$or = [
      { title: { $regex: q, $options: "i" } },
      { excerpt: { $regex: q, $options: "i" } },
      { content: { $regex: q, $options: "i" } },
      { category: { $regex: q, $options: "i" } },
      { authorName: { $regex: q, $options: "i" } },
    ];
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 30));
  const skip = (pageNum - 1) * limitNum;

  const [blogs, total] = await Promise.all([
    Blog.find(filter)
      .sort({ featured: -1, publishDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(limitNum),
    Blog.countDocuments(filter),
  ]);

  return { blogs, total, page: pageNum, totalPages: Math.ceil(total / limitNum) };
}

export async function getBlogByIdOrSlug(idOrSlug, { isAdmin = false } = {}) {
  const blog = await findBlogByIdOrSlug(idOrSlug);
  if (!blog) throw new ApiError(404, "Blog post not found.");
  if (!isAdmin && blog.status !== "Published") throw new ApiError(404, "Blog post not found.");
  return { blog, seo: calculateSeoMetrics(blog) };
}

export async function createBlog(payload, adminName = "Raghavendra Thakur") {
  const customId = payload.id || `blog-${Date.now()}`;
  const baseSlug = slugify(payload.slug || payload.title) || customId;
  let slug = baseSlug;
  if (await Blog.exists({ slug })) slug = `${baseSlug}-${Date.now().toString(36)}`;

  const takeawaysStr = Array.isArray(payload.keyTakeaways)
    ? payload.keyTakeaways.join("\n")
    : String(payload.takeaways || "");
  const keyTakeawaysArr = takeawaysStr
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);

  const authorName = payload.authorName || payload.author?.name || adminName;
  const seo = calculateSeoMetrics(payload);

  const blog = await Blog.create({
    id: customId,
    title: payload.title,
    slug,
    excerpt: payload.excerpt || "",
    content: typeof payload.content === "string" ? payload.content : "",
    contentBlocks: Array.isArray(payload.contentBlocks)
      ? payload.contentBlocks
      : Array.isArray(payload.content)
        ? payload.content
        : [],
    takeaways: takeawaysStr,
    keyTakeaways: keyTakeawaysArr,
    table: payload.table || null,
    coverImage: payload.coverImage || "",
    coverImagePublicId: payload.coverImagePublicId || "",
    coverAlt: payload.coverAlt || payload.title,
    fallbackColor: payload.fallbackColor || "#10172A",
    authorName,
    authorInitials: payload.authorInitials || payload.author?.initials || getInitials(authorName),
    authorRole: payload.authorRole || payload.author?.role || "Trip Captain",
    avatarType: payload.avatarType || "male",
    avatarUrl: payload.avatarUrl || payload.author?.avatarUrl || "",
    avatarPublicId: payload.avatarPublicId || "",
    status: BLOG_STATUSES.includes(payload.status) ? payload.status : "Draft",
    featured: Boolean(payload.featured),
    publishDate: payload.publishDate || new Date().toISOString().slice(0, 10),
    publishedDate: payload.publishedDate || "",
    readTime: payload.readTime || seo.readTime,
    city: payload.city || "",
    category: payload.category || "Guides",
    tags: Array.isArray(payload.tags) ? payload.tags : [],
    focusKeyword: payload.focusKeyword || "",
    metaTitle: payload.metaTitle || payload.title,
    metaDesc: payload.metaDesc || payload.excerpt || "",
    seoScore: seo.score,
  });

  broadcastBlog("created", blog);
  return { blog, seo };
}

export async function updateBlog(idOrSlug, payload) {
  const blog = await findBlogByIdOrSlug(idOrSlug);
  if (!blog) throw new ApiError(404, "Blog post not found.");

  const fields = [
    "title", "excerpt", "coverAlt", "fallbackColor", "authorName", "authorInitials",
    "authorRole", "avatarType", "status", "publishDate", "publishedDate", "readTime",
    "city", "category", "focusKeyword", "metaTitle", "metaDesc",
  ];
  fields.forEach((f) => {
    if (payload[f] !== undefined) blog[f] = payload[f];
  });

  if (payload.slug) blog.slug = slugify(payload.slug);
  if (payload.featured !== undefined) blog.featured = Boolean(payload.featured);
  if (payload.table !== undefined) blog.table = payload.table;
  if (Array.isArray(payload.tags)) blog.tags = payload.tags;

  if (typeof payload.content === "string") blog.content = payload.content;
  if (Array.isArray(payload.contentBlocks)) blog.contentBlocks = payload.contentBlocks;
  else if (Array.isArray(payload.content)) blog.contentBlocks = payload.content;

  if (payload.takeaways !== undefined || Array.isArray(payload.keyTakeaways)) {
    const str = Array.isArray(payload.keyTakeaways)
      ? payload.keyTakeaways.join("\n")
      : String(payload.takeaways || "");
    blog.takeaways = str;
    blog.keyTakeaways = str.split("\n").map((s) => s.trim()).filter(Boolean);
  }

  if (payload.coverImage !== undefined) {
    if (
      payload.coverImagePublicId &&
      blog.coverImagePublicId &&
      payload.coverImagePublicId !== blog.coverImagePublicId
    ) {
      await deleteFromCloudinary(blog.coverImagePublicId);
    }
    blog.coverImage = payload.coverImage;
    if (payload.coverImagePublicId !== undefined) blog.coverImagePublicId = payload.coverImagePublicId;
  }

  if (payload.avatarUrl !== undefined) {
    if (payload.avatarPublicId && blog.avatarPublicId && payload.avatarPublicId !== blog.avatarPublicId) {
      await deleteFromCloudinary(blog.avatarPublicId);
    }
    blog.avatarUrl = payload.avatarUrl;
    if (payload.avatarPublicId !== undefined) blog.avatarPublicId = payload.avatarPublicId;
  }

  if (payload.authorName && !payload.authorInitials) {
    blog.authorInitials = getInitials(payload.authorName);
  }

  const seo = calculateSeoMetrics(blog);
  blog.seoScore = seo.score;
  if (!payload.readTime) blog.readTime = seo.readTime;

  await blog.save();
  broadcastBlog("updated", blog);
  return { blog, seo };
}

export async function updateBlogStatus(idOrSlug, status) {
  if (!BLOG_STATUSES.includes(status)) {
    throw new ApiError(400, `Status must be one of: ${BLOG_STATUSES.join(", ")}`);
  }
  const blog = await findBlogByIdOrSlug(idOrSlug);
  if (!blog) throw new ApiError(404, "Blog post not found.");
  blog.status = status;
  await blog.save();
  broadcastBlog("updated", blog);
  return blog;
}

export async function deleteBlog(idOrSlug) {
  const blog = await findBlogByIdOrSlug(idOrSlug);
  if (!blog) throw new ApiError(404, "Blog post not found.");
  if (blog.coverImagePublicId) await deleteFromCloudinary(blog.coverImagePublicId);
  if (blog.avatarPublicId) await deleteFromCloudinary(blog.avatarPublicId);
  await blog.deleteOne();
  broadcastBlog("deleted", blog);
  return blog;
}
