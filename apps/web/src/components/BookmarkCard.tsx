import React from 'react';
import { Check, Copy, Edit2, ExternalLink, Pin, Star, Trash2 } from 'lucide-react';
import { Bookmark, Category, Tag, extractDomain, formatRelativeOrDate } from '@bookmarks/shared';
import { FaviconImage } from './BookmarkIcon';

interface BookmarkCardProps {
  bookmark: Bookmark;
  category?: Category;
  tags: Tag[];
  viewMode: 'grid' | 'list';
  copiedId: string | null;
  onCopyUrl: (bookmark: Bookmark) => void;
  onToggleFavorite: (bookmark: Bookmark) => void;
  onTogglePin: (bookmark: Bookmark) => void;
  onEdit: (bookmark: Bookmark) => void;
  onDelete: (bookmark: Bookmark) => void;
}

export const BookmarkCard: React.FC<BookmarkCardProps> = ({
  bookmark,
  category,
  tags,
  viewMode,
  copiedId,
  onCopyUrl,
  onToggleFavorite,
  onTogglePin,
  onEdit,
  onDelete,
}) => {
  const domain = extractDomain(bookmark.url);
  const isCopied = copiedId === bookmark.id;

  if (viewMode === 'list') {
    return (
      <div className="flex items-center justify-between gap-4 px-4 py-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 last:border-b-0 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <FaviconImage src={bookmark.favicon} title={bookmark.title} size="sm" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 min-w-0">
              <a
                href={bookmark.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm font-semibold text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-400 truncate"
              >
                {bookmark.title}
              </a>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              <span className="truncate max-w-[220px] font-mono">{domain}</span>
              {category && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
                    <span
                      className="w-2 h-2 rounded-xs shrink-0"
                      style={{ backgroundColor: category.color }}
                    />
                    {category.name}
                  </span>
                </>
              )}
              {tags.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="truncate max-w-[240px]">
                    {tags.map((t) => `#${t.name}`).join(' ')}
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {formatRelativeOrDate(bookmark.createdAt)}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onToggleFavorite(bookmark)}
            title={bookmark.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
            aria-label="Toggle favorite"
            className={`p-2 rounded-lg transition-colors cursor-pointer ${
              bookmark.isFavorite
                ? 'text-amber-500 bg-amber-50 dark:bg-amber-950/50'
                : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Star className={`w-4 h-4 ${bookmark.isFavorite ? 'fill-amber-500' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => onTogglePin(bookmark)}
            title={bookmark.isPinned ? 'Unpin bookmark' : 'Pin bookmark'}
            aria-label="Toggle pin"
            className={`p-2 rounded-lg transition-colors cursor-pointer ${
              bookmark.isPinned
                ? 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50'
                : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Pin className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onCopyUrl(bookmark)}
            title="Copy URL"
            aria-label="Copy URL"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {isCopied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
          </button>
          <a
            href={bookmark.url}
            target="_blank"
            rel="noopener noreferrer"
            title="Open in new tab"
            aria-label="Open in new tab"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <ExternalLink className="w-4 h-4" />
          </a>
          <button
            type="button"
            onClick={() => onEdit(bookmark)}
            title="Edit bookmark"
            aria-label="Edit bookmark"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Edit2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(bookmark)}
            title="Delete bookmark"
            aria-label="Delete bookmark"
            className="p-2 rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 transition-colors cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <article className="flex flex-col justify-between bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 hover:border-slate-300 dark:hover:border-slate-700 transition-colors">
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <FaviconImage src={bookmark.favicon} title={bookmark.title} />
            <div className="min-w-0">
              <a
                href={bookmark.url}
                target="_blank"
                rel="noopener noreferrer"
                className="block text-sm font-semibold text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-400 truncate"
                title={bookmark.title}
              >
                {bookmark.title}
              </a>
              <div className="text-xs text-slate-500 dark:text-slate-400 font-mono truncate">
                {domain}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => onToggleFavorite(bookmark)}
              title={bookmark.isFavorite ? 'Remove favorite' : 'Mark favorite'}
              aria-label="Toggle favorite"
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                bookmark.isFavorite
                  ? 'text-amber-500 bg-amber-50 dark:bg-amber-950/50'
                  : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Star className={`w-4 h-4 ${bookmark.isFavorite ? 'fill-amber-500' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => onTogglePin(bookmark)}
              title={bookmark.isPinned ? 'Unpin' : 'Pin'}
              aria-label="Toggle pin"
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                bookmark.isPinned
                  ? 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50'
                  : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Pin className="w-4 h-4" />
            </button>
          </div>
        </div>

        {(bookmark.description || bookmark.notes) && (
          <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
            {bookmark.description || bookmark.notes}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
          {category ? (
            <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300 font-medium">
              <span
                className="w-2 h-2 rounded-xs shrink-0"
                style={{ backgroundColor: category.color }}
              />
              {category.name}
            </span>
          ) : (
            <span>Uncategorized</span>
          )}
          {tags.length > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="truncate max-w-[200px]">
                {tags.map((t) => `#${t.name}`).join(' ')}
              </span>
            </>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 pt-4 mt-4 border-t border-slate-100 dark:border-slate-800">
        <span className="text-xs text-slate-400 dark:text-slate-500 font-mono tabular-nums">
          {formatRelativeOrDate(bookmark.createdAt)}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onCopyUrl(bookmark)}
            title="Copy URL"
            aria-label="Copy URL"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
          <a
            href={bookmark.url}
            target="_blank"
            rel="noopener noreferrer"
            title="Open URL"
            aria-label="Open URL"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <button
            type="button"
            onClick={() => onEdit(bookmark)}
            title="Edit bookmark"
            aria-label="Edit bookmark"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Edit2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(bookmark)}
            title="Delete bookmark"
            aria-label="Delete bookmark"
            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </article>
  );
};
