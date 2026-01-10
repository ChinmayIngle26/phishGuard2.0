// blocked.js — simple interstitial UI to allow user actions when a site is blocked

function getQuery() {
  const s = location.search.substring(1);
  return Object.fromEntries(new URLSearchParams(s));
}

async function load() {
  const q = getQuery();
  const url = q.url;
  const tabId = parseInt(q.tabId, 10);
  const elUrl = document.getElementById('url');
  const reasonEl = document.getElementById('reason');
  elUrl.textContent = url;

  // Read lastScan from storage
  const items = await chrome.storage.local.get(['lastScan']);
  const last = items.lastScan || {};

  if (last && last.data && last.data.reasons) {
    reasonEl.innerHTML = '<strong>Reasons:</strong><ul>' + last.data.reasons.map(r => `<li>${r}</li>`).join('') + '</ul>';
  } else {
    reasonEl.textContent = 'This site was flagged as phishing by PhishGuard.';
  }

  document.getElementById('goBack').addEventListener('click', async () => {
    try {
      // Try to navigate back; if not possible, close tab
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      const current = tabs[0];
      if (current && current.id === tabId) {
        try {
          await chrome.tabs.goBack(tabId);
        } catch (e) {
          // If goBack fails, just close the tab
          chrome.tabs.remove(tabId);
        }
      } else {
        window.close();
      }
    } catch (e) {
      window.close();
    }
  });

  document.getElementById('proceed').addEventListener('click', async () => {
    // allow this tab temporarily and navigate back to the original url
    await chrome.runtime.sendMessage({ type: 'allow-tab', tabId });
    await chrome.tabs.update(tabId, { url });
    window.close();
  });

  document.getElementById('alwaysAllow').addEventListener('click', async () => {
    try {
      const hostname = new URL(url).hostname.toLowerCase();
      await chrome.runtime.sendMessage({ type: 'allow-domain', hostname, persist: true });
      await chrome.runtime.sendMessage({ type: 'allow-tab', tabId });
      await chrome.tabs.update(tabId, { url });
      window.close();
    } catch (err) {
      console.error(err);
      window.close();
    }
  });
}

load();
