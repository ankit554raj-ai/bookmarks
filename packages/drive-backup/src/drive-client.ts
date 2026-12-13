import {
  BackupPayload,
  DRIVE_BACKUP_SUBFOLDER_NAME,
  DRIVE_MAIN_BACKUP_FILENAME,
  DRIVE_ROOT_FOLDER_NAME,
} from '@bookmarks/shared';

const DRIVE_FILES_API = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3/files';

export interface DriveBackupFileInfo {
  id: string;
  name: string;
  modifiedTime: string;
  size: string;
}

export class DriveAuthExpiredError extends Error {
  constructor(message = 'Google Drive authorization expired. Please reauthorize Drive backup.') {
    super(message);
    this.name = 'DriveAuthExpiredError';
  }
}

async function driveFetch(url: string, accessToken: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init?.headers || {}),
    },
  });
  if (res.status === 401 || res.status === 403) {
    throw new DriveAuthExpiredError();
  }
  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    throw new Error(`Google Drive API error (${res.status}): ${errText}`);
  }
  return res;
}

async function findFolderByName(
  accessToken: string,
  folderName: string,
  parentId?: string
): Promise<string | null> {
  const escapedName = folderName.replace(/'/g, "\\'");
  const parentClause = parentId ? ` and '${parentId}' in parents` : ` and 'root' in parents`;
  const q = `name = '${escapedName}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false${parentClause}`;
  const url = `${DRIVE_FILES_API}?q=${encodeURIComponent(q)}&fields=files(id,name)&spaces=drive`;
  const res = await driveFetch(url, accessToken);
  const data = (await res.json()) as { files?: Array<{ id: string; name: string }> };
  return data.files?.[0]?.id ?? null;
}

async function createFolder(
  accessToken: string,
  folderName: string,
  parentId?: string
): Promise<string> {
  const metadata: Record<string, unknown> = {
    name: folderName,
    mimeType: 'application/vnd.google-apps.folder',
    ...(parentId ? { parents: [parentId] } : {}),
  };
  const res = await driveFetch(DRIVE_FILES_API, accessToken, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(metadata),
  });
  const data = (await res.json()) as { id: string };
  return data.id;
}

export async function ensureBackupFolderPath(accessToken: string): Promise<string> {
  let rootId = await findFolderByName(accessToken, DRIVE_ROOT_FOLDER_NAME);
  if (!rootId) {
    rootId = await createFolder(accessToken, DRIVE_ROOT_FOLDER_NAME);
  }
  let backupsId = await findFolderByName(accessToken, DRIVE_BACKUP_SUBFOLDER_NAME, rootId);
  if (!backupsId) {
    backupsId = await createFolder(accessToken, DRIVE_BACKUP_SUBFOLDER_NAME, rootId);
  }
  return backupsId;
}

async function findFileInFolder(
  accessToken: string,
  fileName: string,
  folderId: string
): Promise<string | null> {
  const escaped = fileName.replace(/'/g, "\\'");
  const q = `name = '${escaped}' and '${folderId}' in parents and trashed = false`;
  const url = `${DRIVE_FILES_API}?q=${encodeURIComponent(q)}&fields=files(id,name)&spaces=drive`;
  const res = await driveFetch(url, accessToken);
  const data = (await res.json()) as { files?: Array<{ id: string }> };
  return data.files?.[0]?.id ?? null;
}

async function createJsonFileInFolder(
  accessToken: string,
  fileName: string,
  folderId: string,
  jsonContent: string
): Promise<string> {
  const boundary = `bookmarks_boundary_${Date.now()}`;
  const metadata = JSON.stringify({
    name: fileName,
    mimeType: 'application/json',
    parents: [folderId],
  });
  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${metadata}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json\r\n\r\n` +
    `${jsonContent}\r\n` +
    `--${boundary}--`;

  const res = await driveFetch(`${DRIVE_UPLOAD_API}?uploadType=multipart&fields=id`, accessToken, {
    method: 'POST',
    headers: {
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body,
  });
  const data = (await res.json()) as { id: string };
  return data.id;
}

async function updateJsonFileContent(
  accessToken: string,
  fileId: string,
  jsonContent: string
): Promise<string> {
  const res = await driveFetch(
    `${DRIVE_UPLOAD_API}/${encodeURIComponent(fileId)}?uploadType=media&fields=id`,
    accessToken,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: jsonContent,
    }
  );
  const data = (await res.json()) as { id: string };
  return data.id;
}

export async function uploadBackupToDrive(
  accessToken: string,
  payload: BackupPayload,
  createTimestampedSnapshot = true
): Promise<{ mainFileId: string; snapshotFileName?: string }> {
  const folderId = await ensureBackupFolderPath(accessToken);
  const jsonContent = JSON.stringify(payload, null, 2);

  const existingMainId = await findFileInFolder(
    accessToken,
    DRIVE_MAIN_BACKUP_FILENAME,
    folderId
  );

  const mainFileId = existingMainId
    ? await updateJsonFileContent(accessToken, existingMainId, jsonContent)
    : await createJsonFileInFolder(
        accessToken,
        DRIVE_MAIN_BACKUP_FILENAME,
        folderId,
        jsonContent
      );

  let snapshotFileName: string | undefined;
  if (createTimestampedSnapshot) {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    snapshotFileName = `bookmarks-backup-${stamp}.json`;
    await createJsonFileInFolder(accessToken, snapshotFileName, folderId, jsonContent);
  }

  return { mainFileId, snapshotFileName };
}

export async function listDriveBackups(accessToken: string): Promise<DriveBackupFileInfo[]> {
  const folderId = await ensureBackupFolderPath(accessToken);
  const q = `'${folderId}' in parents and mimeType = 'application/json' and trashed = false`;
  const url = `${DRIVE_FILES_API}?q=${encodeURIComponent(q)}&orderBy=modifiedTime desc&fields=files(id,name,modifiedTime,size)&pageSize=25`;
  const res = await driveFetch(url, accessToken);
  const data = (await res.json()) as { files?: DriveBackupFileInfo[] };
  return data.files || [];
}

export async function downloadDriveBackup(
  accessToken: string,
  fileId: string
): Promise<string> {
  const res = await driveFetch(
    `${DRIVE_FILES_API}/${encodeURIComponent(fileId)}?alt=media`,
    accessToken
  );
  return res.text();
}

export async function deleteDriveBackup(
  accessToken: string,
  fileId: string
): Promise<void> {
  await driveFetch(`${DRIVE_FILES_API}/${encodeURIComponent(fileId)}`, accessToken, {
    method: 'DELETE',
  });
}
