// SOURCE:
// PRD FR-02, FR-04, FR-SZCI-06
// TRD 1.3, 6.1
// Implementation Plan Phase 1
// Task 1.1 Location schema baseline

const mongoose = require('mongoose');

const TimeSlotSTISchema = new mongoose.Schema(
  {
    slot: {
      type: String,
      enum: ['morning', 'afternoon', 'evening', 'night'],
      required: true
    },
    sti: {
      type: Number,
      min: 0,
      max: 10,
      default: null
    },
    category: {
      type: String,
      enum: ['safe', 'moderate', 'risky', 'unrated'],
      default: 'unrated'
    },
    ratingCount: {
      type: Number,
      default: 0,
      min: 0
    },
    avgLighting: {
      type: Number,
      min: 0,
      max: 10,
      default: null
    },
    avgCrowd: {
      type: Number,
      min: 0,
      max: 10,
      default: null
    },
    avgPolice: {
      type: Number,
      min: 0,
      max: 10,
      default: null
    },
    avgIncident: {
      type: Number,
      min: 0,
      max: 10,
      default: null
    },
    lastUpdated: {
      type: Date,
      default: null
    }
  },
  { _id: false }
);

const LocationSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200
    },
    area: {
      type: String,
      trim: true,
      default: ''
    },
    city: {
      type: String,
      trim: true,
      default: 'Bengaluru'
    },
    type: {
      type: String,
      enum: [
        'metro_station',
        'bus_stop',
        'market',
        'park',
        'road',
        'residential',
        'commercial',
        'other'
      ],
      default: 'other'
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        required: true,
        default: 'Point'
      },
      coordinates: {
        type: [Number],
        required: true,
        validate: {
          validator(value) {
            return Array.isArray(value) && value.length === 2;
          },
          message: 'Location coordinates must be [longitude, latitude]'
        }
      }
    },
    timeSlots: {
      type: [TimeSlotSTISchema],
      default: () => [
        { slot: 'morning' },
        { slot: 'afternoon' },
        { slot: 'evening' },
        { slot: 'night' }
      ]
    },
    totalRatings: {
      type: Number,
      default: 0,
      min: 0
    },
    overallSTI: {
      type: Number,
      min: 0,
      max: 10,
      default: null
    },
    isVerified: {
      type: Boolean,
      default: false
    },
    tags: {
      type: [String],
      default: []
    },
    szciLastRefreshed: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
);

LocationSchema.index({ location: '2dsphere' });
LocationSchema.index({ name: 'text', area: 'text' });
LocationSchema.index({ city: 1, 'timeSlots.slot': 1 });

module.exports = mongoose.model('Location', LocationSchema);
