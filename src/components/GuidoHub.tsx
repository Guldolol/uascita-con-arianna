import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import { AlertCircle, CalendarPlus, Download, Lock } from 'lucide-react';
import type { GoogleCalendarEventItem, HangoutResponse } from '../types';
import { buildIcsFeed, OWNER_EMAIL } from '../utils/calendarLogic';
import { CalendarEventsPanel } from './CalendarEventsPanel';
import { GoogleSignInButton } from './GoogleSignInButton';
import { ResponsesHub } from './ResponsesHub';

interface GuidoHubProps {
  user: User | null;
  isConnected: boolean;
  isLoggingIn: boolean;
  authError: string | null;
  responses: HangoutResponse[];
  isLoadingResponses: boolean;
  events: GoogleCalendarEventItem[];
  isLoadingEvents: boolean;
  calendarError: string | null;
  onSignIn: () => void;
  onRefreshEvents: () => void;
  onSyncAllPending: () => void;
  onSyncResponse: (response: HangoutResponse) => void;
  onDeleteResponse: (response: HangoutResponse) => void;
  onDeleteEvent: (event: GoogleCalendarEventItem) => void;
  onGoToPicker: () => void;
}

export const GuidoHub: React.FC<GuidoHubProps> = ({
  user,
  isConnected,
  isLoggingIn,
  authError,
  responses,
  isLoadingResponses,
  events,
  isLoadingEvents,
  calendarError,
  onSignIn,
  onRefreshEvents,
  onSyncAllPending,
  onSyncResponse,
  onDeleteResponse,
  onDeleteEvent,
  onGoToPicker,
}) => {
  const [ownerTab, setOwnerTab] = useState<'risposte' | 'calendar'>('risposte');

  const handleDownloadIcs = () => {
    const icsContent = buildIcsFeed(responses, 'Europe/Rome');
    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'uscite-con-guido.ics';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (!user) {
    return (
      <div className="space-y-6">
        <section className="editorial-card rounded-2xl p-8 sm:p-10">
          <div className="mx-auto max-w-xl text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#fceef1] text-[#9f2b48]">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </div>
            <h1 className="mt-4 font-display text-2xl sm:text-3xl font-semibold text-[#2b1e21]">
              Area riservata a Guido
            </h1>
            <p className="mt-2.5 text-sm sm:text-base leading-relaxed text-[#5e4b4f]">
              Il calendario collegato a questo sito è esclusivamente quello di{' '}
              <span className="font-mono text-xs sm:text-sm font-medium text-[#2b1e21]">
                {OWNER_EMAIL}
              </span>
              . Accedi con questo account per vedere le proposte ricevute e salvarle concretamente sul tuo Google Calendar.
            </p>

            {authError && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#f2c4ce] bg-[#fdf2f4] p-3.5 text-left text-sm text-[#931c30]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{authError}</span>
              </div>
            )}

            <div className="mt-6 flex justify-center">
              <GoogleSignInButton
                onClick={onSignIn}
                disabled={isLoggingIn}
                label={isLoggingIn ? 'Verifica account…' : 'Sign in with Google'}
              />
            </div>
          </div>
        </section>
      </div>
    );
  }

  const pendingResponses = responses.filter((r) => !r.syncedToCalendar);

  return (
    <div className="space-y-6">
      {/* Batch sync banner when connected and guests submitted dates */}
      {isConnected && pendingResponses.length > 0 && (
        <div className="flex flex-col gap-4 rounded-2xl border border-[#e4b8c3] bg-[#fceef1]/90 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-display text-base font-semibold text-[#2b1e21]">
              {pendingResponses.length === 1
                ? '1 nuova risposta pronta per il tuo Google Calendar'
                : `${pendingResponses.length} nuove risposte pronte per il tuo Google Calendar`}
            </p>
            <p className="mt-0.5 text-sm text-[#5e4b4f]">
              Tutti i giorni inseriti dagli ospiti verranno salvati direttamente nel calendario di{' '}
              <span className="font-medium text-[#2b1e21]">{user?.email ?? OWNER_EMAIL}</span>.
            </p>
          </div>
          <button
            type="button"
            onClick={onSyncAllPending}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#9f2b48] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#832039] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <CalendarPlus className="h-4 w-4" aria-hidden="true" />
            Salva tutto su Google Calendar
          </button>
        </div>
      )}

      {/* Sub-navigation between Responses & Calendar Events */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 rounded-xl bg-[#f4e9e8] p-1">
          <button
            type="button"
            onClick={() => setOwnerTab('risposte')}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              ownerTab === 'risposte'
                ? 'bg-[#fffdfc] text-[#2b1e21] shadow-xs'
                : 'text-[#6e575b] hover:text-[#2b1e21]'
            }`}
          >
            Risposte ospiti ({responses.length})
          </button>
          <button
            type="button"
            onClick={() => setOwnerTab('calendar')}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              ownerTab === 'calendar'
                ? 'bg-[#fffdfc] text-[#2b1e21] shadow-xs'
                : 'text-[#6e575b] hover:text-[#2b1e21]'
            }`}
          >
            Eventi su Google Calendar ({events.length})
          </button>
        </div>

        <div className="flex items-center gap-3">
          {responses.length > 0 && (
            <>
              <button
                type="button"
                onClick={handleDownloadIcs}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6e575b] hover:text-[#9f2b48] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Esporta .ics
              </button>
              <span className="text-[#dfccca]" aria-hidden="true">
                ·
              </span>
            </>
          )}
          <p className="font-mono text-xs text-[#856d72]">
            {user?.email ?? OWNER_EMAIL}
          </p>
        </div>
      </div>

      {ownerTab === 'risposte' ? (
        <ResponsesHub
          responses={responses}
          isLoading={isLoadingResponses}
          isCalendarConnected={isConnected}
          isLoggingIn={isLoggingIn}
          onSignIn={onSignIn}
          onSyncResponse={onSyncResponse}
          onDeleteResponse={onDeleteResponse}
          onGoToPicker={onGoToPicker}
        />
      ) : (
        <CalendarEventsPanel
          user={user}
          isConnected={isConnected}
          isLoggingIn={isLoggingIn}
          events={events}
          isLoadingEvents={isLoadingEvents}
          error={calendarError}
          onSignIn={onSignIn}
          onRefresh={onRefreshEvents}
          onDeleteEvent={onDeleteEvent}
          onGoToResponses={() => setOwnerTab('risposte')}
        />
      )}
    </div>
  );
};
