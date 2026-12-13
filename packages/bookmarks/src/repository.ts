import {
  BackupHistoryEntry,
  Bookmark,
  BookmarkInput,
  Category,
  CategoryInput,
  Tag,
  TagInput,
  UserSettings,
} from '@bookmarks/shared';

export type CategoryDeleteStrategy =
  | { mode: 'uncategorize' }
  | { mode: 'delete_bookmarks' }
  | { mode: 'reassign'; targetCategoryId: string };

export interface StorageRepository {
  readonly mode: 'cloud' | 'guest';
  readonly ownerId: string;

  getAllBookmarks(): Promise<Bookmark[]>;
  createBookmark(input: BookmarkInput, explicitId?: string): Promise<Bookmark>;
  updateBookmark(id: string, patch: Partial<BookmarkInput>): Promise<Bookmark>;
  deleteBookmark(id: string): Promise<void>;

  getAllCategories(): Promise<Category[]>;
  createCategory(input: CategoryInput, explicitId?: string): Promise<Category>;
  updateCategory(id: string, patch: Partial<CategoryInput>): Promise<Category>;
  deleteCategory(id: string, strategy: CategoryDeleteStrategy): Promise<void>;

  getAllTags(): Promise<Tag[]>;
  createTag(input: TagInput, explicitId?: string): Promise<Tag>;
  updateTag(id: string, patch: Partial<TagInput>): Promise<Tag>;
  deleteTag(id: string): Promise<void>;

  getSettings(): Promise<UserSettings>;
  updateSettings(patch: Partial<UserSettings>): Promise<UserSettings>;

  getBackupHistory(): Promise<BackupHistoryEntry[]>;
  addBackupHistory(
    entry: Omit<BackupHistoryEntry, 'id' | 'ownerId' | 'createdAt'>
  ): Promise<BackupHistoryEntry>;

  importBulkData(data: {
    bookmarks: BookmarkInput[];
    categories?: CategoryInput[];
    tags?: TagInput[];
    categoryNameToCreate?: boolean;
    skipDuplicates?: boolean;
  }): Promise<{
    addedBookmarks: number;
    skippedDuplicates: number;
    createdCategories: number;
    createdTags: number;
  }>;

  replaceAllData(data: {
    bookmarks: Bookmark[];
    categories: Category[];
    tags: Tag[];
  }): Promise<void>;
}
