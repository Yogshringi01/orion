// SOURCE:
// PRD FR-ID-01, FR-ID-02, FR-ID-06, FR-ID-07
// TRD 4.1, 4.3
// Implementation Plan Phase 2
// Task 2.2.1

const User = require('../models/User');
const { ADJECTIVES, NOUNS } = require('../utils/pseudonymWordLists');

function randomItem(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function randomTwoDigitNumber() {
  return Math.floor(Math.random() * 90) + 10;
}

function buildCandidate(adjective, noun, number, suffix = '') {
  const maxNounLength = Math.max(1, 20 - adjective.length - String(number).length - suffix.length);
  const trimmedNoun = noun.slice(0, maxNounLength);
  return `${adjective}${trimmedNoun}${number}${suffix}`.slice(0, 20);
}

function isValidPseudonym(candidate) {
  return /^[A-Za-z0-9]{4,20}$/.test(candidate);
}

async function generatePseudonym(maxAttempts = 5) {
  let lastCandidate = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const candidate = buildCandidate(randomItem(ADJECTIVES), randomItem(NOUNS), randomTwoDigitNumber());
    lastCandidate = candidate;

    if (!isValidPseudonym(candidate)) {
      continue;
    }

    const exists = await User.exists({ pseudonym: candidate });
    if (!exists) {
      if (attempt > 3) {
        console.warn(`Pseudonym generated after ${attempt} attempts`);
      }
      return candidate;
    }
  }

  for (let overflowAttempt = 1; overflowAttempt <= 100; overflowAttempt += 1) {
    const suffix = String(Math.floor(Math.random() * 10));
    const candidate = buildCandidate(randomItem(ADJECTIVES), randomItem(NOUNS), randomTwoDigitNumber(), suffix);

    if (!isValidPseudonym(candidate) || candidate === lastCandidate) {
      continue;
    }

    const exists = await User.exists({ pseudonym: candidate });
    if (!exists) {
      console.warn('Pseudonym generator used overflow collision handling');
      return candidate;
    }
  }

  throw new Error('Unable to generate unique pseudonym');
}

module.exports = {
  buildCandidate,
  generatePseudonym,
  isValidPseudonym
};
