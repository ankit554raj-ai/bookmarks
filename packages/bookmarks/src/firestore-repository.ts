import { User } from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { OperationType, auth, db, handleFirestoreError } from '@bookmarks/firebase';
import {
  BackupHistoryEntry,
  Bookmark,
  BookmarkInput,
  Category,
  CategoryInput,
  DEFAULT_USER_SETTINGS,
  FIELD_LIMITS,
  Tag,
  TagInput,
  UserSettings,
  generateStableId,
} from '@bookmarks/shared';
import {
  sanitizeText,
  validateBookmarkInput,
  validateCategoryInput,
  validateTagInput,
} from '@bookmarks/validation';
import { CategoryDeleteStrategy, StorageRepository } from './repository';

export function timestampToMillis(value: unknown): number {
  if (value instanceof Timestamp) return value.toMillis();
  if (typeof value === 'number') return value;
  if (value && typeof value === 'object' && 'seconds' in value) {
    const secs = (value as { seconds: number }).seconds;
    return secs * 1000;
  }
  return Date.now();
}

export function mapBookmarkDoc(data: Record<string, unknown>, id: string, ownerId: string): Bookmark {
  return {
    id,
    ownerId,
    title: String(data.title ?? ''),
    url: String(data.url ?? ''),
    normalizedUrl: String(data.normalizedUrl ?? ''),
    description: String(data.description ?? ''),
    categoryId: String(data.categoryId ?? ''),
    tagIds: Array.isArray(data.tagIds) ? data.tagIds.map(String) : [],
    notes: String(data.notes ?? ''),
    favicon: String(data.favicon ?? ''),
    isFavorite: Boolean(data.isFavorite),
    isPinned: Boolean(data.isPinned),
    createdAt: timestampToMillis(data.createdAt),
    updatedAt: timestampToMillis(data.updatedAt),
  };
}

export function mapCategoryDoc(data: Record<string, unknown>, id: string, ownerId: string): Category {
  return {
    id,
    ownerId,
    name: String(data.name ?? ''),
    color: String(data.color ?? '#2563EB'),
    icon: String(data.icon ?? 'folder'),
    createdAt: timestampToMillis(data.createdAt),
    updatedAt: timestampToMillis(data.updatedAt),
  };
}

export function mapTagDoc(data: Record<string, unknown>, id: string, ownerId: string): Tag {
  return {
    id,
    ownerId,
    name: String(data.name ?? ''),
    color: String(data.color ?? '#475569'),
    createdAt: timestampToMillis(data.createdAt),
    updatedAt: timestampToMillis(data.updatedAt),
  };
}

export function mapBackupHistoryDoc(
  data: Record<string, unknown>,
  id: string,
  ownerId: string
): BackupHistoryEntry {
  return {
    id,
    ownerId,
    provider: (data.provider as BackupHistoryEntry['provider']) || 'google_drive',
    fileName: String(data.fileName ?? ''),
    driveFileId: String(data.driveFileId ?? ''),
    bookmarkCount: Number(data.bookmarkCount ?? 0),
    categoryCount: Number(data.categoryCount ?? 0),
    tagCount: Number(data.tagCount ?? 0),
    status: (data.status as BackupHistoryEntry['status']) || 'success',
    errorMessage: String(data.errorMessage ?? ''),
    createdAt: timestampToMillis(data.createdAt),
  };
}

async function commitInChunks(
  ops: Array<(batch: ReturnType<typeof writeBatch>) => void>
): Promise<void> {
  const CHUNK_SIZE = 400;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    const slice = ops.slice(i, i + CHUNK_SIZE);
    for (const op of slice) {
      op(batch);
    }
    await batch.commit();
  }
}

export class FirestoreRepository implements StorageRepository {
  readonly mode = 'cloud' as const;
  readonly ownerId: string;

  constructor(userId: string) {
    this.ownerId = userId;
  }

  async ensureUserProfile(user: User): Promise<void> {
    const userPath = `users/${this.ownerId}`;
    const privatePath = `users/${this.ownerId}/private/profile`;
    const settingsPath = `users/${this.ownerId}/settings/preferences`;

    const displayName = sanitizeText(user.displayName || 'BOOKMARKS User', FIELD_LIMITS.DISPLAY_NAME_MAX) || 'BOOKMARKS User';
    const photoURL = sanitizeText(user.photoURL || '', FIELD_LIMITS.URL_MAX);
    const email = sanitizeText(user.email || 'user@example.com', FIELD_LIMITS.EMAIL_MAX);

    try {
      const userRef = doc(db, 'users', this.ownerId);
      const userSnap = await getDoc(userRef);
      if (!userSnap.exists()) {
        await setDoc(userRef, {
          uid: this.ownerId,
          displayName,
          photoURL,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(userRef, {
          displayName,
          photoURL,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, userPath, auth);
    }

    try {
      const privRef = doc(db, 'users', this.ownerId, 'private', 'profile');
      const privSnap = await getDoc(privRef);
      if (!privSnap.exists()) {
        await setDoc(privRef, {
          uid: this.ownerId,
          email,
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(privRef, {
          email,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, privatePath, auth);
    }

    try {
      const settingsRef = doc(db, 'users', this.ownerId, 'settings', 'preferences');
      const settingsSnap = await getDoc(settingsRef);
      if (!settingsSnap.exists()) {
        await setDoc(settingsRef, {
          ownerId: this.ownerId,
          ...DEFAULT_USER_SETTINGS,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, settingsPath, auth);
    }
  }

  async getAllBookmarks(): Promise<Bookmark[]> {
    const path = `users/${this.ownerId}/bookmarks`;
    try {
      const q = query(
        collection(db, 'users', this.ownerId, 'bookmarks'),
        where('ownerId', '==', this.ownerId),
        limit(FIELD_LIMITS.QUERY_LIMIT_BOOKMARKS)
      );
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => mapBookmarkDoc(d.data(), d.id, this.ownerId))
        .sort((a, b) => b.createdAt - a.createdAt);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path, auth);
    }
  }

  async createBookmark(input: BookmarkInput, explicitId?: string): Promise<Bookmark> {
    const check = validateBookmarkInput(input);
    if (!check.valid) throw new Error(check.errors.join(' '));
    const id = explicitId || generateStableId('bm');
    const path = `users/${this.ownerId}/bookmarks/${id}`;
    try {
      await setDoc(doc(db, 'users', this.ownerId, 'bookmarks', id), {
        id,
        ownerId: this.ownerId,
        ...check.sanitized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const now = Date.now();
      return {
        id,
        ownerId: this.ownerId,
        ...check.sanitized,
        createdAt: now,
        updatedAt: now,
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path, auth);
    }
  }

  async updateBookmark(id: string, patch: Partial<BookmarkInput>): Promise<Bookmark> {
    const path = `users/${this.ownerId}/bookmarks/${id}`;
    try {
      const docRef = doc(db, 'users', this.ownerId, 'bookmarks', id);
      const snap = await getDoc(docRef);
      if (!snap.exists()) throw new Error('Bookmark not found.');
      const existing = mapBookmarkDoc(snap.data(), snap.id, this.ownerId);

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

      await updateDoc(docRef, {
        ...check.sanitized,
        updatedAt: serverTimestamp(),
      });

      return {
        ...existing,
        ...check.sanitized,
        updatedAt: Date.now(),
      };
    } catch (err) {
      if (err instanceof Error && err.message === 'Bookmark not found.') throw err;
      handleFirestoreError(err, OperationType.UPDATE, path, auth);
    }
  }

  async deleteBookmark(id: string): Promise<void> {
    const path = `users/${this.ownerId}/bookmarks/${id}`;
    try {
      await deleteDoc(doc(db, 'users', this.ownerId, 'bookmarks', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path, auth);
    }
  }

  async getAllCategories(): Promise<Category[]> {
    const path = `users/${this.ownerId}/categories`;
    try {
      const q = query(
        collection(db, 'users', this.ownerId, 'categories'),
        where('ownerId', '==', this.ownerId),
        limit(FIELD_LIMITS.QUERY_LIMIT_TAXONOMY)
      );
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => mapCategoryDoc(d.data(), d.id, this.ownerId))
        .sort((a, b) => a.name.localeCompare(b.name));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path, auth);
    }
  }

  async createCategory(input: CategoryInput, explicitId?: string): Promise<Category> {
    const check = validateCategoryInput(input);
    if (!check.valid) throw new Error(check.errors.join(' '));
    const id = explicitId || generateStableId('cat');
    const path = `users/${this.ownerId}/categories/${id}`;
    try {
      await setDoc(doc(db, 'users', this.ownerId, 'categories', id), {
        id,
        ownerId: this.ownerId,
        ...check.sanitized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const now = Date.now();
      return {
        id,
        ownerId: this.ownerId,
        ...check.sanitized,
        createdAt: now,
        updatedAt: now,
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path, auth);
    }
  }

  async updateCategory(id: string, patch: Partial<CategoryInput>): Promise<Category> {
    const path = `users/${this.ownerId}/categories/${id}`;
    try {
      const docRef = doc(db, 'users', this.ownerId, 'categories', id);
      const snap = await getDoc(docRef);
      if (!snap.exists()) throw new Error('Category not found.');
      const existing = mapCategoryDoc(snap.data(), snap.id, this.ownerId);
      const check = validateCategoryInput({
        name: patch.name ?? existing.name,
        color: patch.color ?? existing.color,
        icon: patch.icon ?? existing.icon,
      });
      if (!check.valid) throw new Error(check.errors.join(' '));

      await updateDoc(docRef, {
        ...check.sanitized,
        updatedAt: serverTimestamp(),
      });

      return { ...existing, ...check.sanitized, updatedAt: Date.now() };
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path, auth);
    }
  }

  async deleteCategory(id: string, strategy: CategoryDeleteStrategy): Promise<void> {
    const path = `users/${this.ownerId}/categories/${id}`;
    try {
      const q = query(
        collection(db, 'users', this.ownerId, 'bookmarks'),
        where('ownerId', '==', this.ownerId),
        where('categoryId', '==', id),
        limit(FIELD_LIMITS.QUERY_LIMIT_BOOKMARKS)
      );
      const snap = await getDocs(q);
      const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

      for (const bmDoc of snap.docs) {
        if (strategy.mode === 'delete_bookmarks') {
          ops.push((b) => b.delete(bmDoc.ref));
        } else if (strategy.mode === 'reassign') {
          ops.push((b) =>
            b.update(bmDoc.ref, {
              categoryId: strategy.targetCategoryId,
              updatedAt: serverTimestamp(),
            })
          );
        } else {
          ops.push((b) =>
            b.update(bmDoc.ref, {
              categoryId: '',
              updatedAt: serverTimestamp(),
            })
          );
        }
      }
      ops.push((b) => b.delete(doc(db, 'users', this.ownerId, 'categories', id)));
      await commitInChunks(ops);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path, auth);
    }
  }

  async getAllTags(): Promise<Tag[]> {
    const path = `users/${this.ownerId}/tags`;
    try {
      const q = query(
        collection(db, 'users', this.ownerId, 'tags'),
        where('ownerId', '==', this.ownerId),
        limit(FIELD_LIMITS.QUERY_LIMIT_TAXONOMY)
      );
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => mapTagDoc(d.data(), d.id, this.ownerId))
        .sort((a, b) => a.name.localeCompare(b.name));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path, auth);
    }
  }

  async createTag(input: TagInput, explicitId?: string): Promise<Tag> {
    const check = validateTagInput(input);
    if (!check.valid) throw new Error(check.errors.join(' '));
    const id = explicitId || generateStableId('tag');
    const path = `users/${this.ownerId}/tags/${id}`;
    try {
      await setDoc(doc(db, 'users', this.ownerId, 'tags', id), {
        id,
        ownerId: this.ownerId,
        ...check.sanitized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const now = Date.now();
      return {
        id,
        ownerId: this.ownerId,
        ...check.sanitized,
        createdAt: now,
        updatedAt: now,
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path, auth);
    }
  }

  async updateTag(id: string, patch: Partial<TagInput>): Promise<Tag> {
    const path = `users/${this.ownerId}/tags/${id}`;
    try {
      const docRef = doc(db, 'users', this.ownerId, 'tags', id);
      const snap = await getDoc(docRef);
      if (!snap.exists()) throw new Error('Tag not found.');
      const existing = mapTagDoc(snap.data(), snap.id, this.ownerId);
      const check = validateTagInput({
        name: patch.name ?? existing.name,
        color: patch.color ?? existing.color,
      });
      if (!check.valid) throw new Error(check.errors.join(' '));
      await updateDoc(docRef, {
        ...check.sanitized,
        updatedAt: serverTimestamp(),
      });
      return { ...existing, ...check.sanitized, updatedAt: Date.now() };
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path, auth);
    }
  }

  async deleteTag(id: string): Promise<void> {
    const path = `users/${this.ownerId}/tags/${id}`;
    try {
      const bookmarks = await this.getAllBookmarks();
      const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
      for (const bm of bookmarks) {
        if (bm.tagIds.includes(id)) {
          const ref = doc(db, 'users', this.ownerId, 'bookmarks', bm.id);
          ops.push((b) =>
            b.update(ref, {
              tagIds: bm.tagIds.filter((t) => t !== id),
              updatedAt: serverTimestamp(),
            })
          );
        }
      }
      ops.push((b) => b.delete(doc(db, 'users', this.ownerId, 'tags', id)));
      await commitInChunks(ops);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path, auth);
    }
  }

  async getSettings(): Promise<UserSettings> {
    const path = `users/${this.ownerId}/settings/preferences`;
    try {
      const snap = await getDoc(doc(db, 'users', this.ownerId, 'settings', 'preferences'));
      if (!snap.exists()) {
        return {
          ownerId: this.ownerId,
          ...DEFAULT_USER_SETTINGS,
          updatedAt: Date.now(),
        };
      }
      const data = snap.data();
      return {
        ownerId: this.ownerId,
        theme: (data.theme as UserSettings['theme']) || 'system',
        defaultView: (data.defaultView as UserSettings['defaultView']) || 'grid',
        autoBackupEnabled: Boolean(data.autoBackupEnabled),
        autoBackupIntervalHours: Number(data.autoBackupIntervalHours ?? 24),
        lastBackupAt: String(data.lastBackupAt ?? ''),
        updatedAt: timestampToMillis(data.updatedAt),
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, path, auth);
    }
  }

  async updateSettings(patch: Partial<UserSettings>): Promise<UserSettings> {
    const path = `users/${this.ownerId}/settings/preferences`;
    try {
      const current = await this.getSettings();
      const nextPayload = {
        ownerId: this.ownerId,
        theme: patch.theme ?? current.theme,
        defaultView: patch.defaultView ?? current.defaultView,
        autoBackupEnabled: patch.autoBackupEnabled ?? current.autoBackupEnabled,
        autoBackupIntervalHours:
          patch.autoBackupIntervalHours ?? current.autoBackupIntervalHours,
        lastBackupAt: sanitizeText(patch.lastBackupAt ?? current.lastBackupAt, 64),
        updatedAt: serverTimestamp(),
      };
      const ref = doc(db, 'users', this.ownerId, 'settings', 'preferences');
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, {
          theme: nextPayload.theme,
          defaultView: nextPayload.defaultView,
          autoBackupEnabled: nextPayload.autoBackupEnabled,
          autoBackupIntervalHours: nextPayload.autoBackupIntervalHours,
          lastBackupAt: nextPayload.lastBackupAt,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, nextPayload);
      }
      return {
        ...nextPayload,
        updatedAt: Date.now(),
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path, auth);
    }
  }

  async getBackupHistory(): Promise<BackupHistoryEntry[]> {
    const path = `users/${this.ownerId}/backupHistory`;
    try {
      const q = query(
        collection(db, 'users', this.ownerId, 'backupHistory'),
        where('ownerId', '==', this.ownerId),
        limit(FIELD_LIMITS.QUERY_LIMIT_BACKUP_HISTORY)
      );
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => mapBackupHistoryDoc(d.data(), d.id, this.ownerId))
        .sort((a, b) => b.createdAt - a.createdAt);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path, auth);
    }
  }

  async addBackupHistory(
    entry: Omit<BackupHistoryEntry, 'id' | 'ownerId' | 'createdAt'>
  ): Promise<BackupHistoryEntry> {
    const id = generateStableId('bak');
    const path = `users/${this.ownerId}/backupHistory/${id}`;
    try {
      const payload = {
        id,
        ownerId: this.ownerId,
        provider: entry.provider,
        fileName: sanitizeText(entry.fileName, FIELD_LIMITS.BACKUP_FILENAME_MAX) || 'backup.json',
        driveFileId: sanitizeText(entry.driveFileId, 256),
        bookmarkCount: Math.max(0, entry.bookmarkCount),
        categoryCount: Math.max(0, entry.categoryCount),
        tagCount: Math.max(0, entry.tagCount),
        status: entry.status,
        errorMessage: sanitizeText(entry.errorMessage, FIELD_LIMITS.BACKUP_ERROR_MAX),
        createdAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'users', this.ownerId, 'backupHistory', id), payload);
      return {
        ...payload,
        createdAt: Date.now(),
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path, auth);
    }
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
    const path = `users/${this.ownerId}/bookmarks`;
    try {
      const existingBookmarks = await this.getAllBookmarks();
      const existingNormalized = new Set(existingBookmarks.map((b) => b.normalizedUrl));
      const existingCategories = await this.getAllCategories();
      const existingTags = await this.getAllTags();

      const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
      let createdCategories = 0;
      for (const cat of data.categories ?? []) {
        const check = validateCategoryInput(cat);
        if (!check.valid) continue;
        if (!existingCategories.some((c) => c.name.toLowerCase() === check.sanitized.name.toLowerCase())) {
          const id = generateStableId('cat');
          const ref = doc(db, 'users', this.ownerId, 'categories', id);
          ops.push((b) =>
            b.set(ref, {
              id,
              ownerId: this.ownerId,
              ...check.sanitized,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            })
          );
          existingCategories.push({
            id,
            ownerId: this.ownerId,
            ...check.sanitized,
            createdAt: Date.now(),
            updatedAt: Date.now(),
          });
          createdCategories += 1;
        }
      }

      let createdTags = 0;
      for (const tag of data.tags ?? []) {
        const check = validateTagInput(tag);
        if (!check.valid) continue;
        if (!existingTags.some((t) => t.name.toLowerCase() === check.sanitized.name.toLowerCase())) {
          const id = generateStableId('tag');
          const ref = doc(db, 'users', this.ownerId, 'tags', id);
          ops.push((b) =>
            b.set(ref, {
              id,
              ownerId: this.ownerId,
              ...check.sanitized,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            })
          );
          existingTags.push({
            id,
            ownerId: this.ownerId,
            ...check.sanitized,
            createdAt: Date.now(),
            updatedAt: Date.now(),
          });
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
        const id = generateStableId('bm');
        const ref = doc(db, 'users', this.ownerId, 'bookmarks', id);
        ops.push((b) =>
          b.set(ref, {
            id,
            ownerId: this.ownerId,
            ...check.sanitized,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
        existingNormalized.add(check.sanitized.normalizedUrl);
        addedBookmarks += 1;
      }

      await commitInChunks(ops);
      return { addedBookmarks, skippedDuplicates, createdCategories, createdTags };
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path, auth);
    }
  }

  async replaceAllData(data: {
    bookmarks: Bookmark[];
    categories: Category[];
    tags: Tag[];
  }): Promise<void> {
    const path = `users/${this.ownerId}`;
    try {
      const [oldBookmarks, oldCategories, oldTags] = await Promise.all([
        this.getAllBookmarks(),
        this.getAllCategories(),
        this.getAllTags(),
      ]);

      const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

      for (const b of oldBookmarks) {
        ops.push((batch) => batch.delete(doc(db, 'users', this.ownerId, 'bookmarks', b.id)));
      }
      for (const c of oldCategories) {
        ops.push((batch) => batch.delete(doc(db, 'users', this.ownerId, 'categories', c.id)));
      }
      for (const t of oldTags) {
        ops.push((batch) => batch.delete(doc(db, 'users', this.ownerId, 'tags', t.id)));
      }

      const catIdMap = new Map<string, string>();
      for (const cat of data.categories) {
        const check = validateCategoryInput(cat);
        if (!check.valid) continue;
        const safeId =
          cat.id && FIELD_LIMITS.ID_PATTERN.test(cat.id) ? cat.id : generateStableId('cat');
        catIdMap.set(cat.id, safeId);
        ops.push((batch) =>
          batch.set(doc(db, 'users', this.ownerId, 'categories', safeId), {
            id: safeId,
            ownerId: this.ownerId,
            ...check.sanitized,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
      }

      const tagIdMap = new Map<string, string>();
      for (const tag of data.tags) {
        const check = validateTagInput(tag);
        if (!check.valid) continue;
        const safeId =
          tag.id && FIELD_LIMITS.ID_PATTERN.test(tag.id) ? tag.id : generateStableId('tag');
        tagIdMap.set(tag.id, safeId);
        ops.push((batch) =>
          batch.set(doc(db, 'users', this.ownerId, 'tags', safeId), {
            id: safeId,
            ownerId: this.ownerId,
            ...check.sanitized,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
      }

      for (const bm of data.bookmarks) {
        const mappedCat = bm.categoryId ? catIdMap.get(bm.categoryId) ?? '' : '';
        const mappedTags = (bm.tagIds || [])
          .map((id) => tagIdMap.get(id))
          .filter((id): id is string => Boolean(id));
        const check = validateBookmarkInput({
          ...bm,
          categoryId: mappedCat,
          tagIds: mappedTags,
        });
        if (!check.valid) continue;
        const safeId =
          bm.id && FIELD_LIMITS.ID_PATTERN.test(bm.id) ? bm.id : generateStableId('bm');
        ops.push((batch) =>
          batch.set(doc(db, 'users', this.ownerId, 'bookmarks', safeId), {
            id: safeId,
            ownerId: this.ownerId,
            ...check.sanitized,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
      }

      await commitInChunks(ops);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path, auth);
    }
  }
}
