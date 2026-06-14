// SOURCE:
// PRD FR-01, FR-POE-01, FR-POE-02, FR-POE-03
// TRD 4.2, 9.1
// Implementation Plan Phase 1
// Task 1.2.1

const mongoose = require('mongoose');

const RecallAnswersSchema = new mongoose.Schema(
  {
    crowdLevel: {
      type: String,
      enum: ['low', 'medium', 'high', null],
      default: null
    },
    lightingCondition: {
      type: String,
      enum: ['well_lit', 'dim', 'dark', null],
      default: null
    },
    businessesOpen: {
      type: String,
      enum: ['yes', 'some', 'no', null],
      default: null
    },
    activityObserved: {
      type: String,
      enum: ['normal', 'unusual_crowd', 'deserted', 'other', null],
      default: null
    },
    additionalDetail: {
      type: String,
      maxlength: 200,
      default: ''
    }
  },
  { _id: false }
);

const ECSBreakdownSchema = new mongoose.Schema(
  {
    dateScore: { type: Number, min: 0, max: 1, default: null },
    timeScore: { type: Number, min: 0, max: 1, default: null },
    recallScore: { type: Number, min: 0, max: 1, default: null },
    narrativeScore: { type: Number, min: 0, max: 1, default: null }
  },
  { _id: false }
);

const RatingSchema = new mongoose.Schema(
  {
    locationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Location',
      required: true,
      index: true
    },
    userToken: {
      type: String,
      required: true,
      index: true
    },
    timeSlot: {
      type: String,
      enum: ['morning', 'afternoon', 'evening', 'night'],
      required: true
    },
    lighting: {
      type: Number,
      required: true,
      min: 1,
      max: 10
    },
    crowdBehavior: {
      type: Number,
      required: true,
      min: 1,
      max: 10
    },
    policeVisibility: {
      type: Number,
      required: true,
      min: 1,
      max: 10
    },
    incidentWeight: {
      type: Number,
      required: true,
      min: 0,
      max: 10
    },
    networkAvailability: {
      type: Number,
      min: 0,
      max: 10,
      default: null
    },
    rawSTI: {
      type: Number,
      min: 0,
      max: 10,
      default: null
    },
    comment: {
      type: String,
      maxlength: 500,
      default: ''
    },
    nlpAnalysis: {
      incidentType: { type: String, default: null },
      severity: { type: String, default: null },
      sentiment: { type: String, default: null },
      tags: { type: [String], default: [] },
      processedAt: { type: Date, default: null }
    },
    tags: {
      type: [String],
      default: []
    },
    trsAtSubmission: {
      type: Number,
      default: 0.5,
      min: 0,
      max: 1
    },
    isIncluded: {
      type: Boolean,
      default: true
    },
    submittedAt: {
      type: {
        type: String,
        enum: ['Point'],
        default: undefined
      },
      coordinates: {
        type: [Number],
        default: undefined
      }
    },
    visitDate: {
      type: Date,
      default: null
    },
    visitTimeSlot: {
      type: String,
      enum: ['morning', 'afternoon', 'evening', 'night', null],
      default: null
    },
    recallAnswers: {
      type: RecallAnswersSchema,
      default: () => ({})
    },
    ecs: {
      type: Number,
      default: 0.3,
      min: 0,
      max: 1
    },
    ecsBreakdown: {
      type: ECSBreakdownSchema,
      default: () => ({
        dateScore: null,
        timeScore: null,
        recallScore: null,
        narrativeScore: null
      })
    }
  },
  {
    timestamps: { createdAt: true, updatedAt: false }
  }
);

RatingSchema.index({ locationId: 1, userToken: 1, timeSlot: 1, createdAt: -1 });

RatingSchema.pre('save', function computeRawSTI(next) {
  const raw =
    0.3 * this.lighting +
    0.3 * this.crowdBehavior +
    0.2 * this.policeVisibility +
    0.2 * (10 - this.incidentWeight);

  this.rawSTI = Math.round(Math.max(0, Math.min(10, raw)) * 10) / 10;
  next();
});

module.exports = mongoose.model('Rating', RatingSchema);
