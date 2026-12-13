import {
  ALLOWED_URL_PROTOCOLS,
  Bookmark,
  BookmarkInput,
  BackupPayload,
  Category,
  CategoryInput,
  FIELD_LIMITS,
  ImportCandidate,
  ImportPreview,
  SCHEMA_VERSION,
  Tag,
  TagInput,
  UserSettings,
  buildFaviconUrl,
  csvEscape,
  normalizeUrl,
} from '@bookmarks/shared';

export interface ValidationResult<T> {
  valid: boolean;
  errors: string[];
  sanitized: T;
}

export function sanitizeText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  // Strip ASCII control chars except newline/tab where appropriate
  const cleaned = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
  return cleaned.slice(0, maxLength);
}

export function validateAndNormalizeUrl(rawUrl: string): {
  valid: boolean;
  url: string;
  normalizedUrl: string;
  error?: string;
} {
  const trimmed = sanitizeText(rawUrl, FIELD_LIMITS.URL_MAX);
  if (!trimmed) {
    return { valid: false, url: '', normalizedUrl: '', error: 'URL is required.' };
  }

  // Block dangerous schemes before auto-prefixing
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('file:')
  ) {
    return {
      valid: false,
      url: '',
      normalizedUrl: '',
      error: 'Only http:// and https:// URLs are allowed.',
    };
  }

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  if (candidate.length > FIELD_LIMITS.URL_MAX) {
    return {
      valid: false,
      url: '',
      normalizedUrl: '',
      error: `URL must be ${FIELD_LIMITS.URL_MAX} characters or fewer.`,
    };
  }

  try {
    const parsed = new URL(candidate);
    if (!ALLOWED_URL_PROTOCOLS.includes(parsed.protocol as 'http:' | 'https:')) {
      return {
        valid: false,
        url: '',
        normalizedUrl: '',
        error: 'Only http:// and https:// URLs are allowed.',
      };
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      // Allow localhost for developers
      if (parsed.hostname !== 'localhost') {
        return {
          valid: false,
          url: '',
          normalizedUrl: '',
          error: 'Please enter a valid web address with a domain.',
        };
      }
    }
    const finalUrl = parsed.toString();
    return {
      valid: true,
      url: finalUrl,
      normalizedUrl: normalizeUrl(finalUrl),
    };
  } catch {
    return { valid: false, url: '', normalizedUrl: '', error: 'Please enter a valid URL.' };
  }
}

export function sanitizeFaviconUrl(rawFavicon: unknown, fallbackPageUrl: string): string {
  if (typeof rawFavicon === 'string' && rawFavicon.trim().length > 0) {
    const trimmed = rawFavicon.trim();
    if (/^https?:\/\//i.test(trimmed) && trimmed.length <= FIELD_LIMITS.FAVICON_MAX) {
      return trimmed;
    }
  }
  return buildFaviconUrl(fallbackPageUrl);
}

export function validateBookmarkInput(input: BookmarkInput): ValidationResult<{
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
}> {
  const errors: string[] = [];
  const urlCheck = validateAndNormalizeUrl(input.url);
  if (!urlCheck.valid && urlCheck.error) {
    errors.push(urlCheck.error);
  }

  let title = sanitizeText(input.title, FIELD_LIMITS.TITLE_MAX);
  if (!title && urlCheck.valid) {
    try {
      title = new URL(urlCheck.url).hostname.replace(/^www\./, '');
    } catch {
      title = 'Untitled Bookmark';
    }
  }
  if (!title) {
    errors.push('Title is required.');
  }

  const description = sanitizeText(input.description ?? '', FIELD_LIMITS.DESCRIPTION_MAX);
  const notes = sanitizeText(input.notes ?? '', FIELD_LIMITS.NOTES_MAX);
  const categoryId = sanitizeText(input.categoryId ?? '', FIELD_LIMITS.ID_MAX);
  if (categoryId && !FIELD_LIMITS.ID_PATTERN.test(categoryId)) {
    errors.push('Invalid category identifier.');
  }

  const rawTags = Array.isArray(input.tagIds) ? input.tagIds : [];
  const dedupedTags = Array.from(
    new Set(
      rawTags
        .map((id) => sanitizeText(id, FIELD_LIMITS.ID_MAX))
        .filter((id) => id.length > 0 && FIELD_LIMITS.ID_PATTERN.test(id))
    )
  ).slice(0, FIELD_LIMITS.MAX_TAGS_PER_BOOKMARK);

  const favicon = urlCheck.valid ? sanitizeFaviconUrl(input.favicon, urlCheck.url) : '';

  return {
    valid: errors.length === 0,
    errors,
    sanitized: {
      title,
      url: urlCheck.url,
      normalizedUrl: urlCheck.normalizedUrl,
      description,
      categoryId,
      tagIds: dedupedTags,
      notes,
      favicon,
      isFavorite: Boolean(input.isFavorite),
      isPinned: Boolean(input.isPinned),
    },
  };
}

export function validateCategoryInput(input: CategoryInput): ValidationResult<CategoryInput> {
  const errors: string[] = [];
  const name = sanitizeText(input.name, FIELD_LIMITS.CATEGORY_NAME_MAX);
  const color = sanitizeText(input.color || '#2563EB', FIELD_LIMITS.COLOR_MAX) || '#2563EB';
  const icon = sanitizeText(input.icon || 'folder', FIELD_LIMITS.ICON_MAX) || 'folder';

  if (!name) {
    errors.push('Category name is required.');
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: { name, color, icon },
  };
}

export function validateTagInput(input: TagInput): ValidationResult<TagInput> {
  const errors: string[] = [];
  const name = sanitizeText(input.name, FIELD_LIMITS.TAG_NAME_MAX);
  const color = sanitizeText(input.color || '#475569', FIELD_LIMITS.COLOR_MAX) || '#475569';

  if (!name) {
    errors.push('Tag name is required.');
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: { name, color },
  };
}

export function findDuplicateBookmarks(
  rawUrl: string,
  existingBookmarks: Bookmark[],
  excludeBookmarkId?: string
): Bookmark[] {
  const normalized = normalizeUrl(rawUrl);
  if (!normalized) return [];
  return existingBookmarks.filter(
    (b) => b.id !== excludeBookmarkId && (b.normalizedUrl === normalized || normalizeUrl(b.url) === normalized)
  );
}

export function validateBackupPayload(
  rawText: string,
  existingBookmarks: Bookmark[] = []
): {
  valid: boolean;
  payload: BackupPayload | null;
  preview: ImportPreview | null;
  errors: string[];
} {
  const errors: string[] = [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      valid: false,
      payload: null,
      preview: null,
      errors: ['File is not valid JSON.'],
    };
  }

  if (!parsed || typeof parsed !== 'object') {
    return {
      valid: false,
      payload: null,
      preview: null,
      errors: ['Backup JSON must be an object.'],
    };
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.app !== 'BOOKMARKS') {
    errors.push('Invalid backup signature: expected app "BOOKMARKS".');
  }
  if (typeof obj.schemaVersion !== 'number' || obj.schemaVersion < 1) {
    errors.push('Missing or unsupported backup schemaVersion.');
  }
  if (!Array.isArray(obj.bookmarks)) {
    errors.push('Backup JSON is missing a bookmarks array.');
  }
  if (errors.length > 0) {
    return { valid: false, payload: null, preview: null, errors };
  }

  const existingNormalizedSet = new Set(existingBookmarks.map((b) => b.normalizedUrl));

  const rawCategories = Array.isArray(obj.categories) ? obj.categories : [];
  const rawTags = Array.isArray(obj.tags) ? obj.tags : [];

  const categoryNameById = new Map<string, string>();
  const validCategories: Category[] = [];
  for (const item of rawCategories) {
    if (!item || typeof item !== 'object') continue;
    const cat = item as Record<string, unknown>;
    const name = sanitizeText(cat.name, FIELD_LIMITS.CATEGORY_NAME_MAX);
    const id = sanitizeText(cat.id, FIELD_LIMITS.ID_MAX);
    if (!name || !id) continue;
    categoryNameById.set(id, name);
    validCategories.push({
      id,
      ownerId: sanitizeText(cat.ownerId, FIELD_LIMITS.ID_MAX),
      name,
      color: sanitizeText(cat.color || '#2563EB', FIELD_LIMITS.COLOR_MAX) || '#2563EB',
      icon: sanitizeText(cat.icon || 'folder', FIELD_LIMITS.ICON_MAX) || 'folder',
      createdAt: typeof cat.createdAt === 'number' ? cat.createdAt : Date.now(),
      updatedAt: typeof cat.updatedAt === 'number' ? cat.updatedAt : Date.now(),
    });
  }

  const tagNameById = new Map<string, string>();
  const validTags: Tag[] = [];
  for (const item of rawTags) {
    if (!item || typeof item !== 'object') continue;
    const tag = item as Record<string, unknown>;
    const name = sanitizeText(tag.name, FIELD_LIMITS.TAG_NAME_MAX);
    const id = sanitizeText(tag.id, FIELD_LIMITS.ID_MAX);
    if (!name || !id) continue;
    tagNameById.set(id, name);
    validTags.push({
      id,
      ownerId: sanitizeText(tag.ownerId, FIELD_LIMITS.ID_MAX),
      name,
      color: sanitizeText(tag.color || '#475569', FIELD_LIMITS.COLOR_MAX) || '#475569',
      createdAt: typeof tag.createdAt === 'number' ? tag.createdAt : Date.now(),
      updatedAt: typeof tag.updatedAt === 'number' ? tag.updatedAt : Date.now(),
    });
  }

  const candidates: ImportCandidate[] = [];
  const validBookmarks: Bookmark[] = [];
  let invalidCount = 0;
  let duplicateCount = 0;

  for (const item of obj.bookmarks as unknown[]) {
    if (!item || typeof item !== 'object') {
      invalidCount += 1;
      continue;
    }
    const b = item as Record<string, unknown>;
    const urlCheck = validateAndNormalizeUrl(typeof b.url === 'string' ? b.url : '');
    if (!urlCheck.valid) {
      invalidCount += 1;
      continue;
    }
    const title =
      sanitizeText(b.title, FIELD_LIMITS.TITLE_MAX) ||
      new URL(urlCheck.url).hostname.replace(/^www\./, '');
    const description = sanitizeText(b.description, FIELD_LIMITS.DESCRIPTION_MAX);
    const notes = sanitizeText(b.notes, FIELD_LIMITS.NOTES_MAX);
    const categoryId = sanitizeText(b.categoryId, FIELD_LIMITS.ID_MAX);
    const tagIds = Array.isArray(b.tagIds)
      ? b.tagIds
          .map((t) => sanitizeText(t, FIELD_LIMITS.ID_MAX))
          .filter(Boolean)
          .slice(0, FIELD_LIMITS.MAX_TAGS_PER_BOOKMARK)
      : [];
    const favicon = sanitizeFaviconUrl(b.favicon, urlCheck.url);
    const isDuplicate = existingNormalizedSet.has(urlCheck.normalizedUrl);
    if (isDuplicate) duplicateCount += 1;

    const cleanBookmark: Bookmark = {
      id: sanitizeText(b.id, FIELD_LIMITS.ID_MAX),
      ownerId: sanitizeText(b.ownerId, FIELD_LIMITS.ID_MAX),
      title,
      url: urlCheck.url,
      normalizedUrl: urlCheck.normalizedUrl,
      description,
      categoryId,
      tagIds,
      notes,
      favicon,
      isFavorite: Boolean(b.isFavorite),
      isPinned: Boolean(b.isPinned),
      createdAt: typeof b.createdAt === 'number' ? b.createdAt : Date.now(),
      updatedAt: typeof b.updatedAt === 'number' ? b.updatedAt : Date.now(),
    };
    validBookmarks.push(cleanBookmark);

    candidates.push({
      title,
      url: urlCheck.url,
      normalizedUrl: urlCheck.normalizedUrl,
      description,
      categoryName: categoryId ? categoryNameById.get(categoryId) : undefined,
      tagNames: tagIds.map((id) => tagNameById.get(id)).filter((n): n is string => Boolean(n)),
      notes,
      favicon,
      isFavorite: Boolean(b.isFavorite),
      isPinned: Boolean(b.isPinned),
      isDuplicate,
    });
  }

  const payload: BackupPayload = {
    app: 'BOOKMARKS',
    schemaVersion: obj.schemaVersion as number,
    createdAt: typeof obj.createdAt === 'string' ? obj.createdAt : new Date().toISOString(),
    bookmarks: validBookmarks,
    categories: validCategories,
    tags: validTags,
    settings:
      obj.settings && typeof obj.settings === 'object'
        ? (obj.settings as Partial<UserSettings>)
        : undefined,
  };

  const preview: ImportPreview = {
    sourceType: 'bookmarks_json',
    candidates,
    categories: validCategories.map((c) => ({ name: c.name, color: c.color, icon: c.icon })),
    tags: validTags.map((t) => ({ name: t.name, color: t.color })),
    totalCount: candidates.length,
    duplicateCount,
    invalidCount,
    errors: invalidCount > 0 ? [`Skipped ${invalidCount} invalid bookmark record(s).`] : [],
  };

  return { valid: true, payload, preview, errors: [] };
}

export function parseChromeBookmarksHtml(
  htmlContent: string,
  existingBookmarks: Bookmark[] = []
): ImportPreview {
  const existingNormalizedSet = new Set(existingBookmarks.map((b) => b.normalizedUrl));
  const candidates: ImportCandidate[] = [];
  const categoryNamesSet = new Set<string>();
  let invalidCount = 0;
  let duplicateCount = 0;
  const errors: string[] = [];

  if (typeof DOMParser === 'undefined') {
    return {
      sourceType: 'chrome_html',
      candidates: [],
      categories: [],
      tags: [],
      totalCount: 0,
      duplicateCount: 0,
      invalidCount: 0,
      errors: ['HTML parsing requires a browser environment.'],
    };
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(htmlContent, 'text/html');
  const anchors = Array.from(doc.querySelectorAll('a'));

  if (anchors.length === 0) {
    errors.push('No bookmarks found in the selected HTML file.');
  }

  const skipFolderNames = new Set([
    'bookmarks',
    'bookmarks bar',
    'other bookmarks',
    'mobile bookmarks',
  ]);

  for (const anchor of anchors) {
    const href = anchor.getAttribute('href') || '';
    const urlCheck = validateAndNormalizeUrl(href);
    if (!urlCheck.valid) {
      invalidCount += 1;
      continue;
    }

    // Walk up DOM to find nearest enclosing folder <DL> preceded by <H3>
    let categoryName = '';
    let parentEl: Element | null = anchor.parentElement;
    while (parentEl) {
      if (parentEl.tagName === 'DL') {
        const prev = parentEl.previousElementSibling;
        if (prev && prev.tagName === 'H3') {
          const folderTitle = sanitizeText(prev.textContent, FIELD_LIMITS.CATEGORY_NAME_MAX);
          if (folderTitle && !skipFolderNames.has(folderTitle.toLowerCase())) {
            categoryName = folderTitle;
            break;
          }
        }
      }
      parentEl = parentEl.parentElement;
    }

    if (categoryName) {
      categoryNamesSet.add(categoryName);
    }

    const title =
      sanitizeText(anchor.textContent, FIELD_LIMITS.TITLE_MAX) ||
      new URL(urlCheck.url).hostname.replace(/^www\./, '');

    const isDuplicate = existingNormalizedSet.has(urlCheck.normalizedUrl);
    if (isDuplicate) duplicateCount += 1;

    candidates.push({
      title,
      url: urlCheck.url,
      normalizedUrl: urlCheck.normalizedUrl,
      description: '',
      categoryName: categoryName || undefined,
      tagNames: [],
      notes: '',
      favicon: buildFaviconUrl(urlCheck.url),
      isFavorite: false,
      isPinned: false,
      isDuplicate,
    });
  }

  return {
    sourceType: 'chrome_html',
    candidates,
    categories: Array.from(categoryNamesSet).map((name) => ({ name })),
    tags: [],
    totalCount: candidates.length,
    duplicateCount,
    invalidCount,
    errors,
  };
}

export function buildBackupPayload(
  bookmarks: Bookmark[],
  categories: Category[],
  tags: Tag[],
  settings?: Partial<UserSettings>
): BackupPayload {
  return {
    app: 'BOOKMARKS',
    schemaVersion: SCHEMA_VERSION,
    createdAt: new Date().toISOString(),
    bookmarks,
    categories,
    tags,
    settings: settings
      ? {
          theme: settings.theme,
          defaultView: settings.defaultView,
          autoBackupEnabled: settings.autoBackupEnabled,
          autoBackupIntervalHours: settings.autoBackupIntervalHours,
        }
      : undefined,
  };
}

export function exportBookmarksToJson(
  bookmarks: Bookmark[],
  categories: Category[],
  tags: Tag[],
  settings?: Partial<UserSettings>
): string {
  return JSON.stringify(buildBackupPayload(bookmarks, categories, tags, settings), null, 2);
}

function escapeHtmlText(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function exportBookmarksToHtml(bookmarks: Bookmark[], categories: Category[]): string {
  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));
  const grouped = new Map<string, Bookmark[]>();

  for (const b of bookmarks) {
    const folder = (b.categoryId && categoryMap.get(b.categoryId)) || 'Uncategorized';
    const list = grouped.get(folder) || [];
    list.push(b);
    grouped.set(folder, list);
  }

  const lines: string[] = [
    '<!DOCTYPE NETSCAPE-Bookmark-file-1>',
    '<!-- This is an automatically generated file. It will be read and overwritten. DO NOT EDIT! -->',
    '<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">',
    '<TITLE>BOOKMARKS Export</TITLE>',
    '<H1>BOOKMARKS</H1>',
    '<DL><p>',
  ];

  for (const [folderName, items] of grouped.entries()) {
    lines.push(`  <DT><H3>${escapeHtmlText(folderName)}</H3>`);
    lines.push('  <DL><p>');
    for (const item of items) {
      const addDate = Math.floor((item.createdAt || Date.now()) / 1000);
      lines.push(
        `    <DT><A HREF="${escapeHtmlText(item.url)}" ADD_DATE="${addDate}">${escapeHtmlText(item.title)}</A>`
      );
      if (item.description) {
        lines.push(`    <DD>${escapeHtmlText(item.description)}`);
      }
    }
    lines.push('  </DL><p>');
  }

  lines.push('</DL><p>');
  return lines.join('\n');
}

export function exportBookmarksToCsv(
  bookmarks: Bookmark[],
  categories: Category[],
  tags: Tag[]
): string {
  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));
  const tagMap = new Map(tags.map((t) => [t.id, t.name]));

  const headers = [
    'Title',
    'URL',
    'Description',
    'Category',
    'Tags',
    'Notes',
    'Favorite',
    'Pinned',
    'CreatedAt',
    'UpdatedAt',
  ];

  const rows = bookmarks.map((b) => {
    const categoryName = b.categoryId ? categoryMap.get(b.categoryId) || '' : '';
    const tagNames = b.tagIds
      .map((id) => tagMap.get(id))
      .filter(Boolean)
      .join('; ');
    return [
      csvEscape(b.title),
      csvEscape(b.url),
      csvEscape(b.description),
      csvEscape(categoryName),
      csvEscape(tagNames),
      csvEscape(b.notes),
      csvEscape(b.isFavorite ? 'true' : 'false'),
      csvEscape(b.isPinned ? 'true' : 'false'),
      csvEscape(new Date(b.createdAt).toISOString()),
      csvEscape(new Date(b.updatedAt).toISOString()),
    ].join(',');
  });

  return [headers.join(','), ...rows].join('\n');
}
