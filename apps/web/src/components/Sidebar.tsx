import React from 'react';
import {
  Bookmark as BookmarkIcon,
  Clock,
  Cloud,
  Folder,
  HardDrive,
  HelpCircle,
  LayoutDashboard,
  Pin,
  Settings,
  Star,
  Tag,
  Upload,
  User as UserIcon,
  X,
} from 'lucide-react';
import { NavSection, useBookmarks } from '../context/BookmarksContext';

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  group: 'library' | 'organize' | 'tools';
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, group: 'library' },
  { id: 'all', label: 'All Bookmarks', icon: BookmarkIcon, group: 'library' },
  { id: 'favorites', label: 'Favorites', icon: Star, group: 'library' },
  { id: 'pinned', label: 'Pinned', icon: Pin, group: 'library' },
  { id: 'recent', label: 'Recently Added', icon: Clock, group: 'library' },
  { id: 'categories', label: 'Categories', icon: Folder, group: 'organize' },
  { id: 'tags', label: 'Tags', icon: Tag, group: 'organize' },
  { id: 'import-export', label: 'Import / Export', icon: Upload, group: 'tools' },
  { id: 'backup', label: 'Backup & Restore', icon: HardDrive, group: 'tools' },
  { id: 'settings', label: 'Settings', icon: Settings, group: 'tools' },
  { id: 'account', label: 'Account', icon: UserIcon, group: 'tools' },
  { id: 'help', label: 'Help & About', icon: HelpCircle, group: 'tools' },
];

export const Sidebar: React.FC<SidebarProps> = ({ mobileOpen, onCloseMobile }) => {
  const {
    activeSection,
    setActiveSection,
    setSelectedCategoryFilter,
    setSelectedTagFilter,
    user,
    mode,
    bookmarks,
  } = useBookmarks();

  const counts: Partial<Record<NavSection, number>> = {
    all: bookmarks.length,
    favorites: bookmarks.filter((b) => b.isFavorite).length,
    pinned: bookmarks.filter((b) => b.isPinned).length,
  };

  const handleSelect = (id: NavSection) => {
    if (id !== 'all') {
      setSelectedCategoryFilter('');
      setSelectedTagFilter('');
    }
    setActiveSection(id);
    onCloseMobile();
  };

  const renderGroup = (group: 'library' | 'organize' | 'tools', heading: string) => {
    const items = NAV_ITEMS.filter((item) => item.group === group);
    return (
      <div className="space-y-1">
        <div className="px-3 py-1 text-xs font-medium text-slate-400 dark:text-slate-500">
          {heading}
        </div>
        {items.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          const count = counts[item.id];
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {typeof count === 'number' && (
                <span
                  className={`text-xs font-mono tabular-nums ${
                    active ? 'text-blue-100' : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  };

  const content = (
    <aside className="w-64 h-full flex flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
        <button
          type="button"
          onClick={() => handleSelect('dashboard')}
          className="flex items-center gap-2.5 text-left cursor-pointer"
        >
          <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
            <BookmarkIcon className="w-4 h-4" />
          </div>
          <span className="text-base font-bold tracking-tight font-display text-slate-900 dark:text-slate-100 whitespace-nowrap">
            BOOKMARKS
          </span>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {renderGroup('library', 'Library')}
        {renderGroup('organize', 'Organize')}
        {renderGroup('tools', 'System')}
      </nav>

      <div className="p-3 border-t border-slate-200 dark:border-slate-800 shrink-0">
        <button
          type="button"
          onClick={() => handleSelect('account')}
          className="w-full flex items-center gap-3 p-2.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-left cursor-pointer"
        >
          {user?.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName || 'User profile'}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-lg object-cover shrink-0 border border-slate-200 dark:border-slate-700"
            />
          ) : (
            <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 dark:text-slate-400 shrink-0">
              {mode === 'cloud' ? <Cloud className="w-4 h-4" /> : <UserIcon className="w-4 h-4" />}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
              {user ? user.displayName || 'Signed In' : 'Guest Mode'}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {user ? user.email : 'Local device storage'}
            </div>
          </div>
        </button>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block h-screen sticky top-0 shrink-0">{content}</div>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
};
