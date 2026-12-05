create table public.delizio_staff (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','counter','kitchen'))
);

create table public.delizio_menu (
  id int primary key check (id = 1),
  version int not null check (version > 0),
  catalog jsonb not null,
  changed_by uuid,
  updated_at timestamptz default now()
);

create table public.delizio_orders (
  attempt uuid primary key,
  tracking uuid not null unique,
  ref text not null unique,
  created_at timestamptz not null default now(),
  receipt jsonb not null,
  status text not null,
  paid boolean not null default false,
  events jsonb not null
);

alter table public.delizio_staff enable row level security;
alter table public.delizio_menu enable row level security;
alter table public.delizio_orders enable row level security;
revoke all on public.delizio_staff, public.delizio_menu, public.delizio_orders from anon, authenticated;
grant select on public.delizio_staff to service_role;
grant select, insert, update on public.delizio_menu, public.delizio_orders to service_role;

-- The edge function reprices against a specific catalogue version. Lock that
-- version until the receipt is committed, serializing simultaneous checkout retries.
create function public.delizio_place(expected int, document jsonb)
returns public.delizio_orders language plpgsql set search_path='' as $$
declare
  current_version int;
  result public.delizio_orders;
begin
  select version into current_version from public.delizio_menu where id=1 for update;
  select * into result from public.delizio_orders where attempt=(document->>'key')::uuid;
  if found then return result; end if;
  if current_version is distinct from expected then raise exception 'stale catalogue'; end if;
  insert into public.delizio_orders(attempt,tracking,ref,receipt,status,events)
    values ((document->>'key')::uuid,(document->>'token')::uuid,document->>'ref',
            document-'events'-'status'-'paid'-'key'-'token',document->>'status',document->'events')
    returning * into result;
  return result;
end;
$$;
revoke all on function public.delizio_place(int,jsonb) from public,anon,authenticated;
grant execute on function public.delizio_place(int,jsonb) to service_role;
