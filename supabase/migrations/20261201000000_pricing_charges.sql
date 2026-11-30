-- ============================================================================
-- Admin-controlled consumer pricing: platform fee, service charge, safety /
-- insurance fee, GST and any custom charge. New bookings use these values;
-- existing bookings keep the amounts they were created with.
-- ============================================================================

create table if not exists public.pricing_charges (
  code        text primary key check (code ~ '^[a-z0-9_]{2,40}$'),
  label       text not null check (length(trim(label)) between 2 and 60),
  kind        text not null check (kind in ('percent', 'flat')),
  value       numeric(10,2) not null default 0 check (value >= 0),
  -- 'base'    = charge is calculated on the slot price only
  -- 'running' = calculated on slot price + every charge above it (use for GST)
  apply_on    text not null default 'base' check (apply_on in ('base', 'running')),
  enabled     boolean not null default true,
  sort_order  integer not null default 100,
  is_core     boolean not null default false,
  updated_at  timestamptz not null default now(),
  check (kind <> 'percent' or value <= 100),
  check (kind <> 'flat' or value <= 5000)
);

alter table public.pricing_charges enable row level security;
drop policy if exists "pricing charges readable" on public.pricing_charges;
create policy "pricing charges readable" on public.pricing_charges
  for select to anon, authenticated using (true);
revoke insert, update, delete on public.pricing_charges from anon, authenticated;
grant select on public.pricing_charges to anon, authenticated;

-- Defaults mirror today's behaviour exactly (5% platform fee, 18% GST on top).
insert into public.pricing_charges (code, label, kind, value, apply_on, enabled, sort_order, is_core) values
  ('platform_fee',   'Platform fee',            'percent', 5,  'base',    true,  10,  true),
  ('service_charge', 'Service charge',          'percent', 0,  'base',    false, 20,  true),
  ('safety_fee',     'Safety & insurance fee',  'flat',    0,  'base',    false, 30,  true),
  ('gst',            'GST',                     'percent', 18, 'running', true,  900, true)
on conflict (code) do nothing;

alter table public.bookings add column if not exists fee_breakdown jsonb;

-- The one place the price is calculated. Returns:
-- { items:[{code,label,kind,value,amount}], platform_fee, gst, fees_total, total }
create or replace function public.compute_fees(p_base integer)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  c record;
  v_running numeric := greatest(coalesce(p_base, 0), 0);
  v_amount integer;
  v_items jsonb := '[]'::jsonb;
  v_pf integer := 0;
  v_gst integer := 0;
  v_fees integer := 0;
begin
  for c in select * from public.pricing_charges where enabled order by sort_order, code loop
    v_amount := round(
      case c.kind
        when 'percent' then (case c.apply_on when 'base' then greatest(coalesce(p_base, 0), 0) else v_running end) * c.value / 100.0
        else c.value
      end)::integer;
    if v_amount > 0 then
      v_items := v_items || jsonb_build_object('code', c.code, 'label', c.label,
                   'kind', c.kind, 'value', c.value, 'amount', v_amount);
      v_running := v_running + v_amount;
      v_fees := v_fees + v_amount;
      if c.code = 'platform_fee' then v_pf := v_amount; end if;
      if c.code = 'gst' then v_gst := v_amount; end if;
    end if;
  end loop;
  return jsonb_build_object('items', v_items, 'platform_fee', v_pf, 'gst', v_gst,
                            'fees_total', v_fees, 'total', greatest(coalesce(p_base, 0), 0) + v_fees);
end $$;
grant execute on function public.compute_fees(integer) to anon, authenticated;

-- ---------------------------------------------------------------- admin RPCs
create or replace function public.admin_save_pricing_charge(
  p_code text, p_label text, p_kind text, p_value numeric,
  p_apply_on text, p_enabled boolean, p_sort_order integer default null
) returns public.pricing_charges
language plpgsql security definer set search_path = public as $$
declare r public.pricing_charges;
begin
  if not public.is_admin() then raise exception 'NOT_ADMIN'; end if;
  insert into public.pricing_charges (code, label, kind, value, apply_on, enabled, sort_order, is_core)
  values (lower(trim(p_code)), trim(p_label), p_kind, p_value, p_apply_on, p_enabled,
          coalesce(p_sort_order, 100), false)
  on conflict (code) do update
    set label = excluded.label, kind = excluded.kind, value = excluded.value,
        apply_on = excluded.apply_on, enabled = excluded.enabled,
        sort_order = coalesce(p_sort_order, public.pricing_charges.sort_order),
        updated_at = now()
  returning * into r;
  insert into public.admin_audit_log (admin_id, action, target_table, target_id, details)
  values (auth.uid(), 'pricing.save', 'pricing_charges', r.code,
          jsonb_build_object('label', r.label, 'kind', r.kind, 'value', r.value,
                             'apply_on', r.apply_on, 'enabled', r.enabled));
  return r;
end $$;
grant execute on function public.admin_save_pricing_charge(text,text,text,numeric,text,boolean,integer) to authenticated;

create or replace function public.admin_delete_pricing_charge(p_code text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'NOT_ADMIN'; end if;
  delete from public.pricing_charges where code = p_code and not is_core;
  if not found then raise exception 'CANNOT_DELETE_CORE_CHARGE'; end if;
  insert into public.admin_audit_log (admin_id, action, target_table, target_id, details)
  values (auth.uid(), 'pricing.delete', 'pricing_charges', p_code, '{}'::jsonb);
end $$;
grant execute on function public.admin_delete_pricing_charge(text) to authenticated;

-- ------------------------------------------- make create_booking use the table
-- Patches the LIVE function in place so nothing else in it (coupons, points,
-- walk-ins) is disturbed. Aborts without changes if the expected lines moved.
do $patch$
declare
  d text;
  a1 text := 'v_platform_fee := round(v_base_price * 0.05);';
  a2 text := 'v_gst := round((v_base_price + v_platform_fee) * 0.18);';
  a3 text := 'v_total := v_base_price + v_platform_fee + v_gst;';
  a4 text := 'v_platform_fee    integer;';
  a5 text := 'returning * into v_booking;';
begin
  select pg_get_functiondef(p.oid) into d
  from pg_proc p where p.proname = 'create_booking' and p.pronamespace = 'public'::regnamespace
  order by length(pg_get_functiondef(p.oid)) desc limit 1;

  if d is null then raise exception 'create_booking not found'; end if;
  if d like '%compute_fees%' then return; end if;  -- already patched
  if position(a1 in d) = 0 or position(a2 in d) = 0 or position(a3 in d) = 0
     or position(a4 in d) = 0 or position(a5 in d) = 0 then
    raise exception 'create_booking has an unexpected shape; not patching. Send it to Claude.';
  end if;

  d := replace(d, a4, a4 || E'\n  v_fees jsonb;');
  d := replace(d, a1, 'v_fees := public.compute_fees(v_base_price);' || E'\n    ' ||
                      'v_platform_fee := (v_fees->>''platform_fee'')::integer;');
  d := replace(d, a2, 'v_gst := (v_fees->>''gst'')::integer;');
  d := replace(d, a3, 'v_total := (v_fees->>''total'')::integer;');
  d := replace(d, a5, a5 || E'\n\n  if not v_is_walkin then\n' ||
    E'    update public.bookings set fee_breakdown = v_fees->''items'' where id = v_booking.id\n' ||
    E'    returning * into v_booking;\n  end if;');
  execute d;
end
$patch$;
