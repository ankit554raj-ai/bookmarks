import React, { useState } from 'react';
import { LayoutGrid, List, Monitor, Moon, Sun, Trash2 } from 'lucide-react';
import { ThemeMode, ViewMode } from '@bookmarks/shared';
import { useBookmarks } from '../context/BookmarksContext';
import { ConfirmDialog } from '../components/ConfirmDialog';

export const SettingsView: React.FC = () => {
  const { settings, updateSettings, clearLocalGuestData, user, notify } = useBookmarks();
  const [confirmClearGuest, setConfirmClearGuest] = useState(false);

  const handleTheme = async (theme: ThemeMode) => {
    try {
      await updateSettings({ theme });
      notify('success', `Theme set to ${theme}.`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to update theme.');
    }
  };

  const handleDefaultView = async (defaultView: ViewMode) => {
    try {
      await updateSettings({ defaultView });
      notify('success', `Default layout set to ${defaultView}.`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to update view.');
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold font-display text-slate-900 dark:text-slate-100">
          Settings
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Customize appearance, default layout, and backup preferences.
        </p>
      </div>

      {/* Theme */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Appearance</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Choose Light, Dark, or match your system preference.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3">
          {(
            [
              { id: 'light', label: 'Light', icon: Sun },
              { id: 'dark', label: 'Dark', icon: Moon },
              { id: 'system', label: 'System', icon: Monitor },
            ] as const
          ).map((opt) => {
            const Icon = opt.icon;
            const active = settings.theme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleTheme(opt.id)}
                className={`flex items-center justify-center gap-2 px-4 py-3 rounded-lg border text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-4 h-4" />
                {opt.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Default View */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Default Bookmark View
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Choose whether bookmark pages open in Grid or compact List mode.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 max-w-sm">
          <button
            type="button"
            onClick={() => handleDefaultView('grid')}
            className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border text-sm font-medium cursor-pointer ${
              settings.defaultView === 'grid'
                ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            <LayoutGrid className="w-4 h-4" />
            Grid
          </button>
          <button
            type="button"
            onClick={() => handleDefaultView('list')}
            className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border text-sm font-medium cursor-pointer ${
              settings.defaultView === 'list'
                ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            <List className="w-4 h-4" />
            List
          </button>
        </div>
      </section>

      {/* Auto-Backup Interval */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Automatic Google Drive Backup
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {user
                ? 'Runs periodically while you are signed in with an active Drive authorization.'
                : 'Sign in with Google to enable cloud backups.'}
            </p>
          </div>
          <input
            type="checkbox"
            checked={settings.autoBackupEnabled}
            disabled={!user}
            onChange={(e) => updateSettings({ autoBackupEnabled: e.target.checked })}
            className="w-4 h-4 accent-blue-600 cursor-pointer"
            aria-label="Toggle automatic backup"
          />
        </div>

        <div className="flex items-center gap-3">
          <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
            Backup Interval
          </label>
          <select
            value={settings.autoBackupIntervalHours}
            disabled={!user}
            onChange={(e) => updateSettings({ autoBackupIntervalHours: Number(e.target.value) })}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
          >
            <option value={6}>Every 6 hours</option>
            <option value={12}>Every 12 hours</option>
            <option value={24}>Every 24 hours</option>
            <option value={72}>Every 3 days</option>
          </select>
        </div>
      </section>

      {/* Guest Storage Reset */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Local Guest Mode Storage
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Remove all guest bookmarks, categories, and tags stored in this browser&apos;s IndexedDB.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setConfirmClearGuest(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 text-xs font-medium hover:bg-red-50 dark:hover:bg-red-950/50 cursor-pointer whitespace-nowrap"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Clear Guest Data
        </button>
      </section>

      <ConfirmDialog
        open={confirmClearGuest}
        title="Clear local Guest Mode data?"
        description="This removes all unauthenticated bookmarks, categories, and tags saved locally in this browser. Cloud data in your Google account will not be affected."
        confirmLabel="Clear Local Data"
        destructive
        onConfirm={async () => {
          await clearLocalGuestData();
          setConfirmClearGuest(false);
        }}
        onCancel={() => setConfirmClearGuest(false)}
      />
    </div>
  );
};
