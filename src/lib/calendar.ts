import type { Fact } from './api';

const MONTHS: Record<string, number> = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4,
  may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9,
  september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12,
};

function validDate(year: number, month: number, day: number) {
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
    ? { year, month, day }
    : null;
}

function dateParts(text: string) {
  const iso = text.match(/\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/);
  if (iso) return validDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  const named = text.match(/\b(\d{1,2})\s+([A-Za-z]+)\.?[,]?\s+(20\d{2})\b/) ?? text.match(/\b([A-Za-z]+)\.?\s+(\d{1,2})[,]?\s+(20\d{2})\b/);
  if (named) {
    const monthWord = named[2].length <= 2 ? named[1] : named[2];
    const day = Number(named[2].length <= 2 ? named[2] : named[1]);
    const month = MONTHS[monthWord.toLowerCase()];
    return month ? validDate(Number(named[3]), month, day) : null;
  }
  return null;
}

function unambiguousDate(text: string) {
  const candidates = text.match(/\b(?:20\d{2}-\d{1,2}-\d{1,2}|\d{1,2}\s+[A-Za-z]+\.?[,]?\s+20\d{2}|[A-Za-z]+\.?\s+\d{1,2}[,]?\s+20\d{2})\b/g) || [];
  const parsed = candidates.map(dateParts).filter((date): date is NonNullable<typeof date> => Boolean(date));
  const unique = new Map(parsed.map((date) => [formatDate(date), date]));
  return unique.size === 1 ? [...unique.values()][0] : null;
}

function timeParts(text: string) {
  const match = text.match(/\b(?:at\s*)?(\d{1,2}):([0-5]\d)\s*(AM|PM)?\s*(IST|UTC|GMT|Z)?\b/i)
    ?? text.match(/\bat\s+(\d{1,2})(?::([0-5]\d))?\s*(AM|PM)\s*(IST|UTC|GMT|Z)?\b/i);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2] || 0);
  const ampm = match[3]?.toUpperCase();
  if (ampm) {
    if (hour < 1 || hour > 12) return null;
    hour = (hour % 12) + (ampm === 'PM' ? 12 : 0);
  } else if (hour > 23) return null;
  let zone = match[4]?.toUpperCase() || '';
  // The second regex places AM/PM in group 3 and the zone in group 4 as well.
  if (!zone && /\b(?:IST|UTC|GMT|Z)\b/i.test(match[0])) zone = match[0].match(/IST|UTC|GMT|Z/i)?.[0].toUpperCase() || '';
  return { hour, minute, zone };
}

function pad(value: number) { return String(value).padStart(2, '0'); }
function formatDate(date: { year: number; month: number; day: number }) { return `${date.year}${pad(date.month)}${pad(date.day)}`; }
function escapeIcs(value: string) { return value.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;'); }

export function buildDeadlineIcs(fact: Fact, documentName: string, now = new Date()): string | null {
  if (!fact.page || !fact.quote?.trim() || !fact.value?.trim()) return null;
  const searchable = `${fact.value} ${fact.explanation || ''} ${fact.quote}`;
  if (!/(deadline|due\s+date|due\s+by|submit\s+by|no\s+later\s+than|last\s+date|closing\s+date|अंतिम\s+(?:तिथि|तारीख)|शेवटची\s+तारीख)/i.test(searchable)) return null;
  const date = unambiguousDate(searchable);
  if (!date) return null;
  const time = timeParts(searchable);
  const uid = `${globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`}@samjhopatra-ai`;
  const stamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}Z`;
  const title = `Document deadline: ${fact.value}`;
  const description = `Extracted from uploaded document: ${documentName}\nSource page: ${fact.page}\nSupporting passage: ${fact.quote}`;
  let start: string;
  let end: string | null = null;
  if (!time) {
    start = `DTSTART;VALUE=DATE:${formatDate(date)}`;
    const nextDate = new Date(Date.UTC(date.year, date.month - 1, date.day + 1));
    end = `DTEND;VALUE=DATE:${formatDate({ year: nextDate.getUTCFullYear(), month: nextDate.getUTCMonth() + 1, day: nextDate.getUTCDate() })}`;
  } else {
    const local = new Date(Date.UTC(date.year, date.month - 1, date.day, time.hour, time.minute));
    if (time.zone === 'IST') local.setUTCMinutes(local.getUTCMinutes() - 330);
    const utc = time.zone === 'UTC' || time.zone === 'GMT' || time.zone === 'Z';
    const dateTime = `${local.getUTCFullYear()}${pad(local.getUTCMonth() + 1)}${pad(local.getUTCDate())}T${pad(local.getUTCHours())}${pad(local.getUTCMinutes())}00${utc || time.zone === 'IST' ? 'Z' : ''}`;
    start = `DTSTART:${dateTime}`;
    // A timed deadline is an instant; omitting DTEND avoids inventing an event duration.
  }
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SamjhoPatra AI//Document Deadline//EN', 'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT', `UID:${uid}`, `DTSTAMP:${stamp}`, start, ...(end ? [end] : []),
    `SUMMARY:${escapeIcs(title)}`, `DESCRIPTION:${escapeIcs(description)}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:-P1D', `DESCRIPTION:${escapeIcs(`Reminder: ${title}`)}`, 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR', '',
  ].join('\r\n');
}

export function downloadDeadlineCalendar(fact: Fact, documentName: string) {
  const content = buildDeadlineIcs(fact, documentName);
  if (!content) return false;
  const url = URL.createObjectURL(new Blob([content], { type: 'text/calendar;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `samjhopatra-deadline-${documentName.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'document'}.ics`;
  anchor.click();
  URL.revokeObjectURL(url);
  return true;
}
