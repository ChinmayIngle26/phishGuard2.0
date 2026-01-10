const button = document.getElementById("scanBtn");
const resultEl = document.getElementById("result");

async function scanCurrent() {
  resultEl.style.display = "none";
  button.disabled = true;
  button.textContent = "Scanning...";

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const url = tab?.url;
    if (!url) {
      throw new Error("No active tab URL found");
    }

    const res = await fetch("https://your-app-domain.com/api/public/scan/url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url, clientId: "browser-extension" }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Scan failed");
    }

    const verdict = data.verdict;
    const risk = data.riskScore;
    const reasons = data.reasons || [];

    const color =
      verdict === "phishing"
        ? "#fca5a5"
        : verdict === "suspicious"
        ? "#facc15"
        : "#6ee7b7";

    resultEl.innerHTML = `
      <div style="margin-bottom:6px;">Verdict:
        <span style="color:${color};font-weight:600;">${verdict}</span>
      </div>
      <div style="margin-bottom:6px;">Risk score: ${risk}/100</div>
      ${
        reasons.length
          ? `<ul style="padding-left:16px;margin:4px 0;">${reasons
              .slice(0, 3)
              .map((r) => `<li>${r}</li>`)
              .join("")}</ul>`
          : ""
      }
      <div class="url">${url}</div>
    `;
    resultEl.style.display = "block";
  } catch (err) {
    resultEl.innerHTML = `<span style="color:#fca5a5;">${
      err.message || "Scan failed"
    }</span>`;
    resultEl.style.display = "block";
  } finally {
    button.disabled = false;
    button.textContent = "Scan current URL";
  }
}

button.addEventListener("click", scanCurrent);

