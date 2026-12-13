import {
  BackupHistoryEntry,
  Bookmark,
  BookmarkInput,
  Category,
  CategoryInput,
  DEFAULT_USER_SETTINGS,
  GUEST_OWNER_ID,
  Tag,
  TagInput,
  UserSettings,
  generateStableId,
} from '@bookmarks/shared';
import {
  validateBookmarkInput,
  validateCategoryInput,
  validateTagInput,
} from '@bookmarks/validation';
import { CategoryDeleteStrategy, StorageRepository } from './repository';

const KEYS = {
  bookmarks: 'bookmarks_guest_bookmarks',
  categories: 'bookmarks_guest_categories',
  tags: 'bookmarks_guest_tags',
  settings: 'bookmarks_guest_settings',
  backupHistory: 'bookmarks_guest_backup_history',
} as const;

async function readLocal<T>(key: string, fallback: T): Promise<T> {
  if (typeof chrome !== 'undefined' && chrome.storage?.local) {
    const result = await chrome.storage.local.get(key);
    return (result[key] as T) ?? fallback;
  }
  return fallback;
}

async function writeLocal<T>(key: string, value: T): Promise<void> {
  if (typeof chrome !== 'undefined' && chrome.storage?.local) {
    await chrome.storage.local.set({ [key]: value });
  }
}

export class ChromeStorageRepository implements StorageRepository {
  readonly mode = 'guest' as const;
  readonly ownerId = GUEST_OWNER_ID;

  async getAllBookmarks(): Promise<Bookmark[]> {
    const items = await readLocal<Bookmark[]>(KEYS.bookmarks, []);
    return [...items].sort((a, b) => b.createdAt - a.createdAt);
  }

  async createBookmark(input: BookmarkInput, explicitId?: string): Promise<Bookmark> {
    const check = validateBookmarkInput(input);
    if (!check.valid) throw new Error(check.errors.join(' '));
    const now = Date.now();
    const record: Bookmark = {
      id: explicitId || generateStableId('bm'),
      ownerId: this.ownerId,
      ...check.sanitized,
      createdAt: now,
      updatedAt: now,
    };
    const all = await readLocal<Bookmark[]>(KEYS.bookmarks, []);
    await writeLocal(KEYS.bookmarks, [record, ...all]);
    return record;
  }

  async updateBookmark(id: string, patch: Partial<BookmarkInput>): Promise<Bookmark> {
    const all = await readLocal<Bookmark[]>(KEYS.bookmarks, []);
    const index = all.findIndex((b) => b.id === id);
    if (index === -1) throw new Error('Bookmark not found.');
    const existing = all[index];
    const check = validateBookmarkInput({
      title: patch.title ?? existing.title,
      url: patch.url ?? existing.url,
      description: patch.description ?? existing.description,
      categoryId: patch.categoryId ?? existing.categoryId,
      tagIds: patch.tagIds ?? existing.tagIds,
      notes: patch.notes ?? existing.notes,
      favicon: patch.favicon ?? existing.favicon,
      isFavorite: patch.isFavorite ?? existing.isFavorite,
      isPinned: patch.isPinned ?? existing.isPinned,
    });
    if (!check.valid) throw new Error(check.errors.join(' '));
    const updated: Bookmark = {
      ...existing,
      ...check.sanitized,
      updatedAt: Date.now(),
    };
    const next = [...all];
    next[index] = updated;
    await writeLocal(KEYS.bookmarks, next);
    return updated;
  }

  async deleteBookmark(id: string): Promise<void> {
    const all = await readLocal<Bookmark[]>(KEYS.bookmarks, []);
    await writeLocal(
      KEYS.bookmarks,
      all.filter((b) => b.id !== id)
    );
  }

  async getAllCategories(): Promise<Category[]> {
    const items = await readLocal<Category[]>(KEYS.categories, []);
    return [...items].sort((a, b) => a.name.localeCompare(b.name));
  }

  async createCategory(input: CategoryInput, explicitId?: string): Promise<Category> {
    const check = validateCategoryInput(input);
    if (!check.valid) throw new Error(check.errors.join(' '));
    const now = Date.now();
    const record: Category = {
      id: explicitId || generateStableId('cat'),
      ownerId: this.ownerId,
      ...check.sanitized,
      createdAt: now,
      updatedAt: now,
    };
    const all = await readLocal<Category[]>(KEYS.categories, []);
    await writeLocal(KEYS.categories, [...all, record]);
    return record;
  }

  async updateCategory(id: string, patch: Partial<CategoryInput>): Promise<Category> {
    const all = await readLocal<Category[]>(KEYS.categories, []);
    const index = all.findIndex((c) => c.id === id);
    if (index === -1) throw new Error('Category not found.');
    const existing = all[index];
    const check = validateCategoryInput({
      name: patch.name ?? existing.name,
      color: patch.color ?? existing.color,
      icon: patch.icon ?? existing.icon,
    });
    if (!check.valid) throw new Error(check.errors.join(' '));
    const updated: Category = { ...existing, ...check.sanitized, updatedAt: Date.now() };
    const next = [...all];
    next[index] = updated;
    await writeLocal(KEYS.categories, next);
    return updated;
  }

  async deleteCategory(id: string, strategy: CategoryDeleteStrategy): Promise<void> {
    const bookmarks = await readLocal<Bookmark[]>(KEYS.bookmarks, []);
    let nextBookmarks: Bookmark[];
    if (strategy.mode === 'delete_bookmarks') {
      nextBookmarks = bookmarks.filter((b) => b.categoryId !== id);
    } else if (strategy.mode === 'reassign') {
      nextBookmarks = bookmarks.map((b) =>
        b.categoryId === id ? { ...b, categoryId: strategy.targetCategoryId, updatedAt: Date.now() } : b
      );
    } else {
      nextBookmarks = bookmarks.map((b) =>
        b.categoryId === id ? { ...b, categoryId: '', updatedAt: Date.now() } : b
      );
    }
    await writeLocal(KEYS.bookmarks, nextBookmarks);
    const categories = await readLocal<Category[]>(KEYS.categories, []);
    await writeLocal(
      KEYS.categories,
      categories.filter((c) => c.id !== id)
    );
  }

  async getAllTags(): Promise<Tag[]> {
    const items = await readLocal<Tag[]>(KEYS.tags, []);
    return [...items].sort((a, b) => a.name.localeCompare(b.name));
  }

  async createTag(input: TagInput, explicitId?: string): Promise<Tag> {
    const check = validateTagInput(input);
    if (!check.valid) throw new Error(check.errors.join(' '));
    const now = Date.now();
    const record: Tag = {
      id: explicitId || generateStableId('tag'),
      ownerId: this.ownerId,
      ...check.sanitized,
      createdAt: now,
      updatedAt: now,
    };
    const all = await readLocal<Tag[]>(KEYS.tags, []);
    await writeLocal(KEYS.tags, [...all, record]);
    return record;
  }

  async updateTag(id: string, patch: Partial<TagInput>): Promise<Tag> {
    const all = await readLocal<Tag[]>(KEYS.tags, []);
    const index = all.findIndex((t) => t.id === id);
    if (index === -1) throw new Error('Tag not found.');
    const existing = all[index];
    const check = validateTagInput({
      name: patch.name ?? existing.name,
      color: patch.color ?? existing.color,
    });
    if (!check.valid) throw new Error(check.errors.join(' '));
    const updated: Tag = { ...existing, ...check.sanitized, updatedAt: Date.now() };
    const next = [...all];
    next[index] = updated;
    await writeLocal(KEYS.tags, next);
    return updated;
  }

  async deleteTag(id: string): Promise<void> {
    const bookmarks = await readLocal<Bookmark[]>(KEYS.bookmarks, []);
    await writeLocal(
      KEYS.bookmarks,
      bookmarks.map((b) =>
        b.tagIds.includes(id)
          ? { ...b, tagIds: b.tagIds.filter((t) => t !== id), updatedAt: Date.now() }
          : b
      )
    );
    const tags = await readLocal<Tag[]>(KEYS.tags, []);
    await writeLocal(
      KEYS.tags,
      tags.filter((t) => t.id !== id)
    );
  }

  async getSettings(): Promise<UserSettings> {
    const saved = await readLocal<UserSettings | null>(KEYS.settings, null);
    if (saved) return saved;
    return {
      ownerId: this.ownerId,
      ...DEFAULT_USER_SETTINGS,
      updatedAt: Date.now(),
    };
  }

  async updateSettings(patch: Partial<UserSettings>): Promise<UserSettings> {
    const current = await this.getSettings();
    const next: UserSettings = {
      ownerId: this.ownerId,
      theme: patch.theme ?? current.theme,
      defaultView: patch.defaultView ?? current.defaultView,
      autoBackupEnabled: patch.autoBackupEnabled ?? current.autoBackupEnabled,
      autoBackupIntervalHours: patch.autoBackupIntervalHours ?? current.autoBackupIntervalHours,
      lastBackupAt: patch.lastBackupAt ?? current.lastBackupAt,
      updatedAt: Date.now(),
    };
    await writeLocal(KEYS.settings, next);
    return next;
  }

  async getBackupHistory(): Promise<BackupHistoryEntry[]> {
    const items = await readLocal<BackupHistoryEntry[]>(KEYS.backupHistory, []);
    return [...items].sort((a, b) => b.createdAt - a.createdAt);
  }

  async addBackupHistory(
    entry: Omit<BackupHistoryEntry, 'id' | 'ownerId' | 'createdAt'>
  ): Promise<BackupHistoryEntry> {
    const record: BackupHistoryEntry = {
      ...entry,
      id: generateStableId('bak'),
      ownerId: this.ownerId,
      createdAt: Date.now(),
    };
    const items = await readLocal<BackupHistoryEntry[]>(KEYS.backupHistory, []);
    await writeLocal(KEYS.backupHistory, [record, ...items].slice(0, 50));
    return record;
  }

  async importBulkData(data: {
    bookmarks: BookmarkInput[];
    categories?: CategoryInput[];
    tags?: TagInput[];
    skipDuplicates?: boolean;
  }): Promise<{
    addedBookmarks: number;
    skippedDuplicates: number;
    createdCategories: number;
    createdTags: number;
  }> {
    const existingBookmarks = await this.getAllBookmarks();
    const existingNormalized = new Set(existingBookmarks.map((b) => b.normalizedUrl));
    const existingCategories = await this.getAllCategories();
    const existingTags = await this.getAllTags();

    let createdCategories = 0;
    for (const cat of data.categories ?? []) {
      if (!existingCategories.some((c) => c.name.toLowerCase() === cat.name.trim().toLowerCase())) {
        const created = await this.createCategory(cat);
        existingCategories.push(created);
        createdCategories += 1;
      }
    }

    let createdTags = 0;
    for (const tag of data.tags ?? []) {
      if (!existingTags.some((t) => t.name.toLowerCase() === tag.name.trim().toLowerCase())) {
        const created = await this.createTag(tag);
        existingTags.push(created);
        createdTags += 1;
      }
    }

    let addedBookmarks = 0;
    let skippedDuplicates = 0;
    for (const bm of data.bookmarks) {
      const check = validateBookmarkInput(bm);
      if (!check.valid) continue;
      if (data.skipDuplicates !== false && existingNormalized.has(check.sanitized.normalizedUrl)) {
        skippedDuplicates += 1;
        continue;
      }
      await this.createBookmark(bm);
      existingNormalized.add(check.sanitized.normalizedUrl);
      addedBookmarks += 1;
    }

    return { addedBookmarks, skippedDuplicates, createdCategories, createdTags };
  }

  async replaceAllData(data: {
    bookmarks: Bookmark[];
    categories: Category[];
    tags: Tag[];
  }): Promise<void> {
    await writeLocal(
      KEYS.categories,
      data.categories.map((c) => ({ ...c, ownerId: this.ownerId }))
    );
    await writeLocal(
      KEYS.tags,
      data.tags.map((t) => ({ ...t, ownerId: this.ownerId }))
    );
    await writeLocal(
      KEYS.bookmarks,
      data.bookmarks.map((b) => ({ ...b, ownerId: this.ownerId }))
    );
  }

  async clearAllGuestData(): Promise<void> {
    await writeLocal(KEYS.bookmarks, []);
    await writeLocal(KEYS.categories, []);
    await writeLocal(KEYS.tags, []);
  }
}
