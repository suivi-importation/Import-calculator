const TESSERACT_CDN_URL = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";
let tesseractLoadPromise = null;

function ensureTesseractLoaded() {
  if (window.Tesseract && typeof window.Tesseract.recognize === "function") {
    return Promise.resolve(window.Tesseract);
  }
  if (tesseractLoadPromise) return tesseractLoadPromise;

  tesseractLoadPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${TESSERACT_CDN_URL}"]`);
    if (existing) {
      existing.addEventListener("load", () => resolve(window.Tesseract));
      existing.addEventListener("error", () => reject(new Error("Impossible de charger Tesseract.js.")));
      return;
    }

    const script = document.createElement("script");
    script.src = TESSERACT_CDN_URL;
    script.async = true;
    script.onload = () => {
      if (window.Tesseract) resolve(window.Tesseract);
      else reject(new Error("Tesseract indisponible après chargement."));
    };
    script.onerror = () => reject(new Error("Erreur réseau lors du chargement de Tesseract.js."));
    document.head.appendChild(script);
  });

  return tesseractLoadPromise;
}

function parseOcrPriceCandidates(rawText) {
  const text = String(rawText || "");
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const candidates = [];

  const currencyPatterns = [
    /(?:¥|￥|CNY|RMB|yuan)\s*([0-9]+(?:[.,][0-9]{1,2})?)/gi,
    /([0-9]+(?:[.,][0-9]{1,2})?)\s*(?:¥|￥|CNY|RMB|yuan)/gi
  ];

  lines.forEach((line, lineIdx) => {
    currencyPatterns.forEach((regex) => {
      regex.lastIndex = 0;
      let match;
      while ((match = regex.exec(line)) !== null) {
        const num = parseFloat(match[1].replace(",", "."));
        if (Number.isFinite(num) && num > 0 && num < 1000000) {
          let score = 70;
          if (/(?:¥|￥)/.test(match[0])) score += 15;
          if (/(?:buy now|券后|到手|prix|price)/i.test(line)) score += 10;
          if (/(?:sold|件|评价|reviews|off|%|discount)/i.test(line)) score -= 25;
          if (lineIdx <= 4) score += 5;

          candidates.push({
            value: num,
            raw: match[0].trim(),
            line,
            score
          });
        }
      }
    });
  });

  // Fallback : nombres décimaux isolés si aucune devise n'a été lue proprement
  if (candidates.length === 0) {
    lines.forEach((line) => {
      if (/(?:sold|reviews|rating|%|off)/i.test(line)) return;
      const m = line.match(/\b([0-9]{1,5}[.,][0-9]{1,2})\b/);
      if (m) {
        const num = parseFloat(m[1].replace(",", "."));
        if (Number.isFinite(num) && num > 0) {
          candidates.push({
            value: num,
            raw: m[0],
            line,
            score: 35
          });
        }
      }
    });
  }

  candidates.sort((a, b) => b.score - a.score);

  // Déduplication par valeur arrondie à 0.01
  const unique = [];
  const seen = new Set();
  for (const c of candidates) {
    const key = c.value.toFixed(2);
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(c);
    }
  }

  return unique;
}

function guessProductTitleFromOcr(rawText) {
  const lines = String(rawText || "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 6);

  const latinLines = lines.filter((l) => /[A-Za-z]{4,}/.test(l));
  const best = latinLines.find((l) => !/(free return|buy now|sold|reviews|invoice|join now)/i.test(l));
  return (best || lines[0] || "").slice(0, 90);
}

async function runScreenshotOcr(file, onProgress) {
  const Tesseract = await ensureTesseractLoaded();
  const result = await Tesseract.recognize(file, "eng", {
    logger: (info) => {
      if (typeof onProgress === "function" && info?.status) {
        const pct = typeof info.progress === "number" ? Math.round(info.progress * 100) : 0;
        onProgress(info.status, pct);
      }
    }
  });

  const rawText = result?.data?.text || "";
  const candidates = parseOcrPriceCandidates(rawText);
  const top = candidates[0] || null;
  const isUncertain = !top || top.score < 65 || candidates.length > 1;

  return {
    rawText,
    candidates,
    suggestedPrice: top ? top.value : "",
    suggestedTitle: guessProductTitleFromOcr(rawText),
    confidenceScore: top ? top.score : 0,
    isUncertain
  };
}
