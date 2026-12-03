-- =====================================================================
-- Sokoa : schéma Supabase (à coller dans SQL Editor, puis "Run")
-- Montants en FCFA, entiers uniquement. Aucune écriture directe sur
-- cagnotte, journal, commandes, dépôts, retraits, bons, graines :
-- tout passe par des fonctions security definer.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Outils de base ----------
create or replace function public.tier_rank(t text) returns int
language sql immutable as $$
  select case t when 'baobab' then 3 when 'arbuste' then 2 else 1 end
$$;

-- ---------- Tables ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  phone text not null unique check (phone ~ '^[0-9]{8,15}$'),
  full_name text not null default '',
  role text not null default 'client' check (role in ('client','admin')),
  referral_code text not null unique,
  referred_by uuid references public.profiles(id),
  referral_rewarded boolean not null default false,
  seeds int not null default 0 check (seeds >= 0),
  total_spent bigint not null default 0 check (total_spent >= 0),
  tier text not null default 'pousse' check (tier in ('pousse','arbuste','baobab')),
  created_at timestamptz not null default now()
);

create table public.wallets (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  balance int not null default 0 check (balance >= 0),
  voucher_balance int not null default 0 check (voucher_balance >= 0),
  updated_at timestamptz not null default now()
);

create table public.wallet_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id),
  balance_type text not null check (balance_type in ('cagnotte','bon')),
  kind text not null,
  amount int not null check (amount <> 0),
  balance_after int not null,
  ref_id uuid,
  idem_key text not null unique,
  created_at timestamptz not null default now()
);

create table public.settings (
  key text primary key,
  value text not null
);

create table public.countries (
  code text primary key,
  name text not null,
  dial text not null,
  delivery_fee int not null default 0 check (delivery_fee >= 0),
  free_threshold int not null default 0 check (free_threshold >= 0),
  active boolean not null default true
);

create table public.payment_accounts (
  id uuid primary key default gen_random_uuid(),
  country text not null references public.countries(code),
  method text not null,
  account_name text not null,
  account_number text not null,
  active boolean not null default true
);

create table public.producers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  region text not null default '',
  country text not null default '',
  story text not null default '',
  active boolean not null default true
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  producer_id uuid references public.producers(id) on delete set null,
  category text not null,
  name text not null,
  description text not null default '',
  origin_region text not null default '',
  origin_story text not null default '',
  harvest_season text not null default '',
  image_url text,
  organic boolean not null default false,
  min_tier text not null default 'pousse' check (min_tier in ('pousse','arbuste','baobab')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  label text not null,
  price int not null check (price >= 0),
  stock int not null default 0 check (stock >= 0),
  expiry_date date
);

create table public.bundles (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  price int not null check (price >= 0),
  image_url text,
  min_tier text not null default 'pousse' check (min_tier in ('pousse','arbuste','baobab')),
  active boolean not null default true
);

create table public.bundle_items (
  bundle_id uuid not null references public.bundles(id) on delete cascade,
  variant_id uuid not null references public.product_variants(id) on delete cascade,
  qty int not null check (qty between 1 and 20),
  primary key (bundle_id, variant_id)
);

create table public.relay_points (
  id uuid primary key default gen_random_uuid(),
  country text not null references public.countries(code),
  city text not null,
  name text not null,
  address text not null default '',
  active boolean not null default true
);

create table public.promo_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  kind text not null check (kind in ('percent','fixed')),
  value int not null check (value > 0),
  min_order int not null default 0,
  max_uses int,
  uses int not null default 0,
  starts_at timestamptz,
  ends_at timestamptz,
  active boolean not null default true
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  idem_key text not null,
  country text not null references public.countries(code),
  mode text not null check (mode in ('domicile','relais')),
  relay_id uuid references public.relay_points(id),
  slot text not null check (slot in ('matin','apres-midi','soir')),
  address text not null default '',
  pay_method text not null default 'cagnotte',
  payment_status text not null default 'a_confirmer' check (payment_status in ('a_confirmer','paye','rembourse')),
  status text not null default 'recue' check (status in ('recue','emballee','expediee','en_route','livree','annulee')),
  subtotal int not null default 0,
  discount int not null default 0,
  delivery_fee int not null default 0,
  voucher_used int not null default 0,
  total int not null default 0,
  promo_code text,
  seeds_awarded int not null default 0,
  created_at timestamptz not null default now(),
  unique (user_id, idem_key)
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  variant_id uuid references public.product_variants(id) on delete set null,
  bundle_id uuid references public.bundles(id) on delete set null,
  label text not null,
  unit_price int not null,
  qty int not null check (qty > 0)
);

create table public.deposits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  country text not null references public.countries(code),
  account_id uuid references public.payment_accounts(id),
  amount int not null check (amount >= 500),
  proof_path text not null,
  status text not null default 'en_attente' check (status in ('en_attente','valide','refuse')),
  idem_key text not null,
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  unique (user_id, idem_key)
);

create table public.payout_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  country text not null references public.countries(code),
  method text not null,
  number text not null check (number ~ '^[0-9]{8,15}$')
);

create table public.withdrawals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  amount int not null check (amount >= 1000),
  country text not null,
  method text not null,
  number text not null,
  status text not null default 'en_attente' check (status in ('en_attente','paye','refuse')),
  idem_key text not null,
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  unique (user_id, idem_key)
);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  comment text not null default '' check (length(comment) <= 500),
  created_at timestamptz not null default now(),
  unique (user_id, product_id)
);

create table public.activity_log (
  id bigint generated always as identity primary key,
  actor uuid,
  action text not null,
  detail text not null default '',
  created_at timestamptz not null default now()
);

create view public.product_ratings as
  select product_id, round(avg(rating)::numeric, 1) as avg_rating, count(*)::int as n
  from public.reviews group by product_id;

-- ---------- Journal immuable ----------
create or replace function public.block_ledger_change() returns trigger
language plpgsql as $$ begin raise exception 'journal_immuable'; end $$;
create trigger ledger_no_update before update or delete on public.wallet_ledger
  for each row execute function public.block_ledger_change();
create trigger activity_no_update before update or delete on public.activity_log
  for each row execute function public.block_ledger_change();

-- ---------- Aides de sécurité ----------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
$$;

create or replace function public.user_tier() returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select tier from public.profiles where id = auth.uid()), 'pousse')
$$;

create or replace function public.log_activity(p_action text, p_detail text) returns void
language sql security definer set search_path = public as $$
  insert into public.activity_log(actor, action, detail) values (auth.uid(), p_action, left(p_detail, 300))
$$;

-- Mouvement de cagnotte ou de bon (interne, jamais appelé par le navigateur)
create or replace function public.ledger_add(p_user uuid, p_bal text, p_kind text, p_amount int, p_ref uuid, p_key text)
returns void language plpgsql security definer set search_path = public as $$
declare nb int;
begin
  if p_bal = 'cagnotte' then
    update public.wallets set balance = balance + p_amount, updated_at = now()
      where user_id = p_user returning balance into nb;
  else
    update public.wallets set voucher_balance = voucher_balance + p_amount, updated_at = now()
      where user_id = p_user returning voucher_balance into nb;
  end if;
  insert into public.wallet_ledger(user_id, balance_type, kind, amount, balance_after, ref_id, idem_key)
    values (p_user, p_bal, p_kind, p_amount, nb, p_ref, p_key);
end $$;
revoke execute on function public.ledger_add(uuid,text,text,int,uuid,text) from public, anon, authenticated;
revoke execute on function public.log_activity(text,text) from public, anon, authenticated;

-- ---------- Création de compte : le premier devient admin (règle en base) ----------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_role text := 'client'; v_ref uuid; v_code text;
begin
  perform pg_advisory_xact_lock(727);
  if not exists (select 1 from public.profiles) then v_role := 'admin'; end if;
  loop
    v_code := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8));
    exit when not exists (select 1 from public.profiles where referral_code = v_code);
  end loop;
  select id into v_ref from public.profiles
    where referral_code = upper(coalesce(new.raw_user_meta_data->>'referral', ''));
  insert into public.profiles(id, phone, full_name, role, referral_code, referred_by)
    values (new.id, split_part(new.email, '@', 1),
            left(coalesce(new.raw_user_meta_data->>'full_name', ''), 80), v_role, v_code, v_ref);
  insert into public.wallets(user_id) values (new.id);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- RLS ----------
alter table public.profiles enable row level security;
alter table public.wallets enable row level security;
alter table public.wallet_ledger enable row level security;
alter table public.settings enable row level security;
alter table public.countries enable row level security;
alter table public.payment_accounts enable row level security;
alter table public.producers enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.bundles enable row level security;
alter table public.bundle_items enable row level security;
alter table public.relay_points enable row level security;
alter table public.promo_codes enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.deposits enable row level security;
alter table public.payout_accounts enable row level security;
alter table public.withdrawals enable row level security;
alter table public.reviews enable row level security;
alter table public.activity_log enable row level security;

-- Lecture de ses propres données
create policy profiles_read on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy wallets_read on public.wallets for select using (user_id = auth.uid() or public.is_admin());
create policy ledger_read on public.wallet_ledger for select using (user_id = auth.uid() or public.is_admin());
create policy orders_read on public.orders for select using (user_id = auth.uid() or public.is_admin());
create policy items_read on public.order_items for select
  using (exists (select 1 from public.orders o where o.id = order_id));
create policy deposits_read on public.deposits for select using (user_id = auth.uid() or public.is_admin());
create policy withdrawals_read on public.withdrawals for select using (user_id = auth.uid() or public.is_admin());
create policy log_read on public.activity_log for select using (public.is_admin());
create policy promo_admin on public.promo_codes for all using (public.is_admin()) with check (public.is_admin());

-- Comptes de retrait : gérés par le client lui-même
create policy payout_own on public.payout_accounts for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Catalogue : lecture publique (selon palier), écriture admin
create policy settings_read on public.settings for select using (true);
create policy settings_admin on public.settings for all using (public.is_admin()) with check (public.is_admin());
create policy countries_read on public.countries for select using (active or public.is_admin());
create policy countries_admin on public.countries for all using (public.is_admin()) with check (public.is_admin());
create policy relay_read on public.relay_points for select using (active or public.is_admin());
create policy relay_admin on public.relay_points for all using (public.is_admin()) with check (public.is_admin());
create policy payacc_read on public.payment_accounts for select
  using ((active and auth.uid() is not null) or public.is_admin());
create policy payacc_admin on public.payment_accounts for all using (public.is_admin()) with check (public.is_admin());
create policy producers_read on public.producers for select using (active or public.is_admin());
create policy producers_admin on public.producers for all using (public.is_admin()) with check (public.is_admin());
create policy products_read on public.products for select
  using (public.is_admin() or (active and public.tier_rank(min_tier) <= public.tier_rank(public.user_tier())));
create policy products_admin on public.products for all using (public.is_admin()) with check (public.is_admin());
create policy variants_read on public.product_variants for select
  using (exists (select 1 from public.products p where p.id = product_id));
create policy variants_admin on public.product_variants for all using (public.is_admin()) with check (public.is_admin());
create policy bundles_read on public.bundles for select
  using (public.is_admin() or (active and public.tier_rank(min_tier) <= public.tier_rank(public.user_tier())));
create policy bundles_admin on public.bundles for all using (public.is_admin()) with check (public.is_admin());
create policy bitems_read on public.bundle_items for select
  using (exists (select 1 from public.bundles b where b.id = bundle_id));
create policy bitems_admin on public.bundle_items for all using (public.is_admin()) with check (public.is_admin());
create policy reviews_read on public.reviews for select using (true);

-- Privilèges : aucune écriture directe sur les tables sensibles
revoke insert, update, delete on public.profiles, public.wallets, public.wallet_ledger,
  public.orders, public.order_items, public.deposits, public.withdrawals,
  public.reviews, public.activity_log from anon, authenticated;
revoke all on public.promo_codes from anon;
grant select on public.product_ratings to anon, authenticated;

-- ---------- Réglages et pays au lancement ----------
insert into public.settings(key, value) values
  ('whatsapp', '237600000000'),
  ('hours', 'Lun-Sam, 8h-19h'),
  ('tier_arbuste_min', '100000'),
  ('tier_baobab_min', '400000'),
  ('free_discount_pousse', '0'),
  ('free_discount_arbuste', '20'),
  ('free_discount_baobab', '40'),
  ('referral_min_order', '10000'),
  ('referral_bonus', '2000');

insert into public.countries(code, name, dial, delivery_fee, free_threshold) values
  ('CM', 'Cameroun', '237', 1500, 25000),
  ('CI', 'Côte d''Ivoire', '225', 2000, 30000),
  ('SN', 'Sénégal', '221', 2000, 30000),
  ('TG', 'Togo', '228', 1500, 25000),
  ('BJ', 'Bénin', '229', 1500, 25000),
  ('GA', 'Gabon', '241', 2500, 35000);

-- ---------- Fonctions client ----------
create or replace function public.update_profile(p_name text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'auth_required'; end if;
  update public.profiles set full_name = left(trim(coalesce(p_name, '')), 80) where id = auth.uid();
end $$;

create or replace function public.check_promo(p_code text, p_subtotal int) returns int
language plpgsql stable security definer set search_path = public as $$
declare pr record;
begin
  select * into pr from public.promo_codes
    where upper(code) = upper(trim(p_code)) and active
      and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at >= now())
      and (max_uses is null or uses < max_uses) and min_order <= p_subtotal;
  if not found then return 0; end if;
  return least(p_subtotal, case pr.kind when 'percent' then p_subtotal * pr.value / 100 else pr.value end);
end $$;

-- Passer commande : prix, stock, promo, livraison et paiement calculés côté serveur
create or replace function public.place_order(
  p_items jsonb, p_bundles jsonb, p_promo text, p_mode text, p_relay uuid, p_slot text,
  p_address text, p_country text, p_pay text, p_voucher int, p_key text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid(); oid uuid; it jsonb; v record; b record; bi record; c record;
  pr record; w record; pf record;
  sub int := 0; disc int := 0; fee int := 0; vouch int := 0; tot int; q int; thr int; d int;
begin
  if uid is null then raise exception 'auth_required'; end if;
  if p_key is null or length(p_key) < 8 then raise exception 'cle_invalide'; end if;
  select id into oid from public.orders where user_id = uid and idem_key = p_key;
  if found then return oid; end if;
  if p_mode not in ('domicile','relais') or p_slot not in ('matin','apres-midi','soir') then
    raise exception 'choix_invalide'; end if;
  if p_mode = 'domicile' and length(coalesce(trim(p_address), '')) < 5 then raise exception 'adresse_requise'; end if;
  select * into c from public.countries where code = p_country and active;
  if not found then raise exception 'pays_invalide'; end if;
  if p_mode = 'relais' then
    perform 1 from public.relay_points where id = p_relay and country = p_country and active;
    if not found then raise exception 'relais_invalide'; end if;
  end if;

  select * into pf from public.profiles where id = uid for update;
  select * into w from public.wallets where user_id = uid for update;
  oid := gen_random_uuid();
  insert into public.orders(id, user_id, idem_key, country, mode, relay_id, slot, address, pay_method)
    values (oid, uid, p_key, p_country, p_mode, case when p_mode = 'relais' then p_relay end,
            p_slot, left(coalesce(p_address, ''), 300), left(coalesce(p_pay, 'cagnotte'), 40));

  -- Articles à l'unité
  for it in select * from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) loop
    q := (it->>'qty')::int;
    if q is null or q < 1 or q > 99 then raise exception 'quantite_invalide'; end if;
    select pv.id, pv.price, pv.stock, pv.label, pv.product_id, p.name as pname, p.min_tier into v
      from public.product_variants pv join public.products p on p.id = pv.product_id
      where pv.id = (it->>'variant_id')::uuid and p.active for update of pv;
    if not found then raise exception 'produit_introuvable'; end if;
    if public.tier_rank(v.min_tier) > public.tier_rank(pf.tier) then raise exception 'palier_insuffisant'; end if;
    if v.stock < q then raise exception 'stock_insuffisant'; end if;
    update public.product_variants set stock = stock - q where id = v.id;
    insert into public.order_items(order_id, product_id, variant_id, label, unit_price, qty)
      values (oid, v.product_id, v.id, v.pname || ' (' || v.label || ')', v.price, q);
    sub := sub + v.price * q;
  end loop;

  -- Coffrets
  for it in select * from jsonb_array_elements(coalesce(p_bundles, '[]'::jsonb)) loop
    q := (it->>'qty')::int;
    if q is null or q < 1 or q > 20 then raise exception 'quantite_invalide'; end if;
    select * into b from public.bundles where id = (it->>'bundle_id')::uuid and active;
    if not found then raise exception 'coffret_introuvable'; end if;
    if public.tier_rank(b.min_tier) > public.tier_rank(pf.tier) then raise exception 'palier_insuffisant'; end if;
    for bi in select variant_id, qty from public.bundle_items where bundle_id = b.id loop
      perform 1 from public.product_variants where id = bi.variant_id and stock >= bi.qty * q for update;
      if not found then raise exception 'stock_insuffisant'; end if;
      update public.product_variants set stock = stock - bi.qty * q where id = bi.variant_id;
    end loop;
    insert into public.order_items(order_id, bundle_id, label, unit_price, qty)
      values (oid, b.id, b.name, b.price, q);
    sub := sub + b.price * q;
  end loop;
  if sub <= 0 then raise exception 'panier_vide'; end if;

  -- Code promo
  if coalesce(trim(p_promo), '') <> '' then
    select * into pr from public.promo_codes
      where upper(code) = upper(trim(p_promo)) and active
        and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at >= now())
        and (max_uses is null or uses < max_uses) and min_order <= sub for update;
    if not found then raise exception 'promo_invalide'; end if;
    disc := least(sub, case pr.kind when 'percent' then sub * pr.value / 100 else pr.value end);
    update public.promo_codes set uses = uses + 1 where id = pr.id;
  end if;

  -- Livraison : seuil de gratuité abaissé selon le palier
  if p_mode = 'domicile' then
    select coalesce((select value::int from public.settings where key = 'free_discount_' || pf.tier), 0) into d;
    thr := c.free_threshold * (100 - d) / 100;
    if sub - disc < thr then fee := c.delivery_fee; end if;
  end if;

  -- Bon d'achat
  if coalesce(p_voucher, 0) < 0 then raise exception 'bon_invalide'; end if;
  vouch := least(coalesce(p_voucher, 0), w.voucher_balance, sub - disc + fee);
  tot := sub - disc + fee - vouch;

  -- Paiement
  if p_pay = 'cagnotte' then
    if w.balance < tot then raise exception 'solde_insuffisant'; end if;
    if tot > 0 then
      perform public.ledger_add(uid, 'cagnotte', 'achat', -tot, oid, 'ord:' || oid);
    end if;
    update public.orders set payment_status = 'paye' where id = oid;
  elsif tot = 0 then
    update public.orders set payment_status = 'paye' where id = oid;
  end if;
  if vouch > 0 then
    perform public.ledger_add(uid, 'bon', 'bon_utilise', -vouch, oid, 'ordv:' || oid);
  end if;

  update public.orders set subtotal = sub, discount = disc, delivery_fee = fee,
    voucher_used = vouch, total = tot, promo_code = nullif(upper(trim(coalesce(p_promo, ''))), '')
    where id = oid;
  return oid;
end $$;

-- Dépôt : capture envoyée dans le bucket privé "proofs/<uid>/..."
create or replace function public.request_deposit(p_country text, p_account uuid, p_amount int, p_proof text, p_key text)
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); did uuid;
begin
  if uid is null then raise exception 'auth_required'; end if;
  select id into did from public.deposits where user_id = uid and idem_key = p_key;
  if found then return did; end if;
  if split_part(coalesce(p_proof, ''), '/', 1) <> uid::text then raise exception 'capture_invalide'; end if;
  perform 1 from public.payment_accounts where id = p_account and country = p_country and active;
  if not found then raise exception 'compte_invalide'; end if;
  insert into public.deposits(user_id, country, account_id, amount, proof_path, idem_key)
    values (uid, p_country, p_account, p_amount, p_proof, p_key) returning id into did;
  return did;
end $$;

-- Retrait : le montant est mis de côté immédiatement
create or replace function public.request_withdrawal(p_amount int, p_account uuid, p_key text)
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); wid uuid; pa record; w record;
begin
  if uid is null then raise exception 'auth_required'; end if;
  select id into wid from public.withdrawals where user_id = uid and idem_key = p_key;
  if found then return wid; end if;
  select * into pa from public.payout_accounts where id = p_account and user_id = uid;
  if not found then raise exception 'compte_invalide'; end if;
  select * into w from public.wallets where user_id = uid for update;
  if p_amount < 1000 or w.balance < p_amount then raise exception 'solde_insuffisant'; end if;
  wid := gen_random_uuid();
  insert into public.withdrawals(id, user_id, amount, country, method, number, idem_key)
    values (wid, uid, p_amount, pa.country, pa.method, pa.number, p_key);
  perform public.ledger_add(uid, 'cagnotte', 'retrait_reserve', -p_amount, wid, 'wd:' || wid);
  return wid;
end $$;

-- Avis : uniquement après réception
create or replace function public.submit_review(p_product uuid, p_rating int, p_comment text) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'auth_required'; end if;
  perform 1 from public.order_items i join public.orders o on o.id = i.order_id
    where o.user_id = uid and o.status = 'livree' and i.product_id = p_product limit 1;
  if not found then raise exception 'achat_requis'; end if;
  insert into public.reviews(user_id, product_id, rating, comment)
    values (uid, p_product, p_rating, left(coalesce(p_comment, ''), 500))
    on conflict (user_id, product_id) do update set rating = excluded.rating, comment = excluded.comment;
end $$;

-- Liste des filleuls (numéros masqués)
create or replace function public.my_referrals()
returns table(phone_masked text, joined timestamptz, rewarded boolean)
language sql stable security definer set search_path = public as $$
  select '••••' || right(phone, 3), created_at, referral_rewarded
  from public.profiles where referred_by = auth.uid() order by created_at desc
$$;

-- ---------- Fonctions admin ----------
create or replace function public.admin_confirm_payment(p_order uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'interdit'; end if;
  update public.orders set payment_status = 'paye' where id = p_order and payment_status = 'a_confirmer';
  perform public.log_activity('paiement_confirme', p_order::text);
end $$;

create or replace function public.admin_set_order_status(p_order uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
declare o record; pf record; r record; bi record; v_seeds int; goods int; bonus int; new_tier text;
begin
  if not public.is_admin() then raise exception 'interdit'; end if;
  if p_status not in ('recue','emballee','expediee','en_route','livree','annulee') then
    raise exception 'etat_invalide'; end if;
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception 'commande_introuvable'; end if;
  if o.status in ('livree','annulee') then raise exception 'commande_cloturee'; end if;

  if p_status = 'annulee' then
    for r in select * from public.order_items where order_id = o.id loop
      if r.variant_id is not null then
        update public.product_variants set stock = stock + r.qty where id = r.variant_id;
      elsif r.bundle_id is not null then
        for bi in select variant_id, qty from public.bundle_items where bundle_id = r.bundle_id loop
          update public.product_variants set stock = stock + bi.qty * r.qty where id = bi.variant_id;
        end loop;
      end if;
    end loop;
    if o.payment_status = 'paye' and o.total > 0 and o.pay_method = 'cagnotte' then
      perform public.ledger_add(o.user_id, 'cagnotte', 'remboursement', o.total, o.id, 'ordr:' || o.id);
      update public.orders set payment_status = 'rembourse' where id = o.id;
    end if;
    if o.voucher_used > 0 then
      perform public.ledger_add(o.user_id, 'bon', 'bon_rendu', o.voucher_used, o.id, 'ordrv:' || o.id);
    end if;
  elsif p_status = 'livree' then
    if o.payment_status <> 'paye' then raise exception 'paiement_non_confirme'; end if;
    select * into pf from public.profiles where id = o.user_id for update;
    v_seeds := o.total / 1000;
    update public.profiles set seeds = profiles.seeds + v_seeds, total_spent = total_spent + o.total
      where id = o.user_id;
    select case
      when total_spent >= (select value::bigint from public.settings where key = 'tier_baobab_min') then 'baobab'
      when total_spent >= (select value::bigint from public.settings where key = 'tier_arbuste_min') then 'arbuste'
      else 'pousse' end into new_tier from public.profiles where id = o.user_id;
    update public.profiles set tier = new_tier where id = o.user_id;
    update public.orders set seeds_awarded = v_seeds where id = o.id;
    -- Parrainage : première commande livrée d'au moins le seuil réglé
    goods := o.subtotal - o.discount;
    if pf.referred_by is not null and not pf.referral_rewarded
       and goods >= (select value::int from public.settings where key = 'referral_min_order') then
      bonus := (select value::int from public.settings where key = 'referral_bonus');
      update public.profiles set referral_rewarded = true where id = o.user_id;
      perform public.ledger_add(o.user_id, 'bon', 'bon_parrainage', bonus, o.id, 'refc:' || o.id);
      perform public.ledger_add(pf.referred_by, 'bon', 'bon_parrainage', bonus, o.id, 'refp:' || o.id);
    end if;
  end if;
  update public.orders set status = p_status where id = o.id;
  perform public.log_activity('commande_' || p_status, p_order::text);
end $$;

create or replace function public.admin_decide_deposit(p_id uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = public as $$
declare d record;
begin
  if not public.is_admin() then raise exception 'interdit'; end if;
  select * into d from public.deposits where id = p_id for update;
  if not found or d.status <> 'en_attente' then raise exception 'deja_traite'; end if;
  update public.deposits set status = case when p_approve then 'valide' else 'refuse' end, decided_at = now()
    where id = p_id;
  if p_approve then
    perform public.ledger_add(d.user_id, 'cagnotte', 'depot', d.amount, d.id, 'dep:' || d.id);
  end if;
  perform public.log_activity('depot_' || case when p_approve then 'valide' else 'refuse' end, p_id::text);
end $$;

create or replace function public.admin_decide_withdrawal(p_id uuid, p_paid boolean) returns void
language plpgsql security definer set search_path = public as $$
declare x record;
begin
  if not public.is_admin() then raise exception 'interdit'; end if;
  select * into x from public.withdrawals where id = p_id for update;
  if not found or x.status <> 'en_attente' then raise exception 'deja_traite'; end if;
  update public.withdrawals set status = case when p_paid then 'paye' else 'refuse' end, decided_at = now()
    where id = p_id;
  if not p_paid then
    perform public.ledger_add(x.user_id, 'cagnotte', 'retrait_rendu', x.amount, x.id, 'wdr:' || x.id);
  end if;
  perform public.log_activity('retrait_' || case when p_paid then 'paye' else 'refuse' end, p_id::text);
end $$;

-- Droits d'exécution : réservés aux utilisateurs connectés
revoke execute on function public.update_profile(text), public.check_promo(text,int),
  public.place_order(jsonb,jsonb,text,text,uuid,text,text,text,text,int,text),
  public.request_deposit(text,uuid,int,text,text), public.request_withdrawal(int,uuid,text),
  public.submit_review(uuid,int,text), public.my_referrals(),
  public.admin_confirm_payment(uuid), public.admin_set_order_status(uuid,text),
  public.admin_decide_deposit(uuid,boolean), public.admin_decide_withdrawal(uuid,boolean)
  from public, anon;
grant execute on function public.update_profile(text), public.check_promo(text,int),
  public.place_order(jsonb,jsonb,text,text,uuid,text,text,text,text,int,text),
  public.request_deposit(text,uuid,int,text,text), public.request_withdrawal(int,uuid,text),
  public.submit_review(uuid,int,text), public.my_referrals(),
  public.admin_confirm_payment(uuid), public.admin_set_order_status(uuid,text),
  public.admin_decide_deposit(uuid,boolean), public.admin_decide_withdrawal(uuid,boolean)
  to authenticated;
grant execute on function public.is_admin(), public.user_tier(), public.tier_rank(text) to anon, authenticated;

-- ---------- Stockage privé des captures ----------
insert into storage.buckets(id, name, public) values ('proofs', 'proofs', false)
  on conflict (id) do nothing;

create policy proofs_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'proofs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy proofs_select on storage.objects for select to authenticated
  using (bucket_id = 'proofs' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
-- Pas de policy update/delete : une capture envoyée ne peut plus être modifiée.

-- Fin du schéma. Non exécuté ni testé ici : voir README pour les tests manuels.
