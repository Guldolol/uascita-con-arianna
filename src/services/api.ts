import type {
  CalendarEventDraft,
  GoogleCalendarEventItem,
  HangoutResponse,
  SyncedCalendarEventRef,
  TimeSlotId,
} from '../types';

export async function fetchResponsesSummary(): Promise<{
  totalCount: number;
  pendingCount: number;
}> {
  const res = await fetch('/api/responses/summary');
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error ?? 'Impossibile leggere il riepilogo risposte.');
  }
  return {
    totalCount: Number(data.totalCount ?? 0),
    pendingCount: Number(data.pendingCount ?? 0),
  };
}

export async function fetchResponses(accessToken: string): Promise<HangoutResponse[]> {
  const res = await fetch('/api/responses', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data.error ?? 'Impossibile caricare le risposte.') as Error & {
      status?: number;
    };
    err.status = res.status;
    throw err;
  }
  return data.responses ?? [];
}

export async function submitAvailabilityResponse(payload: {
  friendName: string;
  dates: string[];
  timeSlot: TimeSlotId;
  customStartTime?: string;
  customEndTime?: string;
  note: string;
}): Promise<HangoutResponse> {
  const res = await fetch('/api/responses', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error ?? 'Errore durante l’invio della risposta.');
  }
  return data.response;
}

export async function markResponseSynced(
  accessToken: string,
  responseId: string,
  calendarEvents: SyncedCalendarEventRef[]
): Promise<HangoutResponse> {
  const res = await fetch(`/api/responses/${encodeURIComponent(responseId)}/sync`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ calendarEvents }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error ?? 'Impossibile aggiornare lo stato di sincronizzazione.');
  }
  return data.response;
}

export async function deleteAvailabilityResponse(
  accessToken: string,
  responseId: string
): Promise<void> {
  const res = await fetch(`/api/responses/${encodeURIComponent(responseId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error ?? 'Impossibile eliminare la risposta.');
  }
}

export async function fetchGoogleCalendarEvents(
  accessToken: string
): Promise<GoogleCalendarEventItem[]> {
  const res = await fetch('/api/calendar/events', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data.error ?? 'Errore nel caricamento di Google Calendar.') as Error & {
      status?: number;
    };
    err.status = res.status;
    throw err;
  }
  return data.events ?? [];
}

export async function createGoogleCalendarEvents(
  accessToken: string,
  drafts: CalendarEventDraft[]
): Promise<SyncedCalendarEventRef[]> {
  const res = await fetch('/api/calendar/events', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ events: drafts }),
  });
  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data.error ?? 'Errore nella creazione eventi su Google Calendar.') as Error & {
      status?: number;
    };
    err.status = res.status;
    throw err;
  }
  return data.createdEvents ?? [];
}

export async function deleteGoogleCalendarEvent(
  accessToken: string,
  eventId: string
): Promise<void> {
  const res = await fetch(`/api/calendar/events/${encodeURIComponent(eventId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data.error ?? 'Errore nella rimozione dell’evento.') as Error & {
      status?: number;
    };
    err.status = res.status;
    throw err;
  }
}
