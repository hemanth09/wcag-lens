import { protectStorage } from '@/platform/storage';

// Keep the API key out of reach of scripts run inside web pages. Called every
// time the service worker starts, before anything else can read storage.
protectStorage().catch(console.error);

// Open the side panel when the toolbar icon is clicked.
// Clicking the action also grants `activeTab` for the current tab,
// which is what lets us scan without asking for access to every site.
chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(console.error);
});
