create extension if not exists pgcrypto;

create table if not exists public.hosts (
  id text primary key,
  name text not null,
  physical_cores integer not null check (physical_cores > 0),
  ram_gb integer not null check (ram_gb > 0),
  cpu_overcommit numeric(4, 2) not null check (cpu_overcommit >= 1),
  vcpu_capacity integer generated always as (floor(physical_cores * cpu_overcommit)::integer) stored
);

create table if not exists public.os_images (
  id text primary key,
  name text not null,
  family text not null check (family in ('Linux', 'Windows')),
  created_at timestamptz not null default now()
);

create table if not exists public.tenants (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.memberships (
  user_id uuid not null references auth.users(id) on delete cascade,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  role text not null check (role in ('tenant', 'admin')),
  created_at timestamptz not null default now(),
  primary key (user_id, tenant_id)
);

create table if not exists public.vms (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  tenant_id uuid not null references public.tenants(id),
  host_id text not null references public.hosts(id),
  image_id text not null references public.os_images(id),
  vcpu integer not null check (vcpu between 1 and 24),
  ram_gb integer not null check (ram_gb between 1 and 32),
  status text not null check (status in ('running', 'stopped', 'terminated')),
  created_at timestamptz not null default now(),
  terminated_at timestamptz
);

create table if not exists public.vm_events (
  id bigint generated always as identity primary key,
  vm_id uuid not null references public.vms(id),
  tenant_id uuid not null references public.tenants(id),
  actor_id uuid references auth.users(id) on delete set null,
  action text not null check (action in ('created', 'started', 'stopped', 'terminated', 'migrated')),
  host_id text references public.hosts(id),
  from_host_id text references public.hosts(id),
  to_host_id text references public.hosts(id),
  occurred_at timestamptz not null default clock_timestamp(),
  metadata jsonb not null default '{}'::jsonb
);

create index if not exists vms_host_status_idx on public.vms (host_id, status);
create index if not exists vms_tenant_created_idx on public.vms (tenant_id, created_at desc);
create index if not exists vm_events_vm_time_idx on public.vm_events (vm_id, occurred_at);
create index if not exists vm_events_tenant_time_idx on public.vm_events (tenant_id, occurred_at desc);

create table if not exists public.system_settings (
  id integer primary key check (id = 1),
  placement_policy text not null check (placement_policy in ('best_fit', 'first_fit')),
  updated_at timestamptz not null default now()
);

insert into public.hosts (id, name, physical_cores, ram_gb, cpu_overcommit) values
  ('host-01', 'Nimbus host 01', 16, 32, 1.5),
  ('host-02', 'Nimbus host 02', 16, 32, 1.5),
  ('host-03', 'Nimbus host 03', 16, 32, 1.5),
  ('host-04', 'Nimbus host 04', 16, 32, 1.5)
on conflict (id) do update set
  name = excluded.name,
  physical_cores = excluded.physical_cores,
  ram_gb = excluded.ram_gb,
  cpu_overcommit = excluded.cpu_overcommit;

insert into public.os_images (id, name, family) values
  ('ubuntu-2404', 'Ubuntu Server 24.04 LTS', 'Linux'),
  ('debian-12', 'Debian 12', 'Linux'),
  ('rocky-9', 'Rocky Linux 9', 'Linux'),
  ('windows-2022', 'Windows Server 2022', 'Windows')
on conflict (id) do update set name = excluded.name, family = excluded.family;

insert into public.tenants (name, slug) values
  ('NimbusLab Operations', 'operations'),
  ('AI Research Lab', 'ai-lab'),
  ('CSE Project Group 3', 'cse-project-3'),
  ('Cloud Computing Lab', 'cloud-lab')
on conflict (slug) do nothing;

insert into public.system_settings (id, placement_policy) values (1, 'best_fit')
on conflict (id) do nothing;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.memberships
    where user_id = auth.uid() and role = 'admin'
  );
$$;

create or replace function public.is_tenant_member(p_tenant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.memberships
    where user_id = auth.uid() and tenant_id = p_tenant_id
  );
$$;

revoke all on function public.is_admin() from public, anon;
revoke all on function public.is_tenant_member(uuid) from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_tenant_member(uuid) to authenticated;

alter table public.hosts enable row level security;
alter table public.os_images enable row level security;
alter table public.tenants enable row level security;
alter table public.memberships enable row level security;
alter table public.vms enable row level security;
alter table public.vm_events enable row level security;
alter table public.system_settings enable row level security;

drop policy if exists "Authenticated users can read hosts" on public.hosts;
create policy "Authenticated users can read hosts" on public.hosts
  for select to authenticated using (true);

drop policy if exists "Authenticated users can read OS images" on public.os_images;
create policy "Authenticated users can read OS images" on public.os_images
  for select to authenticated using (true);

drop policy if exists "Members can read their tenant or admins can read all" on public.tenants;
create policy "Members can read their tenant or admins can read all" on public.tenants
  for select to authenticated using (public.is_admin() or public.is_tenant_member(id));

drop policy if exists "Users can read their memberships" on public.memberships;
create policy "Users can read their memberships" on public.memberships
  for select to authenticated using (user_id = auth.uid() or public.is_admin());

drop policy if exists "Members can read their tenant VMs" on public.vms;
create policy "Members can read their tenant VMs" on public.vms
  for select to authenticated using (public.is_admin() or public.is_tenant_member(tenant_id));

drop policy if exists "Members can read their tenant VM events" on public.vm_events;
create policy "Members can read their tenant VM events" on public.vm_events
  for select to authenticated using (public.is_admin() or public.is_tenant_member(tenant_id));

drop policy if exists "Authenticated users can read system settings" on public.system_settings;
create policy "Authenticated users can read system settings" on public.system_settings
  for select to authenticated using (true);

create or replace function public.prevent_vm_event_mutation()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  raise exception 'VM event records are append-only';
end;
$$;

drop trigger if exists vm_events_immutable on public.vm_events;
create trigger vm_events_immutable
  before update or delete on public.vm_events
  for each row execute function public.prevent_vm_event_mutation();

create or replace function public.host_capacity_snapshot()
returns table (
  id text,
  name text,
  physical_cores integer,
  ram_gb integer,
  cpu_overcommit numeric,
  vcpu_capacity integer,
  used_vcpu integer,
  free_vcpu integer,
  used_ram_gb integer,
  free_ram_gb integer
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  if not public.is_admin() and not exists (
    select 1 from public.memberships where user_id = auth.uid()
  ) then raise exception 'PERMISSION_DENIED: NimbusLab membership is required'; end if;
  return query
  select h.id, h.name, h.physical_cores, h.ram_gb, h.cpu_overcommit,
    h.vcpu_capacity,
    coalesce(sum(v.vcpu) filter (where v.status = 'running'), 0)::integer,
    h.vcpu_capacity - coalesce(sum(v.vcpu) filter (where v.status = 'running'), 0)::integer,
    coalesce(sum(v.ram_gb) filter (where v.status = 'running'), 0)::integer,
    h.ram_gb - coalesce(sum(v.ram_gb) filter (where v.status = 'running'), 0)::integer
  from public.hosts h
  left join public.vms v on v.host_id = h.id
  group by h.id
  order by h.id;
end;
$$;

create or replace function public.create_vm(
  p_name text,
  p_tenant_id uuid,
  p_image_id text,
  p_vcpu integer,
  p_ram_gb integer
)
returns public.vms
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_policy text;
  v_host record;
  v_vm public.vms;
  v_max_free_vcpu integer;
  v_max_free_ram integer;
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  if not (public.is_admin() or public.is_tenant_member(p_tenant_id)) then
    raise exception 'PERMISSION_DENIED: tenant access is not allowed';
  end if;
  if p_vcpu < 1 or p_vcpu > 24 then raise exception 'VALIDATION: vCPU must be between 1 and 24'; end if;
  if p_ram_gb < 1 or p_ram_gb > 32 then raise exception 'VALIDATION: RAM must be between 1 and 32 GB'; end if;
  if char_length(trim(p_name)) not between 1 and 80 then raise exception 'VALIDATION: VM name must be 1 to 80 characters'; end if;
  if not exists (select 1 from public.os_images where id = p_image_id) then
    raise exception 'VALIDATION: selected OS image is not available';
  end if;

  perform 1 from public.hosts order by id for update;
  select placement_policy into v_policy from public.system_settings where id = 1;

  select h.id,
    h.vcpu_capacity - coalesce(sum(v.vcpu) filter (where v.status = 'running'), 0)::integer as free_vcpu,
    h.ram_gb - coalesce(sum(v.ram_gb) filter (where v.status = 'running'), 0)::integer as free_ram_gb
  into v_host
  from public.hosts h
  left join public.vms v on v.host_id = h.id
  group by h.id
  having h.vcpu_capacity - coalesce(sum(v.vcpu) filter (where v.status = 'running'), 0)::integer >= p_vcpu
     and h.ram_gb - coalesce(sum(v.ram_gb) filter (where v.status = 'running'), 0)::integer >= p_ram_gb
  order by
    case when v_policy = 'first_fit' then h.id end asc,
    case when v_policy = 'best_fit' then
      ((h.vcpu_capacity - coalesce(sum(v.vcpu) filter (where v.status = 'running'), 0)::integer - p_vcpu)::numeric / h.vcpu_capacity)
      + ((h.ram_gb - coalesce(sum(v.ram_gb) filter (where v.status = 'running'), 0)::integer - p_ram_gb)::numeric / h.ram_gb)
    end asc,
    h.id asc
  limit 1;

  if v_host.id is null then
    select max(h.vcpu_capacity - coalesce(u.used_vcpu, 0)), max(h.ram_gb - coalesce(u.used_ram_gb, 0))
      into v_max_free_vcpu, v_max_free_ram
    from public.hosts h
    left join (
      select host_id, sum(vcpu)::integer as used_vcpu, sum(ram_gb)::integer as used_ram_gb
      from public.vms where status = 'running' group by host_id
    ) u on u.host_id = h.id;
    if coalesce(v_max_free_ram, 0) < p_ram_gb then
      raise exception 'CAPACITY: no host has % GB free RAM', p_ram_gb;
    elsif coalesce(v_max_free_vcpu, 0) < p_vcpu then
      raise exception 'CAPACITY: no host has % vCPU free', p_vcpu;
    else
      raise exception 'CAPACITY: no single host has both % vCPU and % GB free', p_vcpu, p_ram_gb;
    end if;
  end if;

  insert into public.vms (name, tenant_id, host_id, image_id, vcpu, ram_gb, status)
  values (trim(p_name), p_tenant_id, v_host.id, p_image_id, p_vcpu, p_ram_gb, 'running')
  returning * into v_vm;

  insert into public.vm_events (vm_id, tenant_id, actor_id, action, host_id, metadata)
  values (v_vm.id, v_vm.tenant_id, auth.uid(), 'created', v_vm.host_id, jsonb_build_object('placement_policy', v_policy));
  insert into public.vm_events (vm_id, tenant_id, actor_id, action, host_id)
  values (v_vm.id, v_vm.tenant_id, auth.uid(), 'started', v_vm.host_id);
  return v_vm;
end;
$$;

create or replace function public.apply_vm_action(
  p_vm_id uuid,
  p_action text,
  p_target_host_id text default null
)
returns public.vms
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_vm public.vms;
  v_target record;
  v_old_host text;
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  perform 1 from public.hosts order by id for update;
  select * into v_vm from public.vms where id = p_vm_id for update;
  if not found then raise exception 'NOT_FOUND: VM was not found'; end if;
  if not (public.is_admin() or public.is_tenant_member(v_vm.tenant_id)) then
    raise exception 'PERMISSION_DENIED: tenant access is not allowed';
  end if;

  if p_action = 'stop' then
    if v_vm.status <> 'running' then raise exception 'CONFLICT: only a running VM can be stopped'; end if;
    update public.vms set status = 'stopped' where id = v_vm.id returning * into v_vm;
    insert into public.vm_events (vm_id, tenant_id, actor_id, action, host_id)
    values (v_vm.id, v_vm.tenant_id, auth.uid(), 'stopped', v_vm.host_id);
  elsif p_action = 'start' then
    if v_vm.status <> 'stopped' then raise exception 'CONFLICT: only a stopped VM can be started'; end if;
    select h.id,
      h.vcpu_capacity - coalesce(sum(v.vcpu) filter (where v.status = 'running'), 0)::integer as free_vcpu,
      h.ram_gb - coalesce(sum(v.ram_gb) filter (where v.status = 'running'), 0)::integer as free_ram_gb
    into v_target
    from public.hosts h left join public.vms v on v.host_id = h.id
    where h.id = v_vm.host_id
    group by h.id;
    if v_target.id is null then raise exception 'CAPACITY: assigned host was not found'; end if;
    if v_target.free_vcpu < v_vm.vcpu then
      raise exception 'CAPACITY: assigned host % has only % vCPU free; restart needs %', v_vm.host_id, v_target.free_vcpu, v_vm.vcpu;
    end if;
    if v_target.free_ram_gb < v_vm.ram_gb then
      raise exception 'CAPACITY: assigned host % has only % GB free RAM; restart needs %', v_vm.host_id, v_target.free_ram_gb, v_vm.ram_gb;
    end if;
    update public.vms set status = 'running' where id = v_vm.id returning * into v_vm;
    insert into public.vm_events (vm_id, tenant_id, actor_id, action, host_id)
    values (v_vm.id, v_vm.tenant_id, auth.uid(), 'started', v_vm.host_id);
  elsif p_action = 'migrate' then
    if not public.is_admin() then raise exception 'PERMISSION_DENIED: only admins can migrate VMs'; end if;
    if v_vm.status <> 'running' then raise exception 'CONFLICT: only a running VM can be migrated'; end if;
    if p_target_host_id is null or p_target_host_id = v_vm.host_id then raise exception 'VALIDATION: choose a different target host'; end if;
    select h.id,
      h.vcpu_capacity - coalesce(sum(v.vcpu) filter (where v.status = 'running'), 0)::integer as free_vcpu,
      h.ram_gb - coalesce(sum(v.ram_gb) filter (where v.status = 'running'), 0)::integer as free_ram_gb
    into v_target
    from public.hosts h left join public.vms v on v.host_id = h.id
    where h.id = p_target_host_id
    group by h.id;
    if v_target.id is null then raise exception 'NOT_FOUND: target host was not found'; end if;
    if v_target.free_vcpu < v_vm.vcpu then raise exception 'CAPACITY: target host has only % vCPU free', v_target.free_vcpu; end if;
    if v_target.free_ram_gb < v_vm.ram_gb then raise exception 'CAPACITY: target host has only % GB free RAM', v_target.free_ram_gb; end if;
    v_old_host := v_vm.host_id;
    update public.vms set host_id = p_target_host_id where id = v_vm.id returning * into v_vm;
    insert into public.vm_events (vm_id, tenant_id, actor_id, action, host_id, from_host_id, to_host_id)
    values (v_vm.id, v_vm.tenant_id, auth.uid(), 'migrated', v_vm.host_id, v_old_host, v_vm.host_id);
  elsif p_action = 'terminate' then
    if v_vm.status = 'terminated' then raise exception 'CONFLICT: VM is already terminated'; end if;
    update public.vms set status = 'terminated', terminated_at = clock_timestamp() where id = v_vm.id returning * into v_vm;
    insert into public.vm_events (vm_id, tenant_id, actor_id, action, host_id)
    values (v_vm.id, v_vm.tenant_id, auth.uid(), 'terminated', v_vm.host_id);
  else
    raise exception 'VALIDATION: action must be start, stop, migrate, or terminate';
  end if;
  return v_vm;
end;
$$;

create or replace function public.set_placement_policy(p_policy text)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  if not public.is_admin() then raise exception 'PERMISSION_DENIED: only admins can change placement policy'; end if;
  if p_policy not in ('best_fit', 'first_fit') then raise exception 'VALIDATION: policy must be best_fit or first_fit'; end if;
  update public.system_settings set placement_policy = p_policy, updated_at = clock_timestamp() where id = 1;
  return p_policy;
end;
$$;

revoke all on function public.host_capacity_snapshot() from public;
revoke all on function public.create_vm(text, uuid, text, integer, integer) from public;
revoke all on function public.apply_vm_action(uuid, text, text) from public;
revoke all on function public.set_placement_policy(text) from public;
grant execute on function public.host_capacity_snapshot() to authenticated;
grant execute on function public.create_vm(text, uuid, text, integer, integer) to authenticated;
grant execute on function public.apply_vm_action(uuid, text, text) to authenticated;
grant execute on function public.set_placement_policy(text) to authenticated;

-- RLS controls row visibility; explicit grants keep the REST API least-privilege.
revoke all on public.hosts, public.os_images, public.tenants, public.memberships,
  public.vms, public.vm_events, public.system_settings from public, anon, authenticated;
grant select on public.hosts, public.os_images, public.tenants, public.memberships,
  public.vms, public.vm_events, public.system_settings to authenticated;

revoke all on function public.is_admin() from public, anon;
revoke all on function public.is_tenant_member(uuid) from public, anon;
revoke all on function public.host_capacity_snapshot() from public, anon;
revoke all on function public.create_vm(text, uuid, text, integer, integer) from public, anon;
revoke all on function public.apply_vm_action(uuid, text, text) from public, anon;
revoke all on function public.set_placement_policy(text) from public, anon;
