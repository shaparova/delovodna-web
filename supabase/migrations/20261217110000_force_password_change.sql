alter table public.dms_profiles
  add column if not exists must_change_password boolean not null default false;
grant update (must_change_password) on public.dms_profiles to service_role;

create or replace function public.dms_active_role() returns text
language sql stable security definer set search_path = '' as $$
  select role from public.dms_profiles where id = auth.uid() and status = 'активен'
    and not must_change_password
    and coalesce(auth.jwt()->'app_metadata'->>'force_password_change','false') <> 'true'
$$;
revoke all on function public.dms_active_role() from public, anon;
grant execute on function public.dms_active_role() to authenticated;

create or replace function public.dms_get_state() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me public.dms_profiles; result jsonb;
begin
  if coalesce(auth.jwt()->'app_metadata'->>'force_password_change','false') = 'true'
     or exists (select 1 from public.dms_profiles where id = auth.uid() and must_change_password) then
    raise exception 'Password change required' using errcode = '42501';
  end if;
  select * into me from public.dms_profiles where id = auth.uid() and status = 'активен';
  if not found then raise exception 'Active profile required' using errcode = '42501'; end if;
  select jsonb_build_object('revision',s.revision,'documents',s.documents,'versions',s.versions,
    'workflowHistory',s.workflow_history,'currentUser',public.dms_profile_json(me),
    'users',coalesce((select jsonb_agg(public.dms_profile_json(p) order by p.created_at,p.id)
                       from public.dms_profiles p),'[]'::jsonb))
  into result from public.dms_state s where singleton;
  return result;
end $$;
revoke all on function public.dms_get_state() from public, anon;
grant execute on function public.dms_get_state() to authenticated;

-- Keep the original write validator private; the wrapper also gates forced password changes.
alter function public.dms_save_state(bigint,jsonb,jsonb,jsonb) rename to dms_save_state_unchecked;
revoke all on function public.dms_save_state_unchecked(bigint,jsonb,jsonb,jsonb) from public, anon, authenticated;
create function public.dms_save_state(p_revision bigint, p_documents jsonb, p_versions jsonb, p_workflow_history jsonb)
returns bigint language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(auth.jwt()->'app_metadata'->>'force_password_change','false') = 'true'
     or exists (select 1 from public.dms_profiles where id = auth.uid() and must_change_password) then
    raise exception 'Password change required' using errcode = '42501';
  end if;
  return public.dms_save_state_unchecked(p_revision, p_documents, p_versions, p_workflow_history);
end $$;
revoke all on function public.dms_save_state(bigint,jsonb,jsonb,jsonb) from public, anon;
grant execute on function public.dms_save_state(bigint,jsonb,jsonb,jsonb) to authenticated;

notify pgrst, 'reload schema';
