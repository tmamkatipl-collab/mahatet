import React from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { canInstall, isInstalled, installApp } = usePWAInstall();

  if (isInstalled || !canInstall) return null;

  return (
    <button
      type="button"
      onClick={() => void installApp()}
      className={
        compact
          ? 'px-2.5 py-2 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap min-h-[44px]'
          : 'w-full py-2.5 px-3 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-bold hover:bg-indigo-100 transition-colors flex items-center justify-center gap-2 min-h-[44px]'
      }
    >
      <Download className="w-4 h-4 shrink-0" />
      <span>{compact ? 'App इंस्टॉल' : 'मोबाईलवर App इंस्टॉल करा'}</span>
    </button>
  );
};
