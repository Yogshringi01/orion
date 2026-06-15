// SOURCE:
// API Contracts section 2
// Testing Strategy 3.3
// Implementation Plan Phase 5

const express = require('express');
const mongoose = require('mongoose');
const Location = require('../models/Location');
const LocationSZCI = require('../models/LocationSZCI');

jest.mock('../services/sziEngine', () => {
  const actual = jest.requireActual('../services/sziEngine');
  return {
    ...actual,
    scheduleRefresh: jest.fn()
  };
});

const locationsRouter = require('../routes/locations');

function createApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/locations', locationsRouter);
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

async function request(serverInfo, path) {
  const response = await fetch(`${serverInfo.baseUrl}${path}`);
  return {
    status: response.status,
    body: await response.json()
  };
}

function buildLocation(locationId) {
  return {
    _id: locationId,
    name: 'Koramangala Metro Station',
    area: 'Koramangala',
    city: 'Bengaluru',
    type: 'metro_station',
    location: { type: 'Point', coordinates: [77.6167, 12.9352] },
    timeSlots: [
      { slot: 'morning', sti: null, category: 'unrated', ratingCount: 0 },
      { slot: 'afternoon', sti: null, category: 'unrated', ratingCount: 0 },
      { slot: 'evening', sti: 8, category: 'safe', ratingCount: 10 },
      { slot: 'night', sti: null, category: 'unrated', ratingCount: 0 }
    ],
    totalRatings: 10,
    overallSTI: 8,
    isVerified: true,
    tags: [],
    toObject() {
      return { ...this };
    }
  };
}

function buildSZCIOnlyLocation(locationId) {
  return {
    _id: locationId,
    name: 'Indiranagar 100 Feet Road',
    area: 'Indiranagar',
    city: 'Bengaluru',
    type: 'road',
    location: { type: 'Point', coordinates: [77.6412, 12.9784] },
    timeSlots: [
      { slot: 'morning', sti: null, category: 'unrated', ratingCount: 0 },
      { slot: 'afternoon', sti: null, category: 'unrated', ratingCount: 0 },
      { slot: 'evening', sti: null, category: 'unrated', ratingCount: 0 },
      { slot: 'night', sti: null, category: 'unrated', ratingCount: 0 }
    ],
    totalRatings: 0,
    overallSTI: null,
    isVerified: true,
    tags: [],
    toObject() {
      return { ...this };
    }
  };
}

describe('locations SZCI integration', () => {
  let serverInfo;
  const locationId = new mongoose.Types.ObjectId();

  beforeAll(async () => {
    serverInfo = await listen(createApp());
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await new Promise(resolve => serverInfo.server.close(resolve));
    await mongoose.disconnect();
  });

  test('GET /api/locations/:id appends SZCI data when present', async () => {
    jest.spyOn(Location, 'findById').mockResolvedValue(buildLocation(locationId));
    jest.spyOn(LocationSZCI, 'findOne').mockResolvedValue({
      szcScore: 7.5,
      dataCompleteness: 3,
      dataSource: 'overpass',
      components: {},
      lastRefreshed: new Date('2026-06-14T10:00:00.000Z')
    });

    const response = await request(serverInfo, `/api/locations/${locationId}`);

    expect(response.status).toBe(200);
    expect(response.body.data.szci).toEqual(
      expect.objectContaining({
        szcScore: 7.5,
        dataCompleteness: 3,
        dataSource: 'overpass'
      })
    );
  });

  test('GET /api/locations/:id returns szci null when no SZCI record exists', async () => {
    jest.spyOn(Location, 'findById').mockResolvedValue(buildLocation(locationId));
    jest.spyOn(LocationSZCI, 'findOne').mockResolvedValue(null);

    const response = await request(serverInfo, `/api/locations/${locationId}`);

    expect(response.status).toBe(200);
    expect(response.body.data.szci).toBeNull();
  });

  test('GET /api/locations/heatmap returns SZCI-only locations without safety category', async () => {
    const szciOnlyLocationId = new mongoose.Types.ObjectId();
    jest
      .spyOn(Location, 'find')
      .mockResolvedValue([buildLocation(locationId), buildSZCIOnlyLocation(szciOnlyLocationId)]);
    jest.spyOn(LocationSZCI, 'find').mockResolvedValue([
      {
        locationId: szciOnlyLocationId,
        szcScore: 7.2,
        dataCompleteness: 4,
        dataSource: 'overpass'
      }
    ]);

    const response = await request(serverInfo, '/api/locations/heatmap?slot=evening&city=Bengaluru');

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(2);
    expect(response.body.data[0]).toEqual(
      expect.objectContaining({
        _id: String(locationId),
        name: 'Koramangala Metro Station',
        sti: 8,
        category: 'safe',
        ratingCount: 10,
        szcScore: null,
        dataSource: 'community_only'
      })
    );
    expect(response.body.data[1]).toEqual(
      expect.objectContaining({
        _id: String(szciOnlyLocationId),
        name: 'Indiranagar 100 Feet Road',
        sti: null,
        category: null,
        ratingCount: 0,
        szcScore: 7.2,
        dataSource: 'szci_only'
      })
    );
  });

  test('GET /api/locations/heatmap rejects invalid slot values', async () => {
    const response = await request(serverInfo, '/api/locations/heatmap?slot=dawn');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      success: false,
      data: null,
      error: 'Invalid time slot'
    });
  });

  test('GET /api/locations/:id/composite returns all four slot scores', async () => {
    jest.spyOn(Location, 'findById').mockResolvedValue(buildLocation(locationId));
    jest.spyOn(LocationSZCI, 'findOne').mockResolvedValue({ szcScore: 6 });

    const response = await request(serverInfo, `/api/locations/${locationId}/composite`);

    expect(response.status).toBe(200);
    expect(response.body.data.timeSlots).toHaveLength(4);
    expect(response.body.data.timeSlots[2]).toEqual(
      expect.objectContaining({
        slot: 'evening',
        szcWeight: 0,
        dataSource: 'community_only',
        compositeScore: 8
      })
    );
  });
});
