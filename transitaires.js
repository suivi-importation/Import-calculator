const DEFAULT_TRANSITAIRES = [
  {
    id: "tr_ie_air",
    transitaire: "Importation Express",
    type: "aerien",
    service: "AIR",
    tarif: 77000,
    unite: "Ar/kg",
    delai: "7 à 10 jours",
    delaiMin: 7,
    delaiMax: 10,
    divisor: 6000,
    roundingRule: "exact",
    description: "Fret aérien standard",
    actif: true
  },
  {
    id: "tr_ie_express",
    transitaire: "Importation Express",
    type: "aerien",
    service: "EXPRESS",
    tarif: 87500,
    unite: "Ar/kg",
    delai: "3 à 7 jours",
    delaiMin: 3,
    delaiMax: 7,
    divisor: 6000,
    roundingRule: "exact",
    description: "Fret aérien rapide",
    actif: true
  },
  {
    id: "tr_ie_air_batt",
    transitaire: "Importation Express",
    type: "aerien",
    service: "AIR BATT",
    tarif: 130000,
    unite: "Ar/kg",
    delai: "12 à 15 jours",
    delaiMin: 12,
    delaiMax: 15,
    divisor: 6000,
    roundingRule: "exact",
    description: "Produits avec batterie",
    actif: true
  },
  {
    id: "tr_ie_air_sens",
    transitaire: "Importation Express",
    type: "aerien",
    service: "AIR SENS et COSM",
    tarif: 85000,
    unite: "Ar/kg",
    delai: "12 à 15 jours",
    delaiMin: 12,
    delaiMax: 15,
    divisor: 6000,
    roundingRule: "exact",
    description: "Produits sensibles, liquides, cosmétiques",
    actif: true
  },
  {
    id: "tr_ie_mar_sup",
    transitaire: "Importation Express",
    type: "maritime",
    service: "MARITIME (≥ 0,25 CBM)",
    tarif: 380,
    unite: "USD/CBM",
    delai: "",
    delaiMin: null,
    delaiMax: null,
    divisor: 6000,
    roundingRule: "exact",
    minCbm: 0.25,
    maxCbm: null,
    description: "Volume égal ou supérieur à 0,25 CBM",
    actif: true
  },
  {
    id: "tr_ie_mar_inf",
    transitaire: "Importation Express",
    type: "maritime",
    service: "MARITIME (< 0,25 CBM)",
    tarif: 430,
    unite: "USD/CBM",
    delai: "",
    delaiMin: null,
    delaiMax: null,
    divisor: 6000,
    roundingRule: "exact",
    minCbm: 0,
    maxCbm: 0.25,
    description: "Volume inférieur à 0,25 CBM",
    actif: true
  }
];

function getDefaultTransitaires() {
  return JSON.parse(JSON.stringify(DEFAULT_TRANSITAIRES));
}

function generateServiceId() {
  return `tr_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
}

function formatServiceTarif(item) {
  const tarif = Number(item?.tarif) || 0;
  if (item?.unite === "USD/CBM") {
    return `${tarif.toLocaleString("fr-FR")} USD/CBM`;
  }
  return `${tarif.toLocaleString("fr-FR").replace(/\u202f/g, " ")} Ar/kg`;
}

function populateServiceSelect(transitaires, selectedId = "") {
  const select = document.getElementById("select-service");
  if (!select) return;

  const activeItems = (transitaires || []).filter((t) => t.actif);
  const currentVal = selectedId || select.value;

  select.innerHTML = `<option value="">-- Automatique (meilleur compromis / moins cher) --</option>`;

  if (activeItems.length === 0) {
    select.innerHTML += `<option value="" disabled>Aucun service actif</option>`;
    return;
  }

  const airGroup = document.createElement("optgroup");
  airGroup.label = "Fret Aérien (Ar/kg)";
  const marGroup = document.createElement("optgroup");
  marGroup.label = "Fret Maritime (USD/CBM)";

  activeItems.forEach((item) => {
    const opt = document.createElement("option");
    opt.value = item.id;
    const delaiTxt = item.delai ? ` · ${item.delai}` : "";
    opt.textContent = `${item.transitaire} — ${item.service} (${formatServiceTarif(item)}${delaiTxt})`;
    if (item.type === "maritime") {
      marGroup.appendChild(opt);
    } else {
      airGroup.appendChild(opt);
    }
  });

  if (airGroup.children.length > 0) select.appendChild(airGroup);
  if (marGroup.children.length > 0) select.appendChild(marGroup);

  if (currentVal && activeItems.some((t) => t.id === currentVal)) {
    select.value = currentVal;
  }
}

function renderTransitairesList(transitaires, handlers) {
  const container = document.getElementById("transitaires-list");
  if (!container) return;

  if (!transitaires || transitaires.length === 0) {
    container.innerHTML = `<p class="empty-hint">Aucun transitaire enregistré.</p>`;
    return;
  }

  container.innerHTML = "";
  transitaires.forEach((item) => {
    const card = document.createElement("div");
    card.className = `transitaire-card ${item.actif ? "" : "is-inactive"}`;

    const badgeClass = item.type === "maritime" ? "badge-mar" : "badge-air";
    const typeLabel = item.type === "maritime" ? "Maritime" : "Aérien";
    const delaiTxt = item.delai ? item.delai : "Délai non renseigné";
    const extraTxt = item.type === "aerien" ? ` · Div. ${item.divisor || 6000}` : "";

    card.innerHTML = `
      <div class="tr-head">
        <div>
          <span class="tr-badge ${badgeClass}">${typeLabel}</span>
          <strong>${escapeHtml(item.transitaire)}</strong> — ${escapeHtml(item.service)}
        </div>
        <label class="tr-switch" title="Activer / Désactiver">
          <input type="checkbox" ${item.actif ? "checked" : ""} data-action="toggle" data-id="${item.id}">
          <span>${item.actif ? "Actif" : "Inactif"}</span>
        </label>
      </div>
      <div class="tr-meta">
        <span><strong>${formatServiceTarif(item)}</strong> · ${escapeHtml(delaiTxt)}${extraTxt}</span>
        ${item.description ? `<small>${escapeHtml(item.description)}</small>` : ""}
      </div>
      <div class="tr-actions">
        <button type="button" class="btn btn-secondary btn-sm" data-action="edit" data-id="${item.id}">Modifier</button>
        <button type="button" class="btn btn-danger-outline btn-sm" data-action="delete" data-id="${item.id}">Supprimer</button>
      </div>
    `;

    container.appendChild(card);
  });

  container.querySelectorAll("[data-action='toggle']").forEach((el) => {
    el.addEventListener("change", () => handlers.onToggle(el.dataset.id, el.checked));
  });
  container.querySelectorAll("[data-action='edit']").forEach((el) => {
    el.addEventListener("click", () => handlers.onEdit(el.dataset.id));
  });
  container.querySelectorAll("[data-action='delete']").forEach((el) => {
    el.addEventListener("click", () => handlers.onDelete(el.dataset.id));
  });
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
