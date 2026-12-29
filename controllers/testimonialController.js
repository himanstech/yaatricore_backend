import { ApiError, asyncHandler } from "../utils/helpers.js";
import { testimonialService } from "../services/index.js";

export const listTestimonials = asyncHandler(async (req, res) => {
  const items = await testimonialService.listTestimonials(req.query, {
    isAdmin: Boolean(req.admin),
  });
  res.json({ success: true, count: items.length, data: items });
});

export const getTestimonial = asyncHandler(async (req, res) => {
  const item = await testimonialService.getTestimonialByIdentifier(req.params.id);
  res.json({ success: true, data: item });
});

export const createTestimonial = asyncHandler(async (req, res) => {
  const customerName = (req.body.customerName || req.body.name || "").trim();
  if (!req.body.quote || !customerName) {
    throw new ApiError(400, "quote and customerName are required.");
  }
  const item = await testimonialService.createTestimonial(req.body);
  res.status(201).json({
    success: true,
    message: `Testimonial saved (${item.eventTitle || "General"}).`,
    data: item,
  });
});

export const updateTestimonial = asyncHandler(async (req, res) => {
  const item = await testimonialService.updateTestimonial(req.params.id, req.body);
  res.json({ success: true, message: "Testimonial updated.", data: item });
});

export const deleteTestimonial = asyncHandler(async (req, res) => {
  await testimonialService.deleteTestimonial(req.params.id);
  res.json({ success: true, message: "Customer review removed." });
});
