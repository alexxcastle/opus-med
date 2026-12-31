import { handleUpload } from '@vercel/blob/client';
import { metric } from '@vercel/functions';
import { fail, hubLimit, sameSite } from './_forum-store.js';

const MAX_BYTES = 50 * 1024 * 1024; // 50 MB

export default async function handler(req, res) {
  const startedAt = performance.now();

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ error: 'Invalid JSON payload' });
    }
  }
  if (!body || typeof body !== 'object') {
    return res.status(400).json({ error: 'Missing request body' });
  }

  try {
    const jsonResponse = await handleUpload({
      body,
      request: req,
      onBeforeGenerateToken: async (pathname) => {
        const cleanPath = String(pathname || '').trim();
        if (
          !cleanPath.startsWith('attachments/') ||
          cleanPath.includes('..') ||
          cleanPath.length > 240
        ) {
          throw fail(400, 'Invalid attachment path.');
        }
        // solo la richiesta del permesso parte dal browser; l'avviso di fine caricamento arriva da Vercel
        if (!sameSite(req)) throw fail(403, 'Request not allowed.');
        await hubLimit('upload', req);

        return {
          maximumSizeInBytes: MAX_BYTES,
          addRandomSuffix: true,
          allowOverwrite: false,
          validUntil: Date.now() + 10 * 60 * 1000,
          tokenPayload: JSON.stringify({ scope: 'opus-med-hub-attachment' }),
        };
      },
      onUploadCompleted: async ({ blob }) => {
        console.info('[opus-med/api/hub-upload] completed:', blob?.pathname);
        metric('opusmed.hub.upload', 1, { outcome: 'completed' });
      },
    });

    metric('opusmed.hub.upload', 1, { outcome: jsonResponse?.type === 'blob.upload-completed' ? 'webhook' : 'token' });
    metric('opusmed.hub.upload_duration_ms', performance.now() - startedAt, { outcome: 'success' });
    return res.status(200).json(jsonResponse);
  } catch (err) {
    console.error('[opus-med/api/hub-upload] error:', err);
    metric('opusmed.hub.upload', 1, { outcome: 'error' });
    metric('opusmed.hub.upload_duration_ms', performance.now() - startedAt, { outcome: 'error' });
    return res.status(err?.status || 400).json({ error: err?.message || 'Upload authorization failed.' });
  }
}
