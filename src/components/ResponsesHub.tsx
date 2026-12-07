import React from 'react';
import { CalendarPlus, CheckCircle2, Clock, Trash2, Users } from 'lucide-react';
import type { HangoutResponse } from '../types';
import {
  computePopularDates,
  formatItalianDateCompact,
  formatItalianDateLong,
  getTimeSlotDetails,
} from '../utils/calendarLogic';
import { GoogleSignInButton } from './GoogleSignInButton';

interface ResponsesHubProps {
  responses: HangoutResponse[];
  isLoading: boolean;
  isCalendarConnected: boolean;
  isLoggingIn: boolean;
  onSignIn: () => void;
  onSyncResponse: (response: HangoutResponse) => void;
  onDeleteResponse: (response: HangoutResponse) => void;
  onGoToPicker: () => void;
}

export const ResponsesHub: React.FC<ResponsesHubProps> = ({
  responses,
  isLoading,
  isCalendarConnected,
  isLoggingIn,
  onSignIn,
  onSyncResponse,
  onDeleteResponse,
  onGoToPicker,
}) => {
  const popularDates = computePopularDates(responses).slice(0, 3);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="border-b border-[#eadbd9] pb-6">
        <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#2b1e21]">
          Risposte ricevute dagli amici
        </h1>
        <p className="mt-1.5 text-sm sm:text-base text-[#5e4b4f]">
          Controlla i giorni proposti e invia le uscite direttamente sul tuo Google Calendar.
        </p>

        {!isCalendarConnected && (
          <div className="mt-5 flex flex-col gap-3 rounded-xl border border-[#eadbd9] bg-[#fffdfc] p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-[#2b1e21]">
              Collega il tuo Google Calendar per inviare qualsiasi risposta sul calendario con un clic.
            </p>
            <div className="shrink-0">
              <GoogleSignInButton
                onClick={onSignIn}
                disabled={isLoggingIn}
                label={isLoggingIn ? 'Connessione…' : 'Sign in with Google'}
              />
            </div>
          </div>
        )}
      </div>

      {/* Popular dates strip */}
      {popularDates.length > 0 && (
        <section aria-label="Giorni più gettonati">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#856d72]">
            Giorni con più disponibilità
          </h2>
          <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {popularDates.map((item) => (
              <div
                key={item.date}
                className="editorial-card rounded-xl p-4"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <p className="font-display text-base font-semibold text-[#2b1e21]">
                    {formatItalianDateLong(item.date)}
                  </p>
                  <span className="font-mono text-sm font-semibold text-[#9f2b48] tabular-nums shrink-0">
                    {item.count} {item.count === 1 ? 'voto' : 'voti'}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-[#6e575b]">
                  Disponibili: {item.friends.join(', ')}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Responses list */}
      <section aria-label="Elenco risposte">
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2].map((idx) => (
              <div
                key={idx}
                className="h-28 animate-pulse rounded-xl border border-[#eadbd9] bg-[#fffdfc]"
              />
            ))}
          </div>
        ) : responses.length === 0 ? (
          <div className="editorial-card rounded-2xl p-10 text-center">
            <Users className="mx-auto h-8 w-8 text-[#b8979b]" aria-hidden="true" />
            <h2 className="mt-3 font-display text-lg font-semibold text-[#2b1e21]">
              Nessuna risposta ancora arrivata
            </h2>
            <p className="mt-1 text-sm text-[#5e4b4f]">
              Condividi il link con i tuoi amici o prova a inserire i primi giorni dal calendario.
            </p>
            <button
              type="button"
              onClick={onGoToPicker}
              className="mt-5 inline-flex items-center rounded-xl bg-[#9f2b48] px-4 py-2 text-sm font-semibold text-white hover:bg-[#832039] transition-colors cursor-pointer"
            >
              Vai al calendario
            </button>
          </div>
        ) : (
          <div className="editorial-card divide-y divide-[#efe2e0] rounded-2xl">
            {responses.map((item) => {
              const slot = getTimeSlotDetails(
                item.timeSlot,
                item.customStartTime,
                item.customEndTime
              );
              const createdFormatted = new Date(item.createdAt).toLocaleDateString('it-IT', {
                day: '2-digit',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              });

              return (
                <article
                  key={item.id}
                  className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <h3 className="font-display text-lg font-semibold text-[#2b1e21]">
                        {item.friendName}
                      </h3>
                      <span className="text-[#dfccca]" aria-hidden="true">
                        ·
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2b1e21]">
                        {item.syncedToCalendar ? (
                          <>
                            <CheckCircle2
                              className="h-4 w-4 text-[#1f6f54]"
                              aria-hidden="true"
                            />
                            <span className="text-[#1f6f54]">Su Google Calendar</span>
                          </>
                        ) : (
                          <>
                            <Clock className="h-4 w-4 text-[#9a5c28]" aria-hidden="true" />
                            <span className="text-[#9a5c28]">In attesa di sincronizzazione</span>
                          </>
                        )}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[#2b1e21]">
                      <span className="font-medium tabular-nums">
                        {item.dates.map(formatItalianDateCompact).join(' · ')}
                      </span>
                      <span className="text-[#dfccca]" aria-hidden="true">
                        /
                      </span>
                      <span className="font-mono text-xs text-[#6e575b] tabular-nums">
                        {slot.displayLabel}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#856d72]">
                      {item.note && (
                        <>
                          <span className="text-[#5e4b4f]">“{item.note}”</span>
                          <span aria-hidden="true">·</span>
                        </>
                      )}
                      <span className="tabular-nums">Inviato {createdFormatted}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    {isCalendarConnected && (
                      <button
                        type="button"
                        onClick={() => onSyncResponse(item)}
                        className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          item.syncedToCalendar
                            ? 'border border-[#dfccca] bg-[#fffdfc] text-[#2b1e21] hover:bg-[#fcf4f5]'
                            : 'bg-[#9f2b48] text-white hover:bg-[#832039]'
                        }`}
                      >
                        <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                        {item.syncedToCalendar
                          ? 'Invia di nuovo a Calendar'
                          : 'Invia a Google Calendar'}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onDeleteResponse(item)}
                      aria-label={`Elimina la risposta di ${item.friendName}`}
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
      </section>
    </div>
  );
};
