alter table public.moto_payment_push add column oil_enabled boolean not null default false;

create table public.moto_oil_push_runs (
  user_id uuid not null references auth.users(id) on delete cascade,
  vehicle_id text not null check (char_length(vehicle_id) between 1 and 128),
  cycle text not null check (cycle ~ '^[a-f0-9]{64}$'),
  stage text not null check (stage in ('near','due')),
  outcome text not null default 'claimed' check (outcome in ('claimed','submitted','expired','failed')),
  primary key(user_id,vehicle_id,cycle,stage)
);
alter table public.moto_oil_push_runs enable row level security;
revoke all on public.moto_oil_push_runs from public,anon,authenticated;
grant select,insert,update,delete on public.moto_oil_push_runs to service_role;

create function public.moto_oil_targets(p_after uuid)
returns table(user_id uuid,subscription jsonb,version bigint,garage jsonb,journeys jsonb)
language sql stable security invoker set search_path = '' as $$
  select p.user_id,p.subscription,c.version,
    (select coalesce(jsonb_agg(jsonb_build_object(
      'id',v->'id','mo',jsonb_build_object('km',v->'mo'->'km','oilOdometer',v->'mo'->'oilOdometer'),
      'iv',jsonb_build_object('Aceite de motor',v->'iv'->'Aceite de motor'),
      'm',(select coalesce(jsonb_agg(jsonb_build_object(
        'id',m->'id','c',m->'c','f',m->'f','km',m->'km','int',m->'int')),'[]'::jsonb)
        from jsonb_array_elements(case when jsonb_typeof(v->'m')='array' then v->'m' else '[]'::jsonb end) m)
    )),'[]'::jsonb) from jsonb_array_elements(case when jsonb_typeof(c.data->'vehicles')='array'
      then c.data->'vehicles' else '[]'::jsonb end) v),
    (select coalesce(jsonb_object_agg(day,jsonb_build_object('km',j->'km','vehicleId',j->'vehicleId')),'{}'::jsonb)
      from jsonb_each(case when jsonb_typeof(c.data->'k')='object' then c.data->'k' else '{}'::jsonb end) as entry(day,j))
  from public.moto_payment_push p join public.cuentas c on c.id=p.user_id
  where p.oil_enabled and (p_after is null or p.user_id>p_after)
    and c.data ? 'vehicles' and c.data ? 'k'
  order by p.user_id limit 100
$$;

create function public.moto_oil_claim(p_user uuid,p_version bigint,p_endpoint text,p_vehicle text,p_cycle text,p_stage text)
returns boolean language sql security invoker set search_path = '' as $$
  with claimed as (
    insert into public.moto_oil_push_runs(user_id,vehicle_id,cycle,stage)
    select p.user_id,p_vehicle,p_cycle,p_stage
    from public.moto_payment_push p join public.cuentas c on c.id=p.user_id
    where p.user_id=p_user and p.oil_enabled and c.version=p_version and p.subscription->>'endpoint'=p_endpoint
    and (p_stage='due' or not exists (
      select 1 from public.moto_oil_push_runs r
      where r.user_id=p_user and r.vehicle_id=p_vehicle and r.cycle=p_cycle and r.stage='due'
    ))
    on conflict do nothing returning 1
  )
  select exists(select 1 from claimed)
$$;
revoke all on function public.moto_oil_targets(uuid),public.moto_oil_claim(uuid,bigint,text,text,text,text) from public,anon,authenticated;
grant execute on function public.moto_oil_targets(uuid),public.moto_oil_claim(uuid,bigint,text,text,text,text) to service_role;
