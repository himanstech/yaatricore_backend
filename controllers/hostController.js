import { ApiError, asyncHandler } from "../utils/helpers.js";
import { hostService } from "../services/index.js";

export const listHosts = asyncHandler(async (req, res) => {
  const hosts = await hostService.listHosts(req.query, { isAdmin: Boolean(req.admin) });
  res.json({ success: true, count: hosts.length, data: hosts });
});

export const getHost = asyncHandler(async (req, res) => {
  const host = await hostService.getHostByIdentifier(req.params.id, {
    isAdmin: Boolean(req.admin),
  });
  res.json({ success: true, data: host });
});

export const createHost = asyncHandler(async (req, res) => {
  if (!String(req.body.name || "").trim()) {
    throw new ApiError(400, "Host name is required.");
  }
  const host = await hostService.createHost(req.body);
  res.status(201).json({
    success: true,
    message: `Host "${host.name}" added.`,
    data: host,
  });
});

export const updateHost = asyncHandler(async (req, res) => {
  const host = await hostService.updateHost(req.params.id, req.body);
  res.json({
    success: true,
    message: `Host "${host.name}" updated.`,
    data: host,
  });
});

export const deleteHost = asyncHandler(async (req, res) => {
  const host = await hostService.deleteHost(req.params.id);
  res.json({
    success: true,
    message: `Host "${host.name}" removed.`,
  });
});
