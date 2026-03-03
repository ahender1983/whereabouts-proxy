const express = require('express');

const app = express();
const PORT = process.env.PORT || 3000;
const REPLICATE_API_TOKEN = process.env.REPLICATE_API_TOKEN;
const REPLICATE_BASE = 'https://api.replicate.com/v1';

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

// POST /generate
// Body: { prompt: string, duration?: number }
// Submits a MusicGen prediction and returns { predictionId }
app.post('/generate', async (req, res) => {
  if (!REPLICATE_API_TOKEN) return res.status(500).json({ error: 'REPLICATE_API_TOKEN not set' });

  const { prompt, duration = 8 } = req.body;
  if (!prompt) return res.status(400).json({ error: 'prompt is required' });

  try {
    const upstream = await fetch(`${REPLICATE_BASE}/models/meta/musicgen/predictions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${REPLICATE_API_TOKEN}`,
        'Content-Type': 'application/json',
        'Prefer': 'wait=5',  // wait up to 5s before returning — avoids extra polling round-trip if fast
      },
      body: JSON.stringify({
        input: {
          prompt,
          duration,
          model_version: 'stereo-large',
          output_format: 'mp3',
          normalization_strategy: 'peak',
        },
      }),
    });

    const data = await upstream.json();

    if (!upstream.ok) {
      return res.status(upstream.status).json({ error: data.detail ?? 'Replicate error' });
    }

    res.json({ predictionId: data.id, status: data.status, output: data.output ?? null });
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

// GET /status/:predictionId
// Checks a Replicate prediction and returns { status, output, error }
// output is a string audio URL when status === 'succeeded'
app.get('/status/:predictionId', async (req, res) => {
  if (!REPLICATE_API_TOKEN) return res.status(500).json({ error: 'REPLICATE_API_TOKEN not set' });

  try {
    const upstream = await fetch(
      `${REPLICATE_BASE}/predictions/${req.params.predictionId}`,
      {
        headers: {
          'Authorization': `Bearer ${REPLICATE_API_TOKEN}`,
        },
      }
    );

    const data = await upstream.json();

    if (!upstream.ok) {
      return res.status(upstream.status).json({ error: data.detail ?? 'Replicate error' });
    }

    // MusicGen output is an array with a single MP3 URL; unwrap it for convenience
    const audioUrl = Array.isArray(data.output) ? data.output[0] : (data.output ?? null);

    res.json({
      predictionId: data.id,
      status: data.status,       // 'starting' | 'processing' | 'succeeded' | 'failed' | 'canceled'
      audioUrl,
      error: data.error ?? null,
    });
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

app.listen(PORT, () => console.log(`Proxy listening on port ${PORT}`));
