// SOURCE:
// PRD FR-11
// TRD 1.3, 6.1
// Implementation Plan Phase 1
// Task STIHistory baseline creation; FROZEN after creation

const mongoose = require('mongoose');

const STIHistorySchema = new mongoose.Schema({
  locationId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Location',
    required: true,
    index: true
  },
  timeSlot: {
    type: String,
    enum: ['morning', 'afternoon', 'evening', 'night'],
    required: true
  },
  sti: {
    type: Number,
    min: 0,
    max: 10,
    required: true
  },
  category: {
    type: String,
    enum: ['safe', 'moderate', 'risky', 'unrated'],
    required: true
  },
  ratingCount: {
    type: Number,
    min: 0,
    required: true
  },
  recordedAt: {
    type: Date,
    default: Date.now,
    index: true
  }
});

STIHistorySchema.index({ locationId: 1, timeSlot: 1, recordedAt: -1 });

module.exports = mongoose.model('STIHistory', STIHistorySchema);
