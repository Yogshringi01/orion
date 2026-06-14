// SOURCE:
// PRD FR-09, FR-10, PR-03
// TRD 1.4, 4.3, 7
// Implementation Plan Phase 2
// Task 2.3.1, 2.3.3

const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'development_secret_change_me';

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function signUserToken(userId) {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: '30d' });
}

function signAnonToken(anonId) {
  return jwt.sign({ anonId }, JWT_SECRET, { expiresIn: '90d' });
}

function issueAnonymousToken(req, res) {
  const anonId = crypto.randomUUID();
  const token = signAnonToken(anonId);
  res.set('X-Auth-Token', token);
  req.userId = null;
  req.userRole = 'anonymous';
  req.userToken = hashToken(token);
  req.isNewToken = true;
  return token;
}

function authMiddleware(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    issueAnonymousToken(req, res);
    return next();
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.userToken = hashToken(token);
    req.isNewToken = false;

    if (decoded.userId) {
      req.userId = decoded.userId;
      req.userRole = decoded.role || 'user';
    } else {
      req.userId = null;
      req.userRole = 'anonymous';
    }

    return next();
  } catch (error) {
    issueAnonymousToken(req, res);
    return next();
  }
}

function requireUser(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({
      success: false,
      data: null,
      error: 'Authentication required'
    });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    if (!decoded.userId) {
      return res.status(401).json({
        success: false,
        data: null,
        error: 'Authentication required'
      });
    }

    req.userId = decoded.userId;
    req.userRole = decoded.role || 'user';
    req.userToken = hashToken(token);
    req.isNewToken = false;
    return next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      data: null,
      error: 'Invalid or expired token'
    });
  }
}

module.exports = {
  authMiddleware,
  hashToken,
  issueAnonymousToken,
  requireUser,
  signAnonToken,
  signUserToken
};
