import React from 'react';
import {
  ArrowRight,
  Bookmark as BookmarkIcon,
  Clock,
  Folder,
  Pin,
  Plus,
  Star,
  Tag as TagIcon,
} from 'lucide-react';
import { Bookmark } from '@bookmarks/shared';
import { useBookmarks } from '../context/BookmarksContext';
import { BookmarkCard } from '../components/BookmarkCard';
import { GoogleSignInButton } from '../components/GoogleSignInButton';

interface DashboardViewProps {
  onAddBookmark: () => void;
  onEditBookmark: (bookmark: Bookmark) => void;
  onDeleteBookmark: (bookmark: Bookmark) => void;
  onCopyUrl: (bookmark: Bookmark) => void;
  copiedId: string | null;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  onAddBookmark,
  onEditBookmark,
  onDeleteBookmark,
  onCopyUrl,
  copiedId,
}) => {
  const {
    user,
    mode,
    bookmarks,
    categories,
    tags,
    loadingData,
    setActiveSection,
    updateBookmark,
    signIn,
    authLoading,
    notify,
  } = useBookmarks();

  const favoriteCount = bookmarks.filter((b) => b.isFavorite).length;
  const pinnedCount = bookmarks.filter((b) => b.isPinned).length;
  const weekAgoMs = Date.now() - 7 * 24 * 3600 * 1000;
  const recentCount = bookmarks.filter((b) => b.createdAt >= weekAgoMs).length;

  const recentBookmarks = [...bookmarks]
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 6);

  const pinnedBookmarks = bookmarks.filter((b) => b.isPinned).slice(0, 3);

  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const tagMap = new Map(tags.map((t) => [t.id, t]));

  const stats = [
    {
      label: 'Total Bookmarks',
      value: bookmarks.length,
      icon: BookmarkIcon,
      onClick: () => setActiveSection('all'),
    },
    {
      label: 'Categories',
      value: categories.length,
      icon: Folder,
      onClick: () => setActiveSection('categories'),
    },
    {
      label: 'Tags',
      value: tags.length,
      icon: TagIcon,
      onClick: () => setActiveSection('tags'),
    },
    {
      label: 'Favorites',
      value: favoriteCount,
      icon: Star,
      onClick: () => setActiveSection('favorites'),
    },
    {
      label: 'Pinned',
      value: pinnedCount,
      icon: Pin,
      onClick: () => setActiveSection('pinned'),
    },
    {
      label: 'Added This Week',
      value: recentCount,
      icon: Clock,
      onClick: () => setActiveSection('recent'),
    },
  ];

  const handleToggleFav = async (bm: Bookmark) => {
    try {
      await updateBookmark(bm.id, { isFavorite: !bm.isFavorite });
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handleTogglePin = async (bm: Bookmark) => {
    try {
      await updateBookmark(bm.id, { isPinned: !bm.isPinned });
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Update failed.');
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold font-display text-slate-900 dark:text-slate-100 tracking-tight">
            {user ? `Welcome back, ${user.displayName?.split(' ')[0] || 'there'}` : 'BOOKMARKS Workspace'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Save. Organize. Find.{' '}
            {mode === 'guest'
              ? 'Stored locally on this browser in Guest Mode.'
              : 'Synced live across your web and Chrome Extension.'}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {!user && (
            <GoogleSignInButton
              onClick={() => signIn(true)}
              disabled={authLoading}
              label="Sign in to Sync"
            />
          )}
          <button
            type="button"
            onClick={onAddBookmark}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Add Bookmark
          </button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <button
              key={stat.label}
              type="button"
              onClick={stat.onClick}
              className="text-left p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer space-y-2"
            >
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                <span className="text-xs font-medium truncate">{stat.label}</span>
                <Icon className="w-4 h-4 shrink-0" />
              </div>
              {loadingData ? (
                <div className="h-7 w-12 rounded bg-slate-100 dark:bg-slate-800 animate-pulse" />
              ) : (
                <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {stat.value}
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Pinned quick access */}
      {pinnedBookmarks.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold font-display text-slate-900 dark:text-slate-100">
              Pinned Links
            </h2>
            <button
              type="button"
              onClick={() => setActiveSection('pinned')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
            >
              View all pinned
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {pinnedBookmarks.map((bm) => (
              <BookmarkCard
                key={bm.id}
                bookmark={bm}
                category={bm.categoryId ? categoryMap.get(bm.categoryId) : undefined}
                tags={bm.tagIds.map((id) => tagMap.get(id)).filter((t): t is NonNullable<typeof t> => Boolean(t))}
                viewMode="grid"
                copiedId={copiedId}
                onCopyUrl={onCopyUrl}
                onToggleFavorite={handleToggleFav}
                onTogglePin={handleTogglePin}
                onEdit={onEditBookmark}
                onDelete={onDeleteBookmark}
              />
            ))}
          </div>
        </section>
      )}

      {/* Recently Added */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold font-display text-slate-900 dark:text-slate-100">
            Recently Added
          </h2>
          {bookmarks.length > 0 && (
            <button
              type="button"
              onClick={() => setActiveSection('recent')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
            >
              View all recent
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {loadingData ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-40 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 animate-pulse"
              />
            ))}
          </div>
        ) : recentBookmarks.length === 0 ? (
          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center space-y-3">
            <BookmarkIcon className="w-8 h-8 mx-auto text-slate-400" />
            <h3 className="text-base font-semibold font-display text-slate-900 dark:text-slate-100">
              No bookmarks saved yet
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Save your first website link, or import your existing browser bookmarks from Chrome HTML or JSON.
            </p>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={onAddBookmark}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add First Bookmark
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('import-export')}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Import Bookmarks
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {recentBookmarks.map((bm) => (
              <BookmarkCard
                key={bm.id}
                bookmark={bm}
                category={bm.categoryId ? categoryMap.get(bm.categoryId) : undefined}
                tags={bm.tagIds.map((id) => tagMap.get(id)).filter((t): t is NonNullable<typeof t> => Boolean(t))}
                viewMode="grid"
                copiedId={copiedId}
                onCopyUrl={onCopyUrl}
                onToggleFavorite={handleToggleFav}
                onTogglePin={handleTogglePin}
                onEdit={onEditBookmark}
                onDelete={onDeleteBookmark}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
