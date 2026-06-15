// SOURCE:
// PRD FR-01, FR-POE-01, FR-POE-02, FR-POE-06
// TRD 8.2, 9.1
// Testing Strategy 3.2
// Task 3.2.1 through 3.2.4

const express = require('express');
const mongoose = require('mongoose');
const Rating = require('../models/Rating');
const Location = require('../models/Location');
const ContributionPoE = require('../models/ContributionPoE');

jest.mock('../utils/stiEngine', () => ({
  scheduleRatingTrustUpdate: jest.fn()
}));

const { scheduleRatingTrustUpdate } = require('../utils/stiEngine');
const ratingsRouter = require('../routes/ratings');

function createApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/ratings', ratingsRouter);
  return app;
}

function listen(app) {
  return new Promise(resolve => {
    const server = app.listen(0, () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

async function request(serverInfo, path, options = {}) {
  const response = await fetch(`${serverInfo.baseUrl}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    },
    ...options
  });

  return {
    status: response.status,
    headers: response.headers,
    body: await response.json()
  };
}

function expectNoPrivateFields(value) {
  const json = JSON.stringify(value);
  expect(json).not.toContain('email');
  expect(json).not.toContain('name');
  expect(json).not.toContain('password');
  expect(json).not.toContain('anonTokenHash');
  expect(json).not.toContain('recallAnswers');
  expect(json).not.toContain('ecsBreakdown');
}

describe('ratings route PoE integration', () => {
  let serverInfo;
  const locationId = new mongoose.Types.ObjectId();

  beforeAll(async () => {
    serverInfo = await listen(createApp());
  });

  beforeEach(() => {
    scheduleRatingTrustUpdate.mockClear();
    jest.spyOn(Date, 'now').mockReturnValue(new Date('2026-06-14T12:00:00.000Z').getTime());
    jest.spyOn(Location, 'findById').mockResolvedValue({
      _id: locationId,
      name: 'Koramangala Metro Station'
    });
    jest.spyOn(Rating, 'findOne').mockResolvedValue(null);
    jest.spyOn(ContributionPoE, 'create').mockResolvedValue({});
    jest.spyOn(Rating.prototype, 'save').mockImplementation(async function saveMock() {
      if (!this._id) {
        this._id = new mongoose.Types.ObjectId();
      }
      const raw =
        0.3 * this.lighting +
        0.3 * this.crowdBehavior +
        0.2 * this.policeVisibility +
        0.2 * (10 - this.incidentWeight);
      this.rawSTI = Math.round(raw * 10) / 10;
      return this;
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await new Promise(resolve => serverInfo.server.close(resolve));
    await mongoose.disconnect();
  });

  test('minimal rating without PoE succeeds with ECS baseline and anon token', async () => {
    const response = await request(serverInfo, '/api/ratings', {
      method: 'POST',
      body: JSON.stringify({
        locationId: locationId.toString(),
        timeSlot: 'evening',
        lighting: 7,
        crowdBehavior: 6,
        policeVisibility: 5,
        incidentWeight: 2
      })
    });

    expect(response.status).toBe(201);
    expect(response.headers.get('x-auth-token')).toBeTruthy();
    expect(response.body.data.ecs).toBe(0.3);
    expect(response.body.data.rawSTI).toBe(6.5);
    expect(response.body.data.isNewToken).toBe(true);
    expect(ContributionPoE.create).toHaveBeenCalledWith(
      expect.objectContaining({ ecs: 0.3 })
    );
    expect(scheduleRatingTrustUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ ecs: 0.3 }),
      null
    );
    expectNoPrivateFields(response.body);
  });

  test('full PoE rating computes ECS server-side and ignores client-provided ecs', async () => {
    const response = await request(serverInfo, '/api/ratings', {
      method: 'POST',
      body: JSON.stringify({
        locationId: locationId.toString(),
        timeSlot: 'evening',
        lighting: 8,
        crowdBehavior: 8,
        policeVisibility: 7,
        incidentWeight: 1,
        comment: 'Well lit station entrance with open stores and regular foot traffic during my evening visit.',
        visitDate: '2026-06-14',
        visitTimeSlot: 'evening',
        recallAnswers: {
          crowdLevel: 'medium',
          lightingCondition: 'well_lit',
          businessesOpen: 'yes',
          activityObserved: 'normal',
          additionalDetail: 'Police patrol near station entrance'
        },
        ecs: 0.01
      })
    });

    expect(response.status).toBe(201);
    expect(response.body.data.ecs).toBeGreaterThan(0.7);
    expect(response.body.data.ecs).not.toBe(0.01);
    expect(ContributionPoE.create).toHaveBeenCalledWith(
      expect.objectContaining({
        ecs: response.body.data.ecs,
        recallAnswers: expect.objectContaining({ crowdLevel: 'medium' })
      })
    );
    expectNoPrivateFields(response.body);
  });

  test('future visitDate returns 400', async () => {
    const response = await request(serverInfo, '/api/ratings', {
      method: 'POST',
      body: JSON.stringify({
        locationId: locationId.toString(),
        timeSlot: 'evening',
        lighting: 7,
        crowdBehavior: 6,
        policeVisibility: 5,
        incidentWeight: 2,
        visitDate: '2026-06-15'
      })
    });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe('Visit date cannot be in the future');
  });

  test('invalid rating factor returns 400', async () => {
    const response = await request(serverInfo, '/api/ratings', {
      method: 'POST',
      body: JSON.stringify({
        locationId: locationId.toString(),
        timeSlot: 'evening',
        lighting: 11,
        crowdBehavior: 6,
        policeVisibility: 5,
        incidentWeight: 2
      })
    });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe('lighting must be between 1 and 10');
  });

  test('duplicate location and slot within cooldown returns 429', async () => {
    Rating.findOne.mockResolvedValue({ _id: new mongoose.Types.ObjectId() });

    const response = await request(serverInfo, '/api/ratings', {
      method: 'POST',
      body: JSON.stringify({
        locationId: locationId.toString(),
        timeSlot: 'evening',
        lighting: 7,
        crowdBehavior: 6,
        policeVisibility: 5,
        incidentWeight: 2
      })
    });

    expect(response.status).toBe(429);
  });

  test('ContributionPoE failure is non-fatal', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    ContributionPoE.create.mockRejectedValue(new Error('audit write failed'));

    const response = await request(serverInfo, '/api/ratings', {
      method: 'POST',
      body: JSON.stringify({
        locationId: locationId.toString(),
        timeSlot: 'evening',
        lighting: 7,
        crowdBehavior: 6,
        policeVisibility: 5,
        incidentWeight: 2
      })
    });

    expect(response.status).toBe(201);
    expect(console.error).toHaveBeenCalledWith(
      'ContributionPoE creation failed',
      expect.objectContaining({ error: 'audit write failed' })
    );
  });
});
