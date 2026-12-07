import React from 'react';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  buildMonthGrid,
  formatItalianDateLong,
  formatMonthHeading,
  getTodayIsoDate,
  ITALIAN_WEEKDAYS_SHORT,
} from '../utils/calendarLogic';

interface CalendarPickerProps {
  viewYear: number;
  viewMonth: number; // 0-11
  selectedDates: string[];
  onToggleDate: (isoDate: string) => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onJumpToday: () => void;
}

export const CalendarPicker: React.FC<CalendarPickerProps> = ({
  viewYear,
  viewMonth,
  selectedDates,
  onToggleDate,
  onPrevMonth,
  onNextMonth,
  onJumpToday,
}) => {
  const todayIso = getTodayIsoDate();
  const cells = buildMonthGrid(viewYear, viewMonth, todayIso);
  const selectedSet = new Set(selectedDates);

  const now = new Date();
  const isAtCurrentMonth =
    viewYear === now.getFullYear() && viewMonth === now.getMonth();

  return (
    <section
      aria-label="Calendario disponibilità"
      className="editorial-card flex h-full flex-col justify-between rounded-2xl p-4 sm:p-5"
    >
      <div>
        {/* Month navigation header */}
        <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#efe2e0]">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#2b1e21]">
              {formatMonthHeading(viewYear, viewMonth)}
            </h2>
            <p className="mt-0.5 text-sm text-[#6e575b]">
              Seleziona uno o più giorni in cui sei disponibile
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!isAtCurrentMonth && (
              <button
                type="button"
                onClick={onJumpToday}
                className="rounded-lg border border-[#dfccca] bg-[#f9f1f0] px-3 py-2 text-xs font-semibold text-[#2b1e21] hover:bg-[#f4e5e4] transition-colors cursor-pointer whitespace-nowrap"
              >
                Oggi
              </button>
            )}
            <button
              type="button"
              onClick={onPrevMonth}
              aria-label="Mese precedente"
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#eadbd9] bg-[#fffdfc] text-[#2b1e21] hover:bg-[#fcf4f5] hover:border-[#cfaeb2] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#9f2b48]"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onNextMonth}
              aria-label="Mese successivo"
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#eadbd9] bg-[#fffdfc] text-[#2b1e21] hover:bg-[#fcf4f5] hover:border-[#cfaeb2] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#9f2b48]"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Weekday labels */}
        <div
          className="mt-2.5 grid grid-cols-7 gap-1.5 text-center"
          role="row"
          aria-hidden="true"
        >
          {ITALIAN_WEEKDAYS_SHORT.map((day, idx) => (
            <div
              key={day}
              className={`py-1 text-xs font-semibold tracking-wide ${
                idx >= 5 ? 'text-[#9f2b48]/80' : 'text-[#856d72]'
              }`}
            >
              {day}
            </div>
          ))}
        </div>

        {/* 42-cell calendar grid */}
        <div
          className="mt-1 grid grid-cols-7 gap-1.5"
          role="grid"
          aria-label={formatMonthHeading(viewYear, viewMonth)}
        >
          {cells.map((cell, index) => {
            const isSelected = selectedSet.has(cell.isoDate);
            const disabled = cell.isPast;
            const dateLabel = formatItalianDateLong(cell.isoDate);
            const isWeekend = index % 7 >= 5;

            return (
              <button
                key={cell.isoDate}
                type="button"
                disabled={disabled}
                aria-pressed={isSelected}
                aria-label={`${isSelected ? 'Deseleziona' : 'Seleziona'} ${dateLabel}`}
                data-date={cell.isoDate}
                onClick={() => onToggleDate(cell.isoDate)}
                className={`group relative flex min-h-[44px] sm:min-h-[46px] flex-col items-center justify-center rounded-xl border text-sm font-semibold tabular-nums transition-colors duration-100 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-[#9f2b48] focus-visible:outline-offset-2 ${
                  disabled
                    ? 'border-transparent bg-[#f6efee]/80 text-[#c9b7b9] cursor-not-allowed'
                    : isSelected
                    ? 'border-[#9f2b48] bg-[#9f2b48] text-white shadow-xs hover:bg-[#832039] cursor-pointer'
                    : cell.inCurrentMonth
                    ? isWeekend
                      ? 'border-[#eadbd9] bg-[#fdf5f5] text-[#2b1e21] hover:border-[#b8566e] hover:bg-[#fceef1] cursor-pointer'
                      : 'border-[#eadbd9] bg-[#fffdfc] text-[#2b1e21] hover:border-[#b8566e] hover:bg-[#fceef1] cursor-pointer'
                    : 'border-[#f3e9e7] bg-[#faf4f3] text-[#a79295] hover:border-[#dfccca] hover:text-[#2b1e21] cursor-pointer'
                }`}
              >
                <span>{cell.dayNumber}</span>
                {isSelected && (
                  <Check
                    className="mt-0.5 h-3 w-3 text-[#fceef1]"
                    strokeWidth={3}
                    aria-hidden="true"
                  />
                )}
                {!isSelected && cell.isToday && (
                  <span className="mt-0.5 text-[10px] font-bold leading-none text-[#9f2b48]">
                    Oggi
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Footer legend */}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-4 border-t border-[#efe2e0] pt-3 text-xs text-[#6e575b]">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-2">
            <span className="h-3.5 w-3.5 rounded border border-[#dfccca] bg-[#fffdfc]" aria-hidden="true" />
            Disponibile
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="h-3.5 w-3.5 rounded border border-[#9f2b48] bg-[#9f2b48]" aria-hidden="true" />
            Selezionato
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="h-3.5 w-3.5 rounded border border-[#eadbd9] bg-[#f6efee]" aria-hidden="true" />
            Passato
          </span>
        </div>
        <span className="font-mono font-medium tabular-nums text-[#2b1e21]">
          {selectedDates.length === 0
            ? '0 giorni scelti'
            : selectedDates.length === 1
            ? '1 giorno scelto'
            : `${selectedDates.length} giorni scelti`}
        </span>
      </div>
    </section>
  );
};
