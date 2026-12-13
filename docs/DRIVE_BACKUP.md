# Google Drive Backup & Restore

Google Drive is used strictly as a backup/restore target; Cloud Firestore remains the primary database.

## Folder & File Layout
- Folder path: `My Drive/BOOKMARKS/backups/`
- Main backup file: `bookmarks-backup.json`
- Timestamped snapshots: `bookmarks-backup-YYYY-MM-DDTHH-mm-ss.json`

## Backup Schema (`schemaVersion: 1`)
```json
{
  "app": "BOOKMARKS",
  "schemaVersion": 1,
  "createdAt": "2026-12-13T18:00:00.000Z",
  "bookmarks": [],
  "categories": [],
  "tags": [],
  "settings": {}
}
```

## Restore Safeguards
- Every Drive or local JSON file is validated against `validateBackupPayload()` before applying changes.
- A preview modal displays bookmark count, category/tag counts, and detected duplicates.
- Users must choose **Merge** (skips duplicates) or **Replace Entire Library** (requires secondary confirmation).
