import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Pin, Plus, Star, X } from 'lucide-react';
import { Bookmark, BookmarkInput, FIELD_LIMITS } from '@bookmarks/shared';
import { findDuplicateBookmarks, validateAndNormalizeUrl } from '@bookmarks/validation';
import { useBookmarks } from '../context/BookmarksContext';

interface BookmarkModalProps {
  open: boolean;
  editingBookmark: Bookmark | null;
  onClose: () => void;
}

export const BookmarkModal: React.FC<BookmarkModalProps> = ({
  open,
  editingBookmark,
  onClose,
}) => {
  const {
    bookmarks,
    categories,
    tags,
    createBookmark,
    updateBookmark,
    createTag,
    notify,
  } = useBookmarks();

  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [isFavorite, setIsFavorite] = useState(false);
  const [isPinned, setIsPinned] = useState(false);
  const [allowDuplicate, setAllowDuplicate] = useState(false);
  const [newTagName, setNewTagName] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingBookmark) {
      setUrl(editingBookmark.url);
      setTitle(editingBookmark.title);
      setDescription(editingBookmark.description);
      setCategoryId(editingBookmark.categoryId);
      setSelectedTagIds(editingBookmark.tagIds);
      setNotes(editingBookmark.notes);
      setIsFavorite(editingBookmark.isFavorite);
      setIsPinned(editingBookmark.isPinned);
    } else {
      setUrl('');
      setTitle('');
      setDescription('');
      setCategoryId('');
      setSelectedTagIds([]);
      setNotes('');
      setIsFavorite(false);
      setIsPinned(false);
    }
    setAllowDuplicate(false);
    setNewTagName('');
    setErrorMsg('');
  }, [open, editingBookmark]);

  const duplicates = useMemo(() => {
    if (!url.trim()) return [];
    const check = validateAndNormalizeUrl(url);
    if (!check.valid) return [];
    return findDuplicateBookmarks(check.url, bookmarks, editingBookmark?.id);
  }, [url, bookmarks, editingBookmark]);

  if (!open) return null;

  const handleAutoTitleFromUrl = () => {
    const check = validateAndNormalizeUrl(url);
    if (check.valid && !title.trim()) {
      try {
        const parsed = new URL(check.url);
        const host = parsed.hostname.replace(/^www\./, '');
        setTitle(host.charAt(0).toUpperCase() + host.slice(1));
      } catch {
        // ignore
      }
    }
  };

  const toggleTag = (tagId: string) => {
    setSelectedTagIds((prev) => {
      if (prev.includes(tagId)) {
        return prev.filter((id) => id !== tagId);
      }
      if (prev.length >= FIELD_LIMITS.MAX_TAGS_PER_BOOKMARK) {
        notify('error', `Maximum ${FIELD_LIMITS.MAX_TAGS_PER_BOOKMARK} tags per bookmark.`);
        return prev;
      }
      return [...prev, tagId];
    });
  };

  const handleQuickAddTag = async () => {
    const trimmed = newTagName.trim();
    if (!trimmed) return;
    const existing = tags.find((t) => t.name.toLowerCase() === trimmed.toLowerCase());
    if (existing) {
      if (!selectedTagIds.includes(existing.id)) {
        setSelectedTagIds((prev) => [...prev, existing.id].slice(0, FIELD_LIMITS.MAX_TAGS_PER_BOOKMARK));
      }
      setNewTagName('');
      return;
    }
    try {
      const created = await createTag({ name: trimmed, color: '#2563EB' });
      setSelectedTagIds((prev) => [...prev, created.id].slice(0, FIELD_LIMITS.MAX_TAGS_PER_BOOKMARK));
      setNewTagName('');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to create tag.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const urlCheck = validateAndNormalizeUrl(url);
    if (!urlCheck.valid) {
      setErrorMsg(urlCheck.error || 'Invalid URL.');
      return;
    }

    if (duplicates.length > 0 && !allowDuplicate) {
      setErrorMsg(
        'This URL already exists in your library. Enable "Save as duplicate anyway" below to keep both.'
      );
      return;
    }

    const input: BookmarkInput = {
      title: title.trim() || new URL(urlCheck.url).hostname.replace(/^www\./, ''),
      url: urlCheck.url,
      description,
      categoryId,
      tagIds: selectedTagIds,
      notes,
      favicon: editingBookmark?.favicon,
      isFavorite,
      isPinned,
    };

    setSaving(true);
    try {
      if (editingBookmark) {
        await updateBookmark(editingBookmark.id, input);
        notify('success', 'Bookmark updated.');
      } else {
        await createBookmark(input);
        notify('success', 'Bookmark saved.');
      }
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save bookmark.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-xl rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg my-8">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-lg font-semibold font-display text-slate-900 dark:text-slate-100">
            {editingBookmark ? 'Edit Bookmark' : 'Add Bookmark'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
              {errorMsg}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Website URL
            </label>
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onBlur={handleAutoTitleFromUrl}
              placeholder="https://example.com/article"
              required
              className="w-full px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 font-mono focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          {duplicates.length > 0 && (
            <div className="p-3.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 space-y-2">
              <div className="flex items-start gap-2 text-xs text-amber-800 dark:text-amber-200">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold">Duplicate URL detected:</span>{' '}
                  {duplicates[0].title} is already saved in your library.
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs text-amber-900 dark:text-amber-100 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={allowDuplicate}
                  onChange={(e) => setAllowDuplicate(e.target.checked)}
                  className="rounded border-amber-400"
                />
                Save as duplicate anyway
              </label>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={FIELD_LIMITS.TITLE_MAX}
              placeholder="Page title"
              required
              className="w-full px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Category
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="">Uncategorized</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-end gap-2">
              <button
                type="button"
                onClick={() => setIsFavorite((prev) => !prev)}
                className={`flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                  isFavorite
                    ? 'border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Star className={`w-3.5 h-3.5 ${isFavorite ? 'fill-amber-500' : ''}`} />
                Favorite
              </button>
              <button
                type="button"
                onClick={() => setIsPinned((prev) => !prev)}
                className={`flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                  isPinned
                    ? 'border-blue-300 dark:border-blue-700 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Pin className="w-3.5 h-3.5" />
                Pin
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Description
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={FIELD_LIMITS.DESCRIPTION_MAX}
              placeholder="Short summary of this link"
              className="w-full px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Tags ({selectedTagIds.length}/{FIELD_LIMITS.MAX_TAGS_PER_BOOKMARK})
            </label>
            <div className="flex gap-2 mb-2">
              <input
                type="text"
                value={newTagName}
                onChange={(e) => setNewTagName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleQuickAddTag();
                  }
                }}
                placeholder="Create or add tag..."
                maxLength={FIELD_LIMITS.TAG_NAME_MAX}
                className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <button
                type="button"
                onClick={handleQuickAddTag}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Tag
              </button>
            </div>
            {tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
                {tags.map((tag) => {
                  const selected = selectedTagIds.includes(tag.id);
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() => toggleTag(tag.id)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        selected
                          ? 'bg-blue-600 text-white'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-slate-300'
                      }`}
                    >
                      #{tag.name}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Personal Notes
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={FIELD_LIMITS.NOTES_MAX}
              rows={3}
              placeholder="Private notes or key takeaways..."
              className="w-full px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving...' : editingBookmark ? 'Save Changes' : 'Save Bookmark'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
