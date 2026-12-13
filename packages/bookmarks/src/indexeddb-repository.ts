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

const DB_NAME = 'bookmarks_guest_db';
const DB_VERSION = 1;
const STORES = ['bookmarks', 'categories', 'tags', 'settings', 'backupHistory'] as const;
type StoreName = (typeof STORES)[number];

function openGuestDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      for (const store of STORES) {
        if (!db.objectStoreNames.contains(store)) {
          db.createObjectStore(store, { keyPath: 'id' });
        }
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Failed to open IndexedDB'));
  });
}

async function getAllFromStore<T>(storeName: StoreName): Promise<T[]> {
  const db = await openGuestDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as T[]) || []);
    req.onerror = () => reject(req.error);
  });
}

async function getByIdFromStore<T>(storeName: StoreName, id: string): Promise<T | null> {
  const db = await openGuestDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.get(id);
    req.onsuccess = () => resolve((req.result as T) ?? null);
    req.onerror = () => reject(req.error);
  });
}

async function putInStore<T>(storeName: StoreName, value: T): Promise<void> {
  const db = await openGuestDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function deleteFromStore(storeName: StoreName, id: string): Promise<void> {
  const db = await openGuestDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function clearStore(storeName: StoreName): Promise<void> {
  const db = await openGuestDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export class IndexedDBRepository implements StorageRepository {
  readonly mode = 'guest' as const;
  readonly ownerId = GUEST_OWNER_ID;

  async getAllBookmarks(): Promise<Bookmark[]> {
    const items = await getAllFromStore<Bookmark>('bookmarks');
    return items.sort((a, b) => b.createdAt - a.createdAt);
  }

  async createBookmark(input: BookmarkInput, explicitId?: string): Promise<Bookmark> {
    const check = validateBookmarkInput(input);
    if (!check.valid) {
      throw new Error(check.errors.join(' '));
    }
    const now = Date.now();
    const record: Bookmark = {
      id: explicitId || generateStableId('bm'),
      ownerId: this.ownerId,
      ...check.sanitized,
      createdAt: now,
      updatedAt: now,
    };
    await putInStore('bookmarks', record);
    return record;
  }

  async updateBookmark(id: string, patch: Partial<BookmarkInput>): Promise<Bookmark> {
    const existing = await getByIdFromStore<Bookmark>('bookmarks', id);
    if (!existing) {
      throw new Error('Bookmark not found.');
    }
    const merged: BookmarkInput = {
      title: patch.title ?? existing.title,
      url: patch.url ?? existing.url,
      description: patch.description ?? existing.description,
      categoryId: patch.categoryId ?? existing.categoryId,
      tagIds: patch.tagIds ?? existing.tagIds,
      notes: patch.notes ?? existing.notes,
      favicon: patch.favicon ?? existing.favicon,
      isFavorite: patch.isFavorite ?? existing.isFavorite,
      isPinned: patch.isPinned ?? existing.isPinned,
    };
    const check = validateBookmarkInput(merged);
    if (!check.valid) {
      throw new Error(check.errors.join(' '));
    }
    const updated: Bookmark = {
      ...existing,
      ...check.sanitized,
      updatedAt: Date.now(),
    };
    await putInStore('bookmarks', updated);
    return updated;
  }

  async deleteBookmark(id: string): Promise<void> {
    await deleteFromStore('bookmarks', id);
  }

  async getAllCategories(): Promise<Category[]> {
    const items = await getAllFromStore<Category>('categories');
    return items.sort((a, b) => a.name.localeCompare(b.name));
  }

  async createCategory(input: CategoryInput, explicitId?: string): Promise<Category> {
    const check = validateCategoryInput(input);
    if (!check.valid) {
      throw new Error(check.errors.join(' '));
    }
    const now = Date.now();
    const record: Category = {
      id: explicitId || generateStableId('cat'),
      ownerId: this.ownerId,
      ...check.sanitized,
      createdAt: now,
      updatedAt: now,
    };
    await putInStore('categories', record);
    return record;
  }

  async updateCategory(id: string, patch: Partial<CategoryInput>): Promise<Category> {
    const existing = await getByIdFromStore<Category>('categories', id);
    if (!existing) throw new Error('Category not found.');
    const check = validateCategoryInput({
      name: patch.name ?? existing.name,
      color: patch.color ?? existing.color,
      icon: patch.icon ?? existing.icon,
    });
    if (!check.valid) throw new Error(check.errors.join(' '));
    const updated: Category = {
      ...existing,
      ...check.sanitized,
      updatedAt: Date.now(),
    };
    await putInStore('categories', updated);
    return updated;
  }

  async deleteCategory(id: string, strategy: CategoryDeleteStrategy): Promise<void> {
    const bookmarks = await this.getAllBookmarks();
    const affected = bookmarks.filter((b) => b.categoryId === id);
    for (const bm of affected) {
      if (strategy.mode === 'delete_bookmarks') {
        await deleteFromStore('bookmarks', bm.id);
      } else if (strategy.mode === 'reassign') {
        await putInStore('bookmarks', {
          ...bm,
          categoryId: strategy.targetCategoryId,
          updatedAt: Date.now(),
        });
      } else {
        await putInStore('bookmarks', {
          ...bm,
          categoryId: '',
          updatedAt: Date.now(),
        });
      }
    }
    await deleteFromStore('categories', id);
  }

  async getAllTags(): Promise<Tag[]> {
    const items = await getAllFromStore<Tag>('tags');
    return items.sort((a, b) => a.name.localeCompare(b.name));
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
    await putInStore('tags', record);
    return record;
  }

  async updateTag(id: string, patch: Partial<TagInput>): Promise<Tag> {
    const existing = await getByIdFromStore<Tag>('tags', id);
    if (!existing) throw new Error('Tag not found.');
    const check = validateTagInput({
      name: patch.name ?? existing.name,
      color: patch.color ?? existing.color,
    });
    if (!check.valid) throw new Error(check.errors.join(' '));
    const updated: Tag = {
      ...existing,
      ...check.sanitized,
      updatedAt: Date.now(),
    };
    await putInStore('tags', updated);
    return updated;
  }

  async deleteTag(id: string): Promise<void> {
    const bookmarks = await this.getAllBookmarks();
    for (const bm of bookmarks) {
      if (bm.tagIds.includes(id)) {
        await putInStore('bookmarks', {
          ...bm,
          tagIds: bm.tagIds.filter((t) => t !== id),
          updatedAt: Date.now(),
        });
      }
    }
    await deleteFromStore('tags', id);
  }

  async getSettings(): Promise<UserSettings> {
    const row = await getByIdFromStore<UserSettings & { id: string }>('settings', 'preferences');
    if (row) return row;
    return {
      ownerId: this.ownerId,
      ...DEFAULT_USER_SETTINGS,
      updatedAt: Date.now(),
    };
  }

  async updateSettings(patch: Partial<UserSettings>): Promise<UserSettings> {
    const current = await this.getSettings();
    const next: UserSettings & { id: string } = {
      id: 'preferences',
      ownerId: this.ownerId,
      theme: patch.theme ?? current.theme,
      defaultView: patch.defaultView ?? current.defaultView,
      autoBackupEnabled: patch.autoBackupEnabled ?? current.autoBackupEnabled,
      autoBackupIntervalHours: patch.autoBackupIntervalHours ?? current.autoBackupIntervalHours,
      lastBackupAt: patch.lastBackupAt ?? current.lastBackupAt,
      updatedAt: Date.now(),
    };
    await putInStore('settings', next);
    return next;
  }

  async getBackupHistory(): Promise<BackupHistoryEntry[]> {
    const items = await getAllFromStore<BackupHistoryEntry>('backupHistory');
    return items.sort((a, b) => b.createdAt - a.createdAt);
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
    await putInStore('backupHistory', record);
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
    await clearStore('bookmarks');
    await clearStore('categories');
    await clearStore('tags');

    for (const cat of data.categories) {
      await putInStore('categories', { ...cat, ownerId: this.ownerId });
    }
    for (const tag of data.tags) {
      await putInStore('tags', { ...tag, ownerId: this.ownerId });
    }
    for (const bm of data.bookmarks) {
      await putInStore('bookmarks', { ...bm, ownerId: this.ownerId });
    }
  }

  async clearAllGuestData(): Promise<void> {
    await clearStore('bookmarks');
    await clearStore('categories');
    await clearStore('tags');
  }
}
