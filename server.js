require('dotenv').config();

const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const API_KEY = process.env.GEMINI_API_KEY;
const API_BASE = 'https://generativelanguage.googleapis.com/v1beta';

const MODELS = [
  { id: 'gemini-3.1-flash-lite-image', label: 'Nano Banana 2 Lite (fastest, cheapest)' },
  { id: 'gemini-3.1-flash-image', label: 'Nano Banana 2 (recommended, versatile)' },
  { id: 'gemini-3-pro-image', label: 'Nano Banana Pro (highest quality, 4K)' },
  { id: 'gemini-2.5-flash-image', label: 'Nano Banana (legacy)' },
];

app.use(express.json({ limit: '50mb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/models', (req, res) => {
  res.json({ models: MODELS, hasApiKey: Boolean(API_KEY) });
});

app.post('/api/generate', async (req, res) => {
  if (!API_KEY) {
    return res.status(500).json({
      error: 'Missing GEMINI_API_KEY. Set it in your environment or a .env file before starting the server.',
    });
  }

  const {
    model,
    prompt,
    images = [],
    previousInteractionId,
    aspectRatio,
    imageSize,
    useGoogleSearch,
    thinkingLevel,
  } = req.body || {};

  if (!model || !MODELS.some((m) => m.id === model)) {
    return res.status(400).json({ error: 'A valid model id is required.' });
  }
  if (!prompt || !prompt.trim()) {
    return res.status(400).json({ error: 'A text prompt is required.' });
  }
  if (images.length > 14) {
    return res.status(400).json({ error: 'A maximum of 14 reference images is supported.' });
  }

  const input = [{ type: 'text', text: prompt }];
  for (const img of images) {
    if (!img || !img.data || !img.mime_type) continue;
    input.push({ type: 'image', data: img.data, mime_type: img.mime_type });
  }

  const responseFormat = { type: 'image' };
  if (aspectRatio) responseFormat.aspect_ratio = aspectRatio;
  if (imageSize) responseFormat.image_size = imageSize;

  const body = {
    model,
    input,
    response_format: responseFormat,
  };
  if (previousInteractionId) body.previous_interaction_id = previousInteractionId;
  if (useGoogleSearch) body.tools = [{ type: 'google_search' }];
  if (thinkingLevel) body.generation_config = { thinking_level: thinkingLevel };

  try {
    const upstream = await fetch(`${API_BASE}/interactions`, {
      method: 'POST',
      headers: {
        'x-goog-api-key': API_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    const data = await upstream.json();

    if (!upstream.ok) {
      const message = data?.error?.message || `Upstream error (${upstream.status})`;
      return res.status(upstream.status).json({ error: message });
    }

    const images_out = [];
    let text = '';
    for (const step of data.steps || []) {
      if (step.type !== 'model_output') continue;
      for (const block of step.content || []) {
        if (block.type === 'image') {
          images_out.push({ data: block.data, mime_type: block.mime_type || 'image/png' });
        } else if (block.type === 'text') {
          text += block.text;
        }
      }
    }

    res.json({
      interactionId: data.id,
      text,
      images: images_out,
    });
  } catch (err) {
    console.error('Generation failed:', err);
    res.status(502).json({ error: 'Failed to reach the Gemini API. Please try again.' });
  }
});

app.listen(PORT, () => {
  console.log(`Nano Banana Studio running at http://localhost:${PORT}`);
  if (!API_KEY) {
    console.warn('Warning: GEMINI_API_KEY is not set. Image generation requests will fail until it is configured.');
  }
});
