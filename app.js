// Point d'entrée : état global, routage simple, délégation d'évènements.
import * as api from "./api.js";
import { view, gridHtml } from "./views.js";
import { makeActions } from "./actions.js";

const saved = (() => { try { return JSON.parse(localStorage.getItem("sokoa_cart")) || {}; } catch { return {}; } })();
const S = {
  configured: api.configured, user: null, profile: null, wallet: null, products: [], bundles: [], countries: [], relays: [], settings: {}, ratings: {}, payaccs: [],
  orders: [], ledger: [], deposits: [], withdrawals: [], payouts: [], referrals: [], adminData: null, tab: "shop", adminTab: "apercu",
  cat: "all", q: "", fBio: false, fStock: false, fOrigin: "", fMax: 0, cart: { v: saved.v || {}, b: saved.b || {} }, sheet: null,
  form: { ref: new URLSearchParams(location.search).get("ref") || "" }, authMode: new URLSearchParams(location.search).get("ref") ? "signup" : "login",
  loading: true, error: "", busy: false, offline: false, toast: "", orderKey: null, promoDiscount: 0, promoCode: ""
};
const app = document.getElementById("app");
let toastTimer;
function render() {
  const y = window.scrollY;
  app.innerHTML = view(S);
  window.scrollTo(0, y);
}
function toast(m) { S.toast = m; render(); clearTimeout(toastTimer); toastTimer = setTimeout(() => { S.toast = ""; render(); }, 3200); }

async function loadAll(silent) {
  if (!silent) { S.loading = true; render(); }
  try {
    Object.assign(S, await api.loadPublic());
    if (S.user) Object.assign(S, await api.loadPrivate(S.user.id));
    S.error = "";
  } catch (e) { S.error = api.frErr(e); }
  S.loading = false; render();
}
const { A, submits } = makeActions(S, { render, toast, loadAll });

document.addEventListener("click", (e) => {
  const tab = e.target.closest("[data-tab]");
  if (tab) { S.tab = tab.dataset.tab; S.sheet = null; window.scrollTo(0, 0); return render(); }
  const s = e.target.closest("button[data-s]");
  if (s) { S[s.dataset.s] = s.dataset.v; return render(); }
  const el = e.target.closest("[data-act]");
  if (!el || !A[el.dataset.act]) return;
  Promise.resolve(A[el.dataset.act](el, e)).then(() => { if (!S.busy) render(); });
});
document.addEventListener("submit", (e) => {
  const f = e.target.closest("[data-submit]");
  if (!f) return;
  e.preventDefault();
  submits[f.dataset.submit]?.(f, e);
});
document.addEventListener("input", (e) => {
  const t = e.target;
  if (t.matches("[data-search]")) { S.q = t.value; const g = document.getElementById("grid"); if (g) g.innerHTML = gridHtml(S); return; }
  if (t.dataset.f && t.type !== "file" && t.tagName !== "SELECT" && t.type !== "checkbox" && t.type !== "radio") S.form[t.dataset.f] = t.value;
});
document.addEventListener("change", (e) => {
  const t = e.target;
  if (t.dataset.s) { S[t.dataset.s] = t.type === "checkbox" ? t.checked : t.dataset.num !== undefined ? Number(t.value) : t.value; return render(); }
  if (!t.dataset.f) return;
  S.form[t.dataset.f] = t.type === "checkbox" ? t.checked : t.type === "file" ? t.files[0] : t.value;
  if (t.dataset.f === "dcountry") S.form.daccount = ""; // le compte dépend du pays
  if (t.dataset.re) { if (t.dataset.f === "country") { S.form.relay = ""; S.form.pay = "cagnotte"; } render(); }
});
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && S.sheet) { S.sheet = null; render(); } });
addEventListener("online", () => loadAll(true));

(async function init() {
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(() => {});
  if (!api.configured) return render();
  try { S.user = (await api.getSession())?.user || null; } catch {}
  await loadAll();
})();
