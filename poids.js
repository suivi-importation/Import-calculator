const POIDS_RULES = {
  exact: "Exact (aucun arrondi)",
  ceil_0_5: "Arrondi supérieur au 0,5 kg",
  ceil_1: "Arrondi supérieur au 1 kg",
  round_0_5: "Au plus proche 0,5 kg",
  round_1: "Au plus proche 1 kg"
};

function applyRoundingRule(value, rule) {
  const v = Math.max(0, Number(value) || 0);
  switch (rule) {
    case "ceil_0_5":
      return Math.ceil(v * 2) / 2;
    case "ceil_1":
      return Math.ceil(v);
    case "round_0_5":
      return Math.round(v * 2) / 2;
    case "round_1":
      return Math.round(v);
    case "exact":
    default:
      return v;
  }
}

function computeColisMetrics(colisList, poidsConfig) {
  const divisor =
    Number.isFinite(Number(poidsConfig?.divisor)) && Number(poidsConfig.divisor) > 0
      ? Number(poidsConfig.divisor)
      : 6000;
  const roundingRule = poidsConfig?.roundingRule || "exact";

  let poidsReelTotal = 0;
  let poidsVolTotal = 0;
  let volumeCbmTotal = 0;
  let nbColisTotal = 0;

  const details = colisList.map((c) => {
    const l = Math.max(0, Number(c.l) || 0);
    const w = Math.max(0, Number(c.w) || 0);
    const h = Math.max(0, Number(c.h) || 0);
    const poidsUnitaire = Math.max(0, Number(c.poids) || 0);
    const qte = Math.max(0, Math.floor(Number(c.qte) || 0));

    const volumeUnitaireCbm = (l * w * h) / 1000000;
    const volumeLigneCbm = volumeUnitaireCbm * qte;
    const pvUnitaire = (l * w * h) / divisor;
    const pvLigne = pvUnitaire * qte;
    const poidsLigne = poidsUnitaire * qte;

    poidsReelTotal += poidsLigne;
    poidsVolTotal += pvLigne;
    volumeCbmTotal += volumeLigneCbm;
    nbColisTotal += qte;

    return {
      qte,
      poidsLigne,
      pvLigne,
      volumeLigneCbm
    };
  });

  const poidsFacturableBrut = Math.max(poidsReelTotal, poidsVolTotal);
  const poidsFacturable = applyRoundingRule(poidsFacturableBrut, roundingRule);
  const differencePvReel = poidsVolTotal - poidsReelTotal;

  return {
    divisor,
    roundingRule,
    roundingLabel: POIDS_RULES[roundingRule] || POIDS_RULES.exact,
    nbColisTotal,
    poidsReelTotal,
    poidsVolTotal,
    poidsFacturableBrut,
    poidsFacturable,
    differencePvReel,
    volumeCbmTotal,
    details
  };
}

function formatKg(value) {
  const n = Number.isFinite(value) ? value : 0;
  return `${n.toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 2 })} kg`;
}

function formatCbm(value) {
  const n = Number.isFinite(value) ? value : 0;
  return `${n.toLocaleString("fr-FR", { minimumFractionDigits: 4, maximumFractionDigits: 4 })} CBM`;
}
