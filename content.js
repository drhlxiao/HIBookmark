// content.js — injected into every page

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'RESTORE_SCROLL') {
    const { scrollY, scrollX } = message;
    // Wait for page to fully load before scrolling
    const restore = () => window.scrollTo(scrollX || 0, scrollY || 0);
    if (document.readyState === 'complete') {
      restore();
    } else {
      window.addEventListener('load', restore, { once: true });
    }
    sendResponse({ ok: true });
  }
  return true;
});
