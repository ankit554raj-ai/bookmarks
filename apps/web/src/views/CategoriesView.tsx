import React, { useState } from 'react';
import { ArrowRight, Edit2, Folder, Plus, Trash2, X } from 'lucide-react';
import {
  CATEGORY_ICON_OPTIONS,
  CATEGORY_PALETTE,
  Category,
  FIELD_LIMITS,
} from '@bookmarks/shared';
import { CategoryDeleteStrategy } from '@bookmarks/bookmarks';
import { useBookmarks } from '../context/BookmarksContext';
import { CategoryIcon } from '../components/BookmarkIcon';
import { CategoryDeleteModal } from '../components/CategoryDeleteModal';

export const CategoriesView: React.FC = () => {
  const {
    categories,
    bookmarks,
    createCategory,
    updateCategory,
    deleteCategory,
    setSelectedCategoryFilter,
    setActiveSection,
    notify,
  } = useBookmarks();

  const [name, setName] = useState('');
  const [color, setColor] = useState<string>(CATEGORY_PALETTE[0]);
  const [icon, setIcon] = useState<string>('folder');
  const [editing, setEditing] = useState<Category | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingCategory, setDeletingCategory] = useState<Category | null>(null);

  const countByCategory = new Map<string, number>();
  for (const bm of bookmarks) {
    if (bm.categoryId) {
      countByCategory.set(bm.categoryId, (countByCategory.get(bm.categoryId) || 0) + 1);
    }
  }

  const resetForm = () => {
    setName('');
    setColor(CATEGORY_PALETTE[0]);
    setIcon('folder');
    setEditing(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      if (editing) {
        await updateCategory(editing.id, { name, color, icon });
        notify('success', 'Category updated.');
      } else {
        await createCategory({ name, color, icon });
        notify('success', 'Category created.');
      }
      resetForm();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to save category.');
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (cat: Category) => {
    setEditing(cat);
    setName(cat.name);
    setColor(cat.color);
    setIcon(cat.icon);
  };

  const handleConfirmDelete = async (strategy: CategoryDeleteStrategy) => {
    if (!deletingCategory) return;
    try {
      await deleteCategory(deletingCategory.id, strategy);
      notify('success', `Category "${deletingCategory.name}" deleted.`);
      setDeletingCategory(null);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to delete category.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold font-display text-slate-900 dark:text-slate-100">
          Categories
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Organize bookmarks into folders with custom colors and icons.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {editing ? `Edit "${editing.name}"` : 'Create Category'}
          </h2>
          {editing && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Cancel edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Category Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={FIELD_LIMITS.CATEGORY_NAME_MAX}
              placeholder="e.g., Engineering, Design, Research"
              required
              className="w-full px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Color
            </label>
            <div className="flex items-center gap-2 py-1.5">
              {CATEGORY_PALETTE.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => setColor(swatch)}
                  aria-label={`Select color ${swatch}`}
                  className={`w-7 h-7 rounded-lg transition-transform cursor-pointer ${
                    color === swatch ? 'ring-2 ring-offset-2 ring-blue-600 scale-105' : ''
                  }`}
                  style={{ backgroundColor: swatch }}
                />
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Icon
            </label>
            <div className="flex flex-wrap gap-1.5">
              {CATEGORY_ICON_OPTIONS.map((ic) => (
                <button
                  key={ic}
                  type="button"
                  onClick={() => setIcon(ic)}
                  aria-label={`Select icon ${ic}`}
                  className={`p-1.5 rounded-lg border cursor-pointer transition-colors ${
                    icon === ic
                      ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-600'
                      : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <CategoryIcon icon={ic} className="w-4 h-4" />
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium cursor-pointer disabled:opacity-60"
          >
            <Plus className="w-4 h-4" />
            {saving ? 'Saving...' : editing ? 'Update Category' : 'Create Category'}
          </button>
        </div>
      </form>

      {categories.length === 0 ? (
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center space-y-2">
          <Folder className="w-8 h-8 mx-auto text-slate-400" />
          <h3 className="text-base font-semibold font-display text-slate-900 dark:text-slate-100">
            No categories created yet
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Create categories above to group related bookmarks together.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {categories.map((cat) => {
            const count = countByCategory.get(cat.id) || 0;
            return (
              <div
                key={cat.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: `${cat.color}18`,
                        color: cat.color,
                      }}
                    >
                      <CategoryIcon icon={cat.icon} className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {cat.name}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        {count} bookmark(s)
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => startEdit(cat)}
                      aria-label={`Edit ${cat.name}`}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingCategory(cat)}
                      aria-label={`Delete ${cat.name}`}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategoryFilter(cat.id);
                    setActiveSection('all');
                  }}
                  className="inline-flex items-center justify-between w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                >
                  <span>View Bookmarks</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      <CategoryDeleteModal
        category={deletingCategory}
        bookmarkCount={deletingCategory ? countByCategory.get(deletingCategory.id) || 0 : 0}
        otherCategories={categories.filter((c) => c.id !== deletingCategory?.id)}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingCategory(null)}
      />
    </div>
  );
};
