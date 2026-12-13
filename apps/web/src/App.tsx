import React, { useEffect, useRef, useState } from 'react';
import { Cloud, HardDrive, Menu, Moon, Plus, Sun } from 'lucide-react';
import { Bookmark } from '@bookmarks/shared';
import { BookmarksProvider, useBookmarks } from './context/BookmarksContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Sidebar } from './components/Sidebar';
import { BookmarkModal } from './components/BookmarkModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { GuestMergeModal } from './components/GuestMergeModal';
import { ToastContainer } from './components/ToastContainer';
import { DashboardView } from './views/DashboardView';
import { BookmarksListView } from './views/BookmarksListView';
import { CategoriesView } from './views/CategoriesView';
import { TagsView } from './views/TagsView';
import { ImportExportView } from './views/ImportExportView';
import { BackupRestoreView } from './views/BackupRestoreView';
import { SettingsView } from './views/SettingsView';
import { AccountView } from './views/AccountView';
import { HelpView } from './views/HelpView';

const WorkspaceShell: React.FC = () => {
  const {
    activeSection,
    setActiveSection,
    mode,
    settings,
    updateSettings,
    deleteBookmark,
    isOfflineCache,
    notify,
  } = useBookmarks();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBookmark, setEditingBookmark] = useState<Bookmark | null>(null);
  const [deletingBookmark, setDeletingBookmark] = useState<Bookmark | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Global keyboard shortcuts (N = New Bookmark, / = Focus Search)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        setEditingBookmark(null);
        setModalOpen(true);
      } else if (e.key === '/') {
        e.preventDefault();
        setActiveSection('all');
        setTimeout(() => searchInputRef.current?.focus(), 60);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setActiveSection]);

  const handleOpenAdd = () => {
    setEditingBookmark(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (bm: Bookmark) => {
    setEditingBookmark(bm);
    setModalOpen(true);
  };

  const handleCopyUrl = async (bm: Bookmark) => {
    try {
      await navigator.clipboard.writeText(bm.url);
      setCopiedId(bm.id);
      notify('success', 'URL copied to clipboard.');
      setTimeout(() => setCopiedId((prev) => (prev === bm.id ? null : prev)), 1800);
    } catch {
      notify('error', 'Could not copy URL to clipboard.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingBookmark) return;
    setDeletingBusy(true);
    try {
      await deleteBookmark(deletingBookmark.id);
      notify('success', `Deleted "${deletingBookmark.title}".`);
      setDeletingBookmark(null);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Delete failed.');
    } finally {
      setDeletingBusy(false);
    }
  };

  const toggleDarkLight = () => {
    const isCurrentlyDark = document.documentElement.classList.contains('dark');
    updateSettings({ theme: isCurrentlyDark ? 'light' : 'dark' });
  };

  const sectionTitle: Record<typeof activeSection, string> = {
    dashboard: 'Dashboard',
    all: 'All Bookmarks',
    favorites: 'Favorites',
    pinned: 'Pinned',
    recent: 'Recently Added',
    categories: 'Categories',
    tags: 'Tags',
    'import-export': 'Import / Export',
    backup: 'Backup & Restore',
    settings: 'Settings',
    account: 'Account',
    help: 'Help & About',
  };

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <Sidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-16 px-4 sm:px-8 flex items-center justify-between gap-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400 min-w-0">
              <span className="font-semibold text-slate-900 dark:text-slate-100 hidden sm:inline">
                BOOKMARKS
              </span>
              <span className="hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="truncate font-medium text-slate-700 dark:text-slate-200">
                {sectionTitle[activeSection]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setActiveSection('account')}
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer whitespace-nowrap"
            >
              {mode === 'cloud' ? (
                <>
                  <Cloud className="w-3.5 h-3.5 text-blue-600" />
                  <span>{isOfflineCache ? 'Offline Sync Queued' : 'Cloud Sync'}</span>
                </>
              ) : (
                <>
                  <HardDrive className="w-3.5 h-3.5 text-slate-500" />
                  <span>Guest Mode</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={toggleDarkLight}
              title="Toggle Light / Dark theme"
              aria-label="Toggle Light / Dark theme"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Sun className="w-4 h-4 hidden dark:block" />
              <Moon className="w-4 h-4 block dark:hidden" />
            </button>

            <button
              type="button"
              onClick={handleOpenAdd}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Add Bookmark</span>
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
          {activeSection === 'dashboard' && (
            <DashboardView
              onAddBookmark={handleOpenAdd}
              onEditBookmark={handleOpenEdit}
              onDeleteBookmark={setDeletingBookmark}
              onCopyUrl={handleCopyUrl}
              copiedId={copiedId}
            />
          )}
          {(activeSection === 'all' ||
            activeSection === 'favorites' ||
            activeSection === 'pinned' ||
            activeSection === 'recent') && (
            <BookmarksListView
              modeFilter={activeSection}
              searchInputRef={searchInputRef}
              onAddBookmark={handleOpenAdd}
              onEditBookmark={handleOpenEdit}
              onDeleteBookmark={setDeletingBookmark}
              onCopyUrl={handleCopyUrl}
              copiedId={copiedId}
            />
          )}
          {activeSection === 'categories' && <CategoriesView />}
          {activeSection === 'tags' && <TagsView />}
          {activeSection === 'import-export' && <ImportExportView />}
          {activeSection === 'backup' && <BackupRestoreView />}
          {activeSection === 'settings' && <SettingsView />}
          {activeSection === 'account' && <AccountView />}
          {activeSection === 'help' && <HelpView />}
        </main>
      </div>

      <BookmarkModal
        open={modalOpen}
        editingBookmark={editingBookmark}
        onClose={() => setModalOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(deletingBookmark)}
        title={`Delete "${deletingBookmark?.title || ''}"?`}
        description="This bookmark will be permanently removed from your library."
        confirmLabel="Delete Bookmark"
        destructive
        loading={deletingBusy}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingBookmark(null)}
      />

      <GuestMergeModal />
      <ToastContainer />
    </div>
  );
};

export function WebApp() {
  return (
    <ErrorBoundary>
      <BookmarksProvider>
        <WorkspaceShell />
      </BookmarksProvider>
    </ErrorBoundary>
  );
}

export default WebApp;
