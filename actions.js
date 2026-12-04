// Actions : chaque action serveur est protégée contre le double clic (guard) et rejouable (clé d'idempotence).
import * as api from "./api.js";
import { totals } from "./views.js";
import { SEED } from "./data.js";

export function makeActions(S, X) {
  const saveCart = () => { S.promoDiscount = 0; S.promoCode = ""; localStorage.setItem("sokoa_cart", JSON.stringify(S.cart)); };
  const guard = (fn) => async (el, ev) => {
    if (S.busy) return;
    S.busy = true; X.render();
    try { await fn(el, ev); } catch (e) { X.toast(api.frErr(e)); } finally { S.busy = false; X.render(); }
  };
  const refresh = async () => {
    await X.loadAll(true);
    if (S.profile?.role === "admin" && S.tab === "admin") S.adminData = await api.loadAdmin();
  };
  const cartMap = (k) => (k === "b" ? S.cart.b : S.cart.v);
  const stockOf = (id) => { for (const p of S.products) { const v = p.product_variants.find((x) => x.id === id); if (v) return v.stock; } return 0; };
  const digits = (s) => String(s || "").replace(/\D/g, "");

  const A = {
    close: () => { S.sheet = null; },
    reload: guard(async () => { S.error = ""; await refresh(); }),
    "auth-mode": () => { S.authMode = S.authMode === "login" ? "signup" : "login"; },
    logout: guard(async () => { await api.signOut(); Object.assign(S, { user: null, profile: null, wallet: null, orders: [], sheet: null, tab: "shop", form: {} }); }),
    "open-product": (el) => { S.sheet = { type: "product", id: el.dataset.id }; S.form = {}; },
    "open-cart": () => {
      const c = S.countries.find((x) => S.profile.phone.startsWith(x.dial));
      S.form = { ...S.form, country: S.form.country || c?.code || S.countries[0]?.code, mode: S.form.mode || "domicile", slot: S.form.slot || "matin", pay: S.form.pay || "cagnotte" };
      S.sheet = { type: "cart" };
    },
    "add-v": (el) => { const id = el.dataset.id; if ((S.cart.v[id] || 0) < Math.min(stockOf(id), 99)) S.cart.v[id] = (S.cart.v[id] || 0) + 1; else X.toast("Stock maximum atteint."); saveCart(); X.toast("Ajouté au panier"); },
    "add-b": (el) => { const id = el.dataset.id; S.cart.b[id] = Math.min((S.cart.b[id] || 0) + 1, 20); saveCart(); X.toast("Ajouté au panier"); },
    inc: (el) => { const m = cartMap(el.dataset.k), id = el.dataset.id; const max = el.dataset.k === "b" ? 20 : Math.min(stockOf(id), 99); if (m[id] < max) m[id]++; saveCart(); },
    dec: (el) => { const m = cartMap(el.dataset.k), id = el.dataset.id; m[id]--; if (m[id] <= 0) delete m[id]; saveCart(); },
    "apply-promo": guard(async () => {
      const code = (S.form.promo || "").trim(), t = totals(S);
      const d = code ? await api.rpc("check_promo", { p_code: code, p_subtotal: t.sub }) : 0;
      S.promoDiscount = d; S.promoCode = d > 0 ? code : "";
      X.toast(d > 0 ? "Code appliqué" : "Code invalide ou non applicable");
    }),
    "place-order": guard(async () => {
      const t = totals(S), f = S.form;
      if (!t.L.length) throw new Error("panier_vide");
      if (f.mode === "relais" && !f.relay) throw new Error("relais_invalide");
      if (f.mode !== "relais" && (f.address || "").trim().length < 5) throw new Error("adresse_requise");
      if (!S.orderKey) S.orderKey = crypto.randomUUID(); // même clé si on réessaie après une coupure
      await api.rpc("place_order", {
        p_items: t.L.filter((l) => l.kind === "v").map((l) => ({ variant_id: l.id, qty: l.q })),
        p_bundles: t.L.filter((l) => l.kind === "b").map((l) => ({ bundle_id: l.id, qty: l.q })),
        p_promo: S.promoCode || null, p_mode: f.mode === "relais" ? "relais" : "domicile", p_relay: f.mode === "relais" ? f.relay : null,
        p_slot: f.slot, p_address: f.mode === "relais" ? "" : f.address, p_country: f.country, p_pay: f.pay, p_voucher: t.vb, p_key: S.orderKey
      });
      S.cart = { v: {}, b: {} }; saveCart(); S.orderKey = null; S.sheet = null; S.tab = "track"; S.form = {};
      await refresh(); X.toast("Commande envoyée");
    }),
    "open-deposit": () => { S.form = { dcountry: S.countries[0]?.code, depKey: crypto.randomUUID() }; S.sheet = { type: "deposit" }; },
    "open-withdraw": () => { S.form = { wKey: crypto.randomUUID(), pcountry: S.countries[0]?.code, pmethod: "MTN MoMo" }; S.sheet = { type: "withdraw" }; },
    "copy-ref": async (el) => { try { await navigator.clipboard.writeText(el.dataset.v); X.toast("Lien copié"); } catch { X.toast(el.dataset.v); } },
    "go-admin": guard(async () => { S.tab = "admin"; S.adminData = await api.loadAdmin(); }),
    "confirm-pay": guard(async (el) => { await api.rpc("admin_confirm_payment", { p_order: el.dataset.id }); await refresh(); }),
    "set-status": guard(async (el) => { await api.rpc("admin_set_order_status", { p_order: el.dataset.id, p_status: el.dataset.status }); await refresh(); }),
    dep: guard(async (el) => { await api.rpc("admin_decide_deposit", { p_id: el.dataset.id, p_approve: el.dataset.v === "1" }); await refresh(); }),
    wd: guard(async (el) => { await api.rpc("admin_decide_withdrawal", { p_id: el.dataset.id, p_paid: el.dataset.v === "1" }); await refresh(); }),
    "view-proof": async (el) => {
      const w = window.open("", "_blank"); // ouvert tout de suite pour ne pas être bloqué
      try { const u = await api.proofUrl(el.dataset.path); if (w) w.location = u; } catch (e) { if (w) w.close(); X.toast(api.frErr(e)); }
    },
    "import-seed": guard(async () => { await api.importSeed(SEED); await refresh(); X.toast("Catalogue importé"); })
  };

  // Formulaires
  const submits = {
    auth: guard(async () => {
      const f = S.form, su = S.authMode === "signup";
      const dial = f.dial || S.countries[0]?.dial;
      const num = dial + digits(f.phone).replace(/^0+/, "");
      if (!/^\d{8,15}$/.test(num)) throw new Error("Numéro invalide");
      if ((f.pw || "").length < 6) throw new Error("Mot de passe trop court (6 caractères minimum).");
      const email = `${num}@gmail.com`;
      if (su) {
        if (f.pw !== f.pw2) throw new Error("Les mots de passe ne correspondent pas.");
        const r = await api.signUp(email, f.pw, { full_name: (f.name || "").trim(), referral: (f.ref || "").trim().toUpperCase() });
        if (!r.session) await api.signIn(email, f.pw);
      } else await api.signIn(email, f.pw);
      S.user = (await api.getSession()).user; S.form = {};
      await X.loadAll();
    }),
    review: guard(async (el) => {
      await api.rpc("submit_review", { p_product: el.dataset.id, p_rating: Number(S.form.rating || 5), p_comment: S.form.comment || "" });
      S.sheet = null; await refresh(); X.toast("Merci pour ton avis");
    }),
    deposit: guard(async () => {
      const f = S.form, file = f.dfile, amount = Number(f.damount);
      if (!Number.isInteger(amount) || amount < 500) throw new Error("Montant minimum : 500 FCFA.");
      const acc = f.daccount || S.payaccs.find((a) => a.country === f.dcountry)?.id;
      if (!acc) throw new Error("Aucun compte de paiement disponible pour ce pays.");
      if (!file || !file.type.startsWith("image/") || file.size > 5 * 1024 * 1024) throw new Error("Ajoute une capture (image de 5 Mo maximum).");
      const path = await api.uploadProof(S.user.id, file);
      await api.rpc("request_deposit", { p_country: f.dcountry, p_account: acc, p_amount: amount, p_proof: path, p_key: f.depKey });
      S.sheet = null; await refresh(); X.toast("Dépôt envoyé, en attente de validation");
    }),
    withdraw: guard(async () => {
      const f = S.form, amount = Number(f.wamount);
      if (!Number.isInteger(amount) || amount < 1000) throw new Error("Montant minimum : 1 000 FCFA.");
      const wacc = f.waccount || S.payouts[0]?.id;
      if (!wacc) throw new Error("Ajoute d'abord un compte de retrait.");
      await api.rpc("request_withdrawal", { p_amount: amount, p_account: wacc, p_key: f.wKey });
      S.sheet = null; await refresh(); X.toast("Retrait demandé");
    }),
    payout: guard(async () => {
      const f = S.form, n = digits(f.pnumber);
      if (!/^\d{8,15}$/.test(n)) throw new Error("Numéro invalide (chiffres, avec l'indicatif).");
      await api.addPayout({ user_id: S.user.id, country: f.pcountry, method: f.pmethod, number: n });
      S.payouts = (await api.loadPrivate(S.user.id)).payouts; S.form.pnumber = ""; X.toast("Compte enregistré");
    })
  };
  return { A, submits };
}
