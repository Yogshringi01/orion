// SOURCE:
// PRD FR-SZCI-01, FR-SZCI-03, FR-SZCI-06, FR-SZCI-09
// TRD 4.1, 6.1
// Implementation Plan Phase 1
// Task 1.4.1

const mongoose = require('mongoose');

const SZCIComponentSchema = new mongoose.Schema(
  {
    score: {
      type: Number,
      min: 0,
      max: 10,
      default: null
    },
    nearestMeters: {
      type: Number,
      default: null
    },
    count: {
      type: Number,
      default: 0,
      min: 0
    }
  },
  { _id: false }
);

const LocationSZCISchema = new mongoose.Schema(
  {
    locationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Location',
      required: true,
      unique: true,
      index: true
    },
    components: {
      policeProximity: { type: SZCIComponentSchema, default: () => ({}) },
      hospitalProximity: { type: SZCIComponentSchema, default: () => ({}) },
      transportProximity: { type: SZCIComponentSchema, default: () => ({}) },
      pharmacyAvailability: { type: SZCIComponentSchema, default: () => ({}) },
      allHoursStores: { type: SZCIComponentSchema, default: () => ({}) }
    },
    szcScore: {
      type: Number,
      min: 0,
      max: 10,
      default: null
    },
    dataCompleteness: {
      type: Number,
      min: 0,
      max: 5,
      default: 0
    },
    dataSource: {
      type: String,
      enum: ['overpass', 'google', 'manual', 'unavailable'],
      default: 'unavailable'
    },
    lastRefreshed: {
      type: Date,
      default: null,
      index: true
    },
    refreshError: {
      type: String,
      default: null
    },
    refreshAttempts: {
      type: Number,
      default: 0,
      min: 0
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('LocationSZCI', LocationSZCISchema);
