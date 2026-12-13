export const APP_NAME = 'BOOKMARKS';
export const APP_TAGLINE = 'SAVE. ORGANIZE. FIND.';
export const SCHEMA_VERSION = 1;

export const GUEST_OWNER_ID = 'guest-local';

export const DRIVE_ROOT_FOLDER_NAME = 'BOOKMARKS';
export const DRIVE_BACKUP_SUBFOLDER_NAME = 'backups';
export const DRIVE_MAIN_BACKUP_FILENAME = 'bookmarks-backup.json';

export const GOOGLE_DRIVE_FILE_SCOPE = 'https://www.googleapis.com/auth/drive.file';

export const ALLOWED_URL_PROTOCOLS = ['http:', 'https:'] as const;

export const FIELD_LIMITS = {
  ID_MAX: 128,
  ID_PATTERN: /^[a-zA-Z0-9_\-]+$/,
  TITLE_MIN: 1,
  TITLE_MAX: 300,
  URL_MIN: 1,
  URL_MAX: 2048,
  DESCRIPTION_MAX: 1000,
  NOTES_MAX: 5000,
  FAVICON_MAX: 2048,
  MAX_TAGS_PER_BOOKMARK: 20,
  CATEGORY_NAME_MIN: 1,
  CATEGORY_NAME_MAX: 60,
  TAG_NAME_MIN: 1,
  TAG_NAME_MAX: 40,
  COLOR_MAX: 32,
  ICON_MAX: 40,
  DISPLAY_NAME_MAX: 120,
  EMAIL_MAX: 320,
  BACKUP_FILENAME_MAX: 180,
  BACKUP_ERROR_MAX: 500,
  QUERY_LIMIT_BOOKMARKS: 1000,
  QUERY_LIMIT_TAXONOMY: 250,
  QUERY_LIMIT_BACKUP_HISTORY: 50,
} as const;

export const CATEGORY_PALETTE = [
  '#2563EB', // Cobalt Blue
  '#0D9488', // Deep Teal
  '#D97706', // Amber
  '#DC2626', // Crimson
  '#4F46E5', // Indigo
  '#059669', // Emerald
  '#7C3AED', // Violet
  '#475569', // Slate
] as const;

export const CATEGORY_ICON_OPTIONS = [
  'folder',
  'code',
  'book-open',
  'briefcase',
  'compass',
  'cpu',
  'film',
  'globe',
  'layers',
  'lightbulb',
  'newspaper',
  'palette',
  'shield',
  'wrench',
] as const;

export const DEFAULT_USER_SETTINGS = {
  theme: 'system' as const,
  defaultView: 'grid' as const,
  autoBackupEnabled: false,
  autoBackupIntervalHours: 24,
  lastBackupAt: '',
};
