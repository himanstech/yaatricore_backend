import { asyncHandler } from "../utils/helpers.js";
import { cityService } from "../services/index.js";

export const listCities = asyncHandler(async (req, res) => {
  const includeInactive = Boolean(req.admin) && req.query.all !== "false";
  const cities = await cityService.listCities({ includeInactive });
  res.json({ success: true, count: cities.length, data: cities });
});

export const createCity = asyncHandler(async (req, res) => {
  const city = await cityService.createCity(req.body);
  res.status(201).json({
    success: true,
    message: `City "${city.name}" added.`,
    data: city,
  });
});

export const updateCity = asyncHandler(async (req, res) => {
  const city = await cityService.updateCity(req.params.id, req.body);
  res.json({
    success: true,
    message: `City "${city.name}" updated.`,
    data: city,
  });
});

export const deleteCity = asyncHandler(async (req, res) => {
  const city = await cityService.deleteCity(req.params.id);
  res.json({
    success: true,
    message: `City "${city.name}" removed.`,
  });
});
