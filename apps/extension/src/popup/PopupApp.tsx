import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertTriangle,
  Bookmark as BookmarkIcon,
  CheckCircle2,
  Cloud,
  ExternalLink,
  HardDrive,
  LogOut,
  PanelRightOpen,
  Pin,
  Plus,
  Star,
} from 'lucide-react';
import {
  ChromeStorageRepository,
  FirestoreRepository,
  StorageRepository,
} from '@bookmarks/bookmarks';
import { subscribeToAuthState } from '@bookmarks/firebase';
import { Bookmark, Category, FIELD_LIMITS, GuestMergeSummary, Tag } from '@bookmarks/shared';
import { buildGuestMergeSummary, mergeGuestIntoCloud } from '@bookmarks/sync';
import { findDuplicateBookmarks, validateAndNormalizeUrl } from '@bookmarks/validation';
import {
  openWebDashboard,
  signInWithGoogleExtension,
  signOutExtension,
} from '../ext-auth';

const guestRepo = new ChromeStorageRepository();

export const PopupApp: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);

  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);

  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [favicon, setFavicon] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [isFavorite, setIsFavorite] = useState(false);
  const [isPinned, setIsPinned] = useState(false);
  const [allowDuplicate, setAllowDuplicate] = useState(false);

  const [newTagInput, setNewTagInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [guestMerge, setGuestMerge] = useState<GuestMergeSummary | null>(null);

  const repository: StorageRepository = useMemo(
    () => (user ? new FirestoreRepository(user.uid) : guestRepo),
    [user]
  );

  // Capture current active browser tab on open
  useEffect(() => {
    if (typeof chrome !== 'undefined' && chrome.tabs?.query) {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const tab = tabs?.[0];
        if (tab) {
          if (tab.url) setUrl(tab.url);
          if (tab.title) setTitle(tab.title);
          if (tab.favIconUrl && /^https?:\/\//i.test(tab.favIconUrl)) {
            setFavicon(tab.favIconUrl);
          }
        }
      });
    }
  }, []);

  useEffect(() => {
    const unsub = subscribeToAuthState((nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady) return;
    let cancelled = false;

    const load = async () => {
      try {
        if (user) {
          await (repository as FirestoreRepository).ensureUserProfile(user);
        }
        const [bms, cats, tgs] = await Promise.all([
          repository.getAllBookmarks(),
          repository.getAllCategories(),
          repository.getAllTags(),
        ]);
        if (cancelled) return;
        setBookmarks(bms);
        setCategories(cats);
        setTags(tgs);

        if (user) {
          const [gBms, gCats, gTags] = await Promise.all([
            guestRepo.getAllBookmarks(),
            guestRepo.getAllCategories(),
            guestRepo.getAllTags(),
          ]);
          if (gBms.length > 0 && !cancelled) {
            setGuestMerge(buildGuestMergeSummary(gBms, gCats, gTags, bms, cats, tgs));
          }
        } else {
          setGuestMerge(null);
        }
      } catch (err) {
        if (!cancelled) {
          setStatusMsg({
            type: 'error',
            text: err instanceof Error ? err.message : 'Failed to load bookmarks.',
          });
        }
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [authReady, user, repository]);

  const duplicates = useMemo(() => {
    const check = validateAndNormalizeUrl(url);
    if (!check.valid) return [];
    return findDuplicateBookmarks(check.url, bookmarks);
  }, [url, bookmarks]);

  const handleOpenSidePanel = async () => {
    if (typeof chrome !== 'undefined' && chrome.sidePanel?.open && chrome.windows?.getCurrent) {
      const win = await chrome.windows.getCurrent();
      if (win.id !== undefined) {
        await chrome.sidePanel.open({ windowId: win.id });
        window.close();
      }
    }
  };

  const handleSignIn = async () => {
    setAuthBusy(true);
    setStatusMsg(null);
    try {
      await signInWithGoogleExtension();
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Google Sign-In failed.',
      });
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    try {
      await signOutExtension();
      setStatusMsg({ type: 'success', text: 'Signed out. Using Guest Mode.' });
    } finally {
      setAuthBusy(false);
    }
  };

  const handleQuickTag = async () => {
    const trimmed = newTagInput.trim();
    if (!trimmed) return;
    const existing = tags.find((t) => t.name.toLowerCase() === trimmed.toLowerCase());
    if (existing) {
      if (!selectedTagIds.includes(existing.id)) {
        setSelectedTagIds((prev) => [...prev, existing.id].slice(0, FIELD_LIMITS.MAX_TAGS_PER_BOOKMARK));
      }
      setNewTagInput('');
      return;
    }
    try {
      const created = await repository.createTag({ name: trimmed, color: '#2563EB' });
      setTags((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
      setSelectedTagIds((prev) => [...prev, created.id].slice(0, FIELD_LIMITS.MAX_TAGS_PER_BOOKMARK));
      setNewTagInput('');
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not add tag.',
      });
    }
  };

  const handleSaveBookmark = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);

    const urlCheck = validateAndNormalizeUrl(url);
    if (!urlCheck.valid) {
      setStatusMsg({ type: 'error', text: urlCheck.error || 'Invalid URL.' });
      return;
    }

    if (duplicates.length > 0 && !allowDuplicate) {
      setStatusMsg({
        type: 'error',
        text: 'URL already saved. Check "Save duplicate anyway" to keep both.',
      });
      return;
    }

    setSaving(true);
    try {
      const created = await repository.createBookmark({
        title: title.trim() || new URL(urlCheck.url).hostname.replace(/^www\./, ''),
        url: urlCheck.url,
        favicon,
        categoryId,
        tagIds: selectedTagIds,
        notes,
        description: '',
        isFavorite,
        isPinned,
      });
      setBookmarks((prev) => [created, ...prev]);
      setStatusMsg({ type: 'success', text: 'Saved to BOOKMARKS.' });
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to save bookmark.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleMergeGuest = async () => {
    if (!user || !guestMerge) return;
    try {
      const res = await mergeGuestIntoCloud(user.uid, guestMerge, bookmarks, categories, tags, {
        skipDuplicates: true,
      });
      await guestRepo.clearAllGuestData();
      setGuestMerge(null);
      setStatusMsg({
        type: 'success',
        text: `Imported ${res.importedBookmarks} local guest bookmark(s).`,
      });
      const updated = await repository.getAllBookmarks();
      setBookmarks(updated);
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Guest import failed.',
      });
    }
  };

  return (
    <div className="w-[380px] bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 p-4 space-y-3.5">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
            <BookmarkIcon className="w-3.5 h-3.5" />
          </div>
          <span className="text-sm font-bold tracking-tight">BOOKMARKS</span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleOpenSidePanel}
            title="Open Side Panel"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900 cursor-pointer"
          >
            <PanelRightOpen className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={openWebDashboard}
            title="Open Web Dashboard"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-900 cursor-pointer"
          >
            <span>Dashboard</span>
            <ExternalLink className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Auth Status Bar */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          {user ? (
            <>
              <Cloud className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span className="truncate font-medium">{user.email || user.displayName}</span>
            </>
          ) : (
            <>
              <HardDrive className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span className="text-slate-600 dark:text-slate-300">Guest Mode (Local)</span>
            </>
          )}
        </div>
        {user ? (
          <button
            type="button"
            onClick={handleSignOut}
            disabled={authBusy}
            className="inline-flex items-center gap-1 text-slate-500 hover:text-red-600 cursor-pointer shrink-0"
          >
            <LogOut className="w-3 h-3" />
            Sign Out
          </button>
        ) : (
          <button
            type="button"
            onClick={handleSignIn}
            disabled={authBusy}
            className="font-medium text-blue-600 hover:underline cursor-pointer shrink-0"
          >
            {authBusy ? 'Signing in...' : 'Sign In'}
          </button>
        )}
      </div>

      {/* Guest Merge Prompt */}
      {guestMerge && (
        <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 space-y-2 text-xs">
          <div className="font-medium text-blue-900 dark:text-blue-100">
            Import {guestMerge.newBookmarksCount} local guest bookmark(s) into your account?
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleMergeGuest}
              className="px-2.5 py-1 rounded bg-blue-600 text-white font-medium cursor-pointer"
            >
              Merge
            </button>
            <button
              type="button"
              onClick={() => setGuestMerge(null)}
              className="px-2.5 py-1 rounded border border-blue-300 dark:border-blue-800 text-blue-800 dark:text-blue-200 cursor-pointer"
            >
              Later
            </button>
          </div>
        </div>
      )}

      {statusMsg && (
        <div
          className={`flex items-start gap-2 p-2.5 rounded-lg text-xs border ${
            statusMsg.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200'
              : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900 text-red-800 dark:text-red-200'
          }`}
        >
          {statusMsg.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* Save Current Tab Form */}
      <form onSubmit={handleSaveBookmark} className="space-y-3">
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
            Title
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={FIELD_LIMITS.TITLE_MAX}
            required
            className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
            URL
          </label>
          <input
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            maxLength={FIELD_LIMITS.URL_MAX}
            required
            className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-mono"
          />
        </div>

        {duplicates.length > 0 && (
          <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 space-y-1.5 text-xs">
            <div className="flex items-center gap-1.5 text-amber-800 dark:text-amber-200 font-medium">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>Already saved: {duplicates[0].title}</span>
            </div>
            <label className="flex items-center gap-1.5 text-amber-900 dark:text-amber-100 cursor-pointer">
              <input
                type="checkbox"
                checked={allowDuplicate}
                onChange={(e) => setAllowDuplicate(e.target.checked)}
              />
              Save duplicate anyway
            </label>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Category
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs"
            >
              <option value="">Uncategorized</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end gap-1.5">
            <button
              type="button"
              onClick={() => setIsFavorite((p) => !p)}
              className={`flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                isFavorite
                  ? 'border-amber-300 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
                  : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Star className={`w-3.5 h-3.5 ${isFavorite ? 'fill-amber-500' : ''}`} />
              Fav
            </button>
            <button
              type="button"
              onClick={() => setIsPinned((p) => !p)}
              className={`flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                isPinned
                  ? 'border-blue-300 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                  : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Pin className="w-3.5 h-3.5" />
              Pin
            </button>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
            Tags
          </label>
          <div className="flex gap-1.5 mb-1.5">
            <input
              type="text"
              value={newTagInput}
              onChange={(e) => setNewTagInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleQuickTag();
                }
              }}
              placeholder="Add tag..."
              className="flex-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs"
            />
            <button
              type="button"
              onClick={handleQuickTag}
              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-800 text-xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1 max-h-16 overflow-y-auto">
              {tags.map((t) => {
                const active = selectedTagIds.includes(t.id);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() =>
                      setSelectedTagIds((prev) =>
                        prev.includes(t.id)
                          ? prev.filter((id) => id !== t.id)
                          : [...prev, t.id].slice(0, FIELD_LIMITS.MAX_TAGS_PER_BOOKMARK)
                      )
                    }
                    className={`px-2 py-0.5 rounded text-xs cursor-pointer ${
                      active
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    #{t.name}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
            Notes
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={FIELD_LIMITS.NOTES_MAX}
            placeholder="Optional notes..."
            className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Save Bookmark'}
        </button>
      </form>
    </div>
  );
};
