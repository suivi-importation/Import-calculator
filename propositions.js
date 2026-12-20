function parseDelaiMax(delaiStr) {
  if (!delaiStr) return null;
  const matches = String(delaiStr).match(/\d+/g);
  if (!matches || matches.length === 0) return null;
  const nums = matches.map((n) => Number(n)).filter((n) => Number.isFinite(n) && n > 0);
  if (nums.length === 0) return null;
  return Math.max(...nums);
}

function computeServiceFreight(service, colisList, poidsConfig, rates, totalProduitsMga, visaTotal, totalQte) {
  const rateUsd = Number(rates?.usd);
  const hasUsd = Number.isFinite(rateUsd) && rateUsd > 0;
  const hasCny = Number.isFinite(Number(rates?.cny)) && Number(rates.cny) > 0;

  const baseMetrics = computeColisMetrics(colisList, poidsConfig);
  const warnings = [];

  if (!service) {
    return { valid: false, warnings: ["Aucun service sélectionné."] };
  }

  const tarif = Number(service.tarif);
  if (!Number.isFinite(tarif) || tarif <= 0) {
    warnings.push("Tarif manquant ou invalide.");
  }

  if (service.type === "maritime") {
    const volumeCbm = baseMetrics.volumeCbmTotal;
    if (volumeCbm <= 0) {
      warnings.push("Dimensions manquantes (volume CBM = 0).");
    }
    if (!hasUsd) {
      warnings.push("Taux USD/MGA requis pour le fret maritime.");
    }

    let tarifAppliqueUsd = tarif;
    const isImportExpressMaritime =
      String(service.transitaire || "").trim().toLowerCase() === "importation express" &&
      service.unite === "USD/CBM";

    if (isImportExpressMaritime) {
      tarifAppliqueUsd = volumeCbm >= 0.25 ? 380 : 430;
    }

    const fretUsd = volumeCbm * tarifAppliqueUsd;
    const fretMga = hasUsd ? fretUsd * rateUsd : 0;
    const totalImport = hasCny && hasUsd ? totalProduitsMga + visaTotal + fretMga : 0;
    const coutUnitaire = totalQte > 0 ? totalImport / totalQte : 0;

    return {
      valid: warnings.length === 0,
      warnings,
      serviceId: service.id,
      transitaire: service.transitaire,
      serviceNom: service.service,
      type: "maritime",
      unite: "USD/CBM",
      volumeCbm,
      tarifAppliqueUsd,
      tarifLabel: `${tarifAppliqueUsd.toLocaleString("fr-FR")} USD/CBM`,
      fretUsd,
      fretMga,
      delai: service.delai || "Délai non renseigné",
      delaiMax: parseDelaiMax(service.delai),
      poidsReelTotal: baseMetrics.poidsReelTotal,
      poidsVolTotal: baseMetrics.poidsVolTotal,
      poidsFacturable: null,
      visaTotal,
      produitsMga: totalProduitsMga,
      totalImport,
      coutUnitaire
    };
  }

  const divisor = Number(service.divisor) > 0 ? Number(service.divisor) : poidsConfig.divisor;
  const roundingRule = service.roundingRule || poidsConfig.roundingRule || "exact";
  const airMetrics = computeColisMetrics(colisList, { divisor, roundingRule });

  if (airMetrics.poidsFacturable <= 0) {
    warnings.push("Poids ou dimensions manquants.");
  }
  if (!service.delai) {
    warnings.push("Délai non renseigné.");
  }

  const fretMga = airMetrics.poidsFacturable * tarif;
  const totalImport = hasCny ? totalProduitsMga + visaTotal + fretMga : 0;
  const coutUnitaire = totalQte > 0 ? totalImport / totalQte : 0;

  return {
    valid: warnings.length === 0,
    warnings,
    serviceId: service.id,
    transitaire: service.transitaire,
    serviceNom: service.service,
    type: "aerien",
    unite: "Ar/kg",
    volumeCbm: airMetrics.volumeCbmTotal,
    tarifAppliqueMga: tarif,
    tarifLabel: `${tarif.toLocaleString("fr-FR").replace(/\u202f/g, " ")} Ar/kg`,
    fretUsd: null,
    fretMga,
    delai: service.delai || "Délai non renseigné",
    delaiMax: parseDelaiMax(service.delai),
    poidsReelTotal: airMetrics.poidsReelTotal,
    poidsVolTotal: airMetrics.poidsVolTotal,
    poidsFacturable: airMetrics.poidsFacturable,
    roundingLabel: airMetrics.roundingLabel,
    divisor,
    visaTotal,
    produitsMga: totalProduitsMga,
    totalImport,
    coutUnitaire
  };
}

function rankCategoryProposals(proposals) {
  if (!proposals || proposals.length === 0) return [];

  const valid = proposals.filter((p) => p.valid);
  const cheapestId = valid.length
    ? valid.reduce((a, b) => (a.fretMga <= b.fretMga ? a : b)).serviceId
    : null;

  const withDelay = valid.filter((p) => Number.isFinite(p.delaiMax));
  const fastestId = withDelay.length
    ? withDelay.reduce((a, b) => (a.delaiMax <= b.delaiMax ? a : b)).serviceId
    : null;

  let bestCompromisId = null;
  if (withDelay.length > 0) {
    const minCost = Math.min(...withDelay.map((p) => p.fretMga));
    const maxCost = Math.max(...withDelay.map((p) => p.fretMga));
    const minDelay = Math.min(...withDelay.map((p) => p.delaiMax));
    const maxDelay = Math.max(...withDelay.map((p) => p.delaiMax));

    const scoreOf = (p) => {
      const costNorm = maxCost === minCost ? 0 : (p.fretMga - minCost) / (maxCost - minCost);
      const delayNorm = maxDelay === minDelay ? 0 : (p.delaiMax - minDelay) / (maxDelay - minDelay);
      return 0.55 * costNorm + 0.45 * delayNorm;
    };

    bestCompromisId = withDelay.reduce((a, b) => (scoreOf(a) <= scoreOf(b) ? a : b)).serviceId;
  }

  return proposals
    .slice()
    .sort((a, b) => {
      if (a.valid !== b.valid) return a.valid ? -1 : 1;
      return a.fretMga - b.fretMga;
    })
    .map((p) => ({
      ...p,
      tags: {
        cheapest: p.serviceId === cheapestId,
        fastest: p.serviceId === fastestId,
        compromis: p.serviceId === bestCompromisId
      }
    }));
}

function buildAllProposals(transitaires, colisList, poidsConfig, rates, totalProduitsMga, visaTotal, totalQte) {
  const active = (transitaires || []).filter((t) => t.actif);
  const computed = active.map((svc) =>
    computeServiceFreight(svc, colisList, poidsConfig, rates, totalProduitsMga, visaTotal, totalQte)
  );

  const aerien = rankCategoryProposals(computed.filter((p) => p.type === "aerien"));
  const maritime = rankCategoryProposals(computed.filter((p) => p.type === "maritime"));

  return { aerien, maritime };
}

function pickAutoProposal(proposalsByType) {
  const all = [
    ...(proposalsByType?.aerien || []),
    ...(proposalsByType?.maritime || [])
  ].filter((p) => p.valid);

  if (all.length === 0) return null;

  return (
    all.find((p) => p.tags?.compromis) ||
    all.find((p) => p.tags?.cheapest) ||
    all[0]
  );
}

function renderQuickCompareTable(proposalsByType, selectedServiceId, autoProposalId) {
  const airBest =
    (proposalsByType?.aerien || []).find((p) => p.tags?.cheapest) ||
    (proposalsByType?.aerien || [])[0];
  const marBest =
    (proposalsByType?.maritime || []).find((p) => p.tags?.cheapest) ||
    (proposalsByType?.maritime || [])[0];

  const rows = [airBest, marBest].filter(Boolean);
  if (rows.length === 0) return "";

  const htmlRows = rows
    .map((p) => {
      const isManual = p.serviceId === selectedServiceId;
      const isAuto = !selectedServiceId && p.serviceId === autoProposalId;
      const tag = isManual ? "Choisie" : isAuto ? "Auto" : "";
      const metric = p.type === "maritime" ? formatCbm(p.volumeCbm) : formatKg(p.poidsFacturable);

      return `
        <tr>
          <td><strong>${escapeHtml(p.serviceNom)}</strong>${tag ? ` <span class="prop-tag tag-best">${tag}</span>` : ""}</td>
          <td>${metric}</td>
          <td>${escapeHtml(p.delai)}</td>
          <td><strong>${formatAr(p.fretMga)}</strong></td>
          <td><strong>${formatAr(p.totalImport)}</strong></td>
        </tr>
      `;
    })
    .join("");

  return `
    <div class="compare-table-wrap">
      <table class="compare-table">
        <thead>
          <tr>
            <th>Service</th>
            <th>Base</th>
            <th>Délai</th>
            <th>Fret</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>${htmlRows}</tbody>
      </table>
    </div>
  `;
}

function renderProposalsSection(proposalsByType, selectedServiceId, onSelectService) {
  const container = document.getElementById("sec-propositions");
  if (!container) return;

  const autoProposal = pickAutoProposal(proposalsByType);
  const autoId = autoProposal ? autoProposal.serviceId : "";

  const renderGroup = (title, list, isMaritime) => {
    if (!list || list.length === 0) {
      return `<div class="prop-group"><h4>${title}</h4><p class="empty-hint">Aucun service actif dans cette catégorie.</p></div>`;
    }

    const cards = list
      .map((p) => {
        const badges = [];
        if (p.tags.cheapest) badges.push(`<span class="prop-tag tag-cheap">Moins chère</span>`);
        if (p.tags.fastest) badges.push(`<span class="prop-tag tag-fast">Plus rapide</span>`);
        if (p.tags.compromis) badges.push(`<span class="prop-tag tag-best">Meilleur compromis</span>`);

        const isSelected = p.serviceId === selectedServiceId;
        const metricLine = isMaritime
          ? `Volume : <strong>${formatCbm(p.volumeCbm)}</strong> · Tarif : <strong>${escapeHtml(p.tarifLabel)}</strong>`
          : `Facturable : <strong>${formatKg(p.poidsFacturable)}</strong> · Tarif : <strong>${escapeHtml(p.tarifLabel)}</strong>`;

        const warnHtml =
          p.warnings && p.warnings.length > 0
            ? `<div class="prop-warn">⚠️ ${escapeHtml(p.warnings.join(" · "))}</div>`
            : "";

        return `
          <div class="prop-card ${isSelected ? "is-selected" : ""}">
            <div class="prop-head">
              <div>
                <strong>${escapeHtml(p.transitaire)}</strong> — ${escapeHtml(p.serviceNom)}
                <div class="prop-badges">${badges.join("")}</div>
              </div>
              <div class="prop-fret">${formatAr(p.fretMga)}</div>
            </div>
            <div class="prop-details">
              <div>${metricLine}</div>
              <div>Délai : <strong>${escapeHtml(p.delai)}</strong> · Visa : <strong>${formatAr(p.visaTotal)}</strong></div>
              <div>Total import : <strong>${formatAr(p.totalImport)}</strong> · Unité : <strong>${formatAr(p.coutUnitaire)}</strong></div>
            </div>
            ${warnHtml}
            <button type="button" class="btn ${isSelected ? "btn-primary-navy" : "btn-secondary"} btn-sm mt-sm" data-choose-service="${p.serviceId}">
              ${isSelected ? "✓ Sélectionnée" : "Choisir cette proposition"}
            </button>
          </div>
        `;
      })
      .join("");

    return `<div class="prop-group"><h4>${title}</h4>${cards}</div>`;
  };

  container.innerHTML = `
    <p class="prop-method">
      Méthode : l'aérien et le maritime sont classés séparément. Le <em>Meilleur compromis</em> combine 55 % du coût relatif et 45 % du délai maximal connu.
    </p>
    ${renderQuickCompareTable(proposalsByType, selectedServiceId, autoId)}
    ${renderGroup("✈️ Fret Aérien (comparé au poids facturable)", proposalsByType.aerien, false)}
    ${renderGroup("🚢 Fret Maritime (comparé au volume CBM)", proposalsByType.maritime, true)}
  `;

  container.querySelectorAll("[data-choose-service]").forEach((btn) => {
    btn.addEventListener("click", () => onSelectService(btn.dataset.chooseService));
  });
}
