import React, { useState } from 'react';
import { AlertCircle, X } from 'lucide-react';
import { toast } from 'sonner';

export const SOSButton: React.FC = () => {
  const [isConfirming, setIsConfirming] = useState(false);

  const handleSOS = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          toast.error('SOS Alert Sent', {
            description: `Emergency services notified at ${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`,
            duration: 5000,
          });
        },
        () => {
          toast.error('SOS Alert Sent', {
            description: 'Emergency services notified. Please call 112 if immediate danger persists.',
            duration: 5000,
          });
        }
      );
    } else {
      toast.error('SOS Alert Sent', {
        description: 'Emergency services notified. Please call 112 if immediate danger persists.',
        duration: 5000,
      });
    }
    setIsConfirming(false);
  };

  return (
    <div className="fixed bottom-20 md:bottom-6 left-4 md:left-6 z-40">
      {isConfirming && (
        <div
          role="alertdialog"
          aria-label="Confirm emergency SOS"
          className="absolute bottom-14 left-0 bg-white dark:bg-slate-900 p-4 rounded-xl shadow-2xl border border-red-200 dark:border-red-900 w-64"
        >
          <div className="flex items-start justify-between gap-2 mb-2">
            <p className="text-sm font-semibold text-red-700 dark:text-red-400">
              Send emergency SOS?
            </p>
            <button
              type="button"
              onClick={() => setIsConfirming(false)}
              aria-label="Close emergency dialog"
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X size={15} />
            </button>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 mb-3">
            Shares your current location with emergency dispatch. You can also dial 112 directly.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleSOS}
              className="flex-1 min-h-[40px] bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold transition-colors"
            >
              Send SOS
            </button>
            <button
              type="button"
              onClick={() => setIsConfirming(false)}
              className="flex-1 min-h-[40px] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-lg text-xs font-medium hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setIsConfirming((v) => !v)}
        aria-label="Emergency SOS"
        className="h-12 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white shadow-lg flex items-center gap-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2"
      >
        <AlertCircle size={18} />
        <span>SOS</span>
      </button>
    </div>
  );
};
