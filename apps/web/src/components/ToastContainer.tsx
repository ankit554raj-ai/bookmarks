import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useBookmarks } from '../context/BookmarksContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useBookmarks();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
      {toasts.map((toast) => {
        const Icon =
          toast.type === 'success'
            ? CheckCircle2
            : toast.type === 'error'
              ? AlertCircle
              : Info;
        const toneClass =
          toast.type === 'success'
            ? 'border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200'
            : toast.type === 'error'
              ? 'border-red-200 dark:border-red-900 text-red-800 dark:text-red-200'
              : 'border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200';

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-2.5 p-3.5 rounded-xl bg-white dark:bg-slate-900 border shadow-md text-xs font-medium ${toneClass}`}
          >
            <Icon className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="flex-1 leading-relaxed">{toast.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="p-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
