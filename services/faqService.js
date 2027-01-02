import { Faq, FaqTab } from "../models/index.js";
import { ApiError, isValidObjectId } from "../utils/helpers.js";
import { emitAdmin, emitPublic } from "../config/socket.js";

export async function findFaqByIdentifier(identifier) {
  if (isValidObjectId(identifier)) {
    const byObjId = await Faq.findById(identifier);
    if (byObjId) return byObjId;
  }
  return Faq.findOne({ id: identifier });
}

export async function listFaqs({ tab, includeInactive } = {}, { isAdmin = false } = {}) {
  const tabDocs = await FaqTab.find().sort({ order: 1, name: 1 });
  const tabs = tabDocs.map((t) => t.name);

  const filter = {};
  if (!isAdmin || includeInactive !== "true") {
    filter.isActive = true;
  }
  if (tab && tab !== "All") filter.tab = tab;

  const faqs = await Faq.find(filter).sort({ tab: 1, order: 1, createdAt: 1 });
  const grouped = {};
  tabs.forEach((t) => {
    grouped[t] = [];
  });
  faqs.forEach((f) => {
    if (!grouped[f.tab]) grouped[f.tab] = [];
    grouped[f.tab].push(f);
  });

  return { tabs, tabRecords: tabDocs, faqs, grouped };
}

export async function addFaqTab(name, order) {
  const cleanName = String(name || "").trim();
  const existing = await FaqTab.findOne({ name: cleanName });
  if (existing) throw new ApiError(409, `FAQ tab "${cleanName}" already exists.`);
  const count = await FaqTab.countDocuments();
  const tab = await FaqTab.create({ name: cleanName, order: Number(order ?? count) });
  emitAdmin("faqTab:updated", { action: "added", tab: tab.toJSON() });
  emitPublic("faqTab:updated", { action: "added", tab: tab.toJSON() });
  return tab;
}

export async function deleteFaqTab(name, moveTo) {
  const tab = await FaqTab.findOne({ name });
  if (!tab) throw new ApiError(404, `FAQ tab "${name}" not found.`);
  if (name === "General") throw new ApiError(400, 'The "General" FAQ tab cannot be deleted.');

  await tab.deleteOne();
  if (moveTo) {
    await Faq.updateMany({ tab: name }, { $set: { tab: moveTo } });
  } else {
    await Faq.deleteMany({ tab: name });
  }
  emitAdmin("faqTab:updated", { action: "deleted", name, moveTo });
  emitPublic("faqTab:updated", { action: "deleted", name, moveTo });
  return tab;
}

export async function createFaq({ id, tab = "General", q, a, order, isActive = true }) {
  const tabExists = await FaqTab.exists({ name: tab });
  if (!tabExists) {
    const count = await FaqTab.countDocuments();
    await FaqTab.create({ name: tab, order: count });
  }
  const faqCount = await Faq.countDocuments({ tab });
  const faq = await Faq.create({
    id: id || `faq-${Date.now()}`,
    tab,
    q: String(q).trim(),
    a: String(a).trim(),
    order: Number(order ?? faqCount),
    isActive: Boolean(isActive),
  });
  emitAdmin("faq:updated", { action: "created", faq: faq.toJSON() });
  emitPublic("faq:updated", { action: "created", faq: faq.toJSON() });
  return faq;
}

export async function updateFaq(identifier, payload) {
  const faq = await findFaqByIdentifier(identifier);
  if (!faq) throw new ApiError(404, "FAQ not found.");

  if (payload.tab !== undefined) faq.tab = payload.tab;
  if (payload.q !== undefined) faq.q = String(payload.q).trim();
  if (payload.a !== undefined) faq.a = String(payload.a).trim();
  if (payload.order !== undefined) faq.order = Number(payload.order);
  if (payload.isActive !== undefined) faq.isActive = Boolean(payload.isActive);

  await faq.save();
  emitAdmin("faq:updated", { action: "updated", faq: faq.toJSON() });
  emitPublic("faq:updated", { action: "updated", faq: faq.toJSON() });
  return faq;
}

export async function deleteFaq(identifier) {
  const faq = await findFaqByIdentifier(identifier);
  if (!faq) throw new ApiError(404, "FAQ not found.");
  await faq.deleteOne();
  emitAdmin("faq:updated", { action: "deleted", id: faq.id });
  emitPublic("faq:updated", { action: "deleted", id: faq.id });
  return faq;
}
