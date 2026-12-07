import React from 'react';
import type { User } from 'firebase/auth';
import { Check, Copy, LogOut } from 'lucide-react';

export type AppSection = 'scegli' | 'guido';

interface TopBarProps {
  activeSection: AppSection;
  onSelectSection: (section: AppSection) => void;
  pendingCount: number;
  user: User | null;
  isConnected: boolean;
  copiedLink: boolean;
  onCopyInviteLink: () => void;
  onSignOut: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeSection,
  onSelectSection,
  pendingCount,
  user,
  isConnected,
  copiedLink,
  onCopyInviteLink,
  onSignOut,
}) => {
  const navItems: { id: AppSection; label: string }[] = [
    { id: 'scegli', label: 'Scegli i giorni' },
    {
      id: 'guido',
      label: pendingCount > 0 ? `Area Guido (${pendingCount})` : 'Area Guido',
    },
  ];

  return (
    <header className="border-b border-[#eadbd9] bg-[#fffdfc]/95 backdrop-blur-xs">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => onSelectSection('scegli')}
          className="font-display text-lg font-semibold tracking-tight text-[#2b1e21] whitespace-nowrap shrink-0 cursor-pointer hover:text-[#9f2b48] transition-colors focus-visible:outline-2 focus-visible:outline-[#9f2b48] focus-visible:outline-offset-4 rounded-sm"
        >
          Uscite con Guido
        </button>

        {/* Zone 2: Clean single-line text nav links */}
        <nav
          aria-label="Navigazione principale"
          className="hidden md:flex items-center gap-6 text-sm font-medium"
        >
          {navItems.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#9f2b48] focus-visible:outline-offset-4 ${
                  isActive
                    ? 'border-[#9f2b48] text-[#2b1e21] font-semibold'
                    : 'border-transparent text-[#6e575b] hover:text-[#2b1e21] hover:border-[#dfccca]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center gap-3 shrink-0">
          {isConnected && user ? (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-2 rounded-lg border border-[#eadbd9] bg-[#f9f1f0] px-3.5 py-2 text-xs font-medium text-[#2b1e21] hover:bg-[#f4e5e4] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#9f2b48]"
              title={`Calendario collegato: ${user.email ?? 'Guido'}`}
            >
              <span className="max-w-[160px] truncate">
                {user.email ?? 'Guido'}
              </span>
              <LogOut className="h-3.5 w-3.5 text-[#6e575b]" aria-hidden="true" />
              <span className="sr-only">Disconnetti Google Calendar</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onCopyInviteLink}
              className="inline-flex items-center gap-2 rounded-lg border border-[#dfccca] bg-[#fffdfc] px-4 py-2 text-xs font-semibold text-[#2b1e21] hover:bg-[#fcf4f5] hover:border-[#c8a8a7] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#9f2b48]"
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#1f6f54]" aria-hidden="true" />
                  Link copiato
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-[#856d72]" aria-hidden="true" />
                  Copia link invito
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
