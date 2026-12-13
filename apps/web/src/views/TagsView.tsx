import React, { useState } from 'react';
import { ArrowRight, Edit2, Plus, Tag as TagIcon, Trash2, X } from 'lucide-react';
import { CATEGORY_PALETTE, FIELD_LIMITS, Tag } from '@bookmarks/shared';
import { useBookmarks } from '../context/BookmarksContext';
import { ConfirmDialog } from '../components/ConfirmDialog';

export const TagsView: React.FC = () => {
  const {
    tags,
    bookmarks,
    createTag,
    updateTag,
    deleteTag,
    setSelectedTagFilter,
    setActiveSection,
    notify,
  } = useBookmarks();

  const [name, setName] = useState('');
  const [color, setColor] = useState<string>(CATEGORY_PALETTE[0]);
  const [editing, setEditing] = useState<Tag | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingTag, setDeletingTag] = useState<Tag | null>(null);
  const [deleting, setDeleting] = useState(false);

  const countByTag = new Map<string, number>();
  for (const bm of bookmarks) {
    for (const tagId of bm.tagIds) {
      countByTag.set(tagId, (countByTag.get(tagId) || 0) + 1);
    }
  }

  const resetForm = () => {
    setName('');
    setColor(CATEGORY_PALETTE[0]);
    setEditing(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      if (editing) {
        await updateTag(editing.id, { name, color });
        notify('success', 'Tag updated.');
      } else {
        await createTag({ name, color });
        notify('success', 'Tag created.');
      }
      resetForm();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to save tag.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingTag) return;
    setDeleting(true);
    try {
      await deleteTag(deletingTag.id);
      notify('success', `Tag "#${deletingTag.name}" removed.`);
      setDeletingTag(null);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to delete tag.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold font-display text-slate-900 dark:text-slate-100">
          Tags
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Cross-label bookmarks with flexible tags and filter across categories.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {editing ? `Rename "#${editing.name}"` : 'Create Tag'}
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

        <div className="flex flex-col sm:flex-row gap-4 sm:items-end">
          <div className="flex-1">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Tag Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={FIELD_LIMITS.TAG_NAME_MAX}
              placeholder="e.g., typescript, docs, reading-list"
              required
              className="w-full px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Accent Color
            </label>
            <div className="flex items-center gap-2 py-1.5">
              {CATEGORY_PALETTE.slice(0, 6).map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => setColor(swatch)}
                  aria-label={`Select color ${swatch}`}
                  className={`w-6 h-6 rounded-md cursor-pointer ${
                    color === swatch ? 'ring-2 ring-offset-2 ring-blue-600' : ''
                  }`}
                  style={{ backgroundColor: swatch }}
                />
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            {saving ? 'Saving...' : editing ? 'Update Tag' : 'Create Tag'}
          </button>
        </div>
      </form>

      {tags.length === 0 ? (
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center space-y-2">
          <TagIcon className="w-8 h-8 mx-auto text-slate-400" />
          <h3 className="text-base font-semibold font-display text-slate-900 dark:text-slate-100">
            No tags created yet
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Create tags above or add them directly while saving any bookmark.
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="px-5 py-3">Tag</th>
                <th className="px-5 py-3 text-right">Bookmarks</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {tags.map((tag) => {
                const count = countByTag.get(tag.id) || 0;
                return (
                  <tr key={tag.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="px-5 py-3">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedTagFilter(tag.id);
                          setActiveSection('all');
                        }}
                        className="inline-flex items-center gap-2.5 text-sm font-medium text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer"
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: tag.color }}
                        />
                        <span>#{tag.name}</span>
                      </button>
                    </td>
                    <td className="px-5 py-3 text-right text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {count}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedTagFilter(tag.id);
                            setActiveSection('all');
                          }}
                          title="Filter bookmarks by this tag"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <ArrowRight className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(tag);
                            setName(tag.name);
                            setColor(tag.color);
                          }}
                          aria-label={`Edit tag ${tag.name}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingTag(tag)}
                          aria-label={`Delete tag ${tag.name}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deletingTag)}
        title={`Delete tag "#${deletingTag?.name || ''}"?`}
        description="This tag will be removed from all bookmarks that currently reference it. Your bookmarks will not be deleted."
        confirmLabel="Delete Tag"
        destructive
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingTag(null)}
      />
    </div>
  );
};
