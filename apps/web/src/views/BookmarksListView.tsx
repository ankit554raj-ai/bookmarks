import React, { useEffect, useMemo, useState } from 'react';
import {
  Bookmark as BookmarkIcon,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  List,
  Plus,
  Search,
  Star,
  X,
} from 'lucide-react';
import { Bookmark, SortDirection, SortField, ViewMode } from '@bookmarks/shared';
import { useBookmarks } from '../context/BookmarksContext';
import { BookmarkCard } from '../components/BookmarkCard';

interface BookmarksListViewProps {
  modeFilter: 'all' | 'favorites' | 'pinned' | 'recent';
  searchInputRef?: React.RefObject<HTMLInputElement | null>;
  onAddBookmark: () => void;
  onEditBookmark: (bookmark: Bookmark) => void;
  onDeleteBookmark: (bookmark: Bookmark) => void;
  onCopyUrl: (bookmark: Bookmark) => void;
  copiedId: string | null;
}

const PAGE_SIZE = 18;

export const BookmarksListView: React.FC<BookmarksListViewProps> = ({
  modeFilter,
  searchInputRef,
  onAddBookmark,
  onEditBookmark,
  onDeleteBookmark,
  onCopyUrl,
  copiedId,
}) => {
  const {
    bookmarks,
    categories,
    tags,
    settings,
    loadingData,
    selectedCategoryFilter,
    setSelectedCategoryFilter,
    selectedTagFilter,
    setSelectedTagFilter,
    updateBookmark,
    notify,
  } = useBookmarks();

  const [search, setSearch] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [sortField, setSortField] = useState<SortField>('createdAt');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [viewMode, setViewMode] = useState<ViewMode>(settings.defaultView);
  const [page, setPage] = useState(1);

  useEffect(() => {
    setViewMode(settings.defaultView);
  }, [settings.defaultView]);

  useEffect(() => {
    setPage(1);
  }, [modeFilter, search, selectedCategoryFilter, selectedTagFilter, favoritesOnly, sortField, sortDir]);

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const tagMap = useMemo(() => new Map(tags.map((t) => [t.id, t])), [tags]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = bookmarks.filter((bm) => {
      if (modeFilter === 'favorites' && !bm.isFavorite) return false;
      if (modeFilter === 'pinned' && !bm.isPinned) return false;
      if (favoritesOnly && !bm.isFavorite) return false;
      if (selectedCategoryFilter && bm.categoryId !== selectedCategoryFilter) return false;
      if (selectedTagFilter && !bm.tagIds.includes(selectedTagFilter)) return false;

      if (q) {
        const catName = bm.categoryId ? categoryMap.get(bm.categoryId)?.name.toLowerCase() || '' : '';
        const tagNames = bm.tagIds
          .map((id) => tagMap.get(id)?.name.toLowerCase() || '')
          .join(' ');
        const haystack = `${bm.title} ${bm.url} ${bm.description} ${bm.notes} ${catName} ${tagNames}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    const effectiveField: SortField = modeFilter === 'recent' ? 'createdAt' : sortField;
    const effectiveDir: SortDirection = modeFilter === 'recent' ? 'desc' : sortDir;

    return [...list].sort((a, b) => {
      if (effectiveField === 'title') {
        const cmp = a.title.localeCompare(b.title);
        return effectiveDir === 'asc' ? cmp : -cmp;
      }
      const diff = a[effectiveField] - b[effectiveField];
      return effectiveDir === 'asc' ? diff : -diff;
    });
  }, [
    bookmarks,
    modeFilter,
    favoritesOnly,
    selectedCategoryFilter,
    selectedTagFilter,
    search,
    sortField,
    sortDir,
    categoryMap,
    tagMap,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const heading =
    modeFilter === 'favorites'
      ? 'Favorites'
      : modeFilter === 'pinned'
        ? 'Pinned Bookmarks'
        : modeFilter === 'recent'
          ? 'Recently Added'
          : 'All Bookmarks';

  const subtitle =
    modeFilter === 'favorites'
      ? 'Bookmarks you starred for quick reference.'
      : modeFilter === 'pinned'
        ? 'Important links pinned to the top of your workspace.'
        : modeFilter === 'recent'
          ? 'Sorted newest first by creation date.'
          : 'Search, filter, sort, and manage your saved websites.';

  const hasActiveFilters = Boolean(
    search || selectedCategoryFilter || selectedTagFilter || favoritesOnly
  );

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
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold font-display text-slate-900 dark:text-slate-100">
            {heading}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{subtitle}</p>
        </div>
        <button
          type="button"
          onClick={onAddBookmark}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Add Bookmark
        </button>
      </div>

      {/* Filter & Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              ref={searchInputRef}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, URL, notes, category, or tags..."
              className="w-full pl-10 pr-8 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedCategoryFilter}
              onChange={(e) => setSelectedCategoryFilter(e.target.value)}
              aria-label="Filter by category"
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              <option value="">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>

            <select
              value={selectedTagFilter}
              onChange={(e) => setSelectedTagFilter(e.target.value)}
              aria-label="Filter by tag"
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              <option value="">All Tags</option>
              {tags.map((tag) => (
                <option key={tag.id} value={tag.id}>
                  #{tag.name}
                </option>
              ))}
            </select>

            {modeFilter !== 'favorites' && (
              <button
                type="button"
                onClick={() => setFavoritesOnly((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  favoritesOnly
                    ? 'border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Star className={`w-3.5 h-3.5 ${favoritesOnly ? 'fill-amber-500' : ''}`} />
                Favorites
              </button>
            )}

            {modeFilter !== 'recent' && (
              <select
                value={`${sortField}:${sortDir}`}
                onChange={(e) => {
                  const [f, d] = e.target.value.split(':') as [SortField, SortDirection];
                  setSortField(f);
                  setSortDir(d);
                }}
                aria-label="Sort bookmarks"
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                <option value="createdAt:desc">Newest First</option>
                <option value="createdAt:asc">Oldest First</option>
                <option value="updatedAt:desc">Recently Updated</option>
                <option value="title:asc">Title (A–Z)</option>
                <option value="title:desc">Title (Z–A)</option>
              </select>
            )}

            <div className="flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                title="Grid view"
                aria-label="Grid view"
                className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                title="List view"
                aria-label="List view"
                className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                  viewMode === 'list'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                }`}
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span className="font-mono tabular-nums">
            Showing {paged.length} of {filtered.length} bookmark(s)
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setSelectedCategoryFilter('');
                setSelectedTagFilter('');
                setFavoritesOnly(false);
              }}
              className="text-blue-600 dark:text-blue-400 hover:underline font-medium cursor-pointer"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Results */}
      {loadingData ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="h-40 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse"
            />
          ))}
        </div>
      ) : paged.length === 0 ? (
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center space-y-3">
          <BookmarkIcon className="w-8 h-8 mx-auto text-slate-400" />
          <h3 className="text-base font-semibold font-display text-slate-900 dark:text-slate-100">
            {hasActiveFilters ? 'No matching bookmarks found' : `No ${heading.toLowerCase()} yet`}
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {hasActiveFilters
              ? 'Try adjusting your search keywords or clearing active filters.'
              : 'Save a bookmark to see it appear here.'}
          </p>
        </div>
      ) : viewMode === 'list' ? (
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          {paged.map((bm) => (
            <BookmarkCard
              key={bm.id}
              bookmark={bm}
              category={bm.categoryId ? categoryMap.get(bm.categoryId) : undefined}
              tags={bm.tagIds.map((id) => tagMap.get(id)).filter((t): t is NonNullable<typeof t> => Boolean(t))}
              viewMode="list"
              copiedId={copiedId}
              onCopyUrl={onCopyUrl}
              onToggleFavorite={handleToggleFav}
              onTogglePin={handleTogglePin}
              onEdit={onEditBookmark}
              onDelete={onDeleteBookmark}
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {paged.map((bm) => (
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

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            Page {safePage} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Previous
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
            >
              Next
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
