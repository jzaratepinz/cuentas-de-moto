-- Additive: no changes to the financial records, sync RPC, or existing RLS policies.
create table public.moto_payment_push (
  user_id uuid primary key references auth.users(id) on delete cascade,
  subscription jsonb not null check (jsonb_typeof(subscription) = 'object' and octet_length(subscription::text)<=3000),
  show_amount boolean not null default false,
  enrolled_at timestamptz not null default now()
);
create unique index moto_payment_unique_endpoint on public.moto_payment_push ((subscription->>'endpoint'));
alter table public.moto_payment_push enable row level security;
revoke all on public.moto_payment_push from public,anon,authenticated;
grant select,insert,update,delete on public.moto_payment_push to authenticated,service_role;
create policy moto_payment_push_own on public.moto_payment_push for all to authenticated
  using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);

create table public.moto_payment_push_runs (
  user_id uuid references auth.users(id) on delete cascade,
  reminder_on date not null,
  outcome text not null default 'claimed' check (outcome in ('claimed','submitted','expired','failed')),
  primary key (user_id,reminder_on)
);
alter table public.moto_payment_push_runs enable row level security;
revoke all on public.moto_payment_push_runs from public,anon,authenticated;
grant select,insert,update,delete on public.moto_payment_push_runs to service_role;

create function public.moto_payment_targets(p_date date,p_after uuid)
returns table(user_id uuid,subscription jsonb,show_amount boolean,version bigint,budget jsonb)
language sql stable security definer set search_path = '' as $$
  select p.user_id,p.subscription,p.show_amount,c.version,c.data->'b'
  from public.moto_payment_push p join public.cuentas c on c.id=p.user_id
  where (p_after is null or p.user_id>p_after)
    and c.data ? 'b'
    and not exists(select 1 from public.moto_payment_push_runs r where r.user_id=p.user_id and r.reminder_on=p_date)
  order by p.user_id limit 100
$$;

create function public.moto_payment_claim(p_user uuid,p_date date,p_version bigint,p_endpoint text,p_show_amount boolean)
returns boolean
language sql security definer set search_path = '' as $$
  with claimed as (
    insert into public.moto_payment_push_runs(user_id,reminder_on)
    select p.user_id,p_date from public.moto_payment_push p join public.cuentas c on c.id=p.user_id
    where p.user_id=p_user and c.version=p_version and p.subscription->>'endpoint'=p_endpoint
      and p.show_amount=p_show_amount
    on conflict do nothing returning 1
  )
  select exists(select 1 from claimed)
$$;

revoke all on function public.moto_payment_targets(date,uuid) from public,anon,authenticated;
revoke all on function public.moto_payment_claim(uuid,date,bigint,text,boolean) from public,anon,authenticated;
grant execute on function public.moto_payment_targets(date,uuid) to service_role;
grant execute on function public.moto_payment_claim(uuid,date,bigint,text,boolean) to service_role;
