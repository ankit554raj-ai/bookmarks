import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  CategoryDeleteStrategy,
  FirestoreRepository,
  IndexedDBRepository,
  StorageRepository,
} from '@bookmarks/bookmarks';
import {
  clearInMemoryDriveToken,
  getInMemoryDriveToken,
  requestDriveAccessToken,
  signInWithGoogleWeb,
  signOutWeb,
  subscribeToAuthState,
  testFirestoreConnection,
} from '@bookmarks/firebase';
import {
  BackupHistoryEntry,
  Bookmark,
  BookmarkInput,
  Category,
  CategoryInput,
  DEFAULT_USER_SETTINGS,
  GuestMergeSummary,
  StorageMode,
  Tag,
  TagInput,
  ThemeMode,
  UserSettings,
} from '@bookmarks/shared';
import { buildGuestMergeSummary, mergeGuestIntoCloud, subscribeToCloudLibrary } from '@bookmarks/sync';
import { uploadBackupToDrive } from '@bookmarks/drive-backup';
import { buildBackupPayload } from '@bookmarks/validation';

export type NavSection =
  | 'dashboard'
  | 'all'
  | 'favorites'
  | 'pinned'
  | 'recent'
  | 'categories'
  | 'tags'
  | 'import-export'
  | 'backup'
  | 'settings'
  | 'account'
  | 'help';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface BookmarksContextValue {
  authReady: boolean;
  user: User | null;
  mode: StorageMode;
  loadingData: boolean;
  isOfflineCache: boolean;
  error: string | null;

  bookmarks: Bookmark[];
  categories: Category[];
  tags: Tag[];
  settings: UserSettings;
  backupHistory: BackupHistoryEntry[];
  repository: StorageRepository;

  activeSection: NavSection;
  setActiveSection: (section: NavSection) => void;
  selectedCategoryFilter: string;
  setSelectedCategoryFilter: (categoryId: string) => void;
  selectedTagFilter: string;
  setSelectedTagFilter: (tagId: string) => void;

  // Auth actions
  signIn: (switchAccount?: boolean) => Promise<void>;
  signOut: () => Promise<void>;
  authLoading: boolean;

  // Drive OAuth (separate from sign-in)
  driveConnected: boolean;
  connectGoogleDrive: () => Promise<string>;
  disconnectGoogleDrive: () => void;
  getDriveToken: () => string | null;

  // CRUD actions
  createBookmark: (input: BookmarkInput) => Promise<Bookmark>;
  updateBookmark: (id: string, patch: Partial<BookmarkInput>) => Promise<Bookmark>;
  deleteBookmark: (id: string) => Promise<void>;

  createCategory: (input: CategoryInput) => Promise<Category>;
  updateCategory: (id: string, patch: Partial<CategoryInput>) => Promise<Category>;
  deleteCategory: (id: string, strategy: CategoryDeleteStrategy) => Promise<void>;

  createTag: (input: TagInput) => Promise<Tag>;
  updateTag: (id: string, patch: Partial<TagInput>) => Promise<Tag>;
  deleteTag: (id: string) => Promise<void>;

  updateSettings: (patch: Partial<UserSettings>) => Promise<UserSettings>;
  refreshGuestData: () => Promise<void>;
  clearLocalGuestData: () => Promise<void>;

  // Backup helper
  runDriveBackup: (options?: { createSnapshot?: boolean; silent?: boolean }) => Promise<void>;
  backingUp: boolean;

  // Guest merge modal state
  guestMergeSummary: GuestMergeSummary | null;
  checkPendingGuestMerge: () => Promise<void>;
  confirmGuestMerge: (options: { skipDuplicates: boolean; clearGuestAfter: boolean }) => Promise<void>;
  dismissGuestMerge: () => void;

  // Toast notifications
  toasts: ToastMessage[];
  notify: (type: ToastMessage['type'], message: string) => void;
  dismissToast: (id: string) => void;
}

const BookmarksContext = createContext<BookmarksContextValue | null>(null);

const guestRepo = new IndexedDBRepository();

function applyThemeToDocument(theme: ThemeMode) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  const shouldDark = theme === 'dark' || (theme === 'system' && prefersDark);
  if (shouldDark) {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}

export const BookmarksProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [loadingData, setLoadingData] = useState(true);
  const [isOfflineCache, setIsOfflineCache] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [settings, setSettings] = useState<UserSettings>({
    ownerId: guestRepo.ownerId,
    ...DEFAULT_USER_SETTINGS,
    updatedAt: Date.now(),
  });
  const [backupHistory, setBackupHistory] = useState<BackupHistoryEntry[]>([]);

  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('');
  const [selectedTagFilter, setSelectedTagFilter] = useState('');

  const [driveConnected, setDriveConnected] = useState(false);
  const [backingUp, setBackingUp] = useState(false);
  const [guestMergeSummary, setGuestMergeSummary] = useState<GuestMergeSummary | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const cloudSnapshotLoadedRef = useRef(false);
  const mergeCheckedForUidRef = useRef<string | null>(null);
  const latestCloudDataRef = useRef({ bookmarks, categories, tags });
  latestCloudDataRef.current = { bookmarks, categories, tags };

  const notify = useCallback((type: ToastMessage['type'], message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const repository: StorageRepository = useMemo(() => {
    if (user) {
      return new FirestoreRepository(user.uid);
    }
    return guestRepo;
  }, [user]);

  const mode: StorageMode = user ? 'cloud' : 'guest';

  // Run connection check once at startup
  useEffect(() => {
    testFirestoreConnection();
  }, []);

  // Apply theme whenever settings.theme changes
  useEffect(() => {
    applyThemeToDocument(settings.theme);
  }, [settings.theme]);

  const refreshGuestData = useCallback(async () => {
    setLoadingData(true);
    try {
      const [bms, cats, tgs, st, hist] = await Promise.all([
        guestRepo.getAllBookmarks(),
        guestRepo.getAllCategories(),
        guestRepo.getAllTags(),
        guestRepo.getSettings(),
        guestRepo.getBackupHistory(),
      ]);
      setBookmarks(bms);
      setCategories(cats);
      setTags(tgs);
      setSettings(st);
      setBackupHistory(hist);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load local guest bookmarks.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  const checkPendingGuestMerge = useCallback(async () => {
    if (!user) return;
    const [gBookmarks, gCategories, gTags] = await Promise.all([
      guestRepo.getAllBookmarks(),
      guestRepo.getAllCategories(),
      guestRepo.getAllTags(),
    ]);
    if (gBookmarks.length === 0 && gCategories.length === 0 && gTags.length === 0) {
      return;
    }
    const summary = buildGuestMergeSummary(
      gBookmarks,
      gCategories,
      gTags,
      latestCloudDataRef.current.bookmarks,
      latestCloudDataRef.current.categories,
      latestCloudDataRef.current.tags
    );
    setGuestMergeSummary(summary);
  }, [user]);

  // Auth state subscription
  useEffect(() => {
    const unsub = subscribeToAuthState((nextUser) => {
      setUser(nextUser);
      setDriveConnected(Boolean(getInMemoryDriveToken()));
      setAuthReady(true);
      if (!nextUser) {
        mergeCheckedForUidRef.current = null;
        cloudSnapshotLoadedRef.current = false;
        setGuestMergeSummary(null);
      }
    });
    return unsub;
  }, []);

  // Load Guest Mode OR attach Cloud Firestore real-time listeners
  useEffect(() => {
    if (!authReady) return;

    if (!user) {
      refreshGuestData();
      return;
    }

    let unsubCloud: (() => void) | null = null;
    let cancelled = false;
    setLoadingData(true);
    cloudSnapshotLoadedRef.current = false;

    const repo = new FirestoreRepository(user.uid);
    repo
      .ensureUserProfile(user)
      .then(() => {
        if (cancelled) return;
        unsubCloud = subscribeToCloudLibrary(user.uid, {
          onBookmarks: (list, fromCache) => {
            setBookmarks(list);
            setIsOfflineCache(fromCache);
            setLoadingData(false);
            cloudSnapshotLoadedRef.current = true;
          },
          onCategories: (list) => setCategories(list),
          onTags: (list) => setTags(list),
          onSettings: (st) => setSettings(st),
          onBackupHistory: (hist) => setBackupHistory(hist),
          onError: (err) => {
            setError(err.message);
            setLoadingData(false);
          },
        });
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to initialize cloud profile.');
          setLoadingData(false);
        }
      });

    return () => {
      cancelled = true;
      if (unsubCloud) unsubCloud();
    };
  }, [authReady, user, refreshGuestData]);

  // Trigger guest-to-cloud merge check once cloud bookmarks finish initial sync
  useEffect(() => {
    if (!user || loadingData || !cloudSnapshotLoadedRef.current) return;
    if (mergeCheckedForUidRef.current === user.uid) return;
    mergeCheckedForUidRef.current = user.uid;
    checkPendingGuestMerge();
  }, [user, loadingData, bookmarks, checkPendingGuestMerge]);

  const signIn = useCallback(
    async (switchAccount = true) => {
      setAuthLoading(true);
      try {
        const signedInUser = await signInWithGoogleWeb(switchAccount);
        notify('success', `Signed in as ${signedInUser.displayName || signedInUser.email}`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Google Sign-In failed.';
        notify('error', msg);
      } finally {
        setAuthLoading(false);
      }
    },
    [notify]
  );

  const signOut = useCallback(async () => {
    setAuthLoading(true);
    try {
      await signOutWeb();
      setDriveConnected(false);
      notify('info', 'Signed out. Switched back to local Guest Mode.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Sign out failed.');
    } finally {
      setAuthLoading(false);
    }
  }, [notify]);

  const connectGoogleDrive = useCallback(async () => {
    const token = await requestDriveAccessToken();
    setDriveConnected(true);
    notify('success', 'Google Drive backup access connected.');
    return token;
  }, [notify]);

  const disconnectGoogleDrive = useCallback(() => {
    clearInMemoryDriveToken();
    setDriveConnected(false);
    notify('info', 'Disconnected Google Drive session token.');
  }, [notify]);

  const getDriveToken = useCallback(() => {
    const token = getInMemoryDriveToken();
    if (!token && driveConnected) {
      setDriveConnected(false);
    }
    return token;
  }, [driveConnected]);

  // CRUD wrappers (automatically sync Guest state when in Guest Mode; Cloud updates via onSnapshot)
  const createBookmark = useCallback(
    async (input: BookmarkInput) => {
      const created = await repository.createBookmark(input);
      if (mode === 'guest') {
        setBookmarks((prev) => [created, ...prev]);
      }
      return created;
    },
    [repository, mode]
  );

  const updateBookmark = useCallback(
    async (id: string, patch: Partial<BookmarkInput>) => {
      const updated = await repository.updateBookmark(id, patch);
      if (mode === 'guest') {
        setBookmarks((prev) => prev.map((b) => (b.id === id ? updated : b)));
      }
      return updated;
    },
    [repository, mode]
  );

  const deleteBookmark = useCallback(
    async (id: string) => {
      await repository.deleteBookmark(id);
      if (mode === 'guest') {
        setBookmarks((prev) => prev.filter((b) => b.id !== id));
      }
    },
    [repository, mode]
  );

  const createCategory = useCallback(
    async (input: CategoryInput) => {
      const created = await repository.createCategory(input);
      if (mode === 'guest') {
        setCategories((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
      }
      return created;
    },
    [repository, mode]
  );

  const updateCategory = useCallback(
    async (id: string, patch: Partial<CategoryInput>) => {
      const updated = await repository.updateCategory(id, patch);
      if (mode === 'guest') {
        setCategories((prev) =>
          prev.map((c) => (c.id === id ? updated : c)).sort((a, b) => a.name.localeCompare(b.name))
        );
      }
      return updated;
    },
    [repository, mode]
  );

  const deleteCategory = useCallback(
    async (id: string, strategy: CategoryDeleteStrategy) => {
      await repository.deleteCategory(id, strategy);
      if (mode === 'guest') {
        await refreshGuestData();
      }
    },
    [repository, mode, refreshGuestData]
  );

  const createTag = useCallback(
    async (input: TagInput) => {
      const created = await repository.createTag(input);
      if (mode === 'guest') {
        setTags((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
      }
      return created;
    },
    [repository, mode]
  );

  const updateTag = useCallback(
    async (id: string, patch: Partial<TagInput>) => {
      const updated = await repository.updateTag(id, patch);
      if (mode === 'guest') {
        setTags((prev) =>
          prev.map((t) => (t.id === id ? updated : t)).sort((a, b) => a.name.localeCompare(b.name))
        );
      }
      return updated;
    },
    [repository, mode]
  );

  const deleteTag = useCallback(
    async (id: string) => {
      await repository.deleteTag(id);
      if (mode === 'guest') {
        await refreshGuestData();
      }
    },
    [repository, mode, refreshGuestData]
  );

  const updateSettings = useCallback(
    async (patch: Partial<UserSettings>) => {
      const updated = await repository.updateSettings(patch);
      if (mode === 'guest') {
        setSettings(updated);
      }
      return updated;
    },
    [repository, mode]
  );

  const clearLocalGuestData = useCallback(async () => {
    await guestRepo.clearAllGuestData();
    if (!user) {
      await refreshGuestData();
    }
    notify('info', 'Local Guest Mode bookmarks cleared.');
  }, [user, refreshGuestData, notify]);

  const confirmGuestMerge = useCallback(
    async (options: { skipDuplicates: boolean; clearGuestAfter: boolean }) => {
      if (!user || !guestMergeSummary) return;
      const result = await mergeGuestIntoCloud(
        user.uid,
        guestMergeSummary,
        latestCloudDataRef.current.bookmarks,
        latestCloudDataRef.current.categories,
        latestCloudDataRef.current.tags,
        { skipDuplicates: options.skipDuplicates }
      );
      if (options.clearGuestAfter) {
        await guestRepo.clearAllGuestData();
      }
      setGuestMergeSummary(null);
      notify(
        'success',
        `Imported ${result.importedBookmarks} bookmark(s)${
          result.skippedDuplicates > 0 ? ` (${result.skippedDuplicates} duplicate(s) skipped)` : ''
        }.`
      );
    },
    [user, guestMergeSummary, notify]
  );

  const dismissGuestMerge = useCallback(() => {
    setGuestMergeSummary(null);
  }, []);

  const runDriveBackup = useCallback(
    async (options?: { createSnapshot?: boolean; silent?: boolean }) => {
      if (!user) {
        notify('error', 'Sign in with Google to back up to Google Drive.');
        return;
      }
      let token = getDriveToken();
      if (!token) {
        if (options?.silent) return;
        token = await connectGoogleDrive();
      }
      setBackingUp(true);
      try {
        const payload = buildBackupPayload(bookmarks, categories, tags, settings);
        const result = await uploadBackupToDrive(
          token,
          payload,
          options?.createSnapshot ?? true
        );
        const entry = await repository.addBackupHistory({
          provider: 'google_drive',
          fileName: result.snapshotFileName || 'bookmarks-backup.json',
          driveFileId: result.mainFileId,
          bookmarkCount: bookmarks.length,
          categoryCount: categories.length,
          tagCount: tags.length,
          status: 'success',
          errorMessage: '',
        });
        await repository.updateSettings({
          lastBackupAt: new Date().toISOString(),
        });
        if (mode === 'guest') {
          setBackupHistory((prev) => [entry, ...prev]);
        }
        if (!options?.silent) {
          notify('success', `Backed up ${bookmarks.length} bookmark(s) to Google Drive.`);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Google Drive backup failed.';
        if (msg.toLowerCase().includes('expired') || msg.toLowerCase().includes('401')) {
          clearInMemoryDriveToken();
          setDriveConnected(false);
        }
        await repository.addBackupHistory({
          provider: 'google_drive',
          fileName: 'bookmarks-backup.json',
          driveFileId: '',
          bookmarkCount: bookmarks.length,
          categoryCount: categories.length,
          tagCount: tags.length,
          status: 'failed',
          errorMessage: msg.slice(0, 480),
        });
        if (!options?.silent) {
          notify('error', msg);
        }
      } finally {
        setBackingUp(false);
      }
    },
    [user, getDriveToken, connectGoogleDrive, bookmarks, categories, tags, settings, repository, mode, notify]
  );

  // Automatic backup interval scheduler (runs while user is signed in & Drive session token is active)
  useEffect(() => {
    if (!user || !settings.autoBackupEnabled || !driveConnected) return;
    const intervalMs = Math.max(1, settings.autoBackupIntervalHours || 24) * 3600 * 1000;
    const lastMs = settings.lastBackupAt ? Date.parse(settings.lastBackupAt) : 0;

    if (!lastMs || Date.now() - lastMs >= intervalMs) {
      runDriveBackup({ createSnapshot: false, silent: true });
    }

    const timer = window.setInterval(() => {
      if (getDriveToken()) {
        runDriveBackup({ createSnapshot: false, silent: true });
      }
    }, Math.min(intervalMs, 30 * 60 * 1000));

    return () => window.clearInterval(timer);
  }, [
    user,
    settings.autoBackupEnabled,
    settings.autoBackupIntervalHours,
    settings.lastBackupAt,
    driveConnected,
    getDriveToken,
    runDriveBackup,
  ]);

  const value: BookmarksContextValue = {
    authReady,
    user,
    mode,
    loadingData,
    isOfflineCache,
    error,
    bookmarks,
    categories,
    tags,
    settings,
    backupHistory,
    repository,
    activeSection,
    setActiveSection,
    selectedCategoryFilter,
    setSelectedCategoryFilter,
    selectedTagFilter,
    setSelectedTagFilter,
    signIn,
    signOut,
    authLoading,
    driveConnected,
    connectGoogleDrive,
    disconnectGoogleDrive,
    getDriveToken,
    createBookmark,
    updateBookmark,
    deleteBookmark,
    createCategory,
    updateCategory,
    deleteCategory,
    createTag,
    updateTag,
    deleteTag,
    updateSettings,
    refreshGuestData,
    clearLocalGuestData,
    runDriveBackup,
    backingUp,
    guestMergeSummary,
    checkPendingGuestMerge,
    confirmGuestMerge,
    dismissGuestMerge,
    toasts,
    notify,
    dismissToast,
  };

  return <BookmarksContext.Provider value={value}>{children}</BookmarksContext.Provider>;
};

export function useBookmarks(): BookmarksContextValue {
  const ctx = useContext(BookmarksContext);
  if (!ctx) throw new Error('useBookmarks must be used inside BookmarksProvider');
  return ctx;
}
