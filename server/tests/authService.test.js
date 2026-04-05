const mongoose = require('mongoose');
const express = require('express');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

const { auth } = require('../src/middlewares/auth');
const { User } = require('../src/models/User');
const { Roles, UserStatus } = require('../src/utils/constants');

let mongo;

const testApp = express();
testApp.get('/whoami', auth, (req, res) => {
  res.json({
    userId: req.auth.userId,
    role: req.auth.role,
    email: req.auth.user.email,
  });
});

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  await User.syncIndexes();
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

afterEach(async () => {
  await User.deleteMany({});
});

test('resolves user by X-User-Email', async () => {
  await User.create({
    name: 'Test User',
    email: 'test@example.com',
    passwordHash: 'unused',
    role: Roles.VIEWER,
    status: UserStatus.ACTIVE,
  });

  const res = await request(testApp).get('/whoami').set('X-User-Email', 'test@example.com');

  expect(res.status).toBe(200);
  expect(res.body.role).toBe(Roles.VIEWER);
  expect(res.body.email).toBe('test@example.com');
  expect(res.body.userId).toBeTruthy();
});

test('blocks inactive user (403)', async () => {
  await User.create({
    name: 'Inactive User',
    email: 'inactive@example.com',
    passwordHash: 'unused',
    role: Roles.VIEWER,
    status: UserStatus.INACTIVE,
  });

  const res = await request(testApp).get('/whoami').set('X-User-Email', 'inactive@example.com');
  expect(res.status).toBe(403);
});

test('blocks missing identity header (401)', async () => {
  const res = await request(testApp).get('/whoami');
  expect(res.status).toBe(401);
});
