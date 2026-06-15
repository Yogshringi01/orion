// SOURCE:
// PRD FR-01, FR-POE-01, FR-POE-02, FR-POE-06, FR-POE-07
// TRD 4.2, 8.2, 9.1
// Implementation Plan Phase 3
// Task 3.2.1, 3.2.2, 3.2.3, 3.2.4

const express = require('express');
const mongoose = require('mongoose');
const Rating = require('../models/Rating');
const Location = require('../models/Location');
const ContributionPoE = require('../models/ContributionPoE');
const { authMiddleware } = require('../middleware/auth');
const { computeECS, validatePoEDates } = require('../services/poeEngine');
const { scheduleRatingTrustUpdate } = require('../utils/stiEngine');

const router = express.Router();
const VALID_TIME_SLOTS = ['morning', 'afternoon', 'evening', 'night'];
const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

function isNumberInRange(value, min, max) {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

function validateRatingBody(body) {
  if (!mongoose.Types.ObjectId.isValid(body.locationId)) {
    return 'Valid locationId is required';
  }

  if (!VALID_TIME_SLOTS.includes(body.timeSlot)) {
    return 'timeSlot must be morning, afternoon, evening, or night';
  }

  if (!isNumberInRange(body.lighting, 1, 10)) {
    return 'lighting must be between 1 and 10';
  }

  if (!isNumberInRange(body.crowdBehavior, 1, 10)) {
    return 'crowdBehavior must be between 1 and 10';
  }

  if (!isNumberInRange(body.policeVisibility, 1, 10)) {
    return 'policeVisibility must be between 1 and 10';
  }

  if (!isNumberInRange(body.incidentWeight, 0, 10)) {
    return 'incidentWeight must be between 0 and 10';
  }

  if (body.networkAvailability != null && !isNumberInRange(body.networkAvailability, 0, 10)) {
    return 'networkAvailability must be between 0 and 10';
  }

  if (body.comment != null && String(body.comment).length > 500) {
    return 'comment must be 500 characters or fewer';
  }

  if (body.visitTimeSlot != null && !VALID_TIME_SLOTS.includes(body.visitTimeSlot)) {
    return 'visitTimeSlot must be morning, afternoon, evening, or night';
  }

  return null;
}

router.post('/', authMiddleware, async (req, res) => {
  try {
    const validationError = validateRatingBody(req.body);
    if (validationError) {
      return res.status(400).json({ success: false, data: null, error: validationError });
    }

    const {
      locationId,
      timeSlot,
      lighting,
      crowdBehavior,
      policeVisibility,
      incidentWeight,
      networkAvailability,
      comment = '',
      tags = [],
      visitDate,
      visitTimeSlot,
      recallAnswers
    } = req.body;

    let parsedVisitDate = null;
    if (visitDate) {
      const dateValidation = validatePoEDates(visitDate);
      if (!dateValidation.valid) {
        return res.status(400).json({ success: false, data: null, error: dateValidation.error });
      }
      parsedVisitDate = new Date(visitDate);
    }

    const location = await Location.findById(locationId);
    if (!location) {
      return res.status(404).json({ success: false, data: null, error: 'Location not found' });
    }

    const duplicateWindowStart = new Date(Date.now() - SIX_HOURS_MS);
    const duplicateRating = await Rating.findOne({
      locationId,
      userToken: req.userToken,
      timeSlot,
      createdAt: { $gte: duplicateWindowStart }
    });

    if (duplicateRating) {
      return res.status(429).json({
        success: false,
        data: null,
        error: "You've already rated this location during this time slot recently. Please try again later."
      });
    }

    const { ecs, ecsBreakdown } = computeECS({
      visitDate: parsedVisitDate,
      visitTimeSlot,
      timeSlot,
      recallAnswers,
      comment
    });

    const rating = new Rating({
      locationId,
      userToken: req.userToken,
      timeSlot,
      lighting,
      crowdBehavior,
      policeVisibility,
      incidentWeight,
      networkAvailability,
      comment,
      tags,
      visitDate: parsedVisitDate,
      visitTimeSlot: visitTimeSlot || null,
      recallAnswers: recallAnswers || {},
      ecs,
      ecsBreakdown
    });

    await rating.save();

    try {
      await ContributionPoE.create({
        ratingId: rating._id,
        userToken: req.userToken,
        visitDate: rating.visitDate,
        visitTimeSlot: rating.visitTimeSlot,
        dateScore: rating.ecsBreakdown.dateScore,
        timeScore: rating.ecsBreakdown.timeScore,
        recallScore: rating.ecsBreakdown.recallScore,
        narrativeScore: rating.ecsBreakdown.narrativeScore,
        ecs: rating.ecs,
        recallAnswers: rating.recallAnswers
      });
    } catch (error) {
      console.error('ContributionPoE creation failed', {
        ratingId: rating._id && rating._id.toString(),
        error: error.message
      });
    }

    scheduleRatingTrustUpdate(rating, req.userId || null);

    return res.status(201).json({
      success: true,
      message: 'Rating submitted successfully',
      data: {
        ratingId: rating._id,
        rawSTI: rating.rawSTI,
        ecs: rating.ecs,
        locationName: location.name,
        timeSlot: rating.timeSlot,
        isNewToken: Boolean(req.isNewToken)
      }
    });
  } catch (error) {
    return res.status(500).json({ success: false, data: null, error: 'Internal server error' });
  }
});

module.exports = router;
