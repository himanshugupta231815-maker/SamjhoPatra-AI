import assert from 'node:assert/strict';
import test from 'node:test';
import { controlSpeech, isSpeechAvailable, speakText, type SpeechPort } from './speech';

function speechHarness(voices = [{ lang: 'en-IN' }]) {
  const calls = { cancel: 0, pause: 0, resume: 0, speak: 0, utterances: [] as SpeechSynthesisUtterance[] };
  const port = {
    cancel: () => { calls.cancel += 1; },
    getVoices: () => voices,
    pause: () => { calls.pause += 1; },
    resume: () => { calls.resume += 1; },
    speak: (utterance: SpeechSynthesisUtterance) => { calls.speak += 1; calls.utterances.push(utterance); },
  } as unknown as SpeechPort;
  const factory = (text: string) => ({ text, lang: '', voice: null, onstart: null, onend: null, onerror: null }) as unknown as SpeechSynthesisUtterance;
  return { calls, port, factory };
}

test('supported speech uses the selected Indian language and stops/pause/resumes', () => {
  const { calls, port, factory } = speechHarness([{ lang: 'hi-IN' }]);
  assert.equal(isSpeechAvailable(port, factory), true);
  assert.equal(speakText('नमस्ते', 'hi', port, factory), 'started');
  assert.equal(calls.utterances[0].lang, 'hi-IN');
  assert.equal(calls.speak, 1);
  assert.equal(controlSpeech('pause', port), true);
  assert.equal(controlSpeech('resume', port), true);
  assert.equal(controlSpeech('stop', port), true);
  assert.deepEqual({ pause: calls.pause, resume: calls.resume, cancel: calls.cancel }, { pause: 1, resume: 1, cancel: 2 });
});

test('Marathi uses its matching voice and documentary pacing', () => {
  const { calls, port, factory } = speechHarness([{ lang: 'mr-IN' }]);
  assert.equal(speakText('नमस्कार', 'mr', port, factory, {}, 'documentary'), 'started');
  assert.equal(calls.utterances[0].lang, 'mr-IN');
  assert.equal(calls.utterances[0].rate, 0.9);
  assert.equal(calls.utterances[0].pitch, 0.88);
});

test('a missing Hindi or Marathi voice never speaks using another language', () => {
  const { calls, port, factory } = speechHarness([]);
  assert.equal(speakText('नमस्कार', 'mr', port, factory), 'missing-voice');
  assert.equal(calls.speak, 0);
  assert.equal(calls.cancel, 1);
  assert.equal(speakText('hello', 'en', null, null), 'unavailable');
  assert.equal(isSpeechAvailable(null, null), false);
  assert.equal(controlSpeech('stop', null), false);
});
