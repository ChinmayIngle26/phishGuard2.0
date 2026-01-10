/* Background service worker for PhishGuard extension
   - Listens to top-level navigations
   - Calls remote scan API
   - Redirects to blocked.html when verdict === 'phishing'
   - Uses chrome.storage.local for per-tab temporary allowlist and domain allowlist
*/

const API_ENDPOINT = "https://your-app-domain.com/api/public/scan/url"; // replace with your deployed URL
const SCAN_TIMEOUT_MS = 7000; // 7s timeout

async function fetchWithTimeout(url, opts = {}, timeout = SCAN_TIMEOUT_MS) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeout);
  try {
    const res = await fetch(url, { ...opts, signal: controller.signal });
    clearTimeout(id);
    return res;
  } catch (err) {
    clearTimeout(id);
    throw err;
  }
}

function isNavigableUrl(url) {
  if (!url) return false;
  try {
    const u = new URL(url);
    return (u.protocol === "http:" || u.protocol === "https:");
  } catch (e) {
    return false;
  }
}

async function isAllowed(tabId, hostname) {
  // Check per-tab allowlist and domain allowlist
  const items = await chrome.storage.local.get(["allowedTabs", "allowedDomains"]);
  const allowedTabs = items.allowedTabs || {};
  const allowedDomains = items.allowedDomains || {};

  if (allowedTabs[tabId]) return true;
  if (allowedDomains[hostname]) return true;
  return false;
}

async function allowTab(tabId) {
  const items = await chrome.storage.local.get(["allowedTabs"]);
  const allowedTabs = items.allowedTabs || {};
  allowedTabs[tabId] = true;
  await chrome.storage.local.set({ allowedTabs });
}

async function allowDomain(hostname, persist = false) {
  const items = await chrome.storage.local.get(["allowedDomains"]);
  const allowedDomains = items.allowedDomains || {};
  // persist=true means store forever, otherwise store but no expiry (can be extended)
  allowedDomains[hostname] = { persisted: !!persist, ts: Date.now() };
  await chrome.storage.local.set({ allowedDomains });
}

// Avoid blocking internal pages or the extension's own pages
function shouldIgnoreUrl(url) {
  if (!isNavigableUrl(url)) return true;
  if (url.startsWith(chrome.runtime.getURL(""))) return true;
  if (url.startsWith("chrome://") || url.startsWith("about:")) return true;
  return false;
}

chrome.webNavigation.onCommitted.addListener(async (details) => {
  try {
    // Only handle top-level navigations
    if (details.frameId !== 0) return;
    const tabId = details.tabId;
    const url = details.url;

    if (shouldIgnoreUrl(url)) return;

    const hostname = new URL(url).hostname.toLowerCase();

    if (await isAllowed(tabId, hostname)) return;

    // Hit the server to get scan result
    const body = JSON.stringify({ url, clientId: "browser-extension" });
    let res;
    try {
      res = await fetchWithTimeout(API_ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json" }, body });
    } catch (err) {
      console.warn("PhishGuard: scan request failed", err);
      return; // fail open on scan errors
    }

    if (!res.ok) return;

    const data = await res.json().catch(() => null);
    if (!data || !data.verdict) return;

    if (data.verdict === "phishing") {
      // Redirect to blocked page and pass original URL and analysis
      const blockedUrl = chrome.runtime.getURL("blocked.html") + "?url=" + encodeURIComponent(url) + "&tabId=" + encodeURIComponent(tabId);
      // store the last scan result so the blocked page can read it
      await chrome.storage.local.set({ lastScan: { url, tabId, data } });
      try {
        await chrome.tabs.update(tabId, { url: blockedUrl });
      } catch (err) {
        console.warn("PhishGuard: failed to redirect tab", err);
      }
    }
  } catch (err) {
    console.error("PhishGuard background error:", err);
  }
});

// Listen for messages from blocked page (allow domain, allow tab, proceed)
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    if (msg && msg.type === "allow-tab") {
      await allowTab(msg.tabId);
      sendResponse({ ok: true });
    } else if (msg && msg.type === "allow-domain") {
      await allowDomain(msg.hostname, !!msg.persist);
      sendResponse({ ok: true });
    }
  })();
  // return true to indicate we'll respond asynchronously
  return true;
});
