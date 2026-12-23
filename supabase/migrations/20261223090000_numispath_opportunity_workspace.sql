-- ADDITIVE ONLY. Apply to EXISTING SWISH backend after owner review; not deployed by the web editor.
-- Existing watched_lots manifests and sales/order ledgers remain unchanged.
begin;
create table if not exists public.numispath_opportunity_workspaces (
 user_id uuid not null references auth.users(id), tenant_id uuid not null references public.tenants(id),
 state jsonb not null default '{"lots":[],"reports":[],"notifications":[],"config":{}}'::jsonb,
 revision bigint not null default 0, updated_at timestamptz not null default now(),
 primary key(user_id,tenant_id), check(jsonb_typeof(state)='object' and octet_length(state::text)<=10000000)
);
alter table public.numispath_opportunity_workspaces enable row level security;
revoke all on public.numispath_opportunity_workspaces from public,anon,authenticated;
grant select on public.numispath_opportunity_workspaces to authenticated;
create policy numispath_opportunity_private_admin_read on public.numispath_opportunity_workspaces for select to authenticated
 using(user_id=auth.uid() and public.swish_can_manage_memberships(tenant_id) and public.swish_can_access_niche(tenant_id,'coins'));
create or replace function public.numispath_save_opportunity_workspace(p_tenant_id uuid,p_state jsonb,p_revision bigint)
returns bigint language plpgsql security definer set search_path=pg_catalog,public as $$
declare v_revision bigint; a jsonb; b jsonb;
begin
 if auth.uid() is null or not public.swish_can_manage_memberships(p_tenant_id) or not public.swish_can_access_niche(p_tenant_id,'coins') then raise exception 'Authorised coin administrator required' using errcode='42501'; end if;
 if p_revision is null or p_revision<0 or jsonb_typeof(p_state) is distinct from 'object' or jsonb_typeof(p_state->'lots') is distinct from 'array' or jsonb_typeof(p_state->'reports') is distinct from 'array' or octet_length(p_state::text)>10000000 then raise exception 'Invalid bounded workspace'; end if;
 if jsonb_array_length(p_state->'lots')>500 or jsonb_array_length(p_state->'reports')>100 then raise exception 'Workspace limit reached'; end if;
 -- Reject overlapping aggregated listing reports atomically. Never insert invented orders into sales.
 for a in select value from jsonb_array_elements(p_state->'reports') loop
  if (a->>'from')::date > (a->>'to')::date or jsonb_array_length(a->'records')>8000 then raise exception 'Invalid report'; end if;
  for b in select value from jsonb_array_elements(p_state->'reports') where value->>'hash'<>a->>'hash' loop
   if a->>'source'=b->>'source' and (a->>'from')::date<=(b->>'to')::date and (b->>'from')::date<=(a->>'to')::date and exists(select 1 from jsonb_array_elements(a->'records') x join jsonb_array_elements(b->'records') y on x->>'itemId'=y->>'itemId') then raise exception 'Overlapping sales reports require reconciliation'; end if;
  end loop;
 end loop;
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text||p_tenant_id::text,0));
 if not exists(select 1 from public.numispath_opportunity_workspaces where user_id=auth.uid() and tenant_id=p_tenant_id) and p_revision<>0 then raise exception 'Workspace changed; reload before saving'; end if;
 insert into public.numispath_opportunity_workspaces(user_id,tenant_id,state,revision) values(auth.uid(),p_tenant_id,p_state,1)
 on conflict(user_id,tenant_id) do update set state=excluded.state,revision=numispath_opportunity_workspaces.revision+1,updated_at=now() where numispath_opportunity_workspaces.revision=p_revision returning revision into v_revision;
 if v_revision is null then raise exception 'Workspace changed on another device; export then reload before saving'; end if;
 return v_revision;
end; $$;
revoke all on function public.numispath_save_opportunity_workspace(uuid,jsonb,bigint) from public,anon;
grant execute on function public.numispath_save_opportunity_workspace(uuid,jsonb,bigint) to authenticated;
commit;
