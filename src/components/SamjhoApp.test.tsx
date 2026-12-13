import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Conditions, Overview, SamjhoApp } from './SamjhoApp';
import { AskAIChat } from './AskAIChat';
import type { Analysis, DocumentRecord, RiskWarning } from '../lib/api';

test('home keeps upload consent hidden until an upload is started', () => {
  const html = renderToStaticMarkup(React.createElement(SamjhoApp, { reducedMotion: true }));
  assert.match(html, /Understand my document/);
  assert.doesNotMatch(html, /How document processing works/);
  assert.doesNotMatch(html, /I understand that my document will be uploaded to the application server and processed using AI/);
});

test('document explanation renders the advice limitation beside the generated text', () => {
  const document: DocumentRecord = { id: 'sample-id', filename: 'synthetic.pdf', media_type: 'application/pdf', file_size: 100, category: null, status: 'completed', error_message: null, simple_mode: false, language: 'en', analysis: null, created_at: '2026-01-01T00:00:00Z', page_count: 3, checklist: [], consented_at: '2026-01-01T00:00:00Z' };
  const analysis: Analysis = { summary: 'A short synthetic summary.', explanation: 'A plain explanation from the document.' };
  const html = renderToStaticMarkup(React.createElement(Overview, { document, analysis, language: 'en', completedTasks: 0, onOpenTasks: () => undefined }));
  assert.match(html, /A plain explanation from the document/);
  assert.match(html, /does not provide legal, financial or medical advice/);
});

test('Conditions view separates potential risks and expands exact page evidence with disclaimer', () => {
  const risk: RiskWarning = { title: 'Broad award discretion', category: 'contractual', explanation: 'The award may change.', why_it_matters: 'The notice gives broad discretion.', importance: 'medium', page: 3, quote: 'The organisation may pause or end an award.', recommended_next_step: 'Ask how decisions are reviewed.' };
  const html = renderToStaticMarkup(React.createElement(Conditions, { conditions: [], risks: [risk] }));
  assert.match(html, /Potential risks requiring attention/);
  assert.match(html, /Supporting document evidence · Page 3/);
  assert.match(html, /The organisation may pause or end an award/);
  assert.match(html, /<details/);
  assert.match(html, /does not provide legal, financial or medical advice/);
});

test('Ask AI keeps a failed question available and shows a retryable error inline', () => {
  const html = renderToStaticMarkup(React.createElement(AskAIChat, {
    messages: [], question: 'Am I eligible?', setQuestion: () => undefined,
    onSubmit: () => undefined, busy: false, error: 'The answer could not be generated.',
    chatEnd: { current: null }, language: 'en', documentId: 'sample-id', simpleMode: false,
  }));
  assert.match(html, /role="alert"/);
  assert.match(html, /The answer could not be generated/);
  assert.match(html, /Your question is available to retry/);
});
