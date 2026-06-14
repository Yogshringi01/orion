// SOURCE:
// PRD FR-03, FR-POE-05, FR-REP-01, TR-03
// TRD 4.2, 6.1
// Implementation Plan Phase 1
// Task 1.3.1

const mongoose = require('mongoose');

const UserTrustSchema = new mongoose.Schema(
  {
    tokenHash: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    trs: {
      type: Number,
      default: 0.5,
      min: 0.1,
      max: 0.98
    },
    totalRatings: {
      type: Number,
      default: 0,
      min: 0
    },
    consensusMatches: {
      type: Number,
      default: 0,
      min: 0
    },
    flaggedRatings: {
      type: Number,
      default: 0,
      min: 0
    },
    isFlagged: {
      type: Boolean,
      default: false
    },
    flagReason: {
      type: String,
      default: null
    },
    lastActivity: {
      type: Date,
      default: Date.now
    },
    avgECS: {
      type: Number,
      default: 0.3,
      min: 0,
      max: 1
    },
    ecsWeightedContributions: {
      type: Number,
      default: 0
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
      sparse: true
    }
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

UserTrustSchema.methods.recomputeTRS = function recomputeTRS() {
  if (this.totalRatings < 3) {
    this.trs = 0.5;
    return;
  }

  const consensusRatio = this.consensusMatches / this.totalRatings;
  const ecsBonus = this.avgECS > 0.6 ? (this.avgECS - 0.6) * 0.25 : 0;
  this.trs = Math.max(0.1, Math.min(0.98, consensusRatio + ecsBonus));
  this.isFlagged = this.trs < 0.3 && this.totalRatings >= 5;
};

module.exports = mongoose.model('UserTrust', UserTrustSchema);
