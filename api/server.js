import express from 'express';
import { handleUpload } from '@vercel/blob/client';

const app = express();
app.set('trust proxy', true);
app.use(express.json({ limit: '1mb' }));

app.get('/api/blob-upload', (_request, response) => {
  response.status(405).json({ error: 'Method not allowed.' });
});

app.post('/api/blob-upload', async (request, response) => {
  const backendUrl = process.env.BACKEND_URL;
  if (!backendUrl) {
    return response.status(503).json({ error: 'Secure document uploads are not configured.' });
  }

  const host = request.get('host');
  if (!host || !request.body || typeof request.body !== 'object') {
    return response.status(400).json({ error: 'The upload authorization request is invalid.' });
  }

  try {
    const headers = new Headers();
    for (const [name, value] of Object.entries(request.headers)) {
      if (['connection', 'content-length', 'host', 'transfer-encoding'].includes(name)) continue;
      if (typeof value === 'string') headers.set(name, value);
      else if (Array.isArray(value)) headers.set(name, value.join(', '));
    }

    const webRequest = new Request(`${request.protocol}://${host}${request.originalUrl}`, {
      method: request.method,
      headers,
      body: JSON.stringify(request.body),
    });
    const result = await handleUpload({
      body: request.body,
      request: webRequest,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        let documentId = '';
        try {
          const payload = JSON.parse(clientPayload || '{}');
          documentId = payload.document_id || '';
        } catch {
          throw new Error('Upload authorization failed.');
        }
        if (!/^[0-9a-f-]{36}$/i.test(documentId)) {
          throw new Error('Upload authorization failed.');
        }

        const authorizationUrl = new URL(
          `/api/v1/documents/${encodeURIComponent(documentId)}/upload-token`,
          backendUrl,
        );
        const authorizationResponse = await fetch(authorizationUrl, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            cookie: request.get('cookie') || '',
          },
          body: JSON.stringify({ pathname }),
        });
        if (!authorizationResponse.ok) {
          throw new Error('Upload authorization failed.');
        }

        const authorization = await authorizationResponse.json();
        if (
          !authorization.media_type ||
          !Number.isSafeInteger(authorization.file_size) ||
          authorization.file_size < 1
        ) {
          throw new Error('Upload authorization failed.');
        }
        return {
          allowedContentTypes: [authorization.media_type],
          maximumSizeInBytes: authorization.file_size,
          validUntil: Date.now() + 10 * 60 * 1000,
          tokenPayload: JSON.stringify({ document_id: documentId }),
        };
      },
    });
    return response.json(result);
  } catch (error) {
    const message = error instanceof Error ? `${error.name}: ${error.message}` : 'Unknown error';
    console.error('Blob upload token request failed:', message);
    return response.status(400).json({ error: 'Secure document upload could not be authorized. Please retry.' });
  }
});

export default app;
