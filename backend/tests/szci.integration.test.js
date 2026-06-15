// SOURCE:
// API Contracts section 4
// Testing Strategy 3.3
// Implementation Plan Phase 5

const express = require('express');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const LocationSZCI = require('../models/LocationSZCI');

jest.mock('../services/sziEngine', () => {
  const actual = jest.requireActual('../services/sziEngine');
  return {
    ...actual,
    scheduleRefresh: jest.fn()
  };
});

const { scheduleRefresh } = require('../services/sziEngine');
const szciRouter = require('../routes/szci');

function createApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/szci', szciRouter);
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
    body: await response.json()
  };
}

describe('SZCI API routes', () => {
  let serverInfo;
  const locationId = new mongoose.Types.ObjectId();

  beforeAll(async () => {
    serverInfo = await listen(createApp());
  });

  beforeEach(() => {
    scheduleRefresh.mockClear();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await new Promise(resolve => serverInfo.server.close(resolve));
    await mongoose.disconnect();
  });

  test('GET /api/szci/:locationId returns current infrastructure data', async () => {
    jest.spyOn(LocationSZCI, 'findOne').mockResolvedValue({
      locationId,
      szcScore: 8.1,
      dataCompleteness: 4,
      dataSource: 'overpass',
      components: {},
      lastRefreshed: new Date('2026-06-14T10:00:00.000Z')
    });

    const response = await request(serverInfo, `/api/szci/${locationId}`);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data).toEqual(
      expect.objectContaining({
        locationId: locationId.toString(),
        szcScore: 8.1,
        label: 'High infrastructure support'
      })
    );
    expect(JSON.stringify(response.body)).not.toContain('email');
    expect(JSON.stringify(response.body)).not.toContain('name');
  });

  test('GET /api/szci/:locationId returns 404 when no record exists', async () => {
    jest.spyOn(LocationSZCI, 'findOne').mockResolvedValue(null);

    const response = await request(serverInfo, `/api/szci/${locationId}`);

    expect(response.status).toBe(404);
    expect(response.body.error).toBe('No infrastructure data found for this location');
  });

  test('POST /api/szci/:locationId/refresh requires admin role', async () => {
    const userToken = jwt.sign({ userId: new mongoose.Types.ObjectId().toString() }, 'development_secret_change_me');

    const response = await request(serverInfo, `/api/szci/${locationId}/refresh`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${userToken}` }
    });

    expect(response.status).toBe(403);
    expect(scheduleRefresh).not.toHaveBeenCalled();
  });

  test('POST /api/szci/:locationId/refresh schedules async refresh for admins', async () => {
    const adminToken = jwt.sign(
      { userId: new mongoose.Types.ObjectId().toString(), role: 'admin' },
      'development_secret_change_me'
    );

    const response = await request(serverInfo, `/api/szci/${locationId}/refresh`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` }
    });

    expect(response.status).toBe(200);
    expect(response.body.data.message).toContain('SZCI refresh scheduled');
    expect(scheduleRefresh).toHaveBeenCalledWith(locationId.toString());
  });
});
