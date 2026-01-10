export type UrlHeuristicResult = {
  suspicious: boolean;
  score: number; // 0-100
  reasons: string[];
  flags: string[];
};

function hostnameParts(hostname: string) {
  return hostname.split('.').filter(Boolean);
}

export function evaluateUrlHeuristics(urlStr: string): UrlHeuristicResult {
  try {
    const url = new URL(urlStr);
    const hostname = url.hostname.toLowerCase();
    const path = url.pathname + (url.search || '');

    const reasons: string[] = [];
    const flags: string[] = [];
    let score = 0;

    // Suspicious host patterns
    const suspiciousKeywords = ['login', 'secure', 'verify', 'account', 'update', 'confirm', 'bank', 'payment', 'conn', 'account'];
    for (const kw of suspiciousKeywords) {
      if (hostname.includes(kw)) {
        reasons.push(`Hostname contains suspicious keyword: ${kw}`);
        score += 30;
        flags.push(`host-contains-${kw}`);
      }
    }

    // IP address in host
    if (/^\d+\.\d+\.\d+\.\d+$/.test(hostname)) {
      reasons.push('Hostname is an IP address');
      score += 40;
      flags.push('host-ip');
    }

    // Many subdomains or random-looking subdomain
    const parts = hostnameParts(hostname);
    if (parts.length >= 4) {
      reasons.push('Hostname contains multiple subdomains');
      score += 20;
      flags.push('many-subdomains');
    }

    // Detect short hex-like subdomain (common for auto-generated pages)
    const sub = parts[0] || '';
    if (/^[0-9a-f]{6,}$/.test(sub)) {
      reasons.push('Hostname subdomain looks auto-generated');
      score += 30;
      flags.push('auto-subdomain');
    }

    // Known hosting services that can be abused for phishing; not malicious by itself but increases suspicion
    const hostingIndicators = ['pages.dev', 'vercel.app', 'netlify.app', 'github.io'];
    for (const host of hostingIndicators) {
      if (hostname.endsWith(host)) {
        reasons.push(`Hosted on ${host}`);
        score += 10;
        flags.push(`hosted-${host.replace(/\.|-/g, '_')}`);
      }
    }

    // Path quirks
    if (path.length > 80) {
      reasons.push('Long path');
      score += 10;
      flags.push('long-path');
    }
    if (/%[0-9a-f]{2}/i.test(path)) {
      reasons.push('URL contains percent-encoded characters');
      score += 10;
      flags.push('encoded-chars');
    }

    // Normalize to 0-100
    score = Math.max(0, Math.min(100, score));

    const suspicious = score >= 40 || flags.length > 0 && score >= 20;

    return { suspicious, score, reasons, flags };
  } catch (err) {
    return { suspicious: false, score: 0, reasons: ['Invalid URL'], flags: [] };
  }
}

export default evaluateUrlHeuristics;
