import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';

type UploadAuthorization = {
  media_type: string;
  file_size: number;
};

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== 'POST') {
      return Response.json({ error: 'Method not allowed.' }, { status: 405 });
    }

    const backendUrl = process.env.BACKEND_URL;
    if (!backendUrl) {
      return Response.json({ error: 'Secure document uploads are not configured.' }, { status: 503 });
    }

    try {
      const body = (await request.json()) as HandleUploadBody;
      const response = await handleUpload({
        body,
        request,
        onBeforeGenerateToken: async (pathname, clientPayload) => {
          let documentId = '';
          try {
            const payload = JSON.parse(clientPayload || '{}') as { document_id?: string };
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
              cookie: request.headers.get('cookie') || '',
            },
            body: JSON.stringify({ pathname }),
          });
          if (!authorizationResponse.ok) {
            throw new Error('Upload authorization failed.');
          }
          const authorization = (await authorizationResponse.json()) as UploadAuthorization;
          if (!authorization.media_type || !Number.isSafeInteger(authorization.file_size) || authorization.file_size < 1) {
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
      return Response.json(response);
    } catch {
      return Response.json({ error: 'Secure document upload could not be authorized. Please retry.' }, { status: 400 });
    }
  },
};
