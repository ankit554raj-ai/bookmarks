import React, { useRef, useState } from 'react';
import { CheckCircle2, Download, FileCode, FileSpreadsheet, FileText, Upload, X } from 'lucide-react';
import { CATEGORY_PALETTE, ImportPreview } from '@bookmarks/shared';
import {
  exportBookmarksToCsv,
  exportBookmarksToHtml,
  exportBookmarksToJson,
  parseChromeBookmarksHtml,
  validateBackupPayload,
} from '@bookmarks/validation';
import { useBookmarks } from '../context/BookmarksContext';

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const ImportExportView: React.FC = () => {
  const { bookmarks, categories, tags, settings, repository, mode, refreshGuestData, notify } =
    useBookmarks();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [importing, setImporting] = useState(false);
  const [fileName, setFileName] = useState('');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const text = await file.text();

    if (file.name.toLowerCase().endsWith('.json')) {
      const result = validateBackupPayload(text, bookmarks);
      if (!result.valid || !result.preview) {
        notify('error', result.errors.join(' ') || 'Invalid BOOKMARKS JSON file.');
        setPreview(null);
        return;
      }
      setPreview(result.preview);
    } else {
      const htmlPreview = parseChromeBookmarksHtml(text, bookmarks);
      if (htmlPreview.errors.length > 0 && htmlPreview.totalCount === 0) {
        notify('error', htmlPreview.errors.join(' '));
        setPreview(null);
        return;
      }
      setPreview(htmlPreview);
    }
  };

  const handleConfirmImport = async () => {
    if (!preview) return;
    setImporting(true);
    try {
      // Ensure categories exist first and map categoryName -> categoryId
      const existingCats = await repository.getAllCategories();
      const catByName = new Map(existingCats.map((c) => [c.name.trim().toLowerCase(), c.id]));

      for (const cat of preview.categories) {
        const key = cat.name.trim().toLowerCase();
        if (!catByName.has(key)) {
          const created = await repository.createCategory({
            name: cat.name,
            color: cat.color || CATEGORY_PALETTE[catByName.size % CATEGORY_PALETTE.length],
            icon: cat.icon || 'folder',
          });
          catByName.set(key, created.id);
        }
      }

      const existingTags = await repository.getAllTags();
      const tagByName = new Map(existingTags.map((t) => [t.name.trim().toLowerCase(), t.id]));

      for (const tag of preview.tags) {
        const key = tag.name.trim().toLowerCase();
        if (!tagByName.has(key)) {
          const created = await repository.createTag({
            name: tag.name,
            color: tag.color || '#475569',
          });
          tagByName.set(key, created.id);
        }
      }

      const inputs = preview.candidates.map((c) => ({
        title: c.title,
        url: c.url,
        description: c.description,
        categoryId: c.categoryName ? catByName.get(c.categoryName.trim().toLowerCase()) || '' : '',
        tagIds: (c.tagNames || [])
          .map((n) => tagByName.get(n.trim().toLowerCase()))
          .filter((id): id is string => Boolean(id)),
        notes: c.notes || '',
        favicon: c.favicon || '',
        isFavorite: Boolean(c.isFavorite),
        isPinned: Boolean(c.isPinned),
      }));

      const result = await repository.importBulkData({
        bookmarks: inputs,
        skipDuplicates,
      });

      if (mode === 'guest') {
        await refreshGuestData();
      }

      notify(
        'success',
        `Imported ${result.addedBookmarks} bookmark(s)${
          result.skippedDuplicates > 0 ? `, skipped ${result.skippedDuplicates} duplicate(s)` : ''
        }.`
      );
      setPreview(null);
      setFileName('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Import failed.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold font-display text-slate-900 dark:text-slate-100">
          Import / Export
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Import Chrome HTML or BOOKMARKS JSON files with preview, or export your library anytime.
        </p>
      </div>

      {/* Import Section */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold font-display text-slate-900 dark:text-slate-100">
              Import Bookmarks
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Supports Chrome/Netscape bookmark HTML exports and versioned BOOKMARKS JSON files.
            </p>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".html,.htm,.json"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium cursor-pointer whitespace-nowrap self-start sm:self-auto"
          >
            <Upload className="w-4 h-4" />
            Choose HTML or JSON File
          </button>
        </div>

        {preview && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Import Preview · {fileName}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Format: {preview.sourceType === 'chrome_html' ? 'Chrome HTML' : 'BOOKMARKS JSON'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPreview(null);
                  setFileName('');
                  if (fileInputRef.current) fileInputRef.current.value = '';
                }}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Discard preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div className="text-xs text-slate-500 dark:text-slate-400">Valid Bookmarks</div>
                <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {preview.totalCount}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div className="text-xs text-slate-500 dark:text-slate-400">Duplicates Found</div>
                <div className="text-lg font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
                  {preview.duplicateCount}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div className="text-xs text-slate-500 dark:text-slate-400">Categories</div>
                <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {preview.categories.length}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div className="text-xs text-slate-500 dark:text-slate-400">Invalid Skipped</div>
                <div className="text-lg font-bold font-mono tabular-nums text-slate-500">
                  {preview.invalidCount}
                </div>
              </div>
            </div>

            <div className="max-h-48 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
              {preview.candidates.slice(0, 15).map((item, idx) => (
                <div key={idx} className="px-3.5 py-2 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                      {item.title}
                    </div>
                    <div className="text-slate-500 font-mono truncate">{item.url}</div>
                  </div>
                  {item.isDuplicate ? (
                    <span className="text-amber-600 dark:text-amber-400 font-medium shrink-0">
                      Duplicate
                    </span>
                  ) : (
                    <span className="text-emerald-600 dark:text-emerald-400 font-medium shrink-0">
                      New
                    </span>
                  )}
                </div>
              ))}
              {preview.candidates.length > 15 && (
                <div className="px-3.5 py-2 text-xs text-slate-500 text-center">
                  +{preview.candidates.length - 15} more bookmark(s)
                </div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={skipDuplicates}
                  onChange={(e) => setSkipDuplicates(e.target.checked)}
                />
                Skip duplicate URLs already in my library
              </label>

              <button
                type="button"
                disabled={importing || preview.totalCount === 0}
                onClick={handleConfirmImport}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium cursor-pointer disabled:opacity-60"
              >
                <CheckCircle2 className="w-4 h-4" />
                {importing ? 'Importing...' : 'Confirm & Import'}
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Export Section */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold font-display text-slate-900 dark:text-slate-100">
            Export Bookmarks
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Download all {bookmarks.length} bookmark(s) in portable, standard formats.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <button
            type="button"
            disabled={bookmarks.length === 0}
            onClick={() => {
              const json = exportBookmarksToJson(bookmarks, categories, tags, settings);
              triggerDownload(
                `bookmarks-export-${new Date().toISOString().slice(0, 10)}.json`,
                json,
                'application/json'
              );
              notify('success', 'Exported BOOKMARKS JSON file.');
            }}
            className="flex items-start gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-left transition-colors cursor-pointer disabled:opacity-50"
          >
            <FileText className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Export JSON
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Full BOOKMARKS backup with categories, tags, notes, and schema v1.
              </div>
            </div>
            <Download className="w-4 h-4 text-slate-400 shrink-0" />
          </button>

          <button
            type="button"
            disabled={bookmarks.length === 0}
            onClick={() => {
              const html = exportBookmarksToHtml(bookmarks, categories);
              triggerDownload(
                `bookmarks-export-${new Date().toISOString().slice(0, 10)}.html`,
                html,
                'text/html'
              );
              notify('success', 'Exported Chrome-compatible HTML bookmarks.');
            }}
            className="flex items-start gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-left transition-colors cursor-pointer disabled:opacity-50"
          >
            <FileCode className="w-5 h-5 text-teal-600 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Export HTML
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Standard Netscape HTML compatible with Chrome, Firefox, and Edge.
              </div>
            </div>
            <Download className="w-4 h-4 text-slate-400 shrink-0" />
          </button>

          <button
            type="button"
            disabled={bookmarks.length === 0}
            onClick={() => {
              const csv = exportBookmarksToCsv(bookmarks, categories, tags);
              triggerDownload(
                `bookmarks-export-${new Date().toISOString().slice(0, 10)}.csv`,
                csv,
                'text/csv'
              );
              notify('success', 'Exported CSV spreadsheet.');
            }}
            className="flex items-start gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-left transition-colors cursor-pointer disabled:opacity-50"
          >
            <FileSpreadsheet className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Export CSV
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Spreadsheet-ready table with URLs, categories, tags, and dates.
              </div>
            </div>
            <Download className="w-4 h-4 text-slate-400 shrink-0" />
          </button>
        </div>
      </section>
    </div>
  );
};
