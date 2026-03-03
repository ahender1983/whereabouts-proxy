const express = require('express');

const app = express();
const PORT = process.env.PORT || 3000;
const UDIO_API_KEY = process.env.UDIO_API_KEY;
const UDIO_BASE = 'https://udioapi.pro/api';

// CORS — allow all origins (required for browser clients)
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.use(express.json());

// Health check (Render pings this to confirm the service is up)
app.get('/', (_req, res) => res.json({ status: 'ok' }));

// POST /generate → https://udioapi.pro/api/generate
app.post('/generate', async (req, res) => {
  if (!UDIO_API_KEY) return res.status(500).json({ error: 'UDIO_API_KEY not set' });
  try {
    const upstream = await fetch(`${UDIO_BASE}/generate`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${UDIO_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(req.body),
    });
    const data = await upstream.json();
    res.status(upstream.status).json(data);
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

// GET /feed?workId=... → https://udioapi.pro/api/feed?workId=...
app.get('/feed', async (req, res) => {
  if (!UDIO_API_KEY) return res.status(500).json({ error: 'UDIO_API_KEY not set' });
  try {
    const params = new URLSearchParams(req.query).toString();
    const upstream = await fetch(`${UDIO_BASE}/feed?${params}`, {
      headers: {
        'Authorization': `Bearer ${UDIO_API_KEY}`,
      },
    });
    const data = await upstream.json();
    res.status(upstream.status).json(data);
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

app.listen(PORT, () => console.log(`Proxy listening on port ${PORT}`));
