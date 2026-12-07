import React, { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { Calendar } from 'lucide-react';
import { AvailabilityForm } from './components/AvailabilityForm';
import { CalendarPicker } from './components/CalendarPicker';
import { ConfirmModal, type ConfirmItemPreview } from './components/ConfirmModal';
import { GuidoHub } from './components/GuidoHub';
import { TopBar, type AppSection } from './components/TopBar';
import {
  createGoogleCalendarEvents,
  deleteAvailabilityResponse,
  deleteGoogleCalendarEvent,
  fetchGoogleCalendarEvents,
  fetchResponses,
  fetchResponsesSummary,
  markResponseSynced,
  submitAvailabilityResponse,
} from './services/api';
import {
  clearAccessToken,
  getAccessToken,
  googleSignIn,
  initAuth,
  logout,
} from './services/googleAuth';
import type { GoogleCalendarEventItem, HangoutResponse } from './types';
import {
  buildBatchCalendarEventDrafts,
  buildCalendarEventDrafts,
  formatItalianDateLong,
  getTimeSlotDetails,
  toggleSelectedDate,
} from './utils/calendarLogic';

const HERO_IMAGE_PATH = '/src/assets/images/guido_romantic_aperitivo_1796656100943.jpg';

type PendingModalAction =
  | { kind: 'sync-response'; response: HangoutResponse }
  | { kind: 'sync-all-pending'; responses: HangoutResponse[] }
  | { kind: 'delete-response'; response: HangoutResponse }
  | { kind: 'delete-calendar-event'; event: GoogleCalendarEventItem }
  | null;

export default function App() {
  const now = new Date();
  const [activeSection, setActiveSection] = useState<AppSection>('scegli');
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [selectedDates, setSelectedDates] = useState<string[]>([]);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  // Summary count (public, non-sensitive) & owner-only full list
  const [pendingSummaryCount, setPendingSummaryCount] = useState(0);
  const [responses, setResponses] = useState<HangoutResponse[]>([]);
  const [isLoadingResponses, setIsLoadingResponses] = useState(false);

  // Guido's Google Auth & Calendar state
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [calendarEvents, setCalendarEvents] = useState<GoogleCalendarEventItem[]>([]);
  const [isLoadingEvents, setIsLoadingEvents] = useState(false);
  const [calendarError, setCalendarError] = useState<string | null>(null);

  // Share link copy feedback & toast feedback
  const [copiedLink, setCopiedLink] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Mandatory confirmation modal before Calendar mutations or deletions
  const [pendingAction, setPendingAction] = useState<PendingModalAction>(null);
  const [isModalProcessing, setIsModalProcessing] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 4500);
  }, []);

  const loadSummary = useCallback(async () => {
    try {
      const summary = await fetchResponsesSummary();
      setPendingSummaryCount(summary.pendingCount);
    } catch (err) {
      console.error('Errore riepilogo risposte:', err);
    }
  }, []);

  const loadOwnerData = useCallback(async (tokenOverride?: string): Promise<HangoutResponse[]> => {
    const token = tokenOverride ?? getAccessToken();
    if (!token) return [];

    setIsLoadingResponses(true);
    setIsLoadingEvents(true);
    setCalendarError(null);

    try {
      const [list, events] = await Promise.all([
        fetchResponses(token),
        fetchGoogleCalendarEvents(token),
      ]);
      setResponses(list);
      setPendingSummaryCount(list.filter((r) => !r.syncedToCalendar).length);
      setCalendarEvents(events);
      return list;
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      if (status === 401 || status === 403) {
        clearAccessToken();
        setAccessToken(null);
        const message =
          err instanceof Error
            ? err.message
            : 'Sessione non valida. Accedi con l’account Google di Guido.';
        setAuthError(message);
        setCalendarError(message);
      } else {
        setCalendarError(
          err instanceof Error
            ? err.message
            : 'Impossibile leggere i dati da Google Calendar.'
        );
      }
      return [];
    } finally {
      setIsLoadingResponses(false);
      setIsLoadingEvents(false);
    }
  }, []);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  useEffect(() => {
    const unsubscribe = initAuth(
      (authedUser, token) => {
        setUser(authedUser);
        setAccessToken(token);
        setAuthError(null);
        loadOwnerData(token);
      },
      () => {
        setAccessToken(null);
      }
    );
    return () => unsubscribe();
  }, [loadOwnerData]);

  const handleSignIn = async () => {
    setIsLoggingIn(true);
    setAuthError(null);
    setCalendarError(null);
    try {
      const result = await googleSignIn();
      setUser(result.user);
      setAccessToken(result.accessToken);
      showToast('Google Calendar di Guido collegato.');
      const loadedList = await loadOwnerData(result.accessToken);
      const pending = loadedList.filter((r) => !r.syncedToCalendar);
      if (pending.length > 0) {
        setPendingAction({ kind: 'sync-all-pending', responses: loadedList });
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Accesso con Google annullato o non riuscito.';
      setAuthError(msg);
      showToast(msg);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    setUser(null);
    setAccessToken(null);
    setResponses([]);
    setCalendarEvents([]);
    setCalendarError(null);
    setAuthError(null);
    await loadSummary();
    showToast('Google Calendar disconnesso.');
  };

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleJumpToday = () => {
    const t = new Date();
    setViewYear(t.getFullYear());
    setViewMonth(t.getMonth());
  };

  const handleToggleDate = (isoDate: string) => {
    setSelectedDates((prev) => toggleSelectedDate(prev, isoDate));
  };

  const handleCopyInviteLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      showToast('Copia l’indirizzo dalla barra del browser per inviarlo ai tuoi amici.');
    }
  };

  const handleConfirmModal = async () => {
    if (!pendingAction) return;
    setIsModalProcessing(true);
    let syncedAny = false;

    try {
      const token = accessToken ?? getAccessToken();

      if (pendingAction.kind === 'sync-response') {
        if (!token) {
          setPendingAction(null);
          await handleSignIn();
          return;
        }
        const drafts = buildCalendarEventDrafts(pendingAction.response);
        const createdRefs = await createGoogleCalendarEvents(token, drafts);
        const updated = await markResponseSynced(
          token,
          pendingAction.response.id,
          createdRefs
        );
        syncedAny = true;
        setResponses((prev) => {
          const next = prev.map((r) => (r.id === updated.id ? updated : r));
          setPendingSummaryCount(next.filter((r) => !r.syncedToCalendar).length);
          return next;
        });
        await loadOwnerData(token);
        showToast(
          `Creati ${createdRefs.length} eventi sul Google Calendar di Guido per l’uscita con ${pendingAction.response.friendName}.`
        );
      } else if (pendingAction.kind === 'sync-all-pending') {
        if (!token) {
          setPendingAction(null);
          await handleSignIn();
          return;
        }
        const groups = buildBatchCalendarEventDrafts(pendingAction.responses);
        let totalCreated = 0;
        for (const group of groups) {
          const createdRefs = await createGoogleCalendarEvents(token, group.drafts);
          await markResponseSynced(token, group.response.id, createdRefs);
          syncedAny = true;
          totalCreated += createdRefs.length;
        }
        await loadOwnerData(token);
        showToast(`Sincronizzati ${totalCreated} eventi sul Google Calendar di Guido.`);
      } else if (pendingAction.kind === 'delete-response') {
        if (!token) {
          setPendingAction(null);
          return;
        }
        await deleteAvailabilityResponse(token, pendingAction.response.id);
        setResponses((prev) => {
          const next = prev.filter((r) => r.id !== pendingAction.response.id);
          setPendingSummaryCount(next.filter((r) => !r.syncedToCalendar).length);
          return next;
        });
        showToast(`Risposta di ${pendingAction.response.friendName} eliminata.`);
      } else if (pendingAction.kind === 'delete-calendar-event') {
        if (!token) {
          setPendingAction(null);
          return;
        }
        await deleteGoogleCalendarEvent(token, pendingAction.event.id);
        setCalendarEvents((prev) => prev.filter((e) => e.id !== pendingAction.event.id));
        showToast('Evento rimosso dal Google Calendar di Guido.');
      }

      setPendingAction(null);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Operazione non riuscita. Riprova.';
      setCalendarError(msg);
      showToast(msg);
      if (syncedAny) {
        await loadOwnerData();
      }
      setPendingAction(null);
    } finally {
      setIsModalProcessing(false);
    }
  };

  const isCalendarConnected = Boolean(accessToken);
  const displayedPendingCount = isCalendarConnected
    ? responses.filter((r) => !r.syncedToCalendar).length
    : pendingSummaryCount;

  // Build ConfirmModal details dynamically
  let modalProps: {
    open: boolean;
    variant: 'primary' | 'danger';
    title: string;
    description: string;
    items: ConfirmItemPreview[];
    confirmLabel: string;
  } = {
    open: false,
    variant: 'primary',
    title: '',
    description: '',
    items: [],
    confirmLabel: 'Conferma',
  };

  if (pendingAction?.kind === 'sync-response') {
    const resp = pendingAction.response;
    const slot = getTimeSlotDetails(resp.timeSlot, resp.customStartTime, resp.customEndTime);
    const drafts = buildCalendarEventDrafts(resp);
    modalProps = {
      open: true,
      variant: 'primary',
      title: `Creare ${drafts.length} ${drafts.length === 1 ? 'evento' : 'eventi'} sul Google Calendar di Guido?`,
      description: `Verranno aggiunti sul calendario di Guido gli eventi per le date proposte da ${resp.friendName}.`,
      items: drafts.map((d) => ({
        title: d.summary,
        subtitle: `${formatItalianDateLong(d.date)} · ${slot.displayLabel}`,
      })),
      confirmLabel: 'Conferma e crea su Calendar',
    };
  } else if (pendingAction?.kind === 'sync-all-pending') {
    const groups = buildBatchCalendarEventDrafts(pendingAction.responses);
    const allItems: ConfirmItemPreview[] = groups.flatMap((group) => {
      const slot = getTimeSlotDetails(
        group.response.timeSlot,
        group.response.customStartTime,
        group.response.customEndTime
      );
      return group.drafts.map((d) => ({
        title: d.summary,
        subtitle: `${formatItalianDateLong(d.date)} · ${slot.displayLabel}`,
      }));
    });
    modalProps = {
      open: true,
      variant: 'primary',
      title: `Salvare ${allItems.length} ${allItems.length === 1 ? 'evento' : 'eventi'} sul Google Calendar di Guido?`,
      description: `Verranno aggiunti direttamente sul calendario di Guido tutti i giorni proposti dagli ospiti ancora in attesa.`,
      items: allItems,
      confirmLabel: 'Salva ora su Google Calendar',
    };
  } else if (pendingAction?.kind === 'delete-response') {
    const resp = pendingAction.response;
    modalProps = {
      open: true,
      variant: 'danger',
      title: `Eliminare la risposta di ${resp.friendName}?`,
      description:
        'Questa azione rimuove la risposta dall’elenco salvato (eventuali eventi già creati su Google Calendar non verranno toccati).',
      items: resp.dates.map((d) => ({
        title: formatItalianDateLong(d),
      })),
      confirmLabel: 'Elimina risposta',
    };
  } else if (pendingAction?.kind === 'delete-calendar-event') {
    const ev = pendingAction.event;
    modalProps = {
      open: true,
      variant: 'danger',
      title: 'Rimuovere evento dal Google Calendar di Guido?',
      description:
        'L’evento verrà eliminato definitivamente dal Google Calendar principale di Guido.',
      items: [
        {
          title: ev.summary || '(Senza titolo)',
          subtitle: ev.start.dateTime ?? ev.start.date ?? '',
        },
      ],
      confirmLabel: 'Rimuovi da Calendar',
    };
  }

  return (
    <div className="romantic-canvas min-h-screen text-[#2b1e21] flex flex-col">
      <TopBar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        pendingCount={displayedPendingCount}
        user={user}
        isConnected={isCalendarConnected}
        copiedLink={copiedLink}
        onCopyInviteLink={handleCopyInviteLink}
        onSignOut={handleSignOut}
      />

      {/* Mobile section navigation */}
      <div className="border-b border-[#eadbd9] bg-[#fffdfc]/90 px-4 py-2 md:hidden">
        <div className="mx-auto flex max-w-6xl items-center gap-1 rounded-xl bg-[#f4e9e8] p-1">
          <button
            type="button"
            onClick={() => setActiveSection('scegli')}
            className={`flex-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeSection === 'scegli'
                ? 'bg-[#fffdfc] text-[#2b1e21] shadow-xs'
                : 'text-[#6e575b]'
            }`}
          >
            Scegli i giorni
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('guido')}
            className={`flex-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeSection === 'guido'
                ? 'bg-[#fffdfc] text-[#2b1e21] shadow-xs'
                : 'text-[#6e575b]'
            }`}
          >
            {displayedPendingCount > 0
              ? `Area Guido (${displayedPendingCount})`
              : 'Area Guido'}
          </button>
        </div>
      </div>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-4 sm:px-6 sm:py-5">
        {activeSection === 'scegli' && (
          <div className="space-y-4">
            {/* Editorial 2-column Hero */}
            <section className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-7 flex flex-col justify-center">
                <p className="text-xs font-semibold tracking-wide text-[#9f2b48]">
                  Invito speciale · Un momento per noi
                </p>
                <h1 className="mt-1.5 font-display text-2xl sm:text-3xl lg:text-[2.1rem] font-semibold leading-[1.15] tracking-tight text-[#2b1e21] [text-wrap:balance]">
                  hey, qui ce Guido, guido vuole sapere in quali giorni ci possiiamo incontrare{' '}
                  <span className="italic text-[#9f2b48]">SECONDO TE</span>
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-[#5e4b4f] max-w-xl">
                  Tocca i giorni sul calendario qui sotto e invia la tua proposta: i nostri incontri arriveranno direttamente sul Google Calendar di Guido.
                </p>
              </div>

              <div className="lg:col-span-5">
                <div className="relative h-40 sm:h-44 lg:h-[164px] overflow-hidden rounded-2xl border border-[#eadbd9] bg-[#f4e9e8] shadow-sm">
                  {!heroImgFailed ? (
                    <img
                      src={HERO_IMAGE_PATH}
                      alt="Tavolo romantico a lume di candela su una terrazza italiana al tramonto"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#fceef1] to-[#f4e4e2] p-6 text-center">
                      <Calendar className="h-8 w-8 text-[#9f2b48]" aria-hidden="true" />
                      <p className="mt-2 font-display text-sm font-semibold text-[#2b1e21]">
                        Uscite con Guido
                      </p>
                    </div>
                  )}
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#241317]/75 via-[#241317]/15 to-transparent" />
                  <p className="pointer-events-none absolute bottom-3 left-4 right-4 text-xs font-medium text-[#fff9f7]">
                    Un calice al tramonto, una cena o un caffè · Scegli tu quando vederci
                  </p>
                </div>
              </div>
            </section>

            {/* 2-column calendar + submission form */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-stretch">
              <div className="lg:col-span-7">
                <CalendarPicker
                  viewYear={viewYear}
                  viewMonth={viewMonth}
                  selectedDates={selectedDates}
                  onToggleDate={handleToggleDate}
                  onPrevMonth={handlePrevMonth}
                  onNextMonth={handleNextMonth}
                  onJumpToday={handleJumpToday}
                />
              </div>

              <div className="lg:col-span-5">
                <AvailabilityForm
                  selectedDates={selectedDates}
                  onRemoveDate={(d) => setSelectedDates((prev) => prev.filter((item) => item !== d))}
                  onClearDates={() => setSelectedDates([])}
                  submitHandler={submitAvailabilityResponse}
                  onSubmitSuccess={(created) => {
                    setPendingSummaryCount((c) => c + 1);
                    if (isCalendarConnected) {
                      setResponses((prev) => [created, ...prev]);
                    }
                  }}
                  isCalendarConnected={isCalendarConnected}
                  onRequestCalendarSync={(resp) =>
                    setPendingAction({ kind: 'sync-response', response: resp })
                  }
                  onGoToResponses={() => setActiveSection('guido')}
                />
              </div>
            </div>
          </div>
        )}

        {activeSection === 'guido' && (
          <GuidoHub
            user={user}
            isConnected={isCalendarConnected}
            isLoggingIn={isLoggingIn}
            authError={authError}
            pendingSummaryCount={displayedPendingCount}
            responses={responses}
            isLoadingResponses={isLoadingResponses}
            events={calendarEvents}
            isLoadingEvents={isLoadingEvents}
            calendarError={calendarError}
            onSignIn={handleSignIn}
            onRefreshEvents={() => loadOwnerData()}
            onSyncAllPending={() =>
              setPendingAction({ kind: 'sync-all-pending', responses })
            }
            onSyncResponse={(resp) =>
              setPendingAction({ kind: 'sync-response', response: resp })
            }
            onDeleteResponse={(resp) =>
              setPendingAction({ kind: 'delete-response', response: resp })
            }
            onDeleteEvent={(ev) =>
              setPendingAction({ kind: 'delete-calendar-event', event: ev })
            }
            onGoToPicker={() => setActiveSection('scegli')}
          />
        )}
      </main>

      <footer className="border-t border-[#eadbd9] bg-[#fffdfc]/90">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 text-xs text-[#6e575b] sm:px-6">
          <span>Uscite con Guido · Sincronizzato esclusivamente sul calendario di Guido</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setActiveSection('scegli')}
              className="hover:text-[#9f2b48] transition-colors cursor-pointer"
            >
              Scegli i giorni
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('guido')}
              className="hover:text-[#9f2b48] transition-colors cursor-pointer"
            >
              Area Guido
            </button>
          </div>
        </div>
      </footer>

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-40 max-w-sm rounded-xl border border-[#5d2633] bg-[#2b1e21] px-4 py-3 text-sm font-medium text-[#fff9f7] shadow-lg"
        >
          {toastMessage}
        </div>
      )}

      <ConfirmModal
        open={modalProps.open}
        variant={modalProps.variant}
        title={modalProps.title}
        description={modalProps.description}
        items={modalProps.items}
        confirmLabel={modalProps.confirmLabel}
        isProcessing={isModalProcessing}
        onConfirm={handleConfirmModal}
        onCancel={() => !isModalProcessing && setPendingAction(null)}
      />
    </div>
  );
}
