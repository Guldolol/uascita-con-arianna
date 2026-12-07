export type TimeSlotId = 'pranzo' | 'pomeriggio' | 'aperitivo' | 'cena' | 'tutto_il_giorno' | 'personalizzato';

export interface TimeSlotPreset {
  id: TimeSlotId;
  label: string;
  shortLabel: string;
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
  isAllDay: boolean;
}

export interface SyncedCalendarEventRef {
  date: string; // YYYY-MM-DD
  eventId: string;
  htmlLink?: string;
}

export interface HangoutResponse {
  id: string;
  friendName: string;
  dates: string[]; // sorted YYYY-MM-DD
  timeSlot: TimeSlotId;
  customStartTime?: string;
  customEndTime?: string;
  note: string;
  createdAt: string; // ISO
  syncedToCalendar: boolean;
  syncedAt?: string;
  calendarEvents?: SyncedCalendarEventRef[];
}

export interface GoogleCalendarEventItem {
  id: string;
  summary: string;
  description?: string;
  htmlLink?: string;
  location?: string;
  status?: string;
  start: {
    dateTime?: string;
    date?: string;
    timeZone?: string;
  };
  end: {
    dateTime?: string;
    date?: string;
    timeZone?: string;
  };
  extendedProperties?: {
    private?: {
      sourceApp?: string;
      responseId?: string;
      friendName?: string;
    };
  };
}

export interface CalendarGridCell {
  isoDate: string;
  dayNumber: number;
  inCurrentMonth: boolean;
  isToday: boolean;
  isPast: boolean;
}

export interface CalendarEventDraft {
  date: string;
  summary: string;
  description: string;
  start: { dateTime?: string; date?: string; timeZone?: string };
  end: { dateTime?: string; date?: string; timeZone?: string };
  extendedProperties: {
    private: {
      sourceApp: string;
      responseId: string;
      friendName: string;
    };
  };
}
