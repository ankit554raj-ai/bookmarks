import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  mapBackupHistoryDoc,
  mapBookmarkDoc,
  mapCategoryDoc,
  mapTagDoc,
  timestampToMillis,
} from '@bookmarks/bookmarks';
import { OperationType, auth, db, handleFirestoreError } from '@bookmarks/firebase';
import {
  BackupHistoryEntry,
  Bookmark,
  Category,
  DEFAULT_USER_SETTINGS,
  FIELD_LIMITS,
  GuestMergeSummary,
  Tag,
  UserSettings,
  generateStableId,
} from '@bookmarks/shared';
import { validateBookmarkInput, validateCategoryInput, validateTagInput } from '@bookmarks/validation';

export interface CloudSyncCallbacks {
  onBookmarks: (bookmarks: Bookmark[], fromCache: boolean) => void;
  onCategories: (categories: Category[]) => void;
  onTags: (tags: Tag[]) => void;
  onSettings: (settings: UserSettings) => void;
  onBackupHistory: (entries: BackupHistoryEntry[]) => void;
  onError?: (error: Error) => void;
}

export function subscribeToCloudLibrary(
  userId: string,
  callbacks: CloudSyncCallbacks
): () => void {
  const unsubscribers: Array<() => void> = [];

  const bmPath = `users/${userId}/bookmarks`;
  const bmQuery = query(
    collection(db, 'users', userId, 'bookmarks'),
    where('ownerId', '==', userId),
    limit(FIELD_LIMITS.QUERY_LIMIT_BOOKMARKS)
  );
  unsubscribers.push(
    onSnapshot(
      bmQuery,
      { includeMetadataChanges: true },
      (snap) => {
        const list = snap.docs
          .map((d) => mapBookmarkDoc(d.data(), d.id, userId))
          .sort((a, b) => b.createdAt - a.createdAt);
        callbacks.onBookmarks(list, snap.metadata.fromCache);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, bmPath, auth);
        } catch (wrapped) {
          callbacks.onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    )
  );

  const catPath = `users/${userId}/categories`;
  const catQuery = query(
    collection(db, 'users', userId, 'categories'),
    where('ownerId', '==', userId),
    limit(FIELD_LIMITS.QUERY_LIMIT_TAXONOMY)
  );
  unsubscribers.push(
    onSnapshot(
      catQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => mapCategoryDoc(d.data(), d.id, userId))
          .sort((a, b) => a.name.localeCompare(b.name));
        callbacks.onCategories(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, catPath, auth);
        } catch (wrapped) {
          callbacks.onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    )
  );

  const tagPath = `users/${userId}/tags`;
  const tagQuery = query(
    collection(db, 'users', userId, 'tags'),
    where('ownerId', '==', userId),
    limit(FIELD_LIMITS.QUERY_LIMIT_TAXONOMY)
  );
  unsubscribers.push(
    onSnapshot(
      tagQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => mapTagDoc(d.data(), d.id, userId))
          .sort((a, b) => a.name.localeCompare(b.name));
        callbacks.onTags(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, tagPath, auth);
        } catch (wrapped) {
          callbacks.onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    )
  );

  const settingsPath = `users/${userId}/settings/preferences`;
  unsubscribers.push(
    onSnapshot(
      doc(db, 'users', userId, 'settings', 'preferences'),
      (snap) => {
        if (!snap.exists()) {
          callbacks.onSettings({
            ownerId: userId,
            ...DEFAULT_USER_SETTINGS,
            updatedAt: Date.now(),
          });
          return;
        }
        const data = snap.data();
        callbacks.onSettings({
          ownerId: userId,
          theme: (data.theme as UserSettings['theme']) || 'system',
          defaultView: (data.defaultView as UserSettings['defaultView']) || 'grid',
          autoBackupEnabled: Boolean(data.autoBackupEnabled),
          autoBackupIntervalHours: Number(data.autoBackupIntervalHours ?? 24),
          lastBackupAt: String(data.lastBackupAt ?? ''),
          updatedAt: timestampToMillis(data.updatedAt),
        });
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.GET, settingsPath, auth);
        } catch (wrapped) {
          callbacks.onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    )
  );

  const histPath = `users/${userId}/backupHistory`;
  const histQuery = query(
    collection(db, 'users', userId, 'backupHistory'),
    where('ownerId', '==', userId),
    limit(FIELD_LIMITS.QUERY_LIMIT_BACKUP_HISTORY)
  );
  unsubscribers.push(
    onSnapshot(
      histQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => mapBackupHistoryDoc(d.data(), d.id, userId))
          .sort((a, b) => b.createdAt - a.createdAt);
        callbacks.onBackupHistory(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, histPath, auth);
        } catch (wrapped) {
          callbacks.onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    )
  );

  return () => {
    for (const unsub of unsubscribers) {
      unsub();
    }
  };
}

export function buildGuestMergeSummary(
  guestBookmarks: Bookmark[],
  guestCategories: Category[],
  guestTags: Tag[],
  cloudBookmarks: Bookmark[],
  cloudCategories: Category[],
  cloudTags: Tag[]
): GuestMergeSummary {
  const cloudUrlSet = new Set(cloudBookmarks.map((b) => b.normalizedUrl));
  const cloudCatNames = new Set(cloudCategories.map((c) => c.name.trim().toLowerCase()));
  const cloudTagNames = new Set(cloudTags.map((t) => t.name.trim().toLowerCase()));

  let newBookmarksCount = 0;
  let duplicateBookmarksCount = 0;
  for (const bm of guestBookmarks) {
    if (cloudUrlSet.has(bm.normalizedUrl)) {
      duplicateBookmarksCount += 1;
    } else {
      newBookmarksCount += 1;
    }
  }

  const newCategoriesCount = guestCategories.filter(
    (c) => !cloudCatNames.has(c.name.trim().toLowerCase())
  ).length;
  const newTagsCount = guestTags.filter(
    (t) => !cloudTagNames.has(t.name.trim().toLowerCase())
  ).length;

  return {
    guestBookmarks,
    guestCategories,
    guestTags,
    newBookmarksCount,
    duplicateBookmarksCount,
    newCategoriesCount,
    newTagsCount,
  };
}

export async function mergeGuestIntoCloud(
  userId: string,
  summary: GuestMergeSummary,
  existingCloudBookmarks: Bookmark[],
  existingCloudCategories: Category[],
  existingCloudTags: Tag[],
  options: { skipDuplicates: boolean }
): Promise<{ importedBookmarks: number; skippedDuplicates: number }> {
  const path = `users/${userId}/bookmarks`;
  try {
    const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

    const catByLowerName = new Map(
      existingCloudCategories.map((c) => [c.name.trim().toLowerCase(), c.id])
    );
    const guestCatIdToCloudId = new Map<string, string>();

    for (const gCat of summary.guestCategories) {
      const key = gCat.name.trim().toLowerCase();
      const existingId = catByLowerName.get(key);
      if (existingId) {
        guestCatIdToCloudId.set(gCat.id, existingId);
      } else {
        const check = validateCategoryInput(gCat);
        if (!check.valid) continue;
        const newId = generateStableId('cat');
        guestCatIdToCloudId.set(gCat.id, newId);
        catByLowerName.set(key, newId);
        const ref = doc(db, 'users', userId, 'categories', newId);
        ops.push((b) =>
          b.set(ref, {
            id: newId,
            ownerId: userId,
            ...check.sanitized,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
      }
    }

    const tagByLowerName = new Map(
      existingCloudTags.map((t) => [t.name.trim().toLowerCase(), t.id])
    );
    const guestTagIdToCloudId = new Map<string, string>();

    for (const gTag of summary.guestTags) {
      const key = gTag.name.trim().toLowerCase();
      const existingId = tagByLowerName.get(key);
      if (existingId) {
        guestTagIdToCloudId.set(gTag.id, existingId);
      } else {
        const check = validateTagInput(gTag);
        if (!check.valid) continue;
        const newId = generateStableId('tag');
        guestTagIdToCloudId.set(gTag.id, newId);
        tagByLowerName.set(key, newId);
        const ref = doc(db, 'users', userId, 'tags', newId);
        ops.push((b) =>
          b.set(ref, {
            id: newId,
            ownerId: userId,
            ...check.sanitized,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
      }
    }

    const cloudUrls = new Set(existingCloudBookmarks.map((b) => b.normalizedUrl));
    let importedBookmarks = 0;
    let skippedDuplicates = 0;

    for (const gBm of summary.guestBookmarks) {
      if (options.skipDuplicates && cloudUrls.has(gBm.normalizedUrl)) {
        skippedDuplicates += 1;
        continue;
      }
      const mappedCatId = gBm.categoryId ? guestCatIdToCloudId.get(gBm.categoryId) ?? '' : '';
      const mappedTagIds = (gBm.tagIds || [])
        .map((id) => guestTagIdToCloudId.get(id))
        .filter((id): id is string => Boolean(id));

      const check = validateBookmarkInput({
        title: gBm.title,
        url: gBm.url,
        description: gBm.description,
        categoryId: mappedCatId,
        tagIds: mappedTagIds,
        notes: gBm.notes,
        favicon: gBm.favicon,
        isFavorite: gBm.isFavorite,
        isPinned: gBm.isPinned,
      });
      if (!check.valid) continue;

      const newId = generateStableId('bm');
      const ref = doc(db, 'users', userId, 'bookmarks', newId);
      ops.push((b) =>
        b.set(ref, {
          id: newId,
          ownerId: userId,
          ...check.sanitized,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      cloudUrls.add(check.sanitized.normalizedUrl);
      importedBookmarks += 1;
    }

    const CHUNK = 400;
    for (let i = 0; i < ops.length; i += CHUNK) {
      const batch = writeBatch(db);
      for (const op of ops.slice(i, i + CHUNK)) {
        op(batch);
      }
      await batch.commit();
    }

    return { importedBookmarks, skippedDuplicates };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path, auth);
  }
}
