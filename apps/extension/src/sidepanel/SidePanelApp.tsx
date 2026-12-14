import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Bookmark as BookmarkIcon,
  Cloud,
  Edit2,
  ExternalLink,
  HardDrive,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  ChromeStorageRepository,
  FirestoreRepository,
  StorageRepository,
} from '@bookmarks/bookmarks';
import { subscribeToAuthState } from '@bookmarks/firebase';
import { Bookmark, Category, FIELD_LIMITS, extractDomain } from '@bookmarks/shared';
import { subscribeToCloudLibrary } from '@bookmarks/sync';
import { validateAndNormalizeUrl } from '@bookmarks/validation';
import {
  openWebDashboard,
  signInWithGoogleExtension,
  signOutExtension,
} from '../ext-auth';

const guestRepo = new ChromeStorageRepository();

export const SidePanelApp: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  const [editing, setEditing] = useState<Bookmark | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formTitle, setFormTitle] = useState('');
  const [formUrl, setFormUrl] = useState('');
  const [formCategory, setFormCategory] = useState('');
  const [formNotes, setFormNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const repository: StorageRepository = useMemo(
    () => (user ? new FirestoreRepository(user.uid) : guestRepo),
    [user]
  );

  useEffect(() => {
    const unsub = subscribeToAuthState((nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      Promise.all([guestRepo.getAllBookmarks(), guestRepo.getAllCategories()]).then(
        ([bms, cats]) => {
          setBookmarks(bms);
          setCategories(cats);
        }
      );
      return;
    }

    let unsubCloud: (() => void) | null = null;
    let cancelled = false;
    const repo = new FirestoreRepository(user.uid);
    repo.ensureUserProfile(user).then(() => {
      if (cancelled) return;
      unsubCloud = subscribeToCloudLibrary(user.uid, {
        onBookmarks: (bms) => setBookmarks(bms),
        onCategories: (cats) => setCategories(cats),
        onTags: () => {},
        onSettings: () => {},
        onBackupHistory: () => {},
        onError: (err) => setErrorMsg(err.message),
      });
    });

    return () => {
      cancelled = true;
      if (unsubCloud) unsubCloud();
    };
  }, [authReady, user]);

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookmarks.filter((b) => {
      if (favoritesOnly && !b.isFavorite) return false;
      if (categoryFilter && b.categoryId !== categoryFilter) return false;
      if (q) {
        const hay = `${b.title} ${b.url} ${b.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [bookmarks, search, categoryFilter, favoritesOnly]);

  const openAddCurrentTab = () => {
    setEditing(null);
    setFormTitle('');
    setFormUrl('');
    setFormCategory('');
    setFormNotes('');
    setErrorMsg('');
    if (typeof chrome !== 'undefined' && chrome.tabs?.query) {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const tab = tabs?.[0];
        if (tab?.title) setFormTitle(tab.title);
        if (tab?.url) setFormUrl(tab.url);
      });
    }
    setFormOpen(true);
  };

  const openEdit = (bm: Bookmark) => {
    setEditing(bm);
    setFormTitle(bm.title);
    setFormUrl(bm.url);
    setFormCategory(bm.categoryId);
    setFormNotes(bm.notes);
    setErrorMsg('');
    setFormOpen(true);
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateAndNormalizeUrl(formUrl);
    if (!check.valid) {
      setErrorMsg(check.error || 'Invalid URL.');
      return;
    }
    try {
      if (editing) {
        const updated = await repository.updateBookmark(editing.id, {
          title: formTitle,
          url: check.url,
          categoryId: formCategory,
          notes: formNotes,
        });
        if (!user) {
          setBookmarks((prev) => prev.map((b) => (b.id === editing.id ? updated : b)));
        }
      } else {
        const created = await repository.createBookmark({
          title: formTitle,
          url: check.url,
          categoryId: formCategory,
          notes: formNotes,
        });
        if (!user) {
          setBookmarks((prev) => [created, ...prev]);
        }
      }
      setFormOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Save failed.');
    }
  };

  const handleDelete = async (bm: Bookmark) => {
    await repository.deleteBookmark(bm.id);
    if (!user) {
      setBookmarks((prev) => prev.filter((b) => b.id !== bm.id));
    }
  };

  const handleToggleFav = async (bm: Bookmark) => {
    const updated = await repository.updateBookmark(bm.id, { isFavorite: !bm.isFavorite });
    if (!user) {
      setBookmarks((prev) => prev.map((b) => (b.id === bm.id ? updated : b)));
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Top Bar */}
      <header className="px-4 py-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 space-y-2.5 sticky top-0 z-20">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center">
              <BookmarkIcon className="w-3.5 h-3.5" />
            </div>
            <span className="text-sm font-bold tracking-tight">BOOKMARKS</span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={openAddCurrentTab}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Save Tab
            </button>
            <button
              type="button"
              onClick={openWebDashboard}
              title="Open Web Dashboard"
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5 truncate">
            {user ? (
              <>
                <Cloud className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                <span className="truncate">{user.email}</span>
              </>
            ) : (
              <>
                <HardDrive className="w-3.5 h-3.5 shrink-0" />
                <span>Guest Mode</span>
              </>
            )}
          </span>
          {user ? (
            <button
              type="button"
              onClick={signOutExtension}
              className="text-slate-500 hover:text-red-600 cursor-pointer"
            >
              Sign Out
            </button>
          ) : (
            <button
              type="button"
              onClick={() => signInWithGoogleExtension().catch((e) => setErrorMsg(e.message))}
              className="text-blue-600 font-medium hover:underline cursor-pointer"
            >
              Sign In
            </button>
          )}
        </div>

        {/* Search & Filters */}
        <div className="space-y-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search bookmarks..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
            />
          </div>

          <div className="flex items-center gap-2">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setFavoritesOnly((p) => !p)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                favoritesOnly
                  ? 'border-amber-300 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Star className={`w-3.5 h-3.5 ${favoritesOnly ? 'fill-amber-500' : ''}`} />
              Favorites
            </button>
          </div>
        </div>
        {errorMsg && !formOpen && (
          <div className="flex items-start justify-between gap-2 p-2 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-[11px] text-red-700 dark:text-red-300">
            <span className="break-words">{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg('')}
              className="shrink-0 text-red-500 hover:text-red-700 cursor-pointer"
              aria-label="Dismiss error"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </header>

      {/* Inline Add/Edit Form */}
      {formOpen && (
        <form
          onSubmit={handleSaveForm}
          className="m-3 p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold">
              {editing ? 'Edit Bookmark' : 'Save Bookmark'}
            </span>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="p-1 text-slate-400 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          {errorMsg && <div className="text-xs text-red-600">{errorMsg}</div>}
          <input
            type="text"
            value={formTitle}
            onChange={(e) => setFormTitle(e.target.value)}
            maxLength={FIELD_LIMITS.TITLE_MAX}
            placeholder="Title"
            required
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
          />
          <input
            type="text"
            value={formUrl}
            onChange={(e) => setFormUrl(e.target.value)}
            maxLength={FIELD_LIMITS.URL_MAX}
            placeholder="https://..."
            required
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono"
          />
          <select
            value={formCategory}
            onChange={(e) => setFormCategory(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
          >
            <option value="">Uncategorized</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <textarea
            rows={2}
            value={formNotes}
            onChange={(e) => setFormNotes(e.target.value)}
            maxLength={FIELD_LIMITS.NOTES_MAX}
            placeholder="Notes..."
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
          />
          <button
            type="submit"
            className="w-full py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium cursor-pointer"
          >
            {editing ? 'Save Changes' : 'Save Bookmark'}
          </button>
        </form>
      )}

      {/* Bookmarks List */}
      <main className="flex-1 p-3 space-y-2 overflow-y-auto">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No bookmarks match your filter.
          </div>
        ) : (
          filtered.map((bm) => {
            const cat = bm.categoryId ? categoryMap.get(bm.categoryId) : undefined;
            return (
              <div
                key={bm.id}
                className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <a
                    href={bm.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-semibold text-slate-900 dark:text-slate-100 hover:text-blue-600 line-clamp-1"
                  >
                    {bm.title}
                  </a>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleFav(bm)}
                      className={`p-1 rounded cursor-pointer ${
                        bm.isFavorite ? 'text-amber-500' : 'text-slate-400'
                      }`}
                    >
                      <Star className={`w-3.5 h-3.5 ${bm.isFavorite ? 'fill-amber-500' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(bm)}
                      className="p-1 rounded text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(bm)}
                      className="p-1 rounded text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                  <span className="font-mono truncate">{extractDomain(bm.url)}</span>
                  {cat && (
                    <>
                      <span>·</span>
                      <span>{cat.name}</span>
                    </>
                  )}
                </div>
              </div>
            );
          })
        )}
      </main>
    </div>
  );
};
