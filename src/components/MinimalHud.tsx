import React from 'react';
import type { StationId } from '../types/gym';

interface MinimalHudProps {
  soundEnabled: boolean;
  onToggleSound: () => void;
  onReset: () => void;
  onStationTap: (id: StationId) => void;
  onBenchHold: (down: boolean) => void;
}

export const MinimalHud: React.FC<MinimalHudProps> = ({
  soundEnabled,
  onToggleSound,
  onReset,
  onStationTap,
  onBenchHold,
}) => {
  return (
    <div className="hud-layer" aria-label="BUU GYM Controls">
      <header className="hud-brand">
        <span className="hud-title">BUU GYM</span>
        <span className="hud-tagline">the world&apos;s least serious gym</span>
      </header>

      <div className="hud-actions">
        <button
          type="button"
          className="hud-ring-btn"
          aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
          aria-pressed={soundEnabled}
          onClick={onToggleSound}
          title={soundEnabled ? 'Sound On' : 'Sound Off'}
        >
          {soundEnabled ? (
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" />
              <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
              <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
              <line x1="22" y1="9" x2="16" y2="15" />
              <line x1="16" y1="9" x2="22" y2="15" />
            </svg>
          )}
        </button>

        <button
          type="button"
          className="hud-ring-btn"
          aria-label="Reset gym"
          onClick={onReset}
          title="Reset"
        >
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
            <path d="M3 3v5h5" />
          </svg>
        </button>
      </div>

      {/* Screen-reader & keyboard-focusable station triggers (invisible unless focused) */}
      <nav className="hud-a11y-bar" aria-label="Exercise stations keyboard controls">
        <button
          type="button"
          className="hud-sr-pill"
          onClick={() => onStationTap('pullup')}
          aria-label="Pull-up Buu: perform pull-up (shortcut key 1)"
        >
          1 · Pull-up
        </button>
        <button
          type="button"
          className="hud-sr-pill"
          onClick={() => onStationTap('cardio')}
          aria-label="Cardio Buu: speed boost (shortcut key 2)"
        >
          2 · Cardio
        </button>
        <button
          type="button"
          className="hud-sr-pill"
          onPointerDown={() => onBenchHold(true)}
          onPointerUp={() => onBenchHold(false)}
          onPointerLeave={() => onBenchHold(false)}
          onKeyDown={(e) => {
            if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
              e.preventDefault();
              onBenchHold(true);
            }
          }}
          onKeyUp={(e) => {
            if (e.key === ' ' || e.key === 'Enter') {
              e.preventDefault();
              onBenchHold(false);
            }
          }}
          aria-label="Bench Press Buu: hold to lift barbell (shortcut key 3)"
        >
          3 · Bench
        </button>
        <button
          type="button"
          className="hud-sr-pill"
          onClick={() => onStationTap('boxing')}
          aria-label="Boxing Buu: punch reflex ball (shortcut key 4)"
        >
          4 · Boxing
        </button>
      </nav>
    </div>
  );
};
