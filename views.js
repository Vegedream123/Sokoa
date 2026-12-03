// Vues : fonctions pures qui renvoient du HTML. Tout texte dynamique passe par esc().
import { CATEGORIES, PAY_METHODS, SLOTS, STEPS, TIERS, KINDS } from "./data.js";

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const fcfa = (n) => Number(n || 0).toLocaleString("fr-FR") + " FCFA";
export const dfr = (d) => (d ? new Date(d).toLocaleDateString("fr-FR") : "");
export const logo = (s = 48) => `<svg width="${s}" height="${s}" viewBox="0 0 64 64" role="img" aria-label="Sokoa"><circle cx="32" cy="39" r="20" fill="#8E1B4A"/><path d="M32 19c-3-9 3-14 13-14-1 9-6 14-13 14z" fill="#2F6B3A"/><path d="M32 19c3-6-3-10-11-10 0 7 5 10 11 10z" fill="#B7D332"/><path d="M21 37c7-7 15 3 22-4" stroke="#FBF3E4" stroke-width="3.5" fill="none" stroke-linecap="round"/></svg>`;

const SHAPES = {
  sachet: (c) => `<path d="M22 14h36l4 10-4 46H22L18 24z" fill="${c}"/><path d="M22 14h36" stroke="#0004" stroke-width="3"/><circle cx="40" cy="45" r="11" fill="#FBF3E4" fill-opacity=".85"/>`,
  bocal: (c) => `<rect x="24" y="10" width="32" height="9" rx="3" fill="#3B2418"/><rect x="19" y="19" width="42" height="51" rx="11" fill="${c}"/><rect x="28" y="37" width="24" height="17" rx="4" fill="#FBF3E4" fill-opacity=".85"/>`,
  bouteille: (c) => `<rect x="33" y="8" width="14" height="12" rx="3" fill="#3B2418"/><path d="M33 20h14l8 14v34a4 4 0 01-4 4H29a4 4 0 01-4-4V34z" fill="${c}"/><rect x="29" y="42" width="22" height="16" rx="3" fill="#FBF3E4" fill-opacity=".85"/>`,
  noix: (c) => `<path d="M52 20c8 14-2 38-20 44-8-14 2-38 20-44z" fill="${c}"/><path d="M34 62c6-12 10-24 16-38" stroke="#FBF3E4" stroke-opacity=".7" stroke-width="3" fill="none"/>`,
  epi: (c) => `<path d="M40 72V28" stroke="#2F6B3A" stroke-width="4"/>${[0, 1, 2, 3, 4].map((i) => `<ellipse cx="${34 + (i % 2) * 12}" cy="${24 + i * 8}" rx="5" ry="8" fill="${c}"/>`).join("")}`
};
const cat = (id) => CATEGORIES.find((c) => c.id === id) || CATEGORIES[0];
export function art(p, size = 80) {
  if (p.image_url) return `<img src="${esc(p.image_url)}" alt="${esc(p.name)}" width="${size}" height="${size}" loading="lazy">`;
  const c = cat(p.category);
  return `<svg viewBox="0 0 80 80" width="${size}" height="${size}" role="img" aria-label="${esc(p.name)}">${SHAPES[c.shape](c.color)}</svg>`;
}

// ---------- Panier : lignes et totaux (estimation ; le serveur recalcule tout) ----------
export function lines(S) {
  const L = [];
  for (const [id, q] of Object.entries(S.cart.v)) {
    for (const p of S.products) {
      const v = p.product_variants.find((x) => x.id === id);
      if (v) { L.push({ kind: "v", id, q, name: `${p.name} (${v.label})`, price: v.price, stock: v.stock }); break; }
    }
  }
  for (const [id, q] of Object.entries(S.cart.b)) {
    const b = S.bundles.find((x) => x.id === id);
    if (b) L.push({ kind: "b", id, q, name: b.name, price: b.price, stock: 20 });
  }
  return L;
}
export function totals(S) {
  const L = lines(S);
  const sub = L.reduce((a, l) => a + l.price * l.q, 0);
  const disc = Math.min(S.promoDiscount || 0, sub);
  const c = S.countries.find((x) => x.code === S.form.country) || S.countries[0];
  let fee = 0;
  if (S.form.mode !== "relais" && c) {
    const d = Number(S.settings["free_discount_" + S.profile.tier] || 0);
    if (sub - disc < Math.floor((c.free_threshold * (100 - d)) / 100)) fee = c.delivery_fee;
  }
  const vb = S.form.useVoucher ? Math.min(S.wallet.voucher_balance, sub - disc + fee) : 0;
  return { L, sub, disc, fee, vb, total: sub - disc + fee - vb };
}
export const cartCount = (S) => Object.values(S.cart.v).reduce((a, b) => a + b, 0) + Object.values(S.cart.b).reduce((a, b) => a + b, 0);

// ---------- Boutique ----------
const minPrice = (p) => Math.min(...p.product_variants.map((v) => v.price));
const inStock = (p) => p.product_variants.some((v) => v.stock > 0);
export function filtered(S) {
  const q = S.q.trim().toLowerCase();
  return S.products.filter((p) => p.product_variants.length &&
    (S.cat === "all" || p.category === S.cat) &&
    (!q || (p.name + " " + p.origin_region + " " + (p.producers?.name || "")).toLowerCase().includes(q)) &&
    (!S.fBio || p.organic) && (!S.fStock || inStock(p)) && (!S.fOrigin || p.origin_region === S.fOrigin) &&
    (!S.fMax || minPrice(p) <= S.fMax));
}
export function gridHtml(S) {
  const list = filtered(S);
  if (!list.length) return `<p class="empty">Aucun produit ne correspond. Essaie d'enlever un filtre.</p>`;
  return list.map((p) => {
    const r = S.ratings[p.id];
    return `<button class="pcard" data-act="open-product" data-id="${p.id}"><div class="art">${art(p, 84)}</div><b>${esc(p.name)}</b><span class="muted">${esc(p.origin_region)}</span><span class="price">dès ${fcfa(minPrice(p))}</span>${r ? `<span class="muted">★ ${r.avg_rating} (${r.n})</span>` : ""}${inStock(p) ? "" : `<span class="tag out">Épuisé</span>`}${p.organic ? `<span class="tag bio">Bio</span>` : ""}</button>`;
  }).join("");
}
function shopView(S) {
  const origins = [...new Set(S.products.map((p) => p.origin_region).filter(Boolean))];
  const open = S.fBio || S.fStock || S.fOrigin || S.fMax ? "open" : "";
  return `<div class="search"><input type="search" data-search placeholder="Cherche un produit ou une région" value="${esc(S.q)}" aria-label="Recherche"></div>
<div class="chips">${[{ id: "all", label: "Tout" }, ...CATEGORIES].map((c) => `<button class="chip ${S.cat === c.id ? "on" : ""}" data-s="cat" data-v="${c.id}">${esc(c.label)}</button>`).join("")}</div>
<details class="card filters" ${open}><summary>Filtres</summary><div class="stack"><label>Origine<select data-s="fOrigin"><option value="">Toutes</option>${origins.map((o) => `<option ${S.fOrigin === o ? "selected" : ""}>${esc(o)}</option>`).join("")}</select></label>
<label>Prix maximum<select data-s="fMax" data-num>${[[0, "Sans limite"], [2000, "2 000 FCFA"], [3000, "3 000 FCFA"], [5000, "5 000 FCFA"]].map(([v, l]) => `<option value="${v}" ${S.fMax === v ? "selected" : ""}>${l}</option>`).join("")}</select></label>
<label class="chk"><input type="checkbox" data-s="fBio" ${S.fBio ? "checked" : ""}> Bio</label><label class="chk"><input type="checkbox" data-s="fStock" ${S.fStock ? "checked" : ""}> En stock</label></div></details>
<div id="grid" class="grid">${gridHtml(S)}</div>`;
}

// ---------- Coffrets ----------
function bundlesView(S) {
  if (!S.bundles.length) return `<p class="empty">Aucun coffret pour le moment.</p>`;
  return `<h1>Coffrets</h1><div class="stack">${S.bundles.map((b) => {
    const sum = b.bundle_items.reduce((a, i) => a + i.qty * (i.product_variants?.price || 0), 0);
    const save = sum - b.price;
    return `<article class="card"><h2>${esc(b.name)}</h2><p class="muted">${esc(b.description)}</p><ul class="plain">${b.bundle_items.map((i) => `<li>${i.qty} × ${esc(i.product_variants?.products?.name)} <span class="muted">(${esc(i.product_variants?.label)})</span></li>`).join("")}</ul>
<p><b class="price">${fcfa(b.price)}</b> ${save > 0 ? `<span class="tag promo">Tu économises ${fcfa(save)}</span>` : ""}</p><button class="btn" data-act="add-b" data-id="${b.id}">Ajouter au panier</button></article>`;
  }).join("")}</div>`;
}

// ---------- Suivi ----------
function trackView(S) {
  if (!S.orders.length) return `<h1>Suivi</h1><p class="empty">Tu n'as pas encore de commande. Découvre la boutique.</p>`;
  return `<h1>Suivi</h1><div class="stack">${S.orders.map((o) => {
    const labels = ["Reçue", "Emballée", "Expédiée", o.mode === "relais" ? "Prête au point relais" : "En livraison", "Livrée"];
    const cur = STEPS.indexOf(o.status);
    const acc = o.payment_status === "a_confirmer" && o.pay_method !== "cagnotte" ? S.payaccs.filter((a) => a.country === o.country && a.method === o.pay_method) : [];
    return `<article class="card"><div class="row"><b>Commande ${esc(o.id.slice(0, 8))}</b><span class="muted">${dfr(o.created_at)}</span></div>
<ul class="plain">${o.order_items.map((i) => `<li>${i.qty} × ${esc(i.label)}</li>`).join("")}</ul>
<p>Total : <b>${fcfa(o.total)}</b> · ${o.mode === "relais" ? "Point relais" : "Domicile"} · ${esc(o.slot)}</p>
${o.status === "annulee" ? `<p class="tag out">Commande annulée</p>` : `<ol class="steps">${labels.map((l, i) => `<li class="${i < cur ? "done" : i === cur ? "cur" : ""}">${l}</li>`).join("")}</ol>`}
${o.payment_status === "a_confirmer" ? `<p class="note">Paiement en attente de confirmation.${acc.length ? ` Envoie ${fcfa(o.total)} à ${acc.map((a) => `${esc(a.account_name)} (${esc(a.account_number)})`).join(" ou ")}, puis préviens-nous sur WhatsApp.` : ""}</p>` : ""}
${o.status === "livree" ? [...new Set(o.order_items.filter((i) => i.product_id).map((i) => i.product_id))].map((pid) => { const p = S.products.find((x) => x.id === pid); return p ? `<button class="btn ghost" data-act="open-product" data-id="${pid}">Noter ${esc(p.name)}</button>` : ""; }).join("") : ""}</article>`;
  }).join("")}</div>`;
}

// ---------- Moi ----------
function meView(S) {
  const p = S.profile, w = S.wallet, spent = Number(p.total_spent);
  const nextKey = p.tier === "pousse" ? "tier_arbuste_min" : p.tier === "arbuste" ? "tier_baobab_min" : null;
  const next = nextKey ? Number(S.settings[nextKey]) : 0;
  const link = `${location.origin}${location.pathname}?ref=${p.referral_code}`;
  const wa = String(S.settings.whatsapp || "").replace(/\D/g, "");
  return `<h1>Moi</h1><section class="card"><b>${esc(p.full_name || "Bienvenue")}</b><p class="muted">+${esc(p.phone)}</p>
<p><span class="tag bio">${TIERS[p.tier].label}</span> ${p.seeds} graine${p.seeds > 1 ? "s" : ""}</p>
${next ? `<progress max="${next}" value="${Math.min(spent, next)}" aria-label="Progression vers le palier suivant"></progress><p class="muted">Encore ${fcfa(Math.max(next - spent, 0))} pour le palier suivant.</p>` : ""}
<ul class="plain">${TIERS[p.tier].perks.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></section>
<section class="card"><h2>Ma cagnotte</h2><p class="big">${fcfa(w.balance)}</p><p class="muted">Bons d'achat : ${fcfa(w.voucher_balance)}</p>
<div class="row"><button class="btn" data-act="open-deposit">Déposer</button><button class="btn ghost" data-act="open-withdraw">Retirer</button></div>
${[...S.deposits.filter((d) => d.status === "en_attente").map((d) => `Dépôt de ${fcfa(d.amount)} en attente`), ...S.withdrawals.filter((d) => d.status === "en_attente").map((d) => `Retrait de ${fcfa(d.amount)} en attente`)].map((t) => `<p class="note">${t}</p>`).join("")}
<details><summary>Mouvements</summary>${S.ledger.length ? `<ul class="plain">${S.ledger.map((l) => `<li class="row"><span>${esc(KINDS[l.kind] || l.kind)} <span class="muted">${dfr(l.created_at)}</span></span><b class="${l.amount > 0 ? "plus" : ""}">${l.amount > 0 ? "+" : ""}${fcfa(l.amount)}${l.balance_type === "bon" ? " (bon)" : ""}</b></li>`).join("")}</ul>` : `<p class="empty">Aucun mouvement.</p>`}</details></section>
<section class="card"><h2>Cercle</h2><p>Invite un proche : quand il reçoit sa première commande d'au moins 10 000 FCFA, vous gagnez chacun un bon de 2 000 FCFA.</p>
<p>Ton code : <b>${esc(p.referral_code)}</b></p><button class="btn ghost" data-act="copy-ref" data-v="${esc(link)}">Copier mon lien</button>
<p class="muted">${S.referrals.length} filleul${S.referrals.length > 1 ? "s" : ""}</p>${S.referrals.map((r) => `<p class="row"><span>${esc(r.phone_masked)}</span><span class="muted">${r.rewarded ? "Bon reçu" : "En attente"}</span></p>`).join("")}</section>
<section class="card"><h2>Aide</h2><p>${esc(S.settings.hours || "")}</p>${wa ? `<a class="btn ghost" href="https://wa.me/${wa}" target="_blank" rel="noopener">Écrire sur WhatsApp</a>` : ""}</section>
${p.role === "admin" ? `<button class="btn" data-act="go-admin">Espace admin</button>` : ""}<button class="btn ghost" data-act="logout">Me déconnecter</button>`;
}

// ---------- Admin ----------
const NEXT = { recue: "emballee", emballee: "expediee", expediee: "en_route", en_route: "livree" };
function adminView(S) {
  const A = S.adminData;
  const tabs = [["apercu", "Aperçu"], ["commandes", "Commandes"], ["depots", "Dépôts"], ["retraits", "Retraits"], ["catalogue", "Catalogue"]];
  const head = `<h1>Admin</h1><div class="chips">${tabs.map(([i, l]) => `<button class="chip ${S.adminTab === i ? "on" : ""}" data-s="adminTab" data-v="${i}">${l}</button>`).join("")}</div>`;
  if (!A) return head + skeleton();
  let body = "";
  const dis = S.busy ? "disabled" : "";
  if (S.adminTab === "apercu") {
    const ca = A.orders.filter((o) => o.status === "livree").reduce((a, o) => a + o.total, 0);
    const kp = [["Commandes", A.orders.length], ["Chiffre d'affaires livré", fcfa(ca)], ["Dépôts en attente", A.deposits.filter((d) => d.status === "en_attente").length], ["Retraits en attente", A.withdrawals.filter((d) => d.status === "en_attente").length], ["Clients", A.clients]];
    body = `<div class="kpis">${kp.map(([l, v]) => `<div class="card"><span class="muted">${l}</span><b class="big">${v}</b></div>`).join("")}</div>`;
  } else if (S.adminTab === "commandes") {
    body = A.orders.map((o) => `<article class="card"><div class="row"><b>${esc(o.id.slice(0, 8))}</b><span class="tag">${esc(o.status)}</span></div><p class="muted">+${esc(o.profiles?.phone)} · ${fcfa(o.total)} · ${esc(o.pay_method)} · paiement ${esc(o.payment_status)}</p><ul class="plain">${o.order_items.map((i) => `<li>${i.qty} × ${esc(i.label)}</li>`).join("")}</ul>
<div class="row wrap">${o.payment_status === "a_confirmer" ? `<button class="btn sm" ${dis} data-act="confirm-pay" data-id="${o.id}">Confirmer le paiement</button>` : ""}${NEXT[o.status] ? `<button class="btn sm" ${dis} data-act="set-status" data-id="${o.id}" data-status="${NEXT[o.status]}">→ ${NEXT[o.status]}</button><button class="btn sm ghost" ${dis} data-act="set-status" data-id="${o.id}" data-status="annulee">Annuler</button>` : ""}</div></article>`).join("") || `<p class="empty">Aucune commande.</p>`;
  } else if (S.adminTab === "depots") {
    body = A.deposits.map((d) => `<article class="card"><div class="row"><b>${fcfa(d.amount)}</b><span class="tag">${esc(d.status)}</span></div><p class="muted">+${esc(d.profiles?.phone)} · ${dfr(d.created_at)}</p>
<div class="row wrap"><button class="btn sm ghost" data-act="view-proof" data-path="${esc(d.proof_path)}">Voir la capture</button>${d.status === "en_attente" ? `<button class="btn sm" ${dis} data-act="dep" data-id="${d.id}" data-v="1">Valider</button><button class="btn sm ghost" ${dis} data-act="dep" data-id="${d.id}" data-v="0">Refuser</button>` : ""}</div></article>`).join("") || `<p class="empty">Aucun dépôt.</p>`;
  } else if (S.adminTab === "retraits") {
    body = A.withdrawals.map((d) => `<article class="card"><div class="row"><b>${fcfa(d.amount)}</b><span class="tag">${esc(d.status)}</span></div><p class="muted">+${esc(d.profiles?.phone)} → ${esc(d.method)} ${esc(d.number)} (${esc(d.country)})</p>
${d.status === "en_attente" ? `<div class="row wrap"><button class="btn sm" ${dis} data-act="wd" data-id="${d.id}" data-v="1">Marquer payé</button><button class="btn sm ghost" ${dis} data-act="wd" data-id="${d.id}" data-v="0">Refuser (rendre)</button></div>` : ""}</article>`).join("") || `<p class="empty">Aucun retrait.</p>`;
  } else {
    body = `<article class="card"><p>${S.products.length} produit(s), ${S.bundles.length} coffret(s) en ligne.</p>${S.products.length ? "" : `<button class="btn" ${dis} data-act="import-seed">Importer le catalogue de départ</button>`}<p class="muted">Pour modifier prix, stocks, pays, relais, comptes de paiement, codes promo et réglages : utilise le Table Editor de Supabase (voir README).</p></article>`;
  }
  return head + `<div class="stack">${body}</div>`;
}

// ---------- Fenêtres ----------
const sheet = (title, body) => `<div class="sheet-bg" data-act="close"></div><section class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="sheet-h"><h2>${esc(title)}</h2><button class="icon" data-act="close" aria-label="Fermer">✕</button></div>${body}</section>`;
const opt = (v, l, cur) => `<option value="${esc(v)}" ${cur === v ? "selected" : ""}>${esc(l)}</option>`;

function productSheet(S) {
  const p = S.products.find((x) => x.id === S.sheet.id);
  if (!p) return "";
  const r = S.ratings[p.id];
  const bought = S.orders.some((o) => o.status === "livree" && o.order_items.some((i) => i.product_id === p.id));
  return sheet(p.name, `<div class="art big-art">${art(p, 140)}</div>${r ? `<p>★ ${r.avg_rating} sur 5 (${r.n} avis)</p>` : ""}${p.organic ? `<span class="tag bio">Bio</span>` : ""}<p>${esc(p.description)}</p>
<div class="card origin"><h3>Fiche d'origine</h3><p><b>${esc(p.producers?.name || "Producteur")}</b>, ${esc(p.origin_region)}</p><p>${esc(p.origin_story || p.producers?.story)}</p><p class="muted">Récolte : ${esc(p.harvest_season)}</p></div>
<h3>Formats</h3>${p.product_variants.map((v) => `<div class="row vrow"><span>${esc(v.label)}<br><span class="muted">${v.stock > 0 ? `${v.stock} en stock` : "Épuisé"}${v.expiry_date ? ` · DLC ${dfr(v.expiry_date)}` : ""}</span></span><span class="price">${fcfa(v.price)}</span><button class="btn sm" data-act="add-v" data-id="${v.id}" ${v.stock > 0 ? "" : "disabled"}>Ajouter</button></div>`).join("")}
${bought ? `<form data-submit="review" data-id="${p.id}" class="stack"><h3>Ton avis</h3><label>Note<select data-f="rating">${[5, 4, 3, 2, 1].map((n) => opt(String(n), "★".repeat(n), S.form.rating || "5")).join("")}</select></label><label>Commentaire<textarea data-f="comment" maxlength="500" rows="2">${esc(S.form.comment || "")}</textarea></label><button class="btn" ${S.busy ? "disabled" : ""}>Publier mon avis</button></form>` : ""}`);
}
function cartSheet(S) {
  const t = totals(S), f = S.form, c = S.countries.find((x) => x.code === f.country) || S.countries[0];
  if (!t.L.length) return sheet("Panier", `<p class="empty">Ton panier est vide.</p>`);
  const relays = S.relays.filter((r) => r.country === f.country);
  const methods = PAY_METHODS[f.country] || [];
  return sheet("Panier", `<ul class="plain">${t.L.map((l) => `<li class="row vrow"><span>${esc(l.name)}<br><span class="price">${fcfa(l.price)}</span></span><span class="qty"><button class="icon" data-act="dec" data-k="${l.kind}" data-id="${l.id}" aria-label="Moins">−</button><b>${l.q}</b><button class="icon" data-act="inc" data-k="${l.kind}" data-id="${l.id}" aria-label="Plus">+</button></span></li>`).join("")}</ul>
<div class="stack"><label>Pays<select data-f="country" data-re>${S.countries.map((x) => opt(x.code, x.name, f.country)).join("")}</select></label>
<fieldset><legend>Livraison</legend><label class="chk"><input type="radio" name="mode" data-f="mode" data-re value="domicile" ${f.mode !== "relais" ? "checked" : ""}> À domicile</label><label class="chk"><input type="radio" name="mode" data-f="mode" data-re value="relais" ${f.mode === "relais" ? "checked" : ""}> Point relais (gratuit)</label></fieldset>
${f.mode === "relais" ? `<label>Point relais<select data-f="relay"><option value="">Choisis…</option>${relays.map((r) => opt(r.id, `${r.city} – ${r.name}`, f.relay)).join("")}</select></label>` : `<label>Adresse<textarea data-f="address" rows="2" maxlength="300">${esc(f.address || "")}</textarea></label>`}
<label>Créneau<select data-f="slot">${SLOTS.map(([v, l]) => opt(v, l, f.slot)).join("")}</select></label>
<div class="row"><input data-f="promo" placeholder="Code promo" value="${esc(f.promo || "")}" aria-label="Code promo"><button type="button" class="btn ghost sm" data-act="apply-promo">Appliquer</button></div>
${S.wallet.voucher_balance > 0 ? `<label class="chk"><input type="checkbox" data-f="useVoucher" data-re ${f.useVoucher ? "checked" : ""}> Utiliser mon bon (${fcfa(S.wallet.voucher_balance)})</label>` : ""}
<label>Paiement<select data-f="pay"><option value="cagnotte" ${f.pay === "cagnotte" ? "selected" : ""}>Cagnotte Sokoa (${fcfa(S.wallet.balance)})</option>${methods.map((m) => opt(m, m, f.pay)).join("")}</select></label></div>
<div class="totals"><p class="row"><span>Sous-total</span><span>${fcfa(t.sub)}</span></p>${t.disc ? `<p class="row"><span>Promo</span><span>−${fcfa(t.disc)}</span></p>` : ""}<p class="row"><span>Livraison</span><span>${t.fee ? fcfa(t.fee) : "Offerte"}</span></p>${t.vb ? `<p class="row"><span>Bon</span><span>−${fcfa(t.vb)}</span></p>` : ""}<p class="row big"><span>Total</span><b>${fcfa(t.total)}</b></p></div>
<button class="btn" data-act="place-order" ${S.busy ? "disabled" : ""}>Commander</button>`);
}
function depositSheet(S) {
  const f = S.form, accs = S.payaccs.filter((a) => a.country === f.dcountry);
  return sheet("Déposer sur ma cagnotte", `<form data-submit="deposit" class="stack"><label>Pays<select data-f="dcountry" data-re>${S.countries.map((x) => opt(x.code, x.name, f.dcountry)).join("")}</select></label>
<label>Envoyer vers<select data-f="daccount">${accs.length ? accs.map((a) => opt(a.id, `${a.method} – ${a.account_name} ${a.account_number}`, f.daccount)).join("") : `<option value="">Aucun compte configuré</option>`}</select></label>
<label>Montant (FCFA)<input data-f="damount" type="number" inputmode="numeric" min="500" step="1" value="${esc(f.damount || "")}"></label>
<label>Capture d'écran du paiement<input data-f="dfile" type="file" accept="image/*"></label><p class="muted">Ton dépôt reste « en attente » jusqu'à validation.</p><button class="btn" ${S.busy ? "disabled" : ""}>Envoyer</button></form>`);
}
function withdrawSheet(S) {
  const f = S.form;
  return sheet("Retirer ma cagnotte", `<form data-submit="withdraw" class="stack"><label>Vers le compte<select data-f="waccount">${S.payouts.length ? S.payouts.map((a) => opt(a.id, `${a.method} ${a.number}`, f.waccount)).join("") : `<option value="">Ajoute d'abord un compte</option>`}</select></label>
<label>Montant (FCFA)<input data-f="wamount" type="number" inputmode="numeric" min="1000" step="1" value="${esc(f.wamount || "")}"></label><p class="muted">Disponible : ${fcfa(S.wallet.balance)}</p><button class="btn" ${S.busy ? "disabled" : ""}>Demander le retrait</button></form>
<form data-submit="payout" class="stack card"><h3>Ajouter un compte</h3><label>Pays<select data-f="pcountry">${S.countries.map((x) => opt(x.code, x.name, f.pcountry)).join("")}</select></label>
<label>Moyen<select data-f="pmethod">${[...new Set(Object.values(PAY_METHODS).flat())].map((m) => opt(m, m, f.pmethod)).join("")}</select></label>
<label>Numéro (chiffres, avec l'indicatif)<input data-f="pnumber" inputmode="numeric" value="${esc(f.pnumber || "")}"></label><button class="btn ghost" ${S.busy ? "disabled" : ""}>Enregistrer</button></form>`);
}

// ---------- Écrans communs ----------
const skeleton = () => `<div class="grid">${"<div class='sk'></div>".repeat(6)}</div>`;
const errorBox = (S) => `<div class="card center"><p>${esc(S.error)}</p><button class="btn" data-act="reload">Réessayer</button></div>`;
export const configView = () => `<main class="auth">${logo(72)}<h1>Sokoa</h1><p class="card">L'appli n'est pas encore reliée à Supabase. Ouvre <b>config.js</b> et colle l'URL du projet et la clé publique (anon).</p></main>`;

export function authView(S) {
  const su = S.authMode === "signup", f = S.form;
  return `<main class="auth">${logo(84)}<h1>Sokoa</h1><p class="tag-line">Le terroir africain, livré chez toi.</p>
<form data-submit="auth" class="card stack" autocomplete="on"><h2>${su ? "Crée ton compte" : "Connecte-toi"}</h2>
<label>Pays<select data-f="dial">${S.countries.map((c) => opt(c.dial, `${c.name} (+${c.dial})`, f.dial || S.countries[0]?.dial)).join("")}</select></label>
<label>Numéro de téléphone<input data-f="phone" type="tel" inputmode="numeric" autocomplete="tel-national" value="${esc(f.phone || "")}" required></label>
${su ? `<label>Ton prénom<input data-f="name" maxlength="80" value="${esc(f.name || "")}" autocomplete="given-name"></label>` : ""}
<label>Mot de passe<input data-f="pw" type="password" minlength="6" autocomplete="${su ? "new-password" : "current-password"}" required></label>
${su ? `<label>Confirme le mot de passe<input data-f="pw2" type="password" minlength="6" autocomplete="new-password" required></label><label>Code d'invitation (facultatif)<input data-f="ref" maxlength="12" value="${esc(f.ref || "")}"></label>` : ""}
<button class="btn" ${S.busy ? "disabled" : ""}>${su ? "Créer mon compte" : "Me connecter"}</button>
<button type="button" class="link" data-act="auth-mode">${su ? "J'ai déjà un compte" : "Je n'ai pas encore de compte"}</button></form></main>`;
}
const nav = (S) => `<nav class="nav" aria-label="Navigation principale">${[["shop", "Boutique", "M5 8h14l-1 12H6zM9 8a3 3 0 016 0"], ["bundles", "Coffrets", "M4 9h16v11H4zM3 6h18v3H3zM12 6v14"], ["track", "Suivi", "M12 21s7-6 7-11a7 7 0 10-14 0c0 5 7 11 7 11zM12 12a2 2 0 100-4"], ["me", "Moi", "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6"]].map(([id, l, d]) => `<button data-tab="${id}" class="${S.tab === id || (id === "me" && S.tab === "admin") ? "on" : ""}" ${S.tab === id ? 'aria-current="page"' : ""}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>${l}</button>`).join("")}</nav>`;

export function view(S) {
  if (!S.configured) return configView();
  if (!S.user) return authView(S) + (S.toast ? `<div class="toast" role="status">${esc(S.toast)}</div>` : "");
  const tabs = { shop: shopView, bundles: bundlesView, track: trackView, me: meView, admin: adminView };
  const body = S.loading ? skeleton() : S.error ? errorBox(S) : tabs[S.tab](S);
  const sheets = { product: productSheet, cart: cartSheet, deposit: depositSheet, withdraw: withdrawSheet };
  const n = cartCount(S);
  return `${S.offline ? `<div class="banner">Hors-ligne : tu vois le catalogue déjà consulté.</div>` : ""}<header class="top">${logo(32)}<b>Sokoa</b><button class="icon" data-act="reload" aria-label="Actualiser">↻</button></header><main id="main">${body}</main>
<button class="fab" data-act="open-cart" aria-label="Panier, ${n} article${n > 1 ? "s" : ""}"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 8h14l-1 12H6zM9 8a3 3 0 016 0"/></svg>${n ? `<span class="badge">${n}</span>` : ""}</button>${nav(S)}${S.sheet ? sheets[S.sheet.type](S) : ""}${S.toast ? `<div class="toast" role="status">${esc(S.toast)}</div>` : ""}`;
}
export const gridOnly = gridHtml;
