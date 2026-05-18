// background.js — HlBookmark service worker

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'GET_SCROLL') {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (!tabs[0]) return;
      chrome.scripting.executeScript({
        target: { tabId: tabs[0].id },
        func: () => ({
          scrollY: window.scrollY,
          scrollX: window.scrollX,
          pageHeight: document.body.scrollHeight,
          title: document.title,
          url: location.href
        })
      }, (results) => {
        if (results && results[0]) {
          sendResponse({ data: results[0].result });
        }
      });
    });
    return true;
  }
});
