import { ChromeStorageRepository, FirestoreRepository } from '@bookmarks/bookmarks';
import { auth } from '@bookmarks/firebase';
import { findDuplicateBookmarks, validateAndNormalizeUrl } from '@bookmarks/validation';

const CONTEXT_MENU_ID = 'save-to-bookmarks';
const guestRepo = new ChromeStorageRepository();

function flashBadge(text: string, color: string) {
  chrome.action.setBadgeText({ text });
  chrome.action.setBadgeBackgroundColor({ color });
  setTimeout(() => {
    chrome.action.setBadgeText({ text: '' });
  }, 2500);
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: CONTEXT_MENU_ID,
      title: 'Save to BOOKMARKS',
      contexts: ['page', 'link'],
    });
  });

  if (chrome.sidePanel?.setPanelBehavior) {
    chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: false }).catch(() => {
      // ignore if unsupported
    });
  }
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== CONTEXT_MENU_ID) return;

  const rawUrl = info.linkUrl || info.pageUrl || tab?.url || '';
  const urlCheck = validateAndNormalizeUrl(rawUrl);
  if (!urlCheck.valid) {
    flashBadge('ERR', '#DC2626');
    return;
  }

  const title =
    (info.linkUrl ? info.selectionText : tab?.title) ||
    tab?.title ||
    new URL(urlCheck.url).hostname.replace(/^www\./, '');

  await auth.authStateReady();
  const currentUser = auth.currentUser;
  const repo = currentUser ? new FirestoreRepository(currentUser.uid) : guestRepo;

  try {
    if (currentUser) {
      await (repo as FirestoreRepository).ensureUserProfile(currentUser);
    }
    const existing = await repo.getAllBookmarks();
    const dupes = findDuplicateBookmarks(urlCheck.url, existing);
    if (dupes.length > 0) {
      flashBadge('DUP', '#D97706');
      return;
    }

    await repo.createBookmark({
      title,
      url: urlCheck.url,
      favicon: tab?.favIconUrl || '',
      description: '',
      notes: '',
      categoryId: '',
      tagIds: [],
      isFavorite: false,
      isPinned: false,
    });
    flashBadge('OK', '#16A34A');
  } catch (err) {
    console.error('Context menu save failed:', err);
    flashBadge('ERR', '#DC2626');
  }
});
