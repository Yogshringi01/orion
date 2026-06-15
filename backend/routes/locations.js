// SOURCE:
// PRD FR-SZCI-04 through FR-SZCI-09
// API Contracts section 2
// App Flow 6 and 9
// Implementation Plan Phase 5

const express = require('express');
const mongoose = require('mongoose');
const Location = require('../models/Location');
const LocationSZCI = require('../models/LocationSZCI');
const { requireUser } = require('../middleware/auth');
const { computeCompositeScore, scheduleRefresh } = require('../services/sziEngine');

const router = express.Router();
const TIME_SLOTS = ['morning', 'afternoon', 'evening', 'night'];

function getCurrentTimeSlot(date = new Date()) {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 21) return 'evening';
  return 'night';
}

function requireAdmin(req, res, next) {
  return requireUser(req, res, () => {
    if (req.userRole !== 'admin') {
      return res.status(403).json({
        success: false,
        data: null,
        error: 'Insufficient permissions'
      });
    }
    return next();
  });
}

function serializeLocation(location, szci = null) {
  const obj = typeof location.toObject === 'function' ? location.toObject() : location;
  return {
    ...obj,
    szci: szci
      ? {
          szcScore: szci.szcScore,
          dataCompleteness: szci.dataCompleteness,
          dataSource: szci.dataSource,
          components: szci.components,
          lastRefreshed: szci.lastRefreshed
        }
      : null
  };
}

function serializeHeatmapLocation(location, slotName, szci = null) {
  const obj = typeof location.toObject === 'function' ? location.toObject() : location;
  const slot = (obj.timeSlots || []).find(item => item.slot === slotName) || {};
  const hasCommunitySTI = Number.isFinite(slot.sti);
  const hasSZCI = !hasCommunitySTI && szci && szci.szcScore !== null;

  return {
    _id: obj._id,
    name: obj.name,
    location: obj.location,
    sti: hasCommunitySTI ? slot.sti : null,
    category: hasCommunitySTI ? slot.category : null,
    ratingCount: slot.ratingCount || 0,
    szcScore: hasSZCI ? szci.szcScore : null,
    dataSource: hasCommunitySTI ? 'community_only' : hasSZCI ? 'szci_only' : 'none'
  };
}

router.get('/heatmap', async (req, res) => {
  try {
    const slot = req.query.slot || getCurrentTimeSlot();
    if (!TIME_SLOTS.includes(slot)) {
      return res.status(400).json({
        success: false,
        data: null,
        error: 'Invalid time slot'
      });
    }

    const city = req.query.city || 'Bengaluru';
    const locations = await Location.find({ city });
    const locationIds = locations.map(location => location._id);
    const szciRecords = await LocationSZCI.find({ locationId: { $in: locationIds } });
    const szciByLocationId = new Map(
      szciRecords.map(record => [String(record.locationId), record])
    );

    return res.json({
      success: true,
      data: locations.map(location =>
        serializeHeatmapLocation(location, slot, szciByLocationId.get(String(location._id)))
      ),
      error: null
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      data: null,
      error: 'Internal server error'
    });
  }
});

router.get('/:id/composite', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ success: false, data: null, error: 'Location not found' });
    }

    const timeSlots = await Promise.all(
      TIME_SLOTS.map(slot => computeCompositeScore(req.params.id, slot))
    );
    const szcScore = timeSlots.find(slot => slot.szcScore !== null)?.szcScore || null;

    return res.json({
      success: true,
      data: {
        locationId: req.params.id,
        szcScore,
        timeSlots
      },
      error: null
    });
  } catch (error) {
    if (error.message === 'Location not found') {
      return res.status(404).json({ success: false, data: null, error: 'Location not found' });
    }
    return res.status(500).json({
      success: false,
      data: null,
      error: 'Internal server error'
    });
  }
});

router.get('/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ success: false, data: null, error: 'Location not found' });
    }

    const location = await Location.findById(req.params.id);
    if (!location) {
      return res.status(404).json({ success: false, data: null, error: 'Location not found' });
    }

    const szci = await LocationSZCI.findOne({ locationId: req.params.id });
    return res.json({
      success: true,
      data: serializeLocation(location, szci),
      error: null
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      data: null,
      error: 'Internal server error'
    });
  }
});

router.post('/', requireAdmin, async (req, res) => {
  try {
    const location = new Location(req.body);
    await location.save();
    scheduleRefresh(location._id);

    return res.status(201).json({
      success: true,
      data: serializeLocation(location, null),
      error: null
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      data: null,
      error: error.message
    });
  }
});

module.exports = router;
