// SOURCE:
// API Contracts section 5
// Testing Strategy 3.4
// Implementation Plan Phase 6.1

const express = require('express');
const mongoose = require('mongoose');
const User = require('../models/User');
const profileRouter = require('../routes/profile');

function createApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/profile', profileRouter);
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

function expectNoPrivateFields(value) {
  const json = JSON.stringify(value);
  expect(json).not.toContain('email');
  expect(json).not.toContain('name');
  expect(json).not.toContain('password');
  expect(json).not.toContain('anonTokenHash');
  expect(json).not.toContain('pushSubscription');
  expect(json).not.toContain('reputationScore');
  expect(json).not.toContain('_id');
}

describe('profile route', () => {
  let serverInfo;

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

  test('GET /api/profile/:pseudonym returns exactly documented public fields', async () => {
    const user = new User({
      name: 'Private Name',
      email: 'private@example.com',
      password: 'password123',
      pseudonym: 'SafeFox21',
      reputationLevel: 'trusted_contributor',
      reputationScore: 52,
      contributionCount: 23,
      createdAt: new Date('2024-01-15T10:20:00.000Z')
    });

    jest.spyOn(User, 'findOne').mockResolvedValue(user);

    const response = await request(serverInfo, '/api/profile/SafeFox21');

    expect(response.status).toBe(200);
    expect(User.findOne).toHaveBeenCalledWith({ pseudonym: 'SafeFox21' });
    expect(Object.keys(response.body.data).sort()).toEqual([
      'contributionCount',
      'memberSince',
      'pseudonym',
      'reputationLevel',
      'reputationLevelLabel'
    ]);
    expect(response.body.data).toEqual({
      pseudonym: 'SafeFox21',
      reputationLevel: 'trusted_contributor',
      reputationLevelLabel: 'Trusted Contributor',
      contributionCount: 23,
      memberSince: '2024-01'
    });
    expectNoPrivateFields(response.body);
  });

  test('GET /api/profile/:pseudonym returns 404 for unknown contributor', async () => {
    jest.spyOn(User, 'findOne').mockResolvedValue(null);

    const response = await request(serverInfo, '/api/profile/DoesNotExist');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      success: false,
      data: null,
      error: 'Contributor not found'
    });
  });

  test('GET /api/profile/:pseudonym does not require auth', async () => {
    const user = new User({
      name: 'Private Name',
      email: 'anon@example.com',
      password: 'password123',
      pseudonym: 'AmberTrail88',
      reputationLevel: 'new_contributor',
      contributionCount: 0,
      createdAt: new Date('2025-04-01T00:00:00.000Z')
    });

    jest.spyOn(User, 'findOne').mockResolvedValue(user);

    const response = await request(serverInfo, '/api/profile/AmberTrail88');

    expect(response.status).toBe(200);
    expect(response.body.data.memberSince).toMatch(/^\d{4}-\d{2}$/);
    expectNoPrivateFields(response.body);
  });
});
