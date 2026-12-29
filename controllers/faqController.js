import { ApiError, asyncHandler } from "../utils/helpers.js";
import { faqService } from "../services/index.js";

export const listFaqs = asyncHandler(async (req, res) => {
  const { tabs, tabRecords, faqs, grouped } = await faqService.listFaqs(req.query, {
    isAdmin: Boolean(req.admin),
  });
  res.json({ success: true, tabs, tabRecords, count: faqs.length, data: faqs, grouped });
});

export const addFaqTab = asyncHandler(async (req, res) => {
  const name = String(req.body.name || "").trim();
  if (!name) throw new ApiError(400, "Tab name is required.");
  const tab = await faqService.addFaqTab(name, req.body.order);
  res.status(201).json({ success: true, message: `Added FAQ tab "${tab.name}".`, data: tab });
});

export const deleteFaqTab = asyncHandler(async (req, res) => {
  const name = decodeURIComponent(req.params.name);
  await faqService.deleteFaqTab(name, req.query.moveTo);
  res.json({ success: true, message: `FAQ tab "${name}" removed.` });
});

export const createFaq = asyncHandler(async (req, res) => {
  if (!req.body.q || !req.body.a) {
    throw new ApiError(400, "Question (q) and answer (a) are required.");
  }
  const faq = await faqService.createFaq(req.body);
  res.status(201).json({ success: true, message: `Saved FAQ in "${faq.tab}".`, data: faq });
});

export const updateFaq = asyncHandler(async (req, res) => {
  const faq = await faqService.updateFaq(req.params.id, req.body);
  res.json({ success: true, message: "FAQ updated.", data: faq });
});

export const deleteFaq = asyncHandler(async (req, res) => {
  await faqService.deleteFaq(req.params.id);
  res.json({ success: true, message: "Question & answer removed." });
});
