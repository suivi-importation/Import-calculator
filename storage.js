const STORAGE_KEY = "import_calculator_state_v1";

const DEFAULT_STATE = {
  rates: { cny: null, usd: null },
  visa: { pct: 3, fixe: 1000 },
  poids: { divisor: 6000, roundingRule: "exact" },
  transitaires: [],
  historique: []
};

function loadState() {
  const defaultTr = typeof getDefaultTransitaires === "function" ? getDefaultTransitaires() : [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...structuredCloneFallback(DEFAULT_STATE), transitaires: defaultTr };

    const parsed = JSON.parse(raw);
    const divisorNum = Number(parsed?.poids?.divisor);
    const validRules = ["exact", "ceil_0_5", "ceil_1", "round_0_5", "round_1"];
    const rule = validRules.includes(parsed?.poids?.roundingRule) ? parsed.poids.roundingRule : DEFAULT_STATE.poids.roundingRule;
    const transitaires = Array.isArray(parsed?.transitaires) && parsed.transitaires.length > 0 ? parsed.transitaires : defaultTr;
    const historique = Array.isArray(parsed?.historique) ? parsed.historique : [];

    return {
      rates: {
        cny: Number.isFinite(Number(parsed?.rates?.cny)) && Number(parsed.rates.cny) > 0 ? Number(parsed.rates.cny) : null,
        usd: Number.isFinite(Number(parsed?.rates?.usd)) && Number(parsed.rates.usd) > 0 ? Number(parsed.rates.usd) : null
      },
      visa: {
        pct: Number.isFinite(Number(parsed?.visa?.pct)) && Number(parsed.visa.pct) >= 0 ? Number(parsed.visa.pct) : DEFAULT_STATE.visa.pct,
        fixe: Number.isFinite(Number(parsed?.visa?.fixe)) && Number(parsed.visa.fixe) >= 0 ? Number(parsed.visa.fixe) : DEFAULT_STATE.visa.fixe
      },
      poids: {
        divisor: Number.isFinite(divisorNum) && divisorNum > 0 ? divisorNum : DEFAULT_STATE.poids.divisor,
        roundingRule: rule
      },
      transitaires,
      historique
    };
  } catch (err) {
    console.warn("Erreur lecture LocalStorage :", err);
    return { ...structuredCloneFallback(DEFAULT_STATE), transitaires: defaultTr };
  }
}

function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn("Erreur sauvegarde LocalStorage :", err);
  }
}

function structuredCloneFallback(obj) {
  return JSON.parse(JSON.stringify(obj));
}
