let appState = null;
let lastComputedContext = {
  totalCny: 0,
  hasPinduoduo: false,
  fraisPinduoduoCny: 0,
  fraisPinduoduoMga: 0,
  totalProduitsMga: 0,
  visaTotal: 0,
  fretMga: 0,
  totalImport: 0,
  coutUnitaire: 0,
  serviceLabel: "Auto"
};

document.addEventListener("DOMContentLoaded", () => {
  appState = typeof loadState === "function" ? loadState() : {};
  window.appState = appState;
  initAccordions();
  initModals();
  initDynamicRows();
  initRatesAndParamsInputs();
  initTransitairesManager();
  initOcrImport();
  initHistoriqueManager();
  renderAllCalculations();
});

function initAccordions() {
  document.querySelectorAll(".card-header[data-toggle]").forEach((header) => {
    header.onclick = () => {
      const body = document.getElementById(header.getAttribute("data-toggle"));
      const icon = header.querySelector(".toggle-icon");
      if (!body) return;
      const collapsed = body.classList.toggle("collapsed");
      if (icon) icon.textContent = collapsed ? "+" : "−";
    };
  });
}

function initModals() {
  document.querySelectorAll("[data-open-modal]").forEach((btn) => {
    btn.onclick = () => {
      const modal = document.getElementById(btn.getAttribute("data-open-modal"));
      if (modal) modal.classList.add("open");
    };
  });

  document.querySelectorAll(".btn-close-modal").forEach((btn) => {
    btn.onclick = () => btn.closest(".modal")?.classList.remove("open");
  });

  document.querySelectorAll(".modal").forEach((modal) => {
    modal.onclick = (e) => {
      if (e.target === modal) modal.classList.remove("open");
    };
  });
}

function createColisHtml(index) {
  return `
    <div class="item-box-header"><span>Colis #${index}</span><button type="button" class="btn-icon btn-remove" title="Supprimer">✕</button></div>
    <div class="grid-3">
      <div class="form-group"><label>Long. (cm)</label><input type="number" class="colis-l" placeholder="0" min="0" step="0.1"></div>
      <div class="form-group"><label>Larg. (cm)</label><input type="number" class="colis-w" placeholder="0" min="0" step="0.1"></div>
      <div class="form-group"><label>Haut. (cm)</label><input type="number" class="colis-h" placeholder="0" min="0" step="0.1"></div>
    </div>
    <div class="grid-2 mt-sm">
      <div class="form-group"><label>Poids réel (kg)</label><input type="number" class="colis-poids" placeholder="0" min="0" step="0.01"></div>
      <div class="form-group"><label>Nb colis identiques</label><input type="number" class="colis-qte" value="1" min="1" step="1"></div>
    </div>
  `;
}

function initDynamicRows() {
  const produitsList = document.getElementById("produits-list");
  const colisList = document.getElementById("colis-list");

  const btnAddColis = document.getElementById("btn-add-colis");
  if (btnAddColis && colisList) {
    btnAddColis.onclick = () => {
      const div = document.createElement("div");
      div.className = "item-box colis-item";
      div.innerHTML = createColisHtml(colisList.querySelectorAll(".colis-item").length + 1);
      colisList.appendChild(div);
      renderAllCalculations();
    };
  }

  document.addEventListener("click", (e) => {
    const removeBtn = e.target.closest(".btn-remove");
    if (!removeBtn) return;
    const box = removeBtn.closest(".item-box");
    const list = box?.parentElement;
    if (box && list && list.querySelectorAll(".item-box").length > 1) {
      box.remove();
      list.querySelectorAll(".item-box").forEach((item, i) => {
        const span = item.querySelector(".item-box-header span");
        if (span) span.textContent = `Colis #${i + 1}`;
      });
      renderAllCalculations();
    }
  });

  [produitsList, colisList].forEach((el) => {
    if (!el) return;
    el.addEventListener("input", renderAllCalculations);
    el.addEventListener("change", renderAllCalculations);
  });

  document.getElementById("select-service")?.addEventListener("change", renderAllCalculations);

  const btnPdf = document.getElementById("btn-export-pdf");
  if (btnPdf) {
    btnPdf.disabled = false;
    btnPdf.style.pointerEvents = "auto";
    btnPdf.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const snap = typeof buildDevisSnapshot === "function" ? buildDevisSnapshot(appState, lastComputedContext) : null;
      if (typeof exportDevisPdf === "function") exportDevisPdf(snap);
      else window.print();
    };
  }
}

function initRatesAndParamsInputs() {
  const inputCny = document.getElementById("rate-cny");
  const inputUsd = document.getElementById("rate-usd");
  const inputVisaPct = document.getElementById("param-visa-pct");
  const inputVisaFixe = document.getElementById("param-visa-fixe");
  const inputDivisor = document.getElementById("param-divisor");
  const selectRounding = document.getElementById("param-rounding");

  appState.rates = appState.rates || { cny: null, usd: null };
  appState.visa = appState.visa || { pct: 3, fixe: 1000 };
  appState.poids = appState.poids || { divisor: 6000, roundingRule: "exact" };

  if (inputCny && appState.rates.cny) inputCny.value = appState.rates.cny;
  if (inputUsd && appState.rates.usd) inputUsd.value = appState.rates.usd;
  if (inputVisaPct) inputVisaPct.value = appState.visa.pct;
  if (inputVisaFixe) inputVisaFixe.value = appState.visa.fixe;
  if (inputDivisor) inputDivisor.value = appState.poids.divisor;
  if (selectRounding) selectRounding.value = appState.poids.roundingRule;

  const syncRates = () => {
    const cny = parseFloat(inputCny?.value);
    const usd = parseFloat(inputUsd?.value);
    appState.rates.cny = Number.isFinite(cny) && cny > 0 ? cny : null;
    appState.rates.usd = Number.isFinite(usd) && usd > 0 ? usd : null;
    if (typeof saveState === "function") saveState(appState);
    renderAllCalculations();
  };

  const syncParams = () => {
    appState.visa.pct = Math.max(0, parseFloat(inputVisaPct?.value) || 0);
    appState.visa.fixe = Math.max(0, parseFloat(inputVisaFixe?.value) || 0);
    appState.poids.divisor = Math.max(1, parseFloat(inputDivisor?.value) || 6000);
    appState.poids.roundingRule = selectRounding?.value || "exact";
    if (typeof saveState === "function") saveState(appState);
    renderAllCalculations();
  };

  [inputCny, inputUsd].forEach((el) => {
    el?.addEventListener("input", syncRates);
    el?.addEventListener("blur", syncRates);
  });

  [inputVisaPct, inputVisaFixe, inputDivisor, selectRounding].forEach((el) => {
    el?.addEventListener("input", syncParams);
    el?.addEventListener("change", syncParams);
  });

  const btnReset = document.getElementById("btn-reset-params");
  if (btnReset) {
    btnReset.onclick = () => {
      appState.visa = { pct: 3, fixe: 1000 };
      appState.poids = { divisor: 6000, roundingRule: "exact" };
      if (inputVisaPct) inputVisaPct.value = 3;
      if (inputVisaFixe) inputVisaFixe.value = 1000;
      if (inputDivisor) inputDivisor.value = 6000;
      if (selectRounding) selectRounding.value = "exact";
      if (typeof saveState === "function") saveState(appState);
      renderAllCalculations();
    };
  }
}

function initTransitairesManager() {
  const form = document.getElementById("form-transitaire");
  const title = document.getElementById("tr-form-title");
  const inputId = document.getElementById("tr-id");
  const inputName = document.getElementById("tr-nom");
  const selectType = document.getElementById("tr-type");
  const inputService = document.getElementById("tr-service");
  const inputTarif = document.getElementById("tr-tarif");
  const selectUnite = document.getElementById("tr-unite");
  const inputDelai = document.getElementById("tr-delai");
  const inputDivisor = document.getElementById("tr-divisor");
  const selectRounding = document.getElementById("tr-rounding");
  const inputDesc = document.getElementById("tr-desc");
  const btnCancel = document.getElementById("btn-tr-cancel");

  appState.transitaires = Array.isArray(appState.transitaires) ? appState.transitaires : [];

  const resetForm = () => {
    form?.reset();
    if (inputId) inputId.value = "";
    if (inputDivisor) inputDivisor.value = "6000";
    if (selectRounding) selectRounding.value = "exact";
    if (title) title.textContent = "Ajouter un service";
    if (btnCancel) btnCancel.style.display = "none";
  };

  const refreshUI = () => {
    if (typeof populateServiceSelect === "function") populateServiceSelect(appState.transitaires);
    if (typeof renderTransitairesList === "function") {
      renderTransitairesList(appState.transitaires, {
        onToggle: (id, checked) => {
          const t = appState.transitaires.find((x) => x.id === id);
          if (!t) return;
          t.actif = checked;
          if (typeof saveState === "function") saveState(appState);
          refreshUI();
          renderAllCalculations();
        },
        onEdit: (id) => {
          const item = appState.transitaires.find((x) => x.id === id);
          if (!item) return;
          inputId.value = item.id;
          inputName.value = item.transitaire || "";
          selectType.value = item.type || "aerien";
          inputService.value = item.service || "";
          inputTarif.value = item.tarif ?? "";
          selectUnite.value = item.unite || "Ar/kg";
          inputDelai.value = item.delai || "";
          inputDivisor.value = item.divisor || 6000;
          selectRounding.value = item.roundingRule || "exact";
          inputDesc.value = item.description || "";
          if (title) title.textContent = "Modifier le service";
          if (btnCancel) btnCancel.style.display = "inline-flex";
        },
        onDelete: (id) => {
          if (!confirm("Supprimer ce service ?")) return;
          appState.transitaires = appState.transitaires.filter((x) => x.id !== id);
          if (typeof saveState === "function") saveState(appState);
          refreshUI();
          renderAllCalculations();
        }
      });
    }
  };

  selectType?.addEventListener("change", () => {
    if (selectUnite) selectUnite.value = selectType.value === "maritime" ? "USD/CBM" : "Ar/kg";
  });

  if (form) {
    form.onsubmit = (e) => {
      e.preventDefault();
      const nom = inputName.value.trim();
      const service = inputService.value.trim();
      const tarif = parseFloat(inputTarif.value);
      if (!nom || !service || !Number.isFinite(tarif) || tarif <= 0) return;

      const payload = {
        id: inputId.value || (typeof generateServiceId === "function" ? generateServiceId() : `tr_${Date.now()}`),
        transitaire: nom,
        type: selectType.value,
        service,
        tarif,
        unite: selectUnite.value,
        delai: inputDelai.value.trim(),
        divisor: Math.max(1, parseFloat(inputDivisor.value) || 6000),
        roundingRule: selectRounding.value || "exact",
        description: inputDesc.value.trim(),
        actif: true
      };

      const idx = appState.transitaires.findIndex((x) => x.id === payload.id);
      if (idx >= 0) {
        payload.actif = appState.transitaires[idx].actif;
        appState.transitaires[idx] = payload;
      } else {
        appState.transitaires.push(payload);
      }

      if (typeof saveState === "function") saveState(appState);
      resetForm();
      refreshUI();
      renderAllCalculations();
    };
  }

  if (btnCancel) btnCancel.onclick = resetForm;

  const btnResetTr = document.getElementById("btn-reset-transitaires");
  if (btnResetTr) {
    btnResetTr.onclick = () => {
      if (!confirm("Restaurer les tarifs Importation Express ?")) return;
      appState.transitaires = typeof getDefaultTransitaires === "function" ? getDefaultTransitaires() : [];
      if (typeof saveState === "function") saveState(appState);
      resetForm();
      refreshUI();
      renderAllCalculations();
    };
  }

  refreshUI();
}
function initOcrImport() {
  const fileInput = document.getElementById("input-ocr-file");
  const modalOcr = document.getElementById("modal-ocr");
  const previewImg = document.getElementById("ocr-preview-img");
  const statusEl = document.getElementById("ocr-status");
  const alertEl = document.getElementById("ocr-alert");
  const chipsEl = document.getElementById("ocr-candidates");
  const nomInput = document.getElementById("ocr-nom-input");
  const prixInput = document.getElementById("ocr-prix-input");
  const rawEl = document.getElementById("ocr-raw-text");
  const btnValidate = document.getElementById("btn-ocr-validate");
  if (!fileInput) return;

  let currentUrl = "";

  fileInput.onchange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (currentUrl) URL.revokeObjectURL(currentUrl);
    currentUrl = URL.createObjectURL(file);

    if (previewImg) previewImg.src = currentUrl;
    if (chipsEl) chipsEl.innerHTML = "";
    if (nomInput) nomInput.value = "";
    if (prixInput) prixInput.value = "";
    if (rawEl) rawEl.value = "";
    if (alertEl) alertEl.style.display = "none";
    if (statusEl) statusEl.textContent = "Chargement de Tesseract.js...";
    modalOcr?.classList.add("open");

    try {
      const res = await runScreenshotOcr(file, (stage, pct) => {
        if (statusEl) statusEl.textContent = `OCR : ${stage} (${pct}%)`;
      });
      if (statusEl) {
        statusEl.textContent = res.suggestedPrice
          ? `Prix proposé : ${res.suggestedPrice} CNY (${res.confidenceScore}/100)`
          : "Aucun prix CNY détecté.";
      }
      if (nomInput) nomInput.value = res.suggestedTitle || "";
      if (prixInput) prixInput.value = res.suggestedPrice !== "" ? res.suggestedPrice : "";
      if (rawEl) rawEl.value = res.rawText || "";
      if (res.isUncertain && alertEl) {
        alertEl.style.display = "block";
        alertEl.textContent = "Vérifiez et validez manuellement avant calcul.";
      }
      if (chipsEl && Array.isArray(res.candidates) && res.candidates.length) {
        chipsEl.innerHTML = res.candidates
          .slice(0, 6)
          .map((c) => `<button type="button" class="ocr-chip" data-price="${c.value}">${c.value} ¥</button>`)
          .join("");
        chipsEl.querySelectorAll(".ocr-chip").forEach((chip) => {
          chip.onclick = () => {
            if (prixInput) prixInput.value = chip.dataset.price;
          };
        });
      }
    } catch (err) {
      if (statusEl) statusEl.textContent = `Erreur OCR : ${err.message}`;
    } finally {
      fileInput.value = "";
    }
  };

  if (btnValidate) {
    btnValidate.onclick = () => {
      const prix = parseFloat(prixInput?.value);
      if (!Number.isFinite(prix) || prix <= 0) return alert("Prix CNY invalide.");
      const firstProd = document.querySelector("#produits-list .produit-item");
      if (firstProd) {
        const nomEl = firstProd.querySelector(".prod-nom");
        const prixEl = firstProd.querySelector(".prod-prix-cny");
        if (nomEl && nomInput?.value.trim() && !nomEl.value.trim()) nomEl.value = nomInput.value.trim();
        if (prixEl) prixEl.value = prix;
      }
      modalOcr?.classList.remove("open");
      renderAllCalculations();
    };
  }
}

function initHistoriqueManager() {
  const btnSave = document.getElementById("btn-save-devis");
  const searchInput = document.getElementById("hist-search");
  const modalHist = document.getElementById("modal-historique");

  appState.historique = Array.isArray(appState.historique) ? appState.historique : [];

  const refreshHist = () => {
    if (typeof renderHistoriqueModal !== "function") return;
    renderHistoriqueModal(appState.historique, {
      onLoad: (id) => {
        const item = appState.historique.find((d) => d.id === id);
        if (!item) return;
        if (item.rates) appState.rates = { ...item.rates };
        if (item.visa) appState.visa = { ...item.visa };
        if (item.poids) appState.poids = { ...item.poids };

        const cnyEl = document.getElementById("rate-cny");
        const usdEl = document.getElementById("rate-usd");
        if (cnyEl) cnyEl.value = appState.rates.cny || "";
        if (usdEl) usdEl.value = appState.rates.usd || "";

        const p = item.produits?.[0];
        const firstProd = document.querySelector("#produits-list .produit-item");
        if (firstProd && p) {
          firstProd.querySelector(".prod-nom").value = p.nom || "";
          firstProd.querySelector(".prod-site").value = p.site || "Pinduoduo";
          firstProd.querySelector(".prod-qte").value = p.qte || 1;
          firstProd.querySelector(".prod-prix-cny").value = p.prixCny || "";
        }

        const c = item.colis?.[0];
        const firstColis = document.querySelector("#colis-list .colis-item");
        if (firstColis && c) {
          firstColis.querySelector(".colis-l").value = c.l || "";
          firstColis.querySelector(".colis-w").value = c.w || "";
          firstColis.querySelector(".colis-h").value = c.h || "";
          firstColis.querySelector(".colis-poids").value = c.poids || "";
          firstColis.querySelector(".colis-qte").value = c.qte || 1;
        }

        const selectEl = document.getElementById("select-service");
        if (selectEl && item.selectedServiceId) selectEl.value = item.selectedServiceId;

        if (typeof saveState === "function") saveState(appState);
        renderAllCalculations();
        modalHist?.classList.remove("open");
      },
      onPdf: (id) => {
        const item = appState.historique.find((d) => d.id === id);
        if (item && typeof exportDevisPdf === "function") exportDevisPdf(item);
      },
      onDelete: (id) => {
        if (!confirm("Supprimer ce devis ?")) return;
        appState.historique = appState.historique.filter((d) => d.id !== id);
        if (typeof saveState === "function") saveState(appState);
        refreshHist();
      }
    });
  };

  if (btnSave) {
    btnSave.disabled = false;
    btnSave.style.pointerEvents = "auto";
    btnSave.type = "button";
    btnSave.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!appState) appState = typeof loadState === "function" ? loadState() : {};
      const snap = typeof buildDevisSnapshot === "function"
        ? buildDevisSnapshot(appState, lastComputedContext)
        : { id: `dev_${Date.now()}`, savedAt: new Date().toISOString(), produits: collectProduits(), colis: collectColis(), summary: { ...lastComputedContext } };

      appState.historique = [snap, ...(appState.historique || [])].slice(0, 100);
      if (typeof saveState === "function") saveState(appState);
      refreshHist();

      const small = btnSave.querySelector("small");
      if (small) {
        const prev = small.textContent;
        small.textContent = "Enregistré";
        setTimeout(() => { small.textContent = prev || "Enregistrer"; }, 1200);
      }
    };
  }

  searchInput?.addEventListener("input", refreshHist);
  refreshHist();
}

function collectProduits() {
  return [...document.querySelectorAll("#produits-list .produit-item")].map((el) => ({
    nom: el.querySelector(".prod-nom")?.value.trim() || "",
    site: el.querySelector(".prod-site")?.value || "Pinduoduo",
    qte: parseFloat(el.querySelector(".prod-qte")?.value) || 0,
    prixCny: parseFloat(el.querySelector(".prod-prix-cny")?.value) || 0
  }));
}

function collectColis() {
  return [...document.querySelectorAll("#colis-list .colis-item")].map((el) => ({
    l: parseFloat(el.querySelector(".colis-l")?.value) || 0,
    w: parseFloat(el.querySelector(".colis-w")?.value) || 0,
    h: parseFloat(el.querySelector(".colis-h")?.value) || 0,
    poids: parseFloat(el.querySelector(".colis-poids")?.value) || 0,
    qte: parseFloat(el.querySelector(".colis-qte")?.value) || 0
  }));
}

function renderAllCalculations() {
  try {
    appState = appState || (typeof loadState === "function" ? loadState() : {});
    appState.rates = appState.rates || { cny: null, usd: null };
    appState.visa = appState.visa || { pct: 3, fixe: 1000 };
    appState.poids = appState.poids || { divisor: 6000, roundingRule: "exact" };
    appState.transitaires = Array.isArray(appState.transitaires) ? appState.transitaires : [];
    window.appState = appState;

    const cny = Number(appState.rates.cny);
    const usd = Number(appState.rates.usd);
    const cnyOk = Number.isFinite(cny) && cny > 0;
    const usdOk = Number.isFinite(usd) && usd > 0;

    const status = document.getElementById("rates-status");
    if (status) {
      status.textContent = cnyOk && usdOk
        ? `Taux actifs : 1 CNY = ${cny} Ar | 1 USD = ${usd} Ar`
        : "Taux CNY et USD requis pour activer tous les calculs.";
      status.classList.toggle("is-valid", cnyOk && usdOk);
    }

    const produits = collectProduits();
    const prodRes = typeof computeProduits === "function"
      ? computeProduits(produits, cnyOk ? cny : null, 2)
      : { hasValidRate: cnyOk, lignes: [], hasPinduoduo: false, totalProduitsCny: 0, fraisPinduoduoCny: 0, fraisPinduoduoMga: 0, totalCny: 0, totalProduitsMga: 0, totalMga: 0, totalQte: 0 };

    document.querySelectorAll("#produits-list .produit-item").forEach((row, i) => {
      const l = prodRes.lignes?.[i];
      if (!l) return;
      const elCny = row.querySelector(".prod-total-cny");
      const elMga = row.querySelector(".prod-total-mga");
      if (elCny) elCny.textContent = formatCny(l.ligneCny);
      if (elMga) elMga.textContent = cnyOk ? formatAr(l.ligneMga) : "Taux CNY requis";
    });

    const elTotCny = document.getElementById("total-produits-cny");
    const elTotMga = document.getElementById("total-produits-mga");
    if (elTotCny) {
      elTotCny.textContent = prodRes.hasPinduoduo
        ? `${formatCny(prodRes.totalCny)} (incl. ${formatCny(prodRes.fraisPinduoduoCny)} PDD)`
        : formatCny(prodRes.totalProduitsCny);
    }
    if (elTotMga) {
      elTotMga.textContent = cnyOk ? formatAr(prodRes.totalMga) : "Taux CNY requis";
    }

    const visaRes = typeof computeVisaAkory === "function"
      ? computeVisaAkory(prodRes.totalMga, appState.visa)
      : { pct: 3, fixe: 1000, commission: 0, total: 1000 };

    const setText = (id, txt) => {
      const el = document.getElementById(id);
      if (el) el.textContent = txt;
    };

    setText("label-visa-pct", visaRes.pct);
    setText("val-visa-comm", cnyOk ? formatAr(visaRes.commission) : "0 Ar");
    setText("val-visa-fixe", formatAr(visaRes.fixe));
    setText("val-visa-total", cnyOk ? formatAr(visaRes.total) : formatAr(visaRes.fixe));

    const colis = collectColis();
    const poidsRes = typeof computeColisMetrics === "function"
      ? computeColisMetrics(colis, appState.poids)
      : { poidsReelTotal: 0, poidsVolTotal: 0, poidsFacturable: 0, volumeCbmTotal: 0, differencePvReel: 0, roundingLabel: "Exact", divisor: 6000 };

    setText("metric-poids-reel", formatKg(poidsRes.poidsReelTotal || 0));
    setText("metric-poids-vol", formatKg(poidsRes.poidsVolTotal || 0));
    setText("metric-poids-fact", formatKg(poidsRes.poidsFacturable || 0));
    setText("metric-cbm", formatCbm(poidsRes.volumeCbmTotal || 0));
    setText(
      "metric-diff-info",
      `Écart PV − Réel : ${(poidsRes.differencePvReel || 0) >= 0 ? "+" : ""}${formatKg(poidsRes.differencePvReel || 0)} · Règle : ${poidsRes.roundingLabel || "Exact"} (div. ${poidsRes.divisor || 6000})`
    );

    const selectEl = document.getElementById("select-service");
    const selectedId = selectEl?.value || "";
    const selectedService = appState.transitaires.find((t) => t.id === selectedId);

    const proposalsByType = typeof buildAllProposals === "function"
      ? buildAllProposals(appState.transitaires, colis, appState.poids, appState.rates, prodRes.totalMga, visaRes.total, prodRes.totalQte)
      : { aerien: [], maritime: [] };

    if (typeof renderProposalsSection === "function") {
      renderProposalsSection(proposalsByType, selectedId, (chosenId) => {
        if (selectEl) selectEl.value = chosenId;
        renderAllCalculations();
      });
    }

    const allProps = [...(proposalsByType.aerien || []), ...(proposalsByType.maritime || [])];
    const activeProposal = (selectedService && allProps.find((p) => p.serviceId === selectedService.id))
      || (typeof pickAutoProposal === "function" ? pickAutoProposal(proposalsByType) : null);

    let fretMga = 0;
    if (activeProposal) {
      setText("fret-tarif", `${activeProposal.tarifLabel || "--"}${selectedService ? "" : " (auto)"}`);
      setText("fret-delai", activeProposal.delai || "Non renseigné");
      if (activeProposal.valid) {
        fretMga = Number(activeProposal.fretMga) || 0;
        const fretUsd = Number(activeProposal.fretUsd) || 0;
        setText("fret-montant", activeProposal.type === "maritime" ? `${formatAr(fretMga)} (${fretUsd.toFixed(2)} $)` : formatAr(fretMga));
      } else {
        setText("fret-montant", activeProposal.warnings?.[0] || "Incomplet");
      }
    }

    const recap = typeof computeRecap === "function"
      ? computeRecap(prodRes.totalMga, visaRes.total, fretMga, prodRes.totalQte, cnyOk)
      : { totalImport: cnyOk ? prodRes.totalMga + visaRes.total + fretMga : 0, coutUnitaire: 0 };

    setText("recap-produits", cnyOk ? formatAr(prodRes.totalMga) : "Taux CNY requis");
    setText("recap-visa", cnyOk ? formatAr(visaRes.total) : "0 Ar");
    setText("recap-fret", formatAr(fretMga));
    setText("recap-total", cnyOk ? formatAr(recap.totalImport) : "Taux requis");
    setText("recap-unitaire", cnyOk ? formatAr(recap.coutUnitaire) : "0 Ar");

    lastComputedContext = {
      totalCny: prodRes.hasPinduoduo ? prodRes.totalCny : prodRes.totalProduitsCny,
      hasPinduoduo: prodRes.hasPinduoduo,
      fraisPinduoduoCny: prodRes.fraisPinduoduoCny,
      fraisPinduoduoMga: prodRes.fraisPinduoduoMga,
      totalProduitsMga: prodRes.totalMga,
      visaTotal: visaRes.total,
      fretMga,
      totalImport: recap.totalImport,
      coutUnitaire: recap.coutUnitaire,
      serviceLabel: activeProposal ? `${activeProposal.transitaire} — ${activeProposal.serviceNom}` : "Auto"
    };
    window.lastComputedContext = lastComputedContext;
  } catch (err) {
    console.error("Erreur renderAllCalculations :", err);
  }
}
