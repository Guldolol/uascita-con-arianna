import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDaysToIsoDate,
  buildBatchCalendarEventDrafts,
  buildCalendarEventDrafts,
  buildIcsFeed,
  buildMonthGrid,
  computePopularDates,
  formatItalianDateLong,
  isOwnerEmail,
  toggleSelectedDate,
  validateAvailabilitySubmission,
} from './calendarLogic';
import type { HangoutResponse } from '../types';

test('buildMonthGrid builds a 42-cell Monday-first grid with accurate month flags', () => {
  // December 2026: Dec 1 is Tuesday -> Monday Nov 30 should be first cell
  const cells = buildMonthGrid(2026, 11, '2026-12-07');
  assert.equal(cells.length, 42);
  assert.equal(cells[0].isoDate, '2026-11-30');
  assert.equal(cells[0].inCurrentMonth, false);
  assert.equal(cells[1].isoDate, '2026-12-01');
  assert.equal(cells[1].inCurrentMonth, true);
  assert.equal(cells[1].isPast, true);

  const todayCell = cells.find((c) => c.isoDate === '2026-12-07');
  assert.ok(todayCell);
  assert.equal(todayCell.isToday, true);
  assert.equal(todayCell.isPast, false);
});

test('toggleSelectedDate adds, removes, deduplicates and sorts dates chronologically', () => {
  let selected: string[] = [];
  selected = toggleSelectedDate(selected, '2026-12-18');
  selected = toggleSelectedDate(selected, '2026-12-10');
  selected = toggleSelectedDate(selected, '2026-12-14');
  assert.deepEqual(selected, ['2026-12-10', '2026-12-14', '2026-12-18']);

  selected = toggleSelectedDate(selected, '2026-12-14');
  assert.deepEqual(selected, ['2026-12-10', '2026-12-18']);
});

test('validateAvailabilitySubmission rejects empty name, empty dates, and invalid custom time ranges', () => {
  const emptyResult = validateAvailabilitySubmission({
    friendName: '   ',
    dates: [],
    timeSlot: 'cena',
  });
  assert.equal(emptyResult.valid, false);
  assert.ok(emptyResult.errors.friendName);
  assert.ok(emptyResult.errors.dates);

  const badTimeResult = validateAvailabilitySubmission({
    friendName: 'Marco',
    dates: ['2026-12-12'],
    timeSlot: 'personalizzato',
    customStartTime: '22:00',
    customEndTime: '20:00',
  });
  assert.equal(badTimeResult.valid, false);
  assert.ok(badTimeResult.errors.timeRange);

  const validResult = validateAvailabilitySubmission({
    friendName: 'Giulia',
    dates: ['2026-12-12', '2026-12-13'],
    timeSlot: 'aperitivo',
  });
  assert.equal(validResult.valid, true);
});

test('buildCalendarEventDrafts builds timed and all-day Google Calendar payloads properly', () => {
  const timedResponse: HangoutResponse = {
    id: 'resp-1',
    friendName: 'Marco',
    dates: ['2026-12-19', '2026-12-12'],
    timeSlot: 'cena',
    note: 'Pizzeria da Michele',
    createdAt: '2026-12-07T10:00:00.000Z',
    syncedToCalendar: false,
  };

  const timedDrafts = buildCalendarEventDrafts(timedResponse, 'Europe/Rome');
  assert.equal(timedDrafts.length, 2);
  // Sorted chronologically
  assert.equal(timedDrafts[0].date, '2026-12-12');
  assert.equal(timedDrafts[0].summary, 'Uscita con Marco: Pizzeria da Michele');
  assert.equal(timedDrafts[0].start.dateTime, '2026-12-12T20:30:00+01:00');
  assert.equal(timedDrafts[0].end.dateTime, '2026-12-12T23:00:00+01:00');
  assert.equal(timedDrafts[0].extendedProperties.private.responseId, 'resp-1');

  const allDayResponse: HangoutResponse = {
    id: 'resp-2',
    friendName: 'Sara',
    dates: ['2026-12-31'],
    timeSlot: 'tutto_il_giorno',
    note: '',
    createdAt: '2026-12-07T10:00:00.000Z',
    syncedToCalendar: false,
  };

  const allDayDrafts = buildCalendarEventDrafts(allDayResponse, 'Europe/Rome');
  assert.equal(allDayDrafts[0].start.date, '2026-12-31');
  assert.equal(allDayDrafts[0].end.date, '2027-01-01');
  assert.equal(addDaysToIsoDate('2026-12-31', 1), '2027-01-01');
});

test('computePopularDates ranks dates by number of matching friends and formatItalianDateLong formats Italian dates', () => {
  const responses: HangoutResponse[] = [
    {
      id: '1',
      friendName: 'Marco',
      dates: ['2026-12-12', '2026-12-14'],
      timeSlot: 'cena',
      note: '',
      createdAt: '2026-12-07T10:00:00.000Z',
      syncedToCalendar: false,
    },
    {
      id: '2',
      friendName: 'Elena',
      dates: ['2026-12-14', '2026-12-15'],
      timeSlot: 'aperitivo',
      note: '',
      createdAt: '2026-12-07T11:00:00.000Z',
      syncedToCalendar: true,
    },
  ];

  const popular = computePopularDates(responses);
  assert.equal(popular[0].date, '2026-12-14');
  assert.equal(popular[0].count, 2);
  assert.deepEqual(popular[0].friends, ['Marco', 'Elena']);
  assert.equal(formatItalianDateLong('2026-12-14'), 'Lunedì 14 Dicembre 2026');
});

test('isOwnerEmail enforces Guido email and buildBatchCalendarEventDrafts selects only unsynced responses', () => {
  assert.equal(isOwnerEmail('guidomontanari2001@gmail.com'), true);
  assert.equal(isOwnerEmail('  GuidoMontanari2001@GMAIL.com '), true);
  assert.equal(isOwnerEmail('altro@gmail.com'), false);
  assert.equal(isOwnerEmail(null), false);

  const responses: HangoutResponse[] = [
    {
      id: 'pending-1',
      friendName: 'Luca',
      dates: ['2026-12-12'],
      timeSlot: 'aperitivo',
      note: 'Spritz',
      createdAt: '2026-12-07T10:00:00.000Z',
      syncedToCalendar: false,
    },
    {
      id: 'done-1',
      friendName: 'Elena',
      dates: ['2026-12-13'],
      timeSlot: 'cena',
      note: '',
      createdAt: '2026-12-07T11:00:00.000Z',
      syncedToCalendar: true,
    },
  ];

  const batch = buildBatchCalendarEventDrafts(responses, 'Europe/Rome');
  assert.equal(batch.length, 1);
  assert.equal(batch[0].response.id, 'pending-1');
  assert.equal(batch[0].drafts[0].summary, 'Uscita con Luca: Spritz');
});

test('buildIcsFeed produces valid VCALENDAR with timed and all-day VEVENT entries', () => {
  const responses: HangoutResponse[] = [
    {
      id: 'ics-1',
      friendName: 'Giulia',
      dates: ['2026-12-20'],
      timeSlot: 'aperitivo',
      note: 'Spritz, centro',
      createdAt: '2026-12-07T12:00:00.000Z',
      syncedToCalendar: false,
    },
    {
      id: 'ics-2',
      friendName: 'Matteo',
      dates: ['2026-12-24'],
      timeSlot: 'tutto_il_giorno',
      note: '',
      createdAt: '2026-12-07T12:05:00.000Z',
      syncedToCalendar: false,
    },
  ];

  const ics = buildIcsFeed(responses, 'Europe/Rome');
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n'));
  assert.ok(ics.includes('SUMMARY:Uscita con Giulia: Spritz\\, centro\r\n'));
  assert.ok(ics.includes('DTSTART;TZID=Europe/Rome:20261220T190000\r\n'));
  assert.ok(ics.includes('DTSTART;VALUE=DATE:20261224\r\n'));
  assert.ok(ics.includes('DTEND;VALUE=DATE:20261225\r\n'));
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
});
