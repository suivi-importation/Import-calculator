function formatAr(value) {
  const n = Number.isFinite(value) ? Math.round(value) : 0;
  return `${n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ")} Ar`;
}

function formatCny(value) {
  const n = Number.isFinite(value) ? value : 0;
  return `${n.toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 2 })} ¥`;
}

function computeProduits(produits, rateCny, pinduoduoFeeCny = 2) {
  const hasValidRate = Number.isFinite(rateCny) && rateCny > 0;
  const feePerOrderCny = Math.max(0, Number(pinduoduoFeeCny) || 0);
  let totalProduitsCny = 0;
  let totalQte = 0;
  let hasPinduoduo = false;

  const lignes = (produits || []).map((p) => {
    const qte = Math.max(0, Math.floor(Number(p.qte) || 0));
    const prixUnitaire = Math.max(0, Number(p.prixCny) || 0);
    const site = String(p.site || "Pinduoduo");
    const ligneCny = qte * prixUnitaire;
    const ligneMga = hasValidRate ? ligneCny * rateCny : 0;

    if (site === "Pinduoduo") {
      hasPinduoduo = true;
    }

    totalProduitsCny += ligneCny;
    totalQte += qte;
    return { site, qte, prixUnitaire, ligneCny, ligneMga };
  });

  const fraisPinduoduoCny = hasPinduoduo ? feePerOrderCny : 0;
  const fraisPinduoduoMga = hasValidRate ? fraisPinduoduoCny * rateCny : 0;
  const totalCny = totalProduitsCny + fraisPinduoduoCny;
  const totalProduitsMga = hasValidRate ? totalProduitsCny * rateCny : 0;
  const totalMga = totalProduitsMga + fraisPinduoduoMga;

  return {
    hasValidRate,
    lignes,
    hasPinduoduo,
    totalProduitsCny,
    fraisPinduoduoCny,
    fraisPinduoduoMga,
    totalCny,
    totalProduitsMga,
    totalMga,
    totalQte
  };
}

function computeVisaAkory(totalProduitsMga, visaConfig) {
  const pct = Math.max(0, Number(visaConfig?.pct) || 0);
  const fixe = Math.max(0, Number(visaConfig?.fixe) || 0);
  const commission = totalProduitsMga * (pct / 100);
  return { pct, fixe, commission, total: commission + fixe };
}

function computeRecap(totalProduitsMga, visaTotal, fretMga, totalQte, hasValidRate) {
  const fret = Math.max(0, Number(fretMga) || 0);
  const totalImport = hasValidRate ? totalProduitsMga + visaTotal + fret : 0;
  const coutUnitaire = hasValidRate && totalQte > 0 ? totalImport / totalQte : 0;
  return { totalImport, coutUnitaire };
}
