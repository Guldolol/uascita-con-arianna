import type {
  CalendarEventDraft,
  CalendarGridCell,
  HangoutResponse,
  TimeSlotId,
  TimeSlotPreset,
} from '../types';

export const ITALIAN_MONTHS = [
  'Gennaio',
  'Febbraio',
  'Marzo',
  'Aprile',
  'Maggio',
  'Giugno',
  'Luglio',
  'Agosto',
  'Settembre',
  'Ottobre',
  'Novembre',
  'Dicembre',
] as const;

export const ITALIAN_WEEKDAYS_SHORT = [
  'Lun',
  'Mar',
  'Mer',
  'Gio',
  'Ven',
  'Sab',
  'Dom',
] as const;

export const ITALIAN_WEEKDAYS_FULL = [
  'Domenica',
  'Lunedì',
  'Martedì',
  'Mercoledì',
  'Giovedì',
  'Venerdì',
  'Sabato',
] as const;

export const TIME_SLOT_PRESETS: TimeSlotPreset[] = [
  {
    id: 'aperitivo',
    label: 'Aperitivo (19:00 – 21:00)',
    shortLabel: '19:00 – 21:00',
    startTime: '19:00',
    endTime: '21:00',
    isAllDay: false,
  },
  {
    id: 'cena',
    label: 'Cena (20:30 – 23:00)',
    shortLabel: '20:30 – 23:00',
    startTime: '20:30',
    endTime: '23:00',
    isAllDay: false,
  },
  {
    id: 'pomeriggio',
    label: 'Pomeriggio (16:00 – 18:30)',
    shortLabel: '16:00 – 18:30',
    startTime: '16:00',
    endTime: '18:30',
    isAllDay: false,
  },
  {
    id: 'pranzo',
    label: 'Pranzo (13:00 – 15:00)',
    shortLabel: '13:00 – 15:00',
    startTime: '13:00',
    endTime: '15:00',
    isAllDay: false,
  },
  {
    id: 'tutto_il_giorno',
    label: 'Tutto il giorno',
    shortLabel: 'Tutto il giorno',
    startTime: '00:00',
    endTime: '23:59',
    isAllDay: true,
  },
  {
    id: 'personalizzato',
    label: 'Orario personalizzato',
    shortLabel: 'Personalizzato',
    startTime: '18:00',
    endTime: '20:00',
    isAllDay: false,
  },
];

export function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function toIsoDate(year: number, monthZeroIndexed: number, day: number): string {
  return `${year}-${pad2(monthZeroIndexed + 1)}-${pad2(day)}`;
}

export function parseIsoDate(isoDate: string): { year: number; month: number; day: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) {
    throw new Error(`Data non valida: ${isoDate}`);
  }
  return {
    year: Number(match[1]),
    month: Number(match[2]) - 1,
    day: Number(match[3]),
  };
}

export function addDaysToIsoDate(isoDate: string, deltaDays: number): string {
  const { year, month, day } = parseIsoDate(isoDate);
  const utc = new Date(Date.UTC(year, month, day + deltaDays));
  return `${utc.getUTCFullYear()}-${pad2(utc.getUTCMonth() + 1)}-${pad2(utc.getUTCDate())}`;
}

export function getTodayIsoDate(now: Date = new Date()): string {
  return toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
}

/**
 * Generates a Monday-first 6-week (42 cells) calendar grid for the given month.
 */
export function buildMonthGrid(
  year: number,
  monthZeroIndexed: number,
  todayIso: string = getTodayIsoDate()
): CalendarGridCell[] {
  const firstDayOfMonth = new Date(Date.UTC(year, monthZeroIndexed, 1));
  // Convert Sunday=0..Saturday=6 into Monday=0..Sunday=6
  const mondayBasedOffset = (firstDayOfMonth.getUTCDay() + 6) % 7;

  const gridStartDate = new Date(Date.UTC(year, monthZeroIndexed, 1 - mondayBasedOffset));
  const cells: CalendarGridCell[] = [];

  for (let i = 0; i < 42; i++) {
    const cellDate = new Date(
      Date.UTC(
        gridStartDate.getUTCFullYear(),
        gridStartDate.getUTCMonth(),
        gridStartDate.getUTCDate() + i
      )
    );
    const cellYear = cellDate.getUTCFullYear();
    const cellMonth = cellDate.getUTCMonth();
    const cellDay = cellDate.getUTCDate();
    const isoDate = toIsoDate(cellYear, cellMonth, cellDay);

    cells.push({
      isoDate,
      dayNumber: cellDay,
      inCurrentMonth: cellYear === year && cellMonth === monthZeroIndexed,
      isToday: isoDate === todayIso,
      isPast: isoDate < todayIso,
    });
  }

  return cells;
}

export function toggleSelectedDate(selectedDates: string[], isoDate: string): string[] {
  const exists = selectedDates.includes(isoDate);
  const next = exists
    ? selectedDates.filter((d) => d !== isoDate)
    : [...selectedDates, isoDate];
  return [...new Set(next)].sort();
}

export function formatItalianDateLong(isoDate: string): string {
  const { year, month, day } = parseIsoDate(isoDate);
  const utc = new Date(Date.UTC(year, month, day));
  const weekday = ITALIAN_WEEKDAYS_FULL[utc.getUTCDay()];
  const monthName = ITALIAN_MONTHS[month];
  return `${weekday} ${day} ${monthName} ${year}`;
}

export function formatItalianDateCompact(isoDate: string): string {
  const { year, month, day } = parseIsoDate(isoDate);
  const utc = new Date(Date.UTC(year, month, day));
  const weekdayShort = ITALIAN_WEEKDAYS_FULL[utc.getUTCDay()].slice(0, 3);
  const monthShort = ITALIAN_MONTHS[month].slice(0, 3);
  return `${weekdayShort} ${day} ${monthShort}`;
}

export function formatMonthHeading(year: number, monthZeroIndexed: number): string {
  return `${ITALIAN_MONTHS[monthZeroIndexed]} ${year}`;
}

export function getTimeSlotDetails(
  timeSlot: TimeSlotId,
  customStartTime?: string,
  customEndTime?: string
): { startTime: string; endTime: string; isAllDay: boolean; displayLabel: string } {
  if (timeSlot === 'personalizzato') {
    const start = customStartTime && /^\d{2}:\d{2}$/.test(customStartTime) ? customStartTime : '18:00';
    const end = customEndTime && /^\d{2}:\d{2}$/.test(customEndTime) ? customEndTime : '20:00';
    return {
      startTime: start,
      endTime: end,
      isAllDay: false,
      displayLabel: `${start} – ${end}`,
    };
  }
  const preset = TIME_SLOT_PRESETS.find((item) => item.id === timeSlot) ?? TIME_SLOT_PRESETS[0];
  return {
    startTime: preset.startTime,
    endTime: preset.endTime,
    isAllDay: preset.isAllDay,
    displayLabel: preset.shortLabel,
  };
}

export interface SubmissionValidationResult {
  valid: boolean;
  errors: {
    friendName?: string;
    dates?: string;
    timeRange?: string;
  };
}

export function validateAvailabilitySubmission(input: {
  friendName: string;
  dates: string[];
  timeSlot: TimeSlotId;
  customStartTime?: string;
  customEndTime?: string;
}): SubmissionValidationResult {
  const errors: SubmissionValidationResult['errors'] = {};

  if (!input.friendName.trim()) {
    errors.friendName = 'Inserisci il tuo nome per far sapere a Guido chi risponde.';
  } else if (input.friendName.trim().length > 60) {
    errors.friendName = 'Il nome deve avere al massimo 60 caratteri.';
  }

  if (!input.dates || input.dates.length === 0) {
    errors.dates = 'Seleziona almeno un giorno sul calendario.';
  }

  if (input.timeSlot === 'personalizzato') {
    const start = input.customStartTime ?? '';
    const end = input.customEndTime ?? '';
    if (!/^\d{2}:\d{2}$/.test(start) || !/^\d{2}:\d{2}$/.test(end)) {
      errors.timeRange = 'Inserisci un orario di inizio e fine valido.';
    } else if (start >= end) {
      errors.timeRange = 'L’orario di fine deve essere successivo all’orario di inizio.';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Formats an RFC3339 local date-time string with numeric UTC offset,
 * e.g. "2026-12-12T20:30:00+01:00" for the target timezone.
 */
export function buildRfc3339LocalDateTime(
  isoDate: string,
  timeHHmm: string,
  timeZone: string = 'Europe/Rome'
): string {
  const { year, month, day } = parseIsoDate(isoDate);
  const [hourStr, minuteStr] = timeHHmm.split(':');
  const hour = Number(hourStr);
  const minute = Number(minuteStr);

  // Compute offset for the requested timezone at that approximate date/time
  const probeUtc = new Date(Date.UTC(year, month, day, hour, minute, 0));
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    timeZoneName: 'shortOffset',
  }).formatToParts(probeUtc);

  const tzName = parts.find((p) => p.type === 'timeZoneName')?.value ?? 'GMT+1';
  const offsetMatch = /GMT([+-])(\d{1,2})(?::(\d{2}))?/.exec(tzName);

  let offset = '+00:00';
  if (offsetMatch) {
    const sign = offsetMatch[1];
    const offH = pad2(Number(offsetMatch[2]));
    const offM = pad2(Number(offsetMatch[3] ?? '0'));
    offset = `${sign}${offH}:${offM}`;
  }

  return `${isoDate}T${pad2(hour)}:${pad2(minute)}:00${offset}`;
}

export function buildCalendarEventDrafts(
  response: HangoutResponse,
  timeZone: string = 'Europe/Rome'
): CalendarEventDraft[] {
  const slot = getTimeSlotDetails(
    response.timeSlot,
    response.customStartTime,
    response.customEndTime
  );
  const cleanName = response.friendName.trim();
  const cleanNote = response.note.trim();

  return [...response.dates].sort().map((date) => {
    const summary = cleanNote
      ? `Uscita con ${cleanName}: ${cleanNote}`
      : `Uscita con ${cleanName}`;

    const descriptionLines = [
      `Proposta inviata da ${cleanName} tramite Uscite con Guido.`,
      `Fascia oraria indicata: ${slot.displayLabel}.`,
    ];
    if (cleanNote) {
      descriptionLines.push(`Nota: ${cleanNote}`);
    }

    const start = slot.isAllDay
      ? { date }
      : {
          dateTime: buildRfc3339LocalDateTime(date, slot.startTime, timeZone),
          timeZone,
        };

    const end = slot.isAllDay
      ? { date: addDaysToIsoDate(date, 1) }
      : {
          dateTime: buildRfc3339LocalDateTime(date, slot.endTime, timeZone),
          timeZone,
        };

    return {
      date,
      summary,
      description: descriptionLines.join('\n'),
      start,
      end,
      extendedProperties: {
        private: {
          sourceApp: 'uscite-con-guido',
          responseId: response.id,
          friendName: cleanName,
        },
      },
    };
  });
}

export const OWNER_EMAIL = 'guidomontanari2001@gmail.com';

export function isOwnerEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === OWNER_EMAIL;
}

export interface BatchResponseDraftGroup {
  response: HangoutResponse;
  drafts: CalendarEventDraft[];
}

export function buildBatchCalendarEventDrafts(
  responses: HangoutResponse[],
  timeZone: string = 'Europe/Rome'
): BatchResponseDraftGroup[] {
  return responses
    .filter((r) => !r.syncedToCalendar && r.dates.length > 0)
    .map((response) => ({
      response,
      drafts: buildCalendarEventDrafts(response, timeZone),
    }));
}

export interface DatePopularity {
  date: string;
  count: number;
  friends: string[];
}

export function computePopularDates(responses: HangoutResponse[]): DatePopularity[] {
  const map = new Map<string, Set<string>>();

  for (const res of responses) {
    for (const date of res.dates) {
      if (!map.has(date)) {
        map.set(date, new Set());
      }
      map.get(date)!.add(res.friendName);
    }
  }

  return Array.from(map.entries())
    .map(([date, friendsSet]) => ({
      date,
      count: friendsSet.size,
      friends: Array.from(friendsSet),
    }))
    .sort((a, b) => b.count - a.count || a.date.localeCompare(b.date));
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function formatIcsLocalDateTime(isoDate: string, timeHHmm: string): string {
  const [y, m, d] = isoDate.split('-');
  const [hh, mm] = timeHHmm.split(':');
  return `${y}${m}${d}T${hh}${mm}00`;
}

function formatIcsUtcStamp(isoTimestamp: string): string {
  const d = new Date(isoTimestamp);
  if (Number.isNaN(d.getTime())) {
    return '20261207T000000Z';
  }
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

export function buildIcsFeed(
  responses: HangoutResponse[],
  timeZone: string = 'Europe/Rome'
): string {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Uscite con Guido//Calendario Disponibilita//IT',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Uscite con Guido',
    `X-WR-TIMEZONE:${timeZone}`,
  ];

  for (const resp of responses) {
    const drafts = buildCalendarEventDrafts(resp, timeZone);
    const slot = getTimeSlotDetails(resp.timeSlot, resp.customStartTime, resp.customEndTime);
    const dtStamp = formatIcsUtcStamp(resp.createdAt);

    for (const draft of drafts) {
      const uid = `${resp.id}-${draft.date}@uscite-con-guido`;
      lines.push('BEGIN:VEVENT');
      lines.push(`UID:${uid}`);
      lines.push(`DTSTAMP:${dtStamp}`);
      if (slot.isAllDay) {
        const startCompact = draft.date.replace(/-/g, '');
        const endCompact = addDaysToIsoDate(draft.date, 1).replace(/-/g, '');
        lines.push(`DTSTART;VALUE=DATE:${startCompact}`);
        lines.push(`DTEND;VALUE=DATE:${endCompact}`);
      } else {
        lines.push(
          `DTSTART;TZID=${timeZone}:${formatIcsLocalDateTime(draft.date, slot.startTime)}`
        );
        lines.push(
          `DTEND;TZID=${timeZone}:${formatIcsLocalDateTime(draft.date, slot.endTime)}`
        );
      }
      lines.push(`SUMMARY:${escapeIcsText(draft.summary)}`);
      lines.push(`DESCRIPTION:${escapeIcsText(draft.description)}`);
      lines.push('END:VEVENT');
    }
  }

  lines.push('END:VCALENDAR');
  return `${lines.join('\r\n')}\r\n`;
}
