# Nano Banana Studio

A small, UI-complete web app for prototyping with Gemini's **Nano Banana** image
generation and editing models (`gemini-3.1-flash-lite-image`, `gemini-3.1-flash-image`,
`gemini-3-pro-image`, `gemini-2.5-flash-image`) via the Gemini API's Interactions
endpoint.

## Features

- Text-to-image generation with model, aspect ratio, and resolution (1K/2K/4K) controls.
- Multi-turn image editing — each generation keeps the conversation's
  `previous_interaction_id`, so follow-up prompts edit the last result in place.
- Up to 14 reference images per request, uploaded from disk or reused directly
  from a previous generation ("Use as reference").
- Optional grounding with Google Search for real-time/factual imagery.
- Optional "high" thinking level for more deliberate compositions.

## Setup

```bash
npm install
cp .env.example .env
# then edit .env and set GEMINI_API_KEY=<your key from https://aistudio.google.com/apikey>
npm start
```

Open http://localhost:3000.

## How it works

- `server.js` is a thin Express server. It never exposes your API key to the
  browser — the frontend calls `POST /api/generate`, and the server forwards
  the request to `POST https://generativelanguage.googleapis.com/v1beta/interactions`
  using the `GEMINI_API_KEY` from your environment.
- `public/` is a static, dependency-free frontend (HTML/CSS/vanilla JS) that
  renders the generated images, lets you download them, and manages the
  reference-image and conversation state client-side.

## Notes

- All generated images include a SynthID watermark, per the Gemini API.
- `gemini-3.1-flash-lite-image` does not support Google Search grounding or
  multi-image character/style consistency; use `gemini-3.1-flash-image` or
  `gemini-3-pro-image` for those workflows.
