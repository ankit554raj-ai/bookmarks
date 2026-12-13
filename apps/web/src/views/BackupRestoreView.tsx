import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  Download,
  FolderOpen,
  HardDrive,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  BackupPayload,
  CATEGORY_PALETTE,
  ImportPreview,
  formatFullDateTime,
} from '@bookmarks/shared';
import {
  DriveBackupFileInfo,
  deleteDriveBackup,
  downloadDriveBackup,
  listDriveBackups,
} from '@bookmarks/drive-backup';
import { exportBookmarksToJson, validateBackupPayload } from '@bookmarks/validation';
import { useBookmarks } from '../context/BookmarksContext';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { GoogleSignInButton } from '../components/GoogleSignInButton';

interface PendingRestore {
  sourceLabel: string;
  payload: BackupPayload;
  preview: ImportPreview;
}

export const BackupRestoreView: React.FC = () => {
  const {
    user,
    mode,
    bookmarks,
    categories,
    tags,
    settings,
    backupHistory,
    repository,
    driveConnected,
    connectGoogleDrive,
    disconnectGoogleDrive,
    getDriveToken,
    runDriveBackup,
    backingUp,
    updateSettings,
    refreshGuestData,
    signIn,
    authLoading,
    notify,
  } = useBookmarks();

  const localRestoreInputRef = useRef<HTMLInputElement | null>(null);
  const [driveFiles, setDriveFiles] = useState<DriveBackupFileInfo[]>([]);
  const [loadingDriveFiles, setLoadingDriveFiles] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<PendingRestore | null>(null);
  const [restoreMode, setRestoreMode] = useState<'merge' | 'replace'>('merge');
  const [confirmReplaceOpen, setConfirmReplaceOpen] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [deletingDriveFile, setDeletingDriveFile] = useState<DriveBackupFileInfo | null>(null);
  const [deletingFileBusy, setDeletingFileBusy] = useState(false);

  const ensureToken = async (): Promise<string> => {
    const existing = getDriveToken();
    if (existing) return existing;
    return connectGoogleDrive();
  };

  const handleLoadDriveFiles = async () => {
    setLoadingDriveFiles(true);
    try {
      const token = await ensureToken();
      const files = await listDriveBackups(token);
      setDriveFiles(files);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to list Drive backups.');
    } finally {
      setLoadingDriveFiles(false);
    }
  };

  const handlePreviewDriveFile = async (file: DriveBackupFileInfo) => {
    try {
      const token = await ensureToken();
      const content = await downloadDriveBackup(token, file.id);
      const res = validateBackupPayload(content, bookmarks);
      if (!res.valid || !res.payload || !res.preview) {
        notify('error', res.errors.join(' ') || 'Backup file failed validation.');
        return;
      }
      setPendingRestore({
        sourceLabel: `Google Drive: ${file.name}`,
        payload: res.payload,
        preview: res.preview,
      });
      setRestoreMode('merge');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to download backup.');
    }
  };

  const handleDeleteDriveFile = async () => {
    if (!deletingDriveFile) return;
    setDeletingFileBusy(true);
    try {
      const token = await ensureToken();
      await deleteDriveBackup(token, deletingDriveFile.id);
      setDriveFiles((prev) => prev.filter((f) => f.id !== deletingDriveFile.id));
      notify('info', `Deleted "${deletingDriveFile.name}" from Google Drive.`);
      setDeletingDriveFile(null);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to delete Drive backup.');
    } finally {
      setDeletingFileBusy(false);
    }
  };

  const handleLocalFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = validateBackupPayload(text, bookmarks);
    if (!res.valid || !res.payload || !res.preview) {
      notify('error', res.errors.join(' ') || 'Invalid backup JSON file.');
      return;
    }
    setPendingRestore({
      sourceLabel: `Local file: ${file.name}`,
      payload: res.payload,
      preview: res.preview,
    });
    setRestoreMode('merge');
    if (localRestoreInputRef.current) localRestoreInputRef.current.value = '';
  };

  const executeRestore = async () => {
    if (!pendingRestore) return;
    setRestoring(true);
    try {
      const { payload } = pendingRestore;
      if (restoreMode === 'replace') {
        await repository.replaceAllData({
          bookmarks: payload.bookmarks,
          categories: payload.categories,
          tags: payload.tags,
        });
        notify(
          'success',
          `Library replaced with ${payload.bookmarks.length} bookmark(s) from backup.`
        );
      } else {
        const existingCats = await repository.getAllCategories();
        const catByName = new Map(existingCats.map((c) => [c.name.trim().toLowerCase(), c.id]));
        const oldCatIdToNewId = new Map<string, string>();
        for (const cat of payload.categories) {
          const key = cat.name.trim().toLowerCase();
          const existingId = catByName.get(key);
          if (existingId) {
            oldCatIdToNewId.set(cat.id, existingId);
          } else {
            const created = await repository.createCategory({
              name: cat.name,
              color: cat.color || CATEGORY_PALETTE[catByName.size % CATEGORY_PALETTE.length],
              icon: cat.icon || 'folder',
            });
            catByName.set(key, created.id);
            oldCatIdToNewId.set(cat.id, created.id);
          }
        }

        const existingTags = await repository.getAllTags();
        const tagByName = new Map(existingTags.map((t) => [t.name.trim().toLowerCase(), t.id]));
        const oldTagIdToNewId = new Map<string, string>();
        for (const tag of payload.tags) {
          const key = tag.name.trim().toLowerCase();
          const existingId = tagByName.get(key);
          if (existingId) {
            oldTagIdToNewId.set(tag.id, existingId);
          } else {
            const created = await repository.createTag({
              name: tag.name,
              color: tag.color || '#475569',
            });
            tagByName.set(key, created.id);
            oldTagIdToNewId.set(tag.id, created.id);
          }
        }

        const inputs = payload.bookmarks.map((bm) => ({
          title: bm.title,
          url: bm.url,
          description: bm.description,
          categoryId: bm.categoryId ? oldCatIdToNewId.get(bm.categoryId) || '' : '',
          tagIds: (bm.tagIds || [])
            .map((id) => oldTagIdToNewId.get(id))
            .filter((id): id is string => Boolean(id)),
          notes: bm.notes,
          favicon: bm.favicon,
          isFavorite: bm.isFavorite,
          isPinned: bm.isPinned,
        }));

        const res = await repository.importBulkData({
          bookmarks: inputs,
          skipDuplicates: true,
        });
        notify(
          'success',
          `Merged ${res.addedBookmarks} bookmark(s) (${res.skippedDuplicates} duplicate(s) skipped).`
        );
      }

      if (mode === 'guest') {
        await refreshGuestData();
      }
      setPendingRestore(null);
      setConfirmReplaceOpen(false);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Restore failed.');
    } finally {
      setRestoring(false);
    }
  };

  const handleDownloadLocalJson = async () => {
    const json = exportBookmarksToJson(bookmarks, categories, tags, settings);
    const filename = `bookmarks-backup-${new Date().toISOString().slice(0, 10)}.json`;
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    await repository.addBackupHistory({
      provider: 'local_json',
      fileName: filename,
      driveFileId: '',
      bookmarkCount: bookmarks.length,
      categoryCount: categories.length,
      tagCount: tags.length,
      status: 'success',
      errorMessage: '',
    });
    if (mode === 'guest') await refreshGuestData();
    notify('success', 'Downloaded local JSON backup.');
  };

  const lastSuccess = backupHistory.find((b) => b.status === 'success');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold font-display text-slate-900 dark:text-slate-100">
          Backup &amp; Restore
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Back up your Firestore library to Google Drive (My Drive/BOOKMARKS/backups/) or download portable JSON snapshots.
        </p>
      </div>

      {/* Google Drive Backup Card */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <HardDrive className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold font-display text-slate-900 dark:text-slate-100">
                Google Drive Backup
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Uses the minimal <span className="font-mono">drive.file</span> permission, requested only for files created by BOOKMARKS.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!user ? (
              <GoogleSignInButton
                onClick={() => signIn(true)}
                disabled={authLoading}
                label="Sign in for Drive Backup"
              />
            ) : !driveConnected ? (
              <button
                type="button"
                onClick={async () => {
                  try {
                    await connectGoogleDrive();
                  } catch (err) {
                    notify('error', err instanceof Error ? err.message : 'Drive authorization failed.');
                  }
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium cursor-pointer"
              >
                <Cloud className="w-4 h-4" />
                Authorize Google Drive
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => runDriveBackup({ createSnapshot: true })}
                  disabled={backingUp}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className={`w-4 h-4 ${backingUp ? 'animate-spin' : ''}`} />
                  {backingUp ? 'Backing Up...' : 'Back Up Now'}
                </button>
                <button
                  type="button"
                  onClick={handleLoadDriveFiles}
                  disabled={loadingDriveFiles}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <FolderOpen className="w-4 h-4" />
                  {loadingDriveFiles ? 'Loading...' : 'Browse Drive Backups'}
                </button>
                <button
                  type="button"
                  onClick={disconnectGoogleDrive}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  Disconnect Session
                </button>
              </>
            )}
          </div>
        </div>

        {/* Status & Auto-Backup Controls */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <div className="text-xs text-slate-500 dark:text-slate-400">Drive Authorization</div>
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-1">
              {!user
                ? 'Sign in required'
                : driveConnected
                  ? 'Active in memory'
                  : 'Not authorized in current session'}
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <div className="text-xs text-slate-500 dark:text-slate-400">Last Backup</div>
            <div className="text-sm font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
              {settings.lastBackupAt
                ? formatFullDateTime(Date.parse(settings.lastBackupAt))
                : lastSuccess
                  ? formatFullDateTime(lastSuccess.createdAt)
                  : 'Never'}
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-medium text-slate-800 dark:text-slate-200">
                Automatic Session Backup
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Every {settings.autoBackupIntervalHours}h while connected
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.autoBackupEnabled}
              disabled={!user}
              onChange={(e) => updateSettings({ autoBackupEnabled: e.target.checked })}
              className="w-4 h-4 accent-blue-600 cursor-pointer"
              aria-label="Enable automatic backup"
            />
          </div>
        </div>

        {/* Drive Files List */}
        {driveFiles.length > 0 && (
          <div className="space-y-2 pt-2">
            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Files in My Drive/BOOKMARKS/backups/
            </h3>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800">
              {driveFiles.map((file) => (
                <div
                  key={file.id}
                  className="px-4 py-3 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-slate-900 dark:text-slate-100 truncate font-mono">
                      {file.name}
                    </div>
                    <div className="text-slate-500 font-mono tabular-nums">
                      Modified {formatFullDateTime(Date.parse(file.modifiedTime))}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handlePreviewDriveFile(file)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Restore
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingDriveFile(file)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50 cursor-pointer"
                      aria-label={`Delete ${file.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Local JSON Backup & Restore */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold font-display text-slate-900 dark:text-slate-100">
              Local JSON Snapshot
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Download or restore a schema-validated JSON backup directly on your device (works in Guest Mode too).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadLocalJson}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Download JSON Backup
            </button>
            <input
              ref={localRestoreInputRef}
              type="file"
              accept=".json"
              onChange={handleLocalFileSelect}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => localRestoreInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-medium hover:bg-slate-800 dark:hover:bg-slate-200 cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              Restore from JSON
            </button>
          </div>
        </div>

        {/* Restore Preview Panel */}
        {pendingRestore && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Restore Preview · {pendingRestore.sourceLabel}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Schema v{pendingRestore.payload.schemaVersion} · Created{' '}
                  {formatFullDateTime(Date.parse(pendingRestore.payload.createdAt))}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPendingRestore(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Cancel restore"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div className="text-xs text-slate-500">Bookmarks</div>
                <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {pendingRestore.payload.bookmarks.length}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div className="text-xs text-slate-500">Duplicates</div>
                <div className="text-lg font-bold font-mono tabular-nums text-amber-600">
                  {pendingRestore.preview.duplicateCount}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div className="text-xs text-slate-500">Categories</div>
                <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {pendingRestore.payload.categories.length}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div className="text-xs text-slate-500">Tags</div>
                <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {pendingRestore.payload.tags.length}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label
                className={`p-3 rounded-lg border cursor-pointer flex items-start gap-2.5 ${
                  restoreMode === 'merge'
                    ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/30'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                }`}
              >
                <input
                  type="radio"
                  name="restore-mode"
                  checked={restoreMode === 'merge'}
                  onChange={() => setRestoreMode('merge')}
                  className="mt-0.5"
                />
                <div>
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    Merge with existing library
                  </div>
                  <div className="text-slate-500 dark:text-slate-400">
                    Adds new bookmarks and skips duplicate URLs safely.
                  </div>
                </div>
              </label>

              <label
                className={`p-3 rounded-lg border cursor-pointer flex items-start gap-2.5 ${
                  restoreMode === 'replace'
                    ? 'border-red-600 bg-red-50/50 dark:bg-red-950/30'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                }`}
              >
                <input
                  type="radio"
                  name="restore-mode"
                  checked={restoreMode === 'replace'}
                  onChange={() => setRestoreMode('replace')}
                  className="mt-0.5"
                />
                <div>
                  <div className="font-semibold text-red-700 dark:text-red-300">
                    Replace entire library
                  </div>
                  <div className="text-slate-500 dark:text-slate-400">
                    Deletes current bookmarks/categories/tags and restores exact snapshot.
                  </div>
                </div>
              </label>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingRestore(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={restoring}
                onClick={() => {
                  if (restoreMode === 'replace') {
                    setConfirmReplaceOpen(true);
                  } else {
                    executeRestore();
                  }
                }}
                className={`px-4 py-2 rounded-lg text-sm font-medium text-white cursor-pointer disabled:opacity-60 ${
                  restoreMode === 'replace'
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-blue-600 hover:bg-blue-700'
                }`}
              >
                {restoring
                  ? 'Restoring...'
                  : restoreMode === 'replace'
                    ? 'Replace Library'
                    : 'Merge Backup'}
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Backup History */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-semibold font-display text-slate-900 dark:text-slate-100">
            Backup History
          </h2>
        </div>

        {backupHistory.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            No backup history recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Destination</th>
                  <th className="px-5 py-3">File</th>
                  <th className="px-5 py-3 text-right">Bookmarks</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {backupHistory.map((entry) => (
                  <tr key={entry.id}>
                    <td className="px-5 py-3 font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {formatFullDateTime(entry.createdAt)}
                    </td>
                    <td className="px-5 py-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {entry.provider === 'google_drive' ? 'Google Drive' : 'Local JSON'}
                    </td>
                    <td className="px-5 py-3 font-mono text-slate-600 dark:text-slate-400 truncate max-w-[220px]">
                      {entry.fileName}
                    </td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {entry.bookmarkCount}
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap">
                      {entry.status === 'success' ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Success
                        </span>
                      ) : (
                        <span
                          className="inline-flex items-center gap-1 text-red-600 dark:text-red-400 font-medium"
                          title={entry.errorMessage}
                        >
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Failed
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right">
                      {entry.status === 'failed' && entry.provider === 'google_drive' && (
                        <button
                          type="button"
                          onClick={() => runDriveBackup({ createSnapshot: true })}
                          className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 font-medium hover:underline cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3" />
                          Retry
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={confirmReplaceOpen}
        title="Replace your entire bookmark library?"
        description={`This will permanently overwrite your current ${bookmarks.length} bookmark(s) with the ${
          pendingRestore?.payload.bookmarks.length ?? 0
        } bookmark(s) from this backup. This action cannot be undone.`}
        confirmLabel="Yes, Replace Library"
        destructive
        loading={restoring}
        onConfirm={executeRestore}
        onCancel={() => setConfirmReplaceOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(deletingDriveFile)}
        title={`Delete "${deletingDriveFile?.name || ''}" from Google Drive?`}
        description="This permanently deletes the backup snapshot file from your Google Drive BOOKMARKS/backups folder."
        confirmLabel="Delete File"
        destructive
        loading={deletingFileBusy}
        onConfirm={handleDeleteDriveFile}
        onCancel={() => setDeletingDriveFile(null)}
      />
    </div>
  );
};
