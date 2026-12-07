import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import type {
  CalendarEventDraft,
  GoogleCalendarEventItem,
  HangoutResponse,
  SyncedCalendarEventRef,
  TimeSlotId,
} from '../types';
import { db, handleFirestoreError, OperationType } from './firebase';

const GOOGLE_CALENDAR_API = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';

function timestampToIso(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') {
    return value;
  }
  return new Date().toISOString();
}

async function safeParseJson(res: Response): Promise<Record<string, unknown>> {
  const raw = await res.text();
  if (!raw) return {};
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return { message: raw.slice(0, 180) };
  }
}

export async function submitAvailabilityResponse(payload: {
  friendName: string;
  dates: string[];
  timeSlot: TimeSlotId;
  customStartTime?: string;
  customEndTime?: string;
  note: string;
}): Promise<HangoutResponse> {
  const cleanDates = [...new Set(payload.dates)].sort();
  const cleanName = payload.friendName.trim();
  const cleanNote = payload.note.trim().slice(0, 240);
  const id = `resp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const docData: Record<string, unknown> = {
    friendName: cleanName,
    dates: cleanDates,
    timeSlot: payload.timeSlot,
    note: cleanNote,
    createdAt: serverTimestamp(),
    syncedToCalendar: false,
  };

  if (
    payload.timeSlot === 'personalizzato' &&
    payload.customStartTime &&
    payload.customEndTime
  ) {
    docData.customStartTime = payload.customStartTime;
    docData.customEndTime = payload.customEndTime;
  }

  try {
    await setDoc(doc(db, 'responses', id), docData);
    return {
      id,
      friendName: cleanName,
      dates: cleanDates,
      timeSlot: payload.timeSlot,
      customStartTime:
        payload.timeSlot === 'personalizzato' ? payload.customStartTime : undefined,
      customEndTime:
        payload.timeSlot === 'personalizzato' ? payload.customEndTime : undefined,
      note: cleanNote,
      createdAt: new Date().toISOString(),
      syncedToCalendar: false,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `responses/${id}`);
  }
}

export async function fetchResponses(): Promise<HangoutResponse[]> {
  try {
    const q = query(
      collection(db, 'responses'),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        friendName: String(data.friendName ?? ''),
        dates: Array.isArray(data.dates) ? data.dates.map(String) : [],
        timeSlot: (data.timeSlot as TimeSlotId) ?? 'aperitivo',
        customStartTime:
          typeof data.customStartTime === 'string' ? data.customStartTime : undefined,
        customEndTime:
          typeof data.customEndTime === 'string' ? data.customEndTime : undefined,
        note: typeof data.note === 'string' ? data.note : '',
        createdAt: timestampToIso(data.createdAt),
        syncedToCalendar: Boolean(data.syncedToCalendar),
        syncedAt: data.syncedAt ? timestampToIso(data.syncedAt) : undefined,
        calendarEvents: Array.isArray(data.calendarEvents)
          ? (data.calendarEvents as SyncedCalendarEventRef[])
          : undefined,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'responses');
  }
}

export async function markResponseSynced(
  responseId: string,
  calendarEvents: SyncedCalendarEventRef[]
): Promise<HangoutResponse | null> {
  const path = `responses/${responseId}`;
  try {
    await updateDoc(doc(db, 'responses', responseId), {
      syncedToCalendar: true,
      syncedAt: serverTimestamp(),
      calendarEvents,
    });
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAvailabilityResponse(responseId: string): Promise<void> {
  const path = `responses/${responseId}`;
  try {
    await deleteDoc(doc(db, 'responses', responseId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchGoogleCalendarEvents(
  accessToken: string
): Promise<GoogleCalendarEventItem[]> {
  const timeMin = new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString();
  const params = new URLSearchParams({
    timeMin,
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: '40',
  });

  const res = await fetch(`${GOOGLE_CALENDAR_API}?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const data = await safeParseJson(res);
  if (!res.ok) {
    const apiErr = (data.error as { message?: string } | undefined)?.message;
    const err = new Error(
      apiErr ?? (typeof data.message === 'string' ? data.message : 'Errore nel caricamento di Google Calendar.')
    ) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return Array.isArray(data.items) ? (data.items as GoogleCalendarEventItem[]) : [];
}

export async function createGoogleCalendarEvents(
  accessToken: string,
  drafts: CalendarEventDraft[]
): Promise<SyncedCalendarEventRef[]> {
  const createdEvents: SyncedCalendarEventRef[] = [];

  for (const draft of drafts) {
    const res = await fetch(GOOGLE_CALENDAR_API, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        summary: draft.summary,
        description: draft.description,
        start: draft.start,
        end: draft.end,
        extendedProperties: draft.extendedProperties,
      }),
    });

    const data = await safeParseJson(res);
    if (!res.ok) {
      const apiErr = (data.error as { message?: string } | undefined)?.message;
      const err = new Error(
        apiErr ?? (typeof data.message === 'string' ? data.message : 'Errore nella creazione evento su Google Calendar.')
      ) as Error & { status?: number };
      err.status = res.status;
      throw err;
    }

    createdEvents.push({
      date: draft.date,
      eventId: String(data.id ?? ''),
      htmlLink: typeof data.htmlLink === 'string' ? data.htmlLink : undefined,
    });
  }

  return createdEvents;
}

export async function deleteGoogleCalendarEvent(
  accessToken: string,
  eventId: string
): Promise<void> {
  const res = await fetch(`${GOOGLE_CALENDAR_API}/${encodeURIComponent(eventId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok && res.status !== 204) {
    const data = await safeParseJson(res);
    const apiErr = (data.error as { message?: string } | undefined)?.message;
    const err = new Error(
      apiErr ?? (typeof data.message === 'string' ? data.message : 'Errore nella rimozione dell’evento.')
    ) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
}
