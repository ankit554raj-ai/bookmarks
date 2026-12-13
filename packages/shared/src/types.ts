export type StorageMode = 'cloud' | 'guest';

export type ThemeMode = 'light' | 'dark' | 'system';

export type ViewMode = 'grid' | 'list';

export type SortField = 'createdAt' | 'updatedAt' | 'title';

export type SortDirection = 'asc' | 'desc';

export interface Bookmark {
  id: string;
  ownerId: string;
  title: string;
  url: string;
  normalizedUrl: string;
  description: string;
  categoryId: string;
  tagIds: string[];
  notes: string;
  favicon: string;
  isFavorite: boolean;
  isPinned: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface BookmarkInput {
  title: string;
  url: string;
  description?: string;
  categoryId?: string;
  tagIds?: string[];
  notes?: string;
  favicon?: string;
  isFavorite?: boolean;
  isPinned?: boolean;
}

export interface Category {
  id: string;
  ownerId: string;
  name: string;
  color: string;
  icon: string;
  createdAt: number;
  updatedAt: number;
}

export interface CategoryInput {
  name: string;
  color: string;
  icon: string;
}

export interface Tag {
  id: string;
  ownerId: string;
  name: string;
  color: string;
  createdAt: number;
  updatedAt: number;
}

export interface TagInput {
  name: string;
  color: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  createdAt: number;
  updatedAt: number;
}

export interface UserSettings {
  ownerId: string;
  theme: ThemeMode;
  defaultView: ViewMode;
  autoBackupEnabled: boolean;
  autoBackupIntervalHours: number;
  lastBackupAt: string;
  updatedAt: number;
}

export type BackupProvider = 'google_drive' | 'local_json';
export type BackupStatus = 'success' | 'failed';

export interface BackupHistoryEntry {
  id: string;
  ownerId: string;
  provider: BackupProvider;
  fileName: string;
  driveFileId: string;
  bookmarkCount: number;
  categoryCount: number;
  tagCount: number;
  status: BackupStatus;
  errorMessage: string;
  createdAt: number;
}

export interface BackupPayload {
  app: 'BOOKMARKS';
  schemaVersion: number;
  createdAt: string;
  bookmarks: Bookmark[];
  categories: Category[];
  tags: Tag[];
  settings?: Partial<UserSettings>;
}

export interface GuestMergeSummary {
  guestBookmarks: Bookmark[];
  guestCategories: Category[];
  guestTags: Tag[];
  newBookmarksCount: number;
  duplicateBookmarksCount: number;
  newCategoriesCount: number;
  newTagsCount: number;
}

export interface ImportCandidate {
  title: string;
  url: string;
  normalizedUrl: string;
  description: string;
  categoryName?: string;
  tagNames?: string[];
  notes?: string;
  favicon?: string;
  isFavorite?: boolean;
  isPinned?: boolean;
  isDuplicate: boolean;
}

export interface ImportPreview {
  sourceType: 'chrome_html' | 'bookmarks_json';
  candidates: ImportCandidate[];
  categories: Array<{ name: string; color?: string; icon?: string }>;
  tags: Array<{ name: string; color?: string }>;
  totalCount: number;
  duplicateCount: number;
  invalidCount: number;
  errors: string[];
}

export interface BookmarkFilterState {
  search: string;
  categoryId: string;
  tagId: string;
  favoritesOnly: boolean;
  pinnedOnly: boolean;
  sortField: SortField;
  sortDirection: SortDirection;
}
