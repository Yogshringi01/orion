// SOURCE:
// PRD FR-ID-01, FR-ID-02, FR-ID-07
// TRD 4.3
// Testing Strategy 2.2
// Task 2.2.1

const User = require('../models/User');
const { ADJECTIVES, NOUNS } = require('../utils/pseudonymWordLists');
const {
  buildCandidate,
  generatePseudonym,
  isValidPseudonym
} = require('../services/pseudonymGenerator');

describe('pseudonymGenerator', () => {
  let existsSpy;
  let warnSpy;

  beforeEach(() => {
    existsSpy = jest.spyOn(User, 'exists').mockResolvedValue(null);
    warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('word lists have at least 50 safe alphanumeric entries each', () => {
    expect(ADJECTIVES.length).toBeGreaterThanOrEqual(50);
    expect(NOUNS.length).toBeGreaterThanOrEqual(50);

    for (const word of [...ADJECTIVES, ...NOUNS]) {
      expect(word).toMatch(/^[A-Za-z0-9]+$/);
      expect(word).not.toMatch(/\s/);
    }
  });

  test('buildCandidate enforces alphanumeric max length', () => {
    const candidate = buildCandidate('Radiant', 'VeryLongNatureTrailName', 88);
    expect(candidate.length).toBeLessThanOrEqual(20);
    expect(candidate).toMatch(/^[A-Za-z0-9]+$/);
    expect(isValidPseudonym(candidate)).toBe(true);
  });

  test('generates valid pseudonyms with no spaces', async () => {
    const generated = [];

    for (let i = 0; i < 100; i += 1) {
      const pseudonym = await generatePseudonym();
      generated.push(pseudonym);
      expect(pseudonym).toMatch(/^[A-Za-z0-9]{4,20}$/);
      expect(pseudonym).not.toMatch(/\s/);
      expect(pseudonym.length).toBeLessThanOrEqual(20);
    }

    expect(new Set(generated).size).toBeGreaterThan(95);
  });

  test('checks database uniqueness before returning', async () => {
    const pseudonym = await generatePseudonym();
    expect(pseudonym).toMatch(/^[A-Za-z0-9]{4,20}$/);
    expect(existsSpy).toHaveBeenCalledWith({ pseudonym });
  });

  test('retries when collisions are found and logs warning after more than 3 attempts', async () => {
    existsSpy
      .mockResolvedValueOnce({ _id: 'one' })
      .mockResolvedValueOnce({ _id: 'two' })
      .mockResolvedValueOnce({ _id: 'three' })
      .mockResolvedValueOnce({ _id: 'four' })
      .mockResolvedValueOnce(null);

    const pseudonym = await generatePseudonym();

    expect(pseudonym).toMatch(/^[A-Za-z0-9]{4,20}$/);
    expect(existsSpy).toHaveBeenCalledTimes(5);
    expect(warnSpy).toHaveBeenCalledWith('Pseudonym generated after 5 attempts');
  });

  test('uses overflow collision handling after max attempts', async () => {
    existsSpy
      .mockResolvedValueOnce({ _id: 'one' })
      .mockResolvedValueOnce({ _id: 'two' })
      .mockResolvedValueOnce({ _id: 'three' })
      .mockResolvedValueOnce({ _id: 'four' })
      .mockResolvedValueOnce({ _id: 'five' })
      .mockResolvedValueOnce(null);

    const pseudonym = await generatePseudonym(5);

    expect(pseudonym).toMatch(/^[A-Za-z0-9]{4,20}$/);
    expect(existsSpy).toHaveBeenCalledTimes(6);
    expect(warnSpy).toHaveBeenCalledWith('Pseudonym generator used overflow collision handling');
  });
});
