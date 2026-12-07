import React, { useEffect, useState } from 'react';
import { CalendarCheck2, CalendarPlus, CheckCircle2, Send, Trash2, X } from 'lucide-react';
import type { HangoutResponse, TimeSlotId } from '../types';
import {
  formatItalianDateCompact,
  formatItalianDateLong,
  TIME_SLOT_PRESETS,
  validateAvailabilitySubmission,
} from '../utils/calendarLogic';

interface AvailabilityFormProps {
  selectedDates: string[];
  onRemoveDate: (isoDate: string) => void;
  onClearDates: () => void;
  onSubmitSuccess: (response: HangoutResponse) => void;
  submitHandler: (payload: {
    friendName: string;
    dates: string[];
    timeSlot: TimeSlotId;
    customStartTime?: string;
    customEndTime?: string;
    note: string;
  }) => Promise<HangoutResponse>;
  isCalendarConnected: boolean;
  onRequestCalendarSync: (response: HangoutResponse) => void;
  onGoToResponses: () => void;
}

const SLOT_CARD_LABELS: Record<TimeSlotId, { title: string; time: string }> = {
  aperitivo: { title: 'Aperitivo', time: '19:00 – 21:00' },
  cena: { title: 'Cena', time: '20:30 – 23:00' },
  pomeriggio: { title: 'Pomeriggio', time: '16:00 – 18:30' },
  pranzo: { title: 'Pranzo', time: '13:00 – 15:00' },
  tutto_il_giorno: { title: 'Tutto il giorno', time: 'Intera giornata' },
  personalizzato: { title: 'Altro orario', time: 'Su misura' },
};

export const AvailabilityForm: React.FC<AvailabilityFormProps> = ({
  selectedDates,
  onRemoveDate,
  onClearDates,
  onSubmitSuccess,
  submitHandler,
  isCalendarConnected,
  onRequestCalendarSync,
  onGoToResponses,
}) => {
  const [friendName, setFriendName] = useState('');
  const [timeSlot, setTimeSlot] = useState<TimeSlotId>('aperitivo');
  const [customStartTime, setCustomStartTime] = useState('18:30');
  const [customEndTime, setCustomEndTime] = useState('21:00');
  const [note, setNote] = useState('');

  const [errors, setErrors] = useState<{
    friendName?: string;
    dates?: string;
    timeRange?: string;
    server?: string;
  }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedResponse, setSubmittedResponse] = useState<HangoutResponse | null>(null);

  useEffect(() => {
    if (selectedDates.length > 0 && errors.dates) {
      setErrors((prev) => ({ ...prev, dates: undefined }));
    }
  }, [selectedDates.length, errors.dates]);

  useEffect(() => {
    if (
      errors.timeRange &&
      (timeSlot !== 'personalizzato' ||
        (customStartTime && customEndTime && customStartTime < customEndTime))
    ) {
      setErrors((prev) => ({ ...prev, timeRange: undefined }));
    }
  }, [timeSlot, customStartTime, customEndTime, errors.timeRange]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateAvailabilitySubmission({
      friendName,
      dates: selectedDates,
      timeSlot,
      customStartTime,
      customEndTime,
    });

    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    setIsSubmitting(true);
    try {
      const created = await submitHandler({
        friendName: friendName.trim(),
        dates: selectedDates,
        timeSlot,
        customStartTime: timeSlot === 'personalizzato' ? customStartTime : undefined,
        customEndTime: timeSlot === 'personalizzato' ? customEndTime : undefined,
        note: note.trim(),
      });
      setSubmittedResponse(created);
      onSubmitSuccess(created);

      // If Guido's Google Calendar is connected in this browser, prompt immediate Calendar save
      if (isCalendarConnected) {
        onRequestCalendarSync(created);
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Si è verificato un errore durante l’invio.';
      setErrors({ server: message });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetAfterSubmit = () => {
    setSubmittedResponse(null);
    setFriendName('');
    setNote('');
    setErrors({});
    onClearDates();
  };

  if (submittedResponse) {
    return (
      <section
        aria-label="Conferma invio risposta"
        className="editorial-card flex h-full flex-col justify-between rounded-2xl p-4 sm:p-5"
      >
        <div>
          <div className="flex items-start gap-3 pb-4 border-b border-[#efe2e0]">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#eef7f3] text-[#1f6f54]">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-xl font-semibold text-[#2b1e21]">
                Risposta inviata a Guido
              </h2>
              <p className="mt-1 text-sm text-[#5e4b4f]">
                Grazie {submittedResponse.friendName}, Guido ha ricevuto la tua disponibilità per{' '}
                <span className="font-semibold text-[#2b1e21] tabular-nums">
                  {submittedResponse.dates.length}
                </span>{' '}
                {submittedResponse.dates.length === 1 ? 'giorno' : 'giorni'}.
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#856d72]">
              Giorni proposti
            </p>
            <ul className="divide-y divide-[#efe2e0] rounded-xl border border-[#eadbd9] bg-[#f9f1f0]/70">
              {submittedResponse.dates.map((iso) => (
                <li
                  key={iso}
                  className="flex items-center justify-between px-3.5 py-2.5 text-sm text-[#2b1e21]"
                >
                  <span className="font-medium">{formatItalianDateLong(iso)}</span>
                  <span className="font-mono text-xs text-[#856d72] tabular-nums">{iso}</span>
                </li>
              ))}
            </ul>
          </div>

          {!isCalendarConnected && (
            <p className="mt-5 rounded-xl border border-[#eadbd9] bg-[#f9f1f0]/75 p-3.5 text-sm leading-relaxed text-[#5e4b4f]">
              I giorni che hai scelto sono stati memorizzati per essere aggiunti esclusivamente al Google Calendar di Guido.
            </p>
          )}
        </div>

        <div className="mt-6 flex flex-col gap-2.5 pt-4 border-t border-[#efe2e0]">
          {isCalendarConnected && !submittedResponse.syncedToCalendar && (
            <button
              type="button"
              onClick={() => onRequestCalendarSync(submittedResponse)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#9f2b48] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#832039] transition-colors cursor-pointer"
            >
              <CalendarPlus className="h-4 w-4" aria-hidden="true" />
              Salva ora sul Google Calendar di Guido
            </button>
          )}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleResetAfterSubmit}
              className="flex-1 rounded-xl border border-[#dfccca] bg-[#fffdfc] px-4 py-2.5 text-sm font-semibold text-[#2b1e21] hover:bg-[#fcf4f5] transition-colors cursor-pointer whitespace-nowrap"
            >
              Invia altri giorni
            </button>
            {isCalendarConnected && (
              <button
                type="button"
                onClick={onGoToResponses}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#dfccca] bg-[#fffdfc] px-4 py-2.5 text-sm font-semibold text-[#2b1e21] hover:bg-[#fcf4f5] transition-colors cursor-pointer whitespace-nowrap"
              >
                <CalendarCheck2 className="h-4 w-4 text-[#9f2b48]" aria-hidden="true" />
                Area Guido
              </button>
            )}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Invia la tua disponibilità"
      className="editorial-card flex h-full flex-col justify-between rounded-2xl p-4 sm:p-5"
    >
      <form onSubmit={handleSubmit} noValidate className="flex h-full flex-col justify-between">
        <div className="space-y-3">
          {/* Header & selected days list */}
          <div>
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#efe2e0]">
              <h2 className="font-display text-xl font-semibold text-[#2b1e21]">
                I giorni che hai scelto
              </h2>
              {selectedDates.length > 0 && (
                <button
                  type="button"
                  onClick={onClearDates}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#856d72] hover:text-[#b4233c] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Svuota
                </button>
              )}
            </div>

            {selectedDates.length === 0 ? (
              <div className="mt-2.5 rounded-xl border border-dashed border-[#dfccca] bg-[#faf3f2] px-3.5 py-2.5 text-sm text-[#6e575b]">
                Nessun giorno selezionato. Clicca uno o più giorni sul calendario per proporli a Guido.
              </div>
            ) : (
              <div className="mt-2.5 flex flex-wrap gap-1.5" aria-live="polite">
                {selectedDates.map((iso) => (
                  <span
                    key={iso}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#eadbd9] bg-[#fdf5f5] px-2.5 py-1 text-xs font-semibold text-[#2b1e21] tabular-nums"
                  >
                    <span>{formatItalianDateCompact(iso)}</span>
                    <button
                      type="button"
                      onClick={() => onRemoveDate(iso)}
                      aria-label={`Rimuovi ${formatItalianDateLong(iso)}`}
                      className="rounded p-0.5 text-[#856d72] hover:bg-[#f2dfe1] hover:text-[#2b1e21] transition-colors cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>
            )}
            {errors.dates && (
              <p role="alert" className="mt-2 text-xs font-medium text-[#b4233c]">
                {errors.dates}
              </p>
            )}
          </div>

          {/* Friend name */}
          <div>
            <label htmlFor="friend-name" className="block text-sm font-semibold text-[#2b1e21]">
              Il tuo nome
            </label>
            <input
              id="friend-name"
              name="friendName"
              type="text"
              value={friendName}
              onChange={(e) => {
                setFriendName(e.target.value);
                if (errors.friendName) setErrors((prev) => ({ ...prev, friendName: undefined }));
              }}
              placeholder="Es. Chiara, Giulia, Marco…"
              autoComplete="name"
              className="mt-1 block w-full rounded-xl border border-[#dfccca] bg-[#fffdfc] px-3.5 py-2 text-sm text-[#2b1e21] placeholder:text-[#a79295] focus:border-[#9f2b48] focus:outline-none focus:ring-2 focus:ring-[#9f2b48]/15"
            />
            {errors.friendName && (
              <p role="alert" className="mt-1.5 text-xs font-medium text-[#b4233c]">
                {errors.friendName}
              </p>
            )}
          </div>

          {/* Segmented time slot selector */}
          <div>
            <span className="block text-sm font-semibold text-[#2b1e21]">
              Quando preferisci vederci?
            </span>
            <div
              role="radiogroup"
              aria-label="Quando preferisci vederci?"
              className="mt-1.5 grid grid-cols-2 gap-1.5"
            >
              {TIME_SLOT_PRESETS.map((preset) => {
                const active = timeSlot === preset.id;
                const copy = SLOT_CARD_LABELS[preset.id];
                return (
                  <button
                    key={preset.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setTimeSlot(preset.id)}
                    className={`flex flex-col items-start rounded-xl border px-3 py-1.5 text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#9f2b48] ${
                      active
                        ? 'border-[#9f2b48] bg-[#fceef1] text-[#6d1930]'
                        : 'border-[#eadbd9] bg-[#fffdfc] text-[#2b1e21] hover:border-[#cfaeb2] hover:bg-[#fcf4f5]'
                    }`}
                  >
                    <span className="text-xs font-semibold">{copy.title}</span>
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        active ? 'text-[#9f2b48]' : 'text-[#856d72]'
                      }`}
                    >
                      {copy.time}
                    </span>
                  </button>
                );
              })}
            </div>

            {timeSlot === 'personalizzato' && (
              <div className="mt-2.5 grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="custom-start-time"
                    className="block text-xs font-medium text-[#5e4b4f]"
                  >
                    Dalle
                  </label>
                  <input
                    id="custom-start-time"
                    type="time"
                    value={customStartTime}
                    onChange={(e) => setCustomStartTime(e.target.value)}
                    className="mt-1 block w-full rounded-xl border border-[#dfccca] bg-[#fffdfc] px-3 py-2 font-mono text-sm text-[#2b1e21] tabular-nums focus:border-[#9f2b48] focus:outline-none focus:ring-2 focus:ring-[#9f2b48]/15"
                  />
                </div>
                <div>
                  <label
                    htmlFor="custom-end-time"
                    className="block text-xs font-medium text-[#5e4b4f]"
                  >
                    Alle
                  </label>
                  <input
                    id="custom-end-time"
                    type="time"
                    value={customEndTime}
                    onChange={(e) => setCustomEndTime(e.target.value)}
                    className="mt-1 block w-full rounded-xl border border-[#dfccca] bg-[#fffdfc] px-3 py-2 font-mono text-sm text-[#2b1e21] tabular-nums focus:border-[#9f2b48] focus:outline-none focus:ring-2 focus:ring-[#9f2b48]/15"
                  />
                </div>
              </div>
            )}
            {errors.timeRange && (
              <p role="alert" className="mt-1.5 text-xs font-medium text-[#b4233c]">
                {errors.timeRange}
              </p>
            )}
          </div>

          {/* Optional note */}
          <div>
            <label htmlFor="hangout-note" className="block text-sm font-semibold text-[#2b1e21]">
              Idea per l’uscita{' '}
              <span className="font-normal text-[#856d72]">(facoltativo)</span>
            </label>
            <input
              id="hangout-note"
              name="note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Es. Aperitivo al tramonto, cena a lume di candela…"
              maxLength={240}
              className="mt-1 block w-full rounded-xl border border-[#dfccca] bg-[#fffdfc] px-3.5 py-2 text-sm text-[#2b1e21] placeholder:text-[#a79295] focus:border-[#9f2b48] focus:outline-none focus:ring-2 focus:ring-[#9f2b48]/15"
            />
          </div>
        </div>

        <div className="mt-3.5 pt-3 border-t border-[#efe2e0]">
          {errors.server && (
            <p role="alert" className="mb-3 rounded-xl bg-[#fdf2f4] px-3 py-2 text-xs font-medium text-[#b4233c]">
              {errors.server}
            </p>
          )}
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#9f2b48] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#832039] transition-colors cursor-pointer disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-[#9f2b48] focus-visible:outline-offset-2"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            {isSubmitting ? 'Invio in corso…' : 'Manda la risposta'}
          </button>
        </div>
      </form>
    </section>
  );
};
