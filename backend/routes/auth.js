// SOURCE:
// PRD FR-ID-01, FR-ID-03, FR-ID-04, FR-ID-06, FR-ID-07
// TRD 4.2, 8.2
// Implementation Plan Phase 2
// Task 2.3.1, 2.3.2, 2.3.3

const express = require('express');
const User = require('../models/User');
const pseudonymGenerator = require('../services/pseudonymGenerator');
const { hashToken, requireUser, signUserToken } = require('../middleware/auth');

const router = express.Router();

function buildAuthUser(user) {
  const safeUser = user.toSafeObject();
  return {
    _id: safeUser._id,
    pseudonym: safeUser.pseudonym,
    role: safeUser.role,
    reputationLevel: safeUser.reputationLevel,
    reputationScore: safeUser.reputationScore,
    contributionCount: safeUser.contributionCount,
    createdAt: safeUser.createdAt
  };
}

router.post('/signup', async (req, res) => {
  try {
    const { name, email, password, anonToken } = req.body;

    if (!name || name.trim().length < 2) {
      return res.status(400).json({ success: false, data: null, error: 'Name must be at least 2 characters' });
    }

    if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
      return res.status(400).json({ success: false, data: null, error: 'Valid email is required' });
    }

    if (!password || password.length < 6) {
      return res.status(400).json({ success: false, data: null, error: 'Password must be at least 6 characters' });
    }

    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ success: false, data: null, error: 'Email already registered' });
    }

    const user = new User({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password,
      pseudonym: await pseudonymGenerator.generatePseudonym()
    });

    if (anonToken) {
      user.anonTokenHash = hashToken(anonToken);
    }

    await user.save();
    const token = signUserToken(user._id.toString());

    return res.status(201).json({
      success: true,
      token,
      user: buildAuthUser(user)
    });
  } catch (error) {
    if (error && error.code === 11000) {
      return res.status(409).json({ success: false, data: null, error: 'Email already registered' });
    }

    return res.status(500).json({ success: false, data: null, error: 'Internal server error' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, data: null, error: 'Email and password are required' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
    if (!user) {
      return res.status(401).json({ success: false, data: null, error: 'Invalid credentials' });
    }

    const matches = await user.comparePassword(password);
    if (!matches) {
      return res.status(401).json({ success: false, data: null, error: 'Invalid credentials' });
    }

    user.lastLogin = new Date();
    await user.save();

    return res.status(200).json({
      success: true,
      token: signUserToken(user._id.toString()),
      user: buildAuthUser(user)
    });
  } catch (error) {
    return res.status(500).json({ success: false, data: null, error: 'Internal server error' });
  }
});

router.get('/me', requireUser, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({ success: false, data: null, error: 'User not found' });
    }

    return res.status(200).json({
      success: true,
      user: buildAuthUser(user)
    });
  } catch (error) {
    return res.status(500).json({ success: false, data: null, error: 'Internal server error' });
  }
});

module.exports = router;
