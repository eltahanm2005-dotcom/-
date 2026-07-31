const form = document.getElementById('generate-form');
const promptEl = document.getElementById('prompt');
const modelEl = document.getElementById('model');
const aspectRatioEl = document.getElementById('aspect-ratio');
const imageSizeEl = document.getElementById('image-size');
const useSearchEl = document.getElementById('use-search');
const highThinkingEl = document.getElementById('high-thinking');
const referenceInput = document.getElementById('reference-images');
const referencePreview = document.getElementById('reference-preview');
const generateBtn = document.getElementById('generate-btn');
const newConversationBtn = document.getElementById('new-conversation-btn');
const continuationNote = document.getElementById('continuation-note');
const continuationIdEl = document.getElementById('continuation-id');
const statusEl = document.getElementById('status');
const galleryEl = document.getElementById('gallery');
const apiKeyWarning = document.getElementById('api-key-warning');

let referenceImages = []; // { data, mime_type, name }
let previousInteractionId = null;

init();

async function init() {
  try {
    const res = await fetch('/api/models');
    const data = await res.json();
    modelEl.innerHTML = '';
    for (const m of data.models) {
      const opt = document.createElement('option');
      opt.value = m.id;
      opt.textContent = m.label;
      modelEl.appendChild(opt);
    }
    if (!data.hasApiKey) {
      apiKeyWarning.classList.remove('hidden');
    }
  } catch (err) {
    showStatus('Failed to load model list: ' + err.message, 'error');
  }
}

referenceInput.addEventListener('change', async () => {
  const files = Array.from(referenceInput.files || []).slice(0, 14);
  referenceImages = [];
  referencePreview.innerHTML = '';
  for (const file of files) {
    const data = await fileToBase64(file);
    referenceImages.push({ data, mime_type: file.type || 'image/png', name: file.name });
    const img = document.createElement('img');
    img.src = `data:${file.type};base64,${data}`;
    img.title = file.name;
    referencePreview.appendChild(img);
  }
});

newConversationBtn.addEventListener('click', () => {
  previousInteractionId = null;
  referenceImages = [];
  referenceInput.value = '';
  referencePreview.innerHTML = '';
  continuationNote.classList.add('hidden');
  promptEl.value = '';
  showStatus('Started a new conversation.', 'info');
});

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const prompt = promptEl.value.trim();
  if (!prompt) return;

  generateBtn.disabled = true;
  generateBtn.textContent = 'Generating…';
  showStatus('Generating image…', 'info');

  try {
    const res = await fetch('/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: modelEl.value,
        prompt,
        images: referenceImages.map(({ data, mime_type }) => ({ data, mime_type })),
        previousInteractionId: previousInteractionId || undefined,
        aspectRatio: aspectRatioEl.value || undefined,
        imageSize: imageSizeEl.value || undefined,
        useGoogleSearch: useSearchEl.checked,
        thinkingLevel: highThinkingEl.checked ? 'high' : undefined,
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      showStatus(data.error || 'Generation failed.', 'error');
      return;
    }

    if (!data.images || data.images.length === 0) {
      showStatus('No image was returned. Try rephrasing your prompt.' + (data.text ? ' ' + data.text : ''), 'error');
      return;
    }

    previousInteractionId = data.interactionId;
    continuationIdEl.textContent = previousInteractionId;
    continuationNote.classList.remove('hidden');

    renderTurn(prompt, data.images, data.text);
    hideStatus();
  } catch (err) {
    showStatus('Request failed: ' + err.message, 'error');
  } finally {
    generateBtn.disabled = false;
    generateBtn.textContent = 'Generate';
  }
});

function renderTurn(prompt, images, text) {
  const emptyState = galleryEl.querySelector('.empty-state');
  if (emptyState) emptyState.remove();

  const turn = document.createElement('article');
  turn.className = 'turn';

  const p = document.createElement('p');
  p.className = 'turn-prompt';
  p.innerHTML = `<strong>Prompt:</strong> ${escapeHtml(prompt)}`;
  turn.appendChild(p);

  const grid = document.createElement('div');
  grid.className = 'turn-images';

  images.forEach((img, idx) => {
    const figure = document.createElement('figure');
    const el = document.createElement('img');
    const src = `data:${img.mime_type};base64,${img.data}`;
    el.src = src;
    figure.appendChild(el);

    const caption = document.createElement('figcaption');

    const download = document.createElement('a');
    download.href = src;
    download.download = `nano-banana-${Date.now()}-${idx}.png`;
    download.textContent = 'Download';
    caption.appendChild(download);

    const useAsRef = document.createElement('button');
    useAsRef.type = 'button';
    useAsRef.className = 'secondary';
    useAsRef.textContent = 'Use as reference';
    useAsRef.addEventListener('click', () => {
      if (referenceImages.length >= 14) {
        showStatus('You already have 14 reference images.', 'error');
        return;
      }
      referenceImages.push({ data: img.data, mime_type: img.mime_type, name: 'generated' });
      const thumb = document.createElement('img');
      thumb.src = src;
      referencePreview.appendChild(thumb);
      showStatus('Added generated image as a reference for the next prompt.', 'info');
    });
    caption.appendChild(useAsRef);

    figure.appendChild(caption);
    grid.appendChild(figure);
  });

  turn.appendChild(grid);

  if (text) {
    const t = document.createElement('p');
    t.className = 'turn-text';
    t.textContent = text;
    turn.appendChild(t);
  }

  galleryEl.prepend(turn);
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function showStatus(message, type) {
  statusEl.textContent = message;
  statusEl.className = `status ${type}`;
  statusEl.classList.remove('hidden');
}

function hideStatus() {
  statusEl.classList.add('hidden');
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}
