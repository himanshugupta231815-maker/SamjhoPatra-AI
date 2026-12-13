import assert from 'node:assert/strict';
import test from 'node:test';
import { buildDeadlineIcs } from './calendar';
import type { Fact } from './api';

test('verified deadline without a time creates a valid all-day ICS event and reminder', () => {
  const fact: Fact = { value: 'Application deadline: 31 August 2027', explanation: 'Submit by this deadline.', page: 2, quote: 'Submit the application by 31 August 2027.' };
  const ics = buildDeadlineIcs(fact, 'fictional notice.pdf', new Date('2026-12-13T00:00:00Z'));
  assert.ok(ics);
  assert.match(ics, /DTSTART;VALUE=DATE:20270831/);
  assert.match(ics, /DTEND;VALUE=DATE:20270901/);
  assert.match(ics, /TRIGGER:-P1D/);
  assert.match(ics, /Source page: 2/);
  assert.match(ics, /BEGIN:VCALENDAR[\s\S]*END:VCALENDAR/);
});

test('a verified IST deadline with one clear time creates a UTC event', () => {
  const fact: Fact = { value: 'Application deadline: 31 August 2027 at 17:00 IST', page: 2, quote: 'Submit by 31 August 2027 at 17:00 IST.' };
  const ics = buildDeadlineIcs(fact, 'notice.pdf') || '';
  assert.match(ics, /DTSTART:20270831T113000Z/);
  assert.doesNotMatch(ics, /DTEND:/);
});

test('ambiguous date ranges and incomplete evidence do not create calendar events', () => {
  const ambiguous: Fact = { value: 'Deadline is between 30 June 2027 and 31 August 2027', page: 2, quote: 'Applications accepted between 30 June 2027 and 31 August 2027.' };
  assert.equal(buildDeadlineIcs(ambiguous, 'notice.pdf'), null);
  assert.equal(buildDeadlineIcs({ value: 'Deadline: 31 August 2027', page: 2 }, 'notice.pdf'), null);
  assert.equal(buildDeadlineIcs({ value: 'Deadline: 31 August 2027', quote: 'Deadline: 31 August 2027' }, 'notice.pdf'), null);
});
