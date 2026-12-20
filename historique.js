function histEscape(str) {
  if (typeof escapeHtml === "function") return escapeHtml(str);
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function histFormatAr(val) {
  if (typeof formatAr === "function") return formatAr(val);
  const n = Number(val) || 0;
  return `${Math.round(n).toLocaleString("fr-FR")} Ar`;
}

function histFormatCny(val) {
  if (typeof formatCny === "function") return formatCny(val);
  const n = Number(val) || 0;
  return `${n.toFixed(2)} ¥`;
}

function buildDevisSnapshot(state, computedContext) {
  const s = state || {};
  const ctx = computedContext || window.lastComputedContext || {};
  const produits = typeof collectProduits === "function" ? collectProduits() : [];
  const colis = typeof collectColis === "function" ? collectColis() : [];

  return {
    id: `dev_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    savedAt: new Date().toISOString(),
    rates: { ...(s.rates || {}) },
    visa: { ...(s.visa || { pct: 3, fixe: 1000 }) },
    poids: { ...(s.poids || { divisor: 6000, roundingRule: "exact" }) },
    selectedServiceId: document.getElementById("select-service")?.value || "",
    produits,
    colis,
    summary: { ...ctx }
  };
}

function formatDateFr(isoString) {
  try {
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return isoString || "";
    return d.toLocaleString("fr-FR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  } catch {
    return isoString || "";
  }
}

function sanitizePdfText(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function createSimplePdfBlob(lines) {
  const streams = lines.map((line, idx) => {
    const y = 780 - idx * 20;
    return `BT /F1 11 Tf 40 ${y} Td (${sanitizePdfText(line)}) Tj ET`;
  });
  const streamContent = streams.join("\n");
  const streamLen = new TextEncoder().encode(streamContent).length;

  const objects = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >> endobj",
    "4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj",
    `5 0 obj << /Length ${streamLen} >> stream\n${streamContent}\nendstream endobj`
  ];

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(new TextEncoder().encode(pdf).length);
    pdf += obj + "\n";
  }

  const xrefPos = new TextEncoder().encode(pdf).length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += String(offsets[i]).padStart(10, "0") + " 00000 n \n";
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  return new Blob([pdf], { type: "application/pdf" });
}

function exportDevisPdf(snapshot) {
  const snap = snapshot || buildDevisSnapshot(window.appState, window.lastComputedContext);
  const prod = snap.produits?.[0] || {};
  const colis = snap.colis?.[0] || {};
  const sum = snap.summary || {};
  const isPdd = Boolean(sum.hasPinduoduo || (Number(sum.fraisPinduoduoCny) || 0) > 0);

  const lines = [
    "IMPORT CALCULATOR - Devis CN -> MG",
    `Date : ${formatDateFr(snap.savedAt || new Date().toISOString())}`,
    `Taux : 1 CNY = ${snap.rates?.cny ?? "-"} Ar | 1 USD = ${snap.rates?.usd ?? "-"} Ar`,
    "------------------------------------------------------------",
    `Produit : ${prod.nom || "Devis sans titre"} (${prod.site || "-"})`,
    `Quantite : ${prod.qte || 1} | PU : ${histFormatCny(prod.prixCny || 0)}`
  ];

  if (isPdd) {
    lines.push(`Frais Pinduoduo : ${histFormatCny(sum.fraisPinduoduoCny || 2)} (${histFormatAr(sum.fraisPinduoduoMga || 0)})`);
  }

  lines.push(
    `Colis : ${colis.l || 0}x${colis.w || 0}x${colis.h || 0} cm | ${colis.poids || 0} kg x ${colis.qte || 1}`,
    `Service : ${sum.serviceLabel || "Auto"}`,
    "------------------------------------------------------------",
    `Produits (MGA) : ${histFormatAr(sum.totalProduitsMga || 0)}`,
    `Frais Visa Akory : ${histFormatAr(sum.visaTotal || 0)}`,
    `Montant du fret : ${histFormatAr(sum.fretMga || 0)}`,
    `COUT TOTAL : ${histFormatAr(sum.totalImport || 0)}`,
    `Cout unitaire : ${histFormatAr(sum.coutUnitaire || 0)}`
  );

  const blob = createSimplePdfBlob(lines);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `devis-${(snap.id || Date.now())}.pdf`;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 2000);
}

function renderHistoriqueModal(historiqueList, handlers) {
  const container = document.getElementById("historique-list");
  if (!container) return;

  const query = (document.getElementById("hist-search")?.value || "").trim().toLowerCase();
  const list = Array.isArray(historiqueList) ? historiqueList : [];
  const filtered = list.filter((item) => {
    if (!query) return true;
    const names = (item.produits || []).map((p) => p.nom || "").join(" ").toLowerCase();
    return names.includes(query) || String(item.summary?.serviceLabel || "").toLowerCase().includes(query);
  });

  if (!filtered.length) {
    container.innerHTML = `<p class="empty-hint">Aucun devis enregistré.</p>`;
    return;
  }

  container.innerHTML = "";
  filtered.forEach((item) => {
    const sum = item.summary || {};
    const pddBadge = sum.hasPinduoduo ? ` · <span class="tr-badge badge-mar">PDD +2¥</span>` : "";
    const card = document.createElement("div");
    card.className = "hist-card";
    card.innerHTML = `
      <div class="hist-head">
        <strong>${histEscape(item.produits?.[0]?.nom?.trim() || "Devis sans titre")}</strong>
        <span class="hist-total">${histFormatAr(sum.totalImport || 0)}</span>
      </div>
      <div class="hist-meta">
        <span>${formatDateFr(item.savedAt)} · ${histEscape(sum.serviceLabel || "Auto")}${pddBadge}</span>
        <small>Unité : ${histFormatAr(sum.coutUnitaire || 0)} · CNY ${item.rates?.cny || "-"} / USD ${item.rates?.usd || "-"}</small>
      </div>
      <div class="tr-actions">
        <button type="button" class="btn btn-primary-navy btn-sm" data-hist-load="${item.id}">Charger</button>
        <button type="button" class="btn btn-outline-gold btn-sm" data-hist-pdf="${item.id}">Télécharger PDF</button>
        <button type="button" class="btn btn-danger-outline btn-sm" data-hist-del="${item.id}">Supprimer</button>
      </div>
    `;
    container.appendChild(card);
  });

  container.querySelectorAll("[data-hist-load]").forEach((btn) => {
    btn.onclick = () => handlers?.onLoad?.(btn.dataset.histLoad);
  });
  container.querySelectorAll("[data-hist-pdf]").forEach((btn) => {
    btn.onclick = () => handlers?.onPdf?.(btn.dataset.histPdf);
  });
  container.querySelectorAll("[data-hist-del]").forEach((btn) => {
    btn.onclick = () => handlers?.onDelete?.(btn.dataset.histDel);
  });
}
