// SOURCE:
// PRD FR-ID-01, FR-ID-03, FR-ID-04, FR-REP-01
// TRD 4.2, 6.1
// Implementation Plan Phase 1
// Task 1.1.1, 1.1.2

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const UserSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 50
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address']
    },
    password: {
      type: String,
      required: true,
      minlength: 6,
      select: false
    },
    avatar: {
      type: String,
      default: null
    },
    anonTokenHash: {
      type: String,
      default: null,
      select: false
    },
    isVerified: {
      type: Boolean,
      default: false
    },
    role: {
      type: String,
      enum: ['user', 'moderator', 'admin'],
      default: 'user'
    },
    lastLogin: {
      type: Date,
      default: null
    },
    pushSubscription: {
      endpoint: { type: String, default: null },
      keys: {
        p256dh: { type: String, default: null },
        auth: { type: String, default: null }
      }
    },
    notifPrefs: {
      pushEnabled: { type: Boolean, default: false },
      emailEnabled: { type: Boolean, default: false },
      stiDropAlerts: { type: Boolean, default: true },
      weeklyDigest: { type: Boolean, default: false },
      zoneAlerts: { type: Boolean, default: false },
      alertThreshold: { type: Number, default: 6, min: 0, max: 10 }
    },
    ratedLocationIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Location'
      }
    ],
    pseudonym: {
      type: String,
      trim: true,
      maxlength: 20,
      match: /^[A-Za-z0-9]+$/
    },
    reputationScore: {
      type: Number,
      default: 0,
      min: 0,
      max: 100
    },
    contributionCount: {
      type: Number,
      default: 0,
      min: 0
    },
    reputationLevel: {
      type: String,
      enum: [
        'new_contributor',
        'emerging_contributor',
        'trusted_contributor',
        'established_contributor',
        'anchor_contributor'
      ],
      default: 'new_contributor'
    }
  },
  { timestamps: true }
);

UserSchema.index({ pseudonym: 1 }, { unique: true, sparse: true });

UserSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password')) {
    return next();
  }

  try {
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
    return next();
  } catch (error) {
    return next(error);
  }
});

UserSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

UserSchema.methods.toSafeObject = function toSafeObject() {
  const obj = this.toObject();
  delete obj.password;
  delete obj.anonTokenHash;
  delete obj.pushSubscription;
  delete obj.email;
  delete obj.name;
  delete obj.notifPrefs;
  delete obj.ratedLocationIds;
  return obj;
};

UserSchema.methods.toPublicProfile = function toPublicProfile() {
  return {
    pseudonym: this.pseudonym,
    reputationLevel: this.reputationLevel,
    contributionCount: this.contributionCount
  };
};

module.exports = mongoose.model('User', UserSchema);
