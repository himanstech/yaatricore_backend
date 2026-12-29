import { ApiError, asyncHandler } from "../utils/helpers.js";
import { blogService } from "../services/index.js";

export const listBlogs = asyncHandler(async (req, res) => {
  const { blogs, total, page, totalPages } = await blogService.listBlogs(req.query, {
    isAdmin: Boolean(req.admin),
  });
  res.json({ success: true, count: blogs.length, total, page, totalPages, data: blogs });
});

export const getBlog = asyncHandler(async (req, res) => {
  const { blog, seo } = await blogService.getBlogByIdOrSlug(req.params.idOrSlug, {
    isAdmin: Boolean(req.admin),
  });
  res.json({ success: true, data: blog, seo });
});

export const createBlog = asyncHandler(async (req, res) => {
  if (!req.body.title) throw new ApiError(400, "Blog title is required.");
  const { blog, seo } = await blogService.createBlog(
    req.body,
    req.admin?.adminName || "Raghavendra Thakur"
  );
  res.status(201).json({ success: true, message: `Article saved as ${blog.status}.`, data: blog, seo });
});

export const updateBlog = asyncHandler(async (req, res) => {
  const { blog, seo } = await blogService.updateBlog(req.params.idOrSlug, req.body);
  res.json({ success: true, message: `Article saved as ${blog.status}.`, data: blog, seo });
});

export const changeBlogStatus = asyncHandler(async (req, res) => {
  const blog = await blogService.updateBlogStatus(req.params.idOrSlug, req.body.status);
  res.json({ success: true, message: `Post status updated to ${blog.status}.`, data: blog });
});

export const deleteBlog = asyncHandler(async (req, res) => {
  await blogService.deleteBlog(req.params.idOrSlug);
  res.json({ success: true, message: "The blog article was removed." });
});
