import React, { useState } from 'react';
import { FolderMinus, X } from 'lucide-react';
import { Category } from '@bookmarks/shared';
import { CategoryDeleteStrategy } from '@bookmarks/bookmarks';

interface CategoryDeleteModalProps {
  category: Category | null;
  bookmarkCount: number;
  otherCategories: Category[];
  onConfirm: (strategy: CategoryDeleteStrategy) => Promise<void>;
  onCancel: () => void;
}

export const CategoryDeleteModal: React.FC<CategoryDeleteModalProps> = ({
  category,
  bookmarkCount,
  otherCategories,
  onConfirm,
  onCancel,
}) => {
  const [mode, setMode] = useState<'uncategorize' | 'reassign' | 'delete_bookmarks'>('uncategorize');
  const [targetCategoryId, setTargetCategoryId] = useState(otherCategories[0]?.id || '');
  const [loading, setLoading] = useState(false);

  if (!category) return null;

  const handleConfirm = async () => {
    setLoading(true);
    try {
      if (mode === 'reassign' && targetCategoryId) {
        await onConfirm({ mode: 'reassign', targetCategoryId });
      } else if (mode === 'delete_bookmarks') {
        await onConfirm({ mode: 'delete_bookmarks' });
      } else {
        await onConfirm({ mode: 'uncategorize' });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <FolderMinus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold font-display text-slate-900 dark:text-slate-100">
                Delete Category &ldquo;{category.name}&rdquo;
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {bookmarkCount} bookmark(s) currently use this category
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {bookmarkCount > 0 ? (
          <div className="space-y-2.5 text-sm">
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Choose what should happen to the bookmarks in this category:
            </p>
            <label className="flex items-center gap-2.5 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer">
              <input
                type="radio"
                name="cat-delete-strategy"
                checked={mode === 'uncategorize'}
                onChange={() => setMode('uncategorize')}
              />
              <span className="text-slate-800 dark:text-slate-200 text-xs font-medium">
                Keep bookmarks as Uncategorized
              </span>
            </label>

            {otherCategories.length > 0 && (
              <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2">
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="radio"
                    name="cat-delete-strategy"
                    checked={mode === 'reassign'}
                    onChange={() => {
                      setMode('reassign');
                      if (!targetCategoryId && otherCategories[0]) {
                        setTargetCategoryId(otherCategories[0].id);
                      }
                    }}
                  />
                  <span className="text-slate-800 dark:text-slate-200 text-xs font-medium">
                    Move bookmarks to another category
                  </span>
                </label>
                {mode === 'reassign' && (
                  <select
                    value={targetCategoryId}
                    onChange={(e) => setTargetCategoryId(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                  >
                    {otherCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}

            <label className="flex items-center gap-2.5 p-2.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50/40 dark:bg-red-950/20 cursor-pointer">
              <input
                type="radio"
                name="cat-delete-strategy"
                checked={mode === 'delete_bookmarks'}
                onChange={() => setMode('delete_bookmarks')}
              />
              <span className="text-red-700 dark:text-red-300 text-xs font-medium">
                Permanently delete these {bookmarkCount} bookmark(s)
              </span>
            </label>
          </div>
        ) : (
          <p className="text-sm text-slate-600 dark:text-slate-300">
            This category has no bookmarks. Are you sure you want to delete it?
          </p>
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={loading}
            className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-medium cursor-pointer disabled:opacity-60"
          >
            {loading ? 'Deleting...' : 'Delete Category'}
          </button>
        </div>
      </div>
    </div>
  );
};
