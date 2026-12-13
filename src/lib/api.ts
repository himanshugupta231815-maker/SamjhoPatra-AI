import { upload as uploadToVercelBlob } from '@vercel/blob/client';

const API_BASE = (import.meta.env?.DEV ? '' : (import.meta.env?.VITE_API_URL || '')).replace(/\/$/, '');

export interface Fact { value?: string; explanation?: string; page?: number | null; quote?: string }
export interface Condition extends Fact { title?: string; importance?: 'low' | 'medium' | 'high' | string }
export interface RiskWarning {
  title: string; category: 'financial' | 'contractual' | 'eligibility' | 'penalty' | 'deadline' | 'other';
  explanation: string; why_it_matters: string; importance: 'low' | 'medium' | 'high';
  page: number | null; quote: string; recommended_next_step: string;
}
export interface Analysis {
  title?: Fact; issuer?: Fact; category?: Fact; summary?: string; explanation?: string;
  eligibility?: Fact[]; dates?: Fact[]; financial_information?: Fact[]; requirements?: Fact[];
  instructions?: Fact[]; contacts?: Fact[]; conditions?: Condition[]; risks?: RiskWarning[]; actions?: Fact[];
}
export interface ChecklistItem { id: string; description: string; source_page: number | null; completed: boolean; order_index: number }
export interface DocumentRecord {
  id: string; filename: string; media_type: string; file_size: number; category: string | null;
  status: 'uploaded' | 'processing' | 'completed' | 'failed'; error_message: string | null; simple_mode: boolean;
  language: string; analysis: Analysis | null; created_at: string; page_count: number; checklist: ChecklistItem[];
  consented_at: string | null;
}
export interface Citation { page: number; quote: string }
export interface ChatMessage { id: string; role: 'user' | 'assistant'; content: string; citations: Citation[]; created_at: string }
export type NarrationLanguage = 'en' | 'hi' | 'mr';
export type NarrationVoice = 'Charon';

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init, credentials: 'include',
      headers: { ...(init.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }), ...init.headers },
    });
  } catch {
    throw new Error('SamjhoPatra AI could not reach the backend. Check that the API is running and try again.');
  }
  if (!response.ok) {
    let message = `Request failed (${response.status}). Please try again.`;
    try { const body = await response.json(); message = typeof body.detail === 'string' ? body.detail : message; } catch { /* Use the status message. */ }
    throw new Error(message);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export const api = {
  startSession: () => request<void>('/api/v1/session', { method: 'POST' }),
  listDocuments: () => request<DocumentRecord[]>('/api/v1/documents'),
  getDocument: (id: string) => request<DocumentRecord>(`/api/v1/documents/${id}`),
  getMessages: (id: string) => request<ChatMessage[]>(`/api/v1/documents/${id}/messages`),
  analyze: (id: string) => request<DocumentRecord>(`/api/v1/documents/${id}/analyze`, { method: 'POST' }),
  recordConsent: (id: string, consent: boolean) => request<DocumentRecord>(`/api/v1/documents/${id}/consent`, { method: 'POST', body: JSON.stringify({ consent }) }),
  setLanguage: (id: string, language: string) => request<DocumentRecord>(`/api/v1/documents/${id}/language`, { method: 'POST', body: JSON.stringify({ language }) }),
  setPreferences: (id: string, simpleMode: boolean) => request<DocumentRecord>(`/api/v1/documents/${id}/preferences`, { method: 'PATCH', body: JSON.stringify({ simple_mode: simpleMode }) }),
  ask: (id: string, question: string) => request<ChatMessage>(`/api/v1/documents/${id}/chat`, { method: 'POST', body: JSON.stringify({ question }) }),
  updateChecklist: (id: string, completed: boolean) => request<ChecklistItem>(`/api/v1/checklist/${id}`, { method: 'PATCH', body: JSON.stringify({ completed }) }),
  deleteDocument: (id: string) => request<void>(`/api/v1/documents/${id}`, { method: 'DELETE' }),
  deleteAllDocuments: () => request<{ deleted_count: number }>('/api/v1/documents', { method: 'DELETE' }),
  async narrate(id: string, options: { language: NarrationLanguage; voice: NarrationVoice; simple_mode: boolean; message_id?: string; signal?: AbortSignal }): Promise<{ audio: Blob; cached: boolean; chunkCount: number }> {
    let response: Response;
    try {
      response = await fetch(`${API_BASE}/api/v1/documents/${encodeURIComponent(id)}/narration`, {
        method: 'POST', credentials: 'include', signal: options.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language: options.language, voice: options.voice, style: 'documentary', simple_mode: options.simple_mode, ...(options.message_id ? { message_id: options.message_id } : {}) }),
      });
    } catch (error) {
      if (options.signal?.aborted) throw error;
      throw new Error('SamjhoPatra AI could not reach the backend. Check that the API is running and try again.');
    }
    if (!response.ok) {
      let message = `Narration failed (${response.status}). Please try again.`;
      try { const body = await response.json(); if (typeof body.detail === 'string') message = body.detail; } catch { /* Keep the status message. */ }
      throw new Error(message);
    }
    const audio = await response.blob();
    if (!audio.size || !audio.type.includes('audio/wav')) throw new Error('The backend did not return a valid WAV audio file. Please retry.');
    return {
      audio,
      cached: response.headers.get('X-Narration-Cache') === 'hit',
      chunkCount: Number(response.headers.get('X-Narration-Chunk-Count')) || 1,
    };
  },
  upload(file: File, consent: boolean, onProgress: (percent: number) => void): Promise<DocumentRecord> {
    if (import.meta.env?.PROD) {
      return uploadToProductionStorage(file, consent, onProgress);
    }
    return new Promise((resolve, reject) => {
      const formData = new FormData(); formData.append('file', file); formData.append('consent', String(consent));
      const xhr = new XMLHttpRequest(); xhr.open('POST', `${API_BASE}/api/v1/documents`); xhr.withCredentials = true;
      xhr.upload.onprogress = (event) => { if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100)); };
      xhr.onerror = () => reject(new Error('SamjhoPatra AI could not reach the backend. Check that the API is running and try again.'));
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try { resolve(JSON.parse(xhr.responseText) as DocumentRecord); } catch { reject(new Error('The backend returned an unreadable upload response.')); }
          return;
        }
        try { reject(new Error(JSON.parse(xhr.responseText).detail || `Upload failed (${xhr.status}). Please try again.`)); }
        catch { reject(new Error(`Upload failed (${xhr.status}). Please try again.`)); }
      };
      xhr.send(formData);
    });
  },
};

async function uploadToProductionStorage(
  file: File,
  consent: boolean,
  onProgress: (percent: number) => void,
): Promise<DocumentRecord> {
  const intentResponse = await fetch(`${API_BASE}/api/v1/documents/upload-intents`, {
    method: 'POST', credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename: file.name, media_type: file.type || 'application/octet-stream', file_size: file.size, consent }),
  });
  if (!intentResponse.ok) {
    let message = `Upload failed (${intentResponse.status}). Please try again.`;
    try { const body = await intentResponse.json(); if (typeof body.detail === 'string') message = body.detail; } catch { /* Keep the status message. */ }
    throw new Error(message);
  }
  const intent = await intentResponse.json() as { id: string; pathname: string; media_type: string };
  try {
    await uploadToVercelBlob(intent.pathname, file, {
      access: 'private',
      contentType: intent.media_type,
      handleUploadUrl: `${API_BASE}/api/blob-upload`,
      clientPayload: JSON.stringify({ document_id: intent.id }),
      multipart: file.size > 5 * 1024 * 1024,
      onUploadProgress: ({ loaded, total }) => {
        if (total > 0) onProgress(Math.max(1, Math.min(99, Math.round((loaded / total) * 100))));
      },
    });
    const completed = await fetch(`${API_BASE}/api/v1/documents/${encodeURIComponent(intent.id)}/complete-upload`, {
      method: 'POST', credentials: 'include',
    });
    if (!completed.ok) {
      let message = `Upload verification failed (${completed.status}). Please retry.`;
      try { const body = await completed.json(); if (typeof body.detail === 'string') message = body.detail; } catch { /* Keep the status message. */ }
      throw new Error(message);
    }
    const document = await completed.json() as DocumentRecord;
    onProgress(100);
    return document;
  } catch (error) {
    try {
      await fetch(`${API_BASE}/api/v1/documents/${encodeURIComponent(intent.id)}`, { method: 'DELETE', credentials: 'include' });
    } catch { /* The server will retain only the private pending file if cleanup is unreachable. */ }
    if (error instanceof Error) throw error;
    throw new Error('Secure document upload failed. Please retry.');
  }
}

export function formatFileSize(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
