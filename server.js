require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const MODEL_NAME = process.env.MODEL_NAME || 'claude-sonnet-5';
const API_KEY = process.env.ANTHROPIC_API_KEY;

const FRONTEND_DIR = path.join(__dirname, '..', 'frontend');

if (!API_KEY) {
  console.warn('⚠️  ANTHROPIC_API_KEY is not set. The app will still run — the frontend');
  console.warn('   automatically falls back to a local template reading when the AI call fails.');
}

app.use(cors());
app.use(express.json({ limit: '100kb' }));
app.use(express.static(FRONTEND_DIR));

/* -----------------------------------------------------------------------
   Very small in-memory rate limiter (per IP, sliding 60s window).
   Fine for local use / a single small deployment. Swap for a real
   limiter (e.g. `express-rate-limit` + Redis) if you deploy this
   publicly at any scale.
----------------------------------------------------------------------- */
const hits = new Map();
function isRateLimited(ip) {
  const now = Date.now();
  const windowMs = 60_000;
  const maxRequests = 20;
  const recent = (hits.get(ip) || []).filter(t => now - t < windowMs);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > maxRequests;
}

app.get('/api/health', (req, res) => {
  res.json({ ok: true, model: MODEL_NAME, hasApiKey: Boolean(API_KEY) });
});

app.post('/api/reading', async (req, res) => {
  try {
    if (!API_KEY) {
      return res.status(500).json({
        error: 'server_missing_api_key',
        message: 'ANTHROPIC_API_KEY is not configured on the server (see .env.example).'
      });
    }

    if (isRateLimited(req.ip)) {
      return res.status(429).json({ error: 'rate_limited', message: 'Too many requests — please slow down.' });
    }

    const { system, user } = req.body || {};
    if (typeof system !== 'string' || typeof user !== 'string' || !system.trim() || !user.trim()) {
      return res.status(400).json({ error: 'bad_request', message: 'Both "system" and "user" strings are required.' });
    }
    if (system.length > 6000 || user.length > 4000) {
      return res.status(400).json({ error: 'payload_too_large', message: 'Prompt exceeds the allowed length.' });
    }

    const upstream = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': API_KEY,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: MODEL_NAME,
        max_tokens: 1000,
        system,
        messages: [{ role: 'user', content: user }]
      })
    });

    if (!upstream.ok) {
      const errBody = await upstream.text().catch(() => '');
      console.error('Anthropic API error:', upstream.status, errBody);
      return res.status(502).json({ error: 'upstream_error', status: upstream.status });
    }

    const data = await upstream.json();
    const textBlock = (data.content || []).find(b => b.type === 'text');
    if (!textBlock || !textBlock.text) {
      return res.status(502).json({ error: 'empty_response' });
    }

    res.json({ text: textBlock.text });
  } catch (err) {
    console.error('Reading endpoint failed:', err);
    res.status(500).json({ error: 'server_error', message: err.message });
  }
});

// SPA-style fallback so refreshing on any route still serves the app
app.get('*', (req, res) => {
  res.sendFile(path.join(FRONTEND_DIR, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`✦ Nakshatra server running at http://localhost:${PORT}`);
  console.log(`   Serving frontend from ${FRONTEND_DIR}`);
  if (!API_KEY) {
    console.log('   No ANTHROPIC_API_KEY set — AI readings will use the local template fallback.');
  }
});
