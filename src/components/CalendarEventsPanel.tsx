import React, { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  Calendar,
  ExternalLink,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import type { GoogleCalendarEventItem } from '../types';
import { GoogleSignInButton } from './GoogleSignInButton';

interface CalendarEventsPanelProps {
  user: User | null;
  isConnected: boolean;
  isLoggingIn: boolean;
  events: GoogleCalendarEventItem[];
  isLoadingEvents: boolean;
  error: string | null;
  onSignIn: () => void;
  onRefresh: () => void;
  onDeleteEvent: (event: GoogleCalendarEventItem) => void;
  onGoToResponses: () => void;
}

function formatEventDateTime(event: GoogleCalendarEventItem): {
  dateLabel: string;
  timeLabel: string;
} {
  if (event.start.date) {
    const [y, m, d] = event.start.date.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return {
      dateLabel: dt.toLocaleDateString('it-IT', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
      timeLabel: 'Tutto il giorno',
    };
  }

  if (event.start.dateTime) {
    const startDt = new Date(event.start.dateTime);
    const endDt = event.end.dateTime ? new Date(event.end.dateTime) : null;
    const dateLabel = startDt.toLocaleDateString('it-IT', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const startTime = startDt.toLocaleTimeString('it-IT', {
      hour: '2-digit',
      minute: '2-digit',
    });
    const endTime = endDt
      ? endDt.toLocaleTimeString('it-IT', {
          hour: '2-digit',
          minute: '2-digit',
        })
      : '';
    return {
      dateLabel,
      timeLabel: endTime ? `${startTime} – ${endTime}` : startTime,
    };
  }

  return { dateLabel: 'Data non specificata', timeLabel: '' };
}

export const CalendarEventsPanel: React.FC<CalendarEventsPanelProps> = ({
  user,
  isConnected,
  isLoggingIn,
  events,
  isLoadingEvents,
  error,
  onSignIn,
  onRefresh,
  onDeleteEvent,
  onGoToResponses,
}) => {
  const [filter, setFilter] = useState<'all' | 'hangouts'>('all');

  const filteredEvents = useMemo(() => {
    if (filter === 'all') return events;
    return events.filter(
      (ev) =>
        ev.extendedProperties?.private?.sourceApp === 'uscite-con-guido' ||
        ev.summary?.toLowerCase().startsWith('uscita con ')
    );
  }, [events, filter]);

  if (!isConnected) {
    return (
      <section className="editorial-card rounded-2xl p-8 sm:p-10">
        <div className="mx-auto max-w-xl text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#fceef1] text-[#9f2b48]">
            <Calendar className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-semibold text-[#2b1e21]">
            Collega il tuo Google Calendar
          </h1>
          <p className="mt-2 text-sm sm:text-base leading-relaxed text-[#5e4b4f]">
            Accedi con il tuo account Google per vedere i tuoi impegni in tempo reale e ricevere direttamente su Google Calendar gli eventi delle vostre uscite proposte dagli amici.
          </p>
          <div className="mt-6 flex justify-center">
            <GoogleSignInButton
              onClick={onSignIn}
              disabled={isLoggingIn}
              label={isLoggingIn ? 'Connessione in corso…' : 'Sign in with Google'}
            />
          </div>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-[#eadbd9] pb-6">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#2b1e21]">
            Le nostre uscite su Google Calendar
          </h1>
          <p className="mt-1.5 text-sm text-[#5e4b4f]">
            Eventi letti direttamente dal calendario principale di{' '}
            <span className="font-medium text-[#2b1e21]">{user?.email ?? 'Guido'}</span>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="flex items-center gap-1 rounded-xl bg-[#f4e9e8] p-1">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                filter === 'all'
                  ? 'bg-[#fffdfc] text-[#2b1e21] shadow-xs'
                  : 'text-[#6e575b] hover:text-[#2b1e21]'
              }`}
            >
              Tutti gli eventi
            </button>
            <button
              type="button"
              onClick={() => setFilter('hangouts')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                filter === 'hangouts'
                  ? 'bg-[#fffdfc] text-[#2b1e21] shadow-xs'
                  : 'text-[#6e575b] hover:text-[#2b1e21]'
              }`}
            >
              Solo nostre uscite
            </button>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoadingEvents}
            className="inline-flex items-center gap-2 rounded-xl border border-[#dfccca] bg-[#fffdfc] px-3.5 py-2 text-xs font-semibold text-[#2b1e21] hover:bg-[#fcf4f5] transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isLoadingEvents ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            Aggiorna
          </button>
        </div>
      </div>

      {/* Error banner */}
      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-[#f2c4ce] bg-[#fdf2f4] p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5 text-sm text-[#931c30]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={onSignIn}
            className="rounded-xl bg-[#b4233c] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#931c30] transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
          >
            Riconnetti Google
          </button>
        </div>
      )}

      {/* Event list */}
      {isLoadingEvents ? (
        <div className="space-y-3">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-20 animate-pulse rounded-xl border border-[#eadbd9] bg-[#fffdfc]"
            />
          ))}
        </div>
      ) : filteredEvents.length === 0 ? (
        <div className="editorial-card rounded-2xl p-10 text-center">
          <Calendar className="mx-auto h-8 w-8 text-[#b8979b]" aria-hidden="true" />
          <h2 className="mt-3 font-display text-lg font-semibold text-[#2b1e21]">
            {filter === 'hangouts'
              ? 'Nessuna uscita ancora creata su Google Calendar'
              : 'Nessun evento in programma'}
          </h2>
          <p className="mt-1 text-sm text-[#5e4b4f]">
            Vai nella sezione Risposte per inviare i giorni proposti dai tuoi amici direttamente sul tuo Google Calendar.
          </p>
          <button
            type="button"
            onClick={onGoToResponses}
            className="mt-5 inline-flex items-center rounded-xl bg-[#9f2b48] px-4 py-2 text-sm font-semibold text-white hover:bg-[#832039] transition-colors cursor-pointer"
          >
            Vai alle risposte
          </button>
        </div>
      ) : (
        <div className="editorial-card divide-y divide-[#efe2e0] rounded-2xl">
          {filteredEvents.map((event) => {
            const { dateLabel, timeLabel } = formatEventDateTime(event);
            const isFromApp =
              event.extendedProperties?.private?.sourceApp === 'uscite-con-guido' ||
              event.summary?.toLowerCase().startsWith('uscita con ');

            return (
              <article
                key={event.id}
                className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <h3 className="font-display text-base font-semibold text-[#2b1e21]">
                      {event.summary || '(Senza titolo)'}
                    </h3>
                    {isFromApp && (
                      <>
                        <span className="text-[#dfccca]" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-xs font-medium text-[#9f2b48]">
                          Uscita programmata
                        </span>
                      </>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#5e4b4f] tabular-nums">
                    <span className="font-medium capitalize">{dateLabel}</span>
                    {timeLabel && (
                      <>
                        <span className="text-[#dfccca]" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-mono">{timeLabel}</span>
                      </>
                    )}
                  </div>

                  {event.description && (
                    <p className="line-clamp-1 text-xs text-[#856d72]">
                      {event.description}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  {event.htmlLink && (
                    <a
                      href={event.htmlLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#eadbd9] bg-[#fffdfc] px-3 py-2 text-xs font-medium text-[#2b1e21] hover:bg-[#fcf4f5] transition-colors whitespace-nowrap"
                    >
                      Apri
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => onDeleteEvent(event)}
                    aria-label={`Rimuovi evento ${event.summary}`}
                    className="inline-flex items-center justify-center rounded-xl border border-[#eadbd9] p-2 text-[#856d72] hover:border-[#f2c4ce] hover:bg-[#fdf2f4] hover:text-[#b4233c] transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
