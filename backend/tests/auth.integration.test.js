// SOURCE:
// PRD FR-ID-01, FR-ID-03, FR-ID-04, FR-ID-06, FR-ID-07
// TRD 4.3, 8.2
// Testing Strategy 3.1
// Task 2.3.1, 2.3.2, 2.3.3

const express = require('express');
const mongoose = require('mongoose');
const User = require('../models/User');
const authRouter = require('../routes/auth');
const { signUserToken } = require('../middleware/auth');
const pseudonymGenerator = require('../services/pseudonymGenerator');

function createApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRouter);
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
}

describe('auth route pseudonym integration', () => {
  let serverInfo;
  let saveSpy;

  beforeAll(async () => {
    serverInfo = await listen(createApp());
  });

  beforeEach(() => {
    jest.spyOn(pseudonymGenerator, 'generatePseudonym').mockResolvedValue('SafeFox21');
    jest.spyOn(User, 'exists').mockResolvedValue(null);
    jest.spyOn(User, 'findOne').mockResolvedValue(null);
    jest.spyOn(User, 'findById').mockResolvedValue(null);
    saveSpy = jest.spyOn(User.prototype, 'save').mockImplementation(async function saveMock() {
      if (!this._id) {
        this._id = new mongoose.Types.ObjectId();
      }
      if (!this.createdAt) {
        this.createdAt = new Date('2026-06-14T00:00:00.000Z');
      }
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

  test('signup generates pseudonym and hides private fields', async () => {
    const response = await request(serverInfo, '/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Priya Sharma',
        email: 'priya@example.com',
        password: 'secret123',
        pseudonym: 'UserChosen99'
      })
    });

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.user.pseudonym).toBe('SafeFox21');
    expect(response.body.user.role).toBe('user');
    expect(response.body.user.reputationLevel).toBe('new_contributor');
    expect(response.body.user.reputationScore).toBe(0);
    expect(response.body.user.contributionCount).toBe(0);
    expect(response.body.user.createdAt).toBeTruthy();
    expect(pseudonymGenerator.generatePseudonym).toHaveBeenCalledTimes(1);
    expect(saveSpy.mock.instances[0].pseudonym).toBe('SafeFox21');
    expectNoPrivateFields(response.body.user);
  });

  test('signup stores only hashed anon token when provided', async () => {
    const response = await request(serverInfo, '/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Sanya Rao',
        email: 'sanya@example.com',
        password: 'secret123',
        anonToken: 'raw-anon-token'
      })
    });

    expect(response.status).toBe(201);
    expect(saveSpy.mock.instances[0].anonTokenHash).not.toBe('raw-anon-token');
    expect(saveSpy.mock.instances[0].anonTokenHash).toMatch(/^[a-f0-9]{64}$/);
    expectNoPrivateFields(response.body.user);
  });

  test('signup returns 409 for duplicate email', async () => {
    User.findOne.mockResolvedValue({
      _id: new mongoose.Types.ObjectId(),
      email: 'priya@example.com'
    });

    const response = await request(serverInfo, '/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Priya Sharma',
        email: 'priya@example.com',
        password: 'secret123'
      })
    });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      success: false,
      data: null,
      error: 'Email already registered'
    });
  });

  test('login validates credentials, includes pseudonym, and hides private fields', async () => {
    const user = new User({
      _id: new mongoose.Types.ObjectId(),
      name: 'Meera',
      email: 'meera@example.com',
      password: 'hashed-password',
      pseudonym: 'AmberTrail88',
      reputationLevel: 'trusted_contributor',
      reputationScore: 52,
      contributionCount: 23
    });
    user.comparePassword = jest.fn().mockResolvedValue(true);

    User.findOne.mockReturnValue({
      select: jest.fn().mockResolvedValue(user)
    });

    const response = await request(serverInfo, '/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'meera@example.com',
        password: 'secret123'
      })
    });

    expect(response.status).toBe(200);
    expect(response.body.user.pseudonym).toBe('AmberTrail88');
    expect(response.body.user.reputationLevel).toBe('trusted_contributor');
    expect(response.body.user.reputationScore).toBe(52);
    expect(response.body.user.contributionCount).toBe(23);
    expectNoPrivateFields(response.body.user);
  });

  test('/me returns authenticated safe user with pseudonym', async () => {
    const userId = new mongoose.Types.ObjectId();
    const user = new User({
      _id: userId,
      name: 'Priya',
      email: 'priya@example.com',
      password: 'hashed-password',
      pseudonym: 'JadeRiver34',
      reputationLevel: 'emerging_contributor',
      reputationScore: 34,
      contributionCount: 8
    });
    user.createdAt = new Date('2026-06-14T00:00:00.000Z');
    User.findById.mockResolvedValue(user);

    const response = await request(serverInfo, '/api/auth/me', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${signUserToken(userId.toString())}`
      }
    });

    expect(response.status).toBe(200);
    expect(response.body.user.pseudonym).toBe('JadeRiver34');
    expect(response.body.user.reputationLevel).toBe('emerging_contributor');
    expect(response.body.user.reputationScore).toBe(34);
    expect(response.body.user.contributionCount).toBe(8);
    expectNoPrivateFields(response.body.user);
  });

  test('/me rejects missing user token', async () => {
    const response = await request(serverInfo, '/api/auth/me', { method: 'GET' });

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
    expectNoPrivateFields(response.body);
  });
});
