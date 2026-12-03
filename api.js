// Accès Supabase : clé publique uniquement. Toute écriture sensible passe par des fonctions SQL.
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";

export const configured = !SUPABASE_URL.includes("VOTRE");
export const sb = configured ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;
const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
const MSG = {
  stock_insuffisant: "Stock insuffisant pour un article.", solde_insuffisant: "Solde insuffisant.",
  promo_invalide: "Code promo invalide.", palier_insuffisant: "Un article est réservé à un palier supérieur.",
  adresse_requise: "Indique ton adresse de livraison.", relais_invalide: "Choisis un point relais.",
  panier_vide: "Ton panier est vide.", interdit: "Action réservée à l'administrateur.",
  deja_traite: "Cette demande est déjà traitée.", paiement_non_confirme: "Confirme d'abord le paiement.",
  achat_requis: "Tu pourras noter ce produit après l'avoir reçu.", capture_invalide: "Capture invalide.",
  "Invalid login credentials": "Numéro ou mot de passe incorrect.", "User already registered": "Ce numéro a déjà un compte."
};
export const frErr = (e) => MSG[e?.message] || (navigator.onLine ? "Une erreur est survenue. Réessaie." : "Tu es hors-ligne.");
export const rpc = (fn, args) => sb.rpc(fn, args).then(ok);

export const getSession = () => sb.auth.getSession().then(ok).then((d) => d.session);
export const signIn = (email, password) => sb.auth.signInWithPassword({ email, password }).then(ok);
export const signUp = (email, password, data) => sb.auth.signUp({ email, password, options: { data } }).then(ok);
export const signOut = () => sb.auth.signOut();

// Données publiques, avec repli sur le dernier catalogue consulté si le réseau tombe.
export async function loadPublic() {
  try {
    const [countries, settings, relays, products, bundles, ratings, payaccs] = await Promise.all([
      sb.from("countries").select("*").eq("active", true).order("name").then(ok),
      sb.from("settings").select("*").then(ok),
      sb.from("relay_points").select("*").eq("active", true).then(ok),
      sb.from("products").select("*, producers(name,region,story), product_variants(*)").eq("active", true).order("name").then(ok),
      sb.from("bundles").select("*, bundle_items(qty, product_variants(label, price, products(name)))").eq("active", true).then(ok),
      sb.from("product_ratings").select("*").then(ok),
      sb.from("payment_accounts").select("*").eq("active", true).then(ok)
    ]);
    const d = {
      countries, relays, products, bundles, payaccs,
      settings: Object.fromEntries(settings.map((s) => [s.key, s.value])),
      ratings: Object.fromEntries(ratings.map((r) => [r.product_id, r])), offline: false
    };
    try { localStorage.setItem("sokoa_cache", JSON.stringify(d)); } catch {}
    return d;
  } catch (e) {
    const c = localStorage.getItem("sokoa_cache");
    if (c) return { ...JSON.parse(c), offline: true };
    throw e;
  }
}
export async function loadPrivate(uid) {
  const [profile, wallet, orders, ledger, deposits, withdrawals, payouts, referrals] = await Promise.all([
    sb.from("profiles").select("*").eq("id", uid).single().then(ok),
    sb.from("wallets").select("*").eq("user_id", uid).single().then(ok),
    sb.from("orders").select("*, order_items(*)").eq("user_id", uid).order("created_at", { ascending: false }).then(ok),
    sb.from("wallet_ledger").select("*").eq("user_id", uid).order("id", { ascending: false }).limit(40).then(ok),
    sb.from("deposits").select("*").eq("user_id", uid).order("created_at", { ascending: false }).then(ok),
    sb.from("withdrawals").select("*").eq("user_id", uid).order("created_at", { ascending: false }).then(ok),
    sb.from("payout_accounts").select("*").eq("user_id", uid).then(ok),
    rpc("my_referrals")
  ]);
  return { profile, wallet, orders, ledger, deposits, withdrawals, payouts, referrals };
}
export async function loadAdmin() {
  const [orders, deposits, withdrawals, clients] = await Promise.all([
    sb.from("orders").select("*, profiles(phone), order_items(*)").order("created_at", { ascending: false }).limit(60).then(ok),
    sb.from("deposits").select("*, profiles(phone)").order("created_at", { ascending: false }).limit(60).then(ok),
    sb.from("withdrawals").select("*, profiles(phone)").order("created_at", { ascending: false }).limit(60).then(ok),
    sb.from("profiles").select("id", { count: "exact", head: true }).then((r) => r.count || 0)
  ]);
  return { orders, deposits, withdrawals, clients };
}
export async function uploadProof(uid, file) {
  const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "jpg";
  const path = `${uid}/${crypto.randomUUID()}.${ext}`;
  const r = await sb.storage.from("proofs").upload(path, file, { contentType: file.type });
  if (r.error) throw new Error(r.error.message);
  return path;
}
export const proofUrl = (path) => sb.storage.from("proofs").createSignedUrl(path, 300).then(ok).then((d) => d.signedUrl);
export const addPayout = (row) => sb.from("payout_accounts").insert(row).then(ok);

// Import du catalogue de départ (admin uniquement : protégé par la RLS).
export async function importSeed(SEED) {
  const prods = await sb.from("producers").insert(SEED.producers).select().then(ok);
  const variantIds = {};
  for (const p of SEED.products) {
    const { variants, prod, ...rest } = p;
    const row = await sb.from("products").insert({ ...rest, producer_id: prods[prod].id }).select().single().then(ok);
    const vs = await sb.from("product_variants")
      .insert(variants.map(([label, price, stock]) => ({ product_id: row.id, label, price, stock }))).select().then(ok);
    vs.forEach((v) => { variantIds[p.name + "|" + v.label] = v.id; });
  }
  for (const b of SEED.bundles) {
    const row = await sb.from("bundles").insert({ name: b.name, description: b.description, price: b.price }).select().single().then(ok);
    await sb.from("bundle_items").insert(b.items.map(([n, l, qty]) => ({ bundle_id: row.id, variant_id: variantIds[n + "|" + l], qty }))).then(ok);
  }
}
