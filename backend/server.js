// SOURCE:
// TRD 1.1, 8.1
// Architecture section 1
// Implementation Plan Phase 5

require('dotenv').config();

const express = require('express');
const http = require('http');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { runScheduledRefresh } = require('./services/sziEngine');
const { initSocket } = require('./socket');

const app = express();
const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI;
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';

app.use(helmet());
app.use(cors({ origin: FRONTEND_URL, credentials: true }));
app.use(express.json());
app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 200 }));

app.use('/api/auth', require('./routes/auth'));
app.use('/api/locations', require('./routes/locations'));
app.use('/api/ratings', require('./routes/ratings'));
app.use('/api/szci', require('./routes/szci'));
app.use('/api/profile', require('./routes/profile'));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', version: '3.0.0', timestamp: new Date().toISOString() });
});

async function start() {
  if (!MONGO_URI) {
    throw new Error('MONGO_URI is required');
  }

  await mongoose.connect(MONGO_URI);
  const server = http.createServer(app);
  initSocket(server, FRONTEND_URL);

  server.listen(PORT, () => {
    console.log(`SheTrust backend listening on port ${PORT}`);
  });

  runScheduledRefresh().catch(error => {
    console.error('Startup SZCI refresh failed', { error: error.message });
  });
}

if (require.main === module) {
  start().catch(error => {
    console.error('Server failed to start', { error: error.message });
    process.exit(1);
  });
}

module.exports = app;
