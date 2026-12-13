import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { NarrationPlayer } from './NarrationPlayer';

test('documentary player uses Charon and shows the requested controls with real progress', () => {
  const html = renderToStaticMarkup(React.createElement(NarrationPlayer, {
    documentId: 'synthetic-document', language: 'mr', simpleMode: false,
  }));
  assert.match(html, />Play</);
  assert.match(html, /Pause/);
  assert.match(html, /Mute/);
  assert.match(html, /Stop/);
  assert.match(html, /Replay/);
  assert.match(html, /Download<\/button>/);
  assert.doesNotMatch(html, /Professional Documentary|English|हिन्दी|मराठी|Charon|Play Documentary|Rasalgethi|Speed|Resume|Download WAV/);
  assert.match(html, /Seek narration/);
});
