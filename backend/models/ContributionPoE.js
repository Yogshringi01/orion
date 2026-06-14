// SOURCE:
// PRD FR-POE-01, FR-POE-02, FR-POE-03
// TRD 4.1, 9.1
// Implementation Plan Phase 1
// Task 1.5.1

const mongoose = require('mongoose');

const ContributionRecallAnswersSchema = new mongoose.Schema(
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

const ContributionPoESchema = new mongoose.Schema(
  {
    ratingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Rating',
      required: true,
      unique: true,
      index: true
    },
    userToken: {
      type: String,
      required: true,
      index: true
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
    dateScore: {
      type: Number,
      min: 0,
      max: 1,
      default: null
    },
    timeScore: {
      type: Number,
      min: 0,
      max: 1,
      default: null
    },
    recallScore: {
      type: Number,
      min: 0,
      max: 1,
      default: null
    },
    narrativeScore: {
      type: Number,
      min: 0,
      max: 1,
      default: null
    },
    ecs: {
      type: Number,
      min: 0,
      max: 1,
      default: 0.3
    },
    recallAnswers: {
      type: ContributionRecallAnswersSchema,
      default: () => ({})
    },
    createdAt: {
      type: Date,
      default: Date.now
    }
  },
  { timestamps: false }
);

module.exports = mongoose.model('ContributionPoE', ContributionPoESchema);
