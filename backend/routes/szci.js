// SOURCE:
// PRD FR-SZCI-06
// API Contracts section 4
// Decisions ADR-005
// Implementation Plan Phase 5

const express = require('express');
const mongoose = require('mongoose');
const LocationSZCI = require('../models/LocationSZCI');
const { requireUser } = require('../middleware/auth');
const {
  deriveSZCILabel,
  describeSZCI,
  scheduleRefresh
} = require('../services/sziEngine');

const router = express.Router();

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

function serializeSZCI(szci) {
  return {
    locationId: szci.locationId,
    szcScore: szci.szcScore,
    dataCompleteness: szci.dataCompleteness,
    dataSource: szci.dataSource,
    label: deriveSZCILabel(szci.szcScore),
    description: describeSZCI(szci.szcScore),
    components: szci.components,
    lastRefreshed: szci.lastRefreshed
  };
}

router.get('/:locationId', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.locationId)) {
      return res.status(404).json({
        success: false,
        data: null,
        error: 'No infrastructure data found for this location'
      });
    }

    const szci = await LocationSZCI.findOne({ locationId: req.params.locationId });
    if (!szci) {
      return res.status(404).json({
        success: false,
        data: null,
        error: 'No infrastructure data found for this location'
      });
    }

    return res.json({
      success: true,
      data: serializeSZCI(szci),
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

router.post('/:locationId/refresh', requireAdmin, async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.locationId)) {
    return res.status(404).json({
      success: false,
      data: null,
      error: 'Location not found'
    });
  }

  scheduleRefresh(req.params.locationId);
  return res.status(200).json({
    success: true,
    data: {
      message: `SZCI refresh scheduled for location ${req.params.locationId}`,
      locationId: req.params.locationId
    },
    error: null
  });
});

module.exports = router;
