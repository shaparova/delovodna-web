-- Apply once to a new Supabase project as the database owner.
create table public.dms_profiles (
  id uuid primary key references auth.users(id) on delete restrict,
  name text not null check (length(trim(name)) > 0),
  role text not null check (role in ('администратор', 'мениджър', 'служител', 'преглед')),
  status text not null default 'активен' check (status in ('активен', 'деактивиран')),
  must_change_password boolean not null default false,
  department text not null default '',
  department_name text not null default '',
  created_at timestamptz not null default now()
);

create table public.dms_state (
  singleton boolean primary key default true check (singleton),
  revision bigint not null default 0,
  documents jsonb not null default '[]',
  versions jsonb not null default '{}',
  workflow_history jsonb not null default '[]',
  legacy_users jsonb not null default '[]',
  import_id text
);
insert into public.dms_state(singleton) values (true);

create table public.dms_attachments (
  id uuid primary key default gen_random_uuid(),
  document_id text not null,
  original_name text not null,
  storage_path text not null unique,
  mime_type text not null,
  size bigint not null check (size >= 0 and size <= 26214400),
  uploaded_at timestamptz not null default now(),
  uploaded_by uuid references auth.users(id),
  uploaded_by_name text
);

alter table public.dms_profiles enable row level security;
alter table public.dms_state enable row level security;
alter table public.dms_attachments enable row level security;
revoke all on public.dms_state, public.dms_profiles, public.dms_attachments from public, anon, authenticated;
grant select on public.dms_profiles, public.dms_attachments to authenticated;
grant insert on public.dms_attachments to authenticated;
grant select, insert on public.dms_profiles to service_role;
grant update (must_change_password) on public.dms_profiles to service_role;

create function public.dms_active_role() returns text
language sql stable security definer set search_path = '' as $$
  select role from public.dms_profiles where id = auth.uid() and status = 'активен'
    and not must_change_password
    and coalesce(auth.jwt()->'app_metadata'->>'force_password_change','false') <> 'true'
$$;
revoke all on function public.dms_active_role() from public, anon;
grant execute on function public.dms_active_role() to authenticated;

create policy dms_profile_read on public.dms_profiles for select to authenticated
  using (public.dms_active_role() is not null);
create policy dms_attachment_read on public.dms_attachments for select to authenticated
  using (public.dms_active_role() is not null);

create function public.dms_can_add_attachment(p_id uuid, p_doc text, p_path text, p_uploader uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.dms_active_role() in ('администратор','мениджър','служител')
    and p_uploader = auth.uid()
    and split_part(p_path, '/', 1) = p_doc
    and p_path ~* '^[^/]+/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|jpg|jpeg|png)$'
    and exists (select 1 from public.dms_state s, jsonb_array_elements(s.documents) d where d->>'id' = p_doc)
    and exists (select 1 from storage.objects o where o.bucket_id = 'dms-attachments' and o.name = p_path
      and o.owner_id = auth.uid()::text)
$$;
revoke all on function public.dms_can_add_attachment(uuid,text,text,uuid) from public, anon;
grant execute on function public.dms_can_add_attachment(uuid,text,text,uuid) to authenticated;
create policy dms_attachment_insert on public.dms_attachments for insert to authenticated
  with check (public.dms_can_add_attachment(id, document_id, storage_path, uploaded_by)
    and uploaded_by_name is null);

insert into storage.buckets(id, name, public, file_size_limit)
values ('dms-attachments', 'dms-attachments', false, 26214400)
on conflict (id) do update set public = false, file_size_limit = 26214400;
create policy dms_storage_read on storage.objects for select to authenticated
  using (bucket_id = 'dms-attachments' and public.dms_active_role() is not null);
create function public.dms_can_upload_path(p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.dms_active_role() in ('администратор','мениджър','служител')
    and p_path ~* '^[^/]+/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|jpg|jpeg|png)$'
    and exists (select 1 from public.dms_state s, jsonb_array_elements(s.documents) d
                where d->>'id' = split_part(p_path, '/', 1))
$$;
revoke all on function public.dms_can_upload_path(text) from public, anon;
grant execute on function public.dms_can_upload_path(text) to authenticated;
create policy dms_storage_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'dms-attachments'
    and public.dms_can_upload_path(name));

create function public.dms_profile_json(p public.dms_profiles) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('id',p.id,'name',p.name,'role',p.role,'status',p.status,
    'department',p.department,'departmentName',p.department_name,'createdAt',p.created_at)
$$;
revoke all on function public.dms_profile_json(public.dms_profiles) from public, anon, authenticated;

create function public.dms_get_state() returns jsonb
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

create function public.dms_set_profile_status(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.dms_active_role() is distinct from 'администратор' then
    raise exception 'Administrator required' using errcode = '42501';
  end if;
  if p_status not in ('активен','деактивиран') or p_status is null or p_id is null
     or (p_id = auth.uid() and p_status = 'деактивиран') then
    raise exception 'Invalid status change' using errcode = '22023';
  end if;
  update public.dms_profiles set status = p_status where id = p_id;
  if not found then raise exception 'Profile not found' using errcode = '22023'; end if;
end $$;
revoke all on function public.dms_set_profile_status(uuid,text) from public, anon;
grant execute on function public.dms_set_profile_status(uuid,text) to authenticated;

-- A JSON array must retain the complete old prefix, including order and values.
create function public.dms_is_prefix(old_value jsonb, new_value jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(old_value) is distinct from 'array' or jsonb_typeof(new_value) is distinct from 'array'
    then false else
      jsonb_array_length(new_value) >= jsonb_array_length(old_value)
      and not exists (select 1 from jsonb_array_elements(old_value) with ordinality x(v,n)
                      where new_value->((x.n-1)::int) is distinct from x.v)
    end
$$;
revoke all on function public.dms_is_prefix(jsonb,jsonb) from public, anon, authenticated;

create function public.dms_save_state(p_revision bigint, p_documents jsonb, p_versions jsonb, p_workflow_history jsonb)
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  me public.dms_profiles; s public.dms_state; d jsonb; old_d jsonb; v jsonb; e jsonb;
  k text; old_versions jsonb; new_versions jsonb; old_count int; i int;
  changed jsonb := '{}'::jsonb; kind text;
begin
  select * into me from public.dms_profiles where id = auth.uid() and status = 'активен' for share;
  if not found or me.role = 'преглед' then raise exception 'Write access denied' using errcode = '42501'; end if;
  select * into s from public.dms_state where singleton for update;
  if p_revision is distinct from s.revision then raise exception 'Stale revision' using errcode = '40001'; end if;
  if jsonb_typeof(p_documents) is distinct from 'array' or jsonb_typeof(p_versions) is distinct from 'object'
     or jsonb_typeof(p_workflow_history) is distinct from 'array' then
    raise exception 'Invalid state structure' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_array_elements(p_documents) x
      where jsonb_typeof(x) <> 'object' or jsonb_typeof(x->'id') is distinct from 'string' or x->>'id' = '')
     or (select count(*) from jsonb_array_elements(p_documents)) <>
        (select count(distinct x->>'id') from jsonb_array_elements(p_documents) x) then
    raise exception 'Invalid or duplicate document ID' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_array_elements(s.documents) x where not exists
      (select 1 from jsonb_array_elements(p_documents) n where n->>'id' = x->>'id')) then
    raise exception 'Documents cannot be deleted' using errcode = '42501';
  end if;

  for d in select value from jsonb_array_elements(p_documents) loop
    select value into old_d from jsonb_array_elements(s.documents) where value->>'id' = d->>'id';
    if old_d is null then
      kind := 'created';
      if (d->>'status' is distinct from 'черновик' or d->>'createdBy' is distinct from me.id::text
         or d->>'createdByName' is distinct from me.name or d->>'updatedBy' is distinct from me.id::text
         or d->'isInRegistry' is distinct from 'false'::jsonb or d->'approvals' is distinct from '[]'::jsonb
         or jsonb_typeof(d->'title') is distinct from 'string'
         or jsonb_typeof(d->'docNumber') is distinct from 'string'
         or jsonb_typeof(d->'content') is distinct from 'string'
         or jsonb_typeof(d->'createdAt') is distinct from 'string'
         or jsonb_typeof(d->'updatedAt') is distinct from 'string'
         or (d - array['id','docNumber','title','type','priority','content','owner','department','departmentName',
           'deadline','status','dateReceived','createdAt','createdBy','createdByName','updatedAt','updatedBy',
           'sender','senderNumber','recipient','relatedDocumentId',
           'approvals','isInRegistry']) <> '{}'::jsonb) then
        raise exception 'Invalid new draft' using errcode = '42501';
      end if;
    elsif d = old_d then
      continue;
    elsif (d->'createdBy') is distinct from (old_d->'createdBy')
      or (d->'createdByName') is distinct from (old_d->'createdByName')
      or (d->'createdAt') is distinct from (old_d->'createdAt') then
      raise exception 'Document provenance is immutable' using errcode = '42501';
    elsif me.role = 'администратор' then
      kind := case when old_d->>'status' = 'одобрение' and d->>'status' = 'одобрен' then 'approved'
                   when old_d->>'status' = 'одобрение' and d->>'status' = 'отхвърлен' then 'rejected'
                   when old_d->'isInRegistry' is distinct from d->'isInRegistry' and d->'isInRegistry' = 'true'::jsonb then 'registered'
                   else 'edited' end;
    elsif old_d->>'status' = 'черновик' and old_d->>'createdBy' = me.id::text
      and (d - array['content','updatedAt','updatedBy']) = (old_d - array['content','updatedAt','updatedBy'])
      and d->>'updatedBy' = me.id::text
      and jsonb_typeof(d->'content') = 'string' and jsonb_typeof(d->'updatedAt') = 'string' then
      kind := 'edited';
    elsif me.role = 'мениджър' and old_d->>'status' = 'одобрение'
      and d->>'status' in ('одобрен','отхвърлен')
      and (d - array['status','approvals']) = (old_d - array['status','approvals'])
      and public.dms_is_prefix(old_d->'approvals',d->'approvals')
      and jsonb_array_length(d->'approvals') = jsonb_array_length(old_d->'approvals') + 1
      and (d->'approvals'->-1)->>'approvedBy' = me.name
      and (d->'approvals'->-1)->>'status' = d->>'status' then
      kind := case d->>'status' when 'одобрен' then 'approved' else 'rejected' end;
    else
      raise exception 'Document change not permitted' using errcode = '42501';
    end if;
    if old_d is not null and old_d ? 'approvals'
      and not public.dms_is_prefix(old_d->'approvals',d->'approvals') then
      raise exception 'Approval history is immutable' using errcode = '42501';
    end if;
    changed := changed || jsonb_build_object(d->>'id',kind);
  end loop;

  if not public.dms_is_prefix(s.workflow_history,p_workflow_history) then
    raise exception 'Workflow history is immutable' using errcode = '42501';
  end if;
  old_count := jsonb_array_length(s.workflow_history);
  if jsonb_array_length(p_workflow_history) - old_count <> (select count(*) from jsonb_object_keys(changed)) then
    raise exception 'Each document change requires one workflow event' using errcode = '22023';
  end if;
  for e in select value from jsonb_array_elements(p_workflow_history) with ordinality x(value,n) where n > old_count loop
    if jsonb_typeof(e) is distinct from 'object' or e->>'documentId' is null or e->>'user' is distinct from me.name
      or e->>'action' is distinct from changed->>(e->>'documentId') or not (changed ? (e->>'documentId')) then
      raise exception 'Invalid workflow event' using errcode = '42501';
    end if;
    changed := changed - (e->>'documentId');
  end loop;
  if changed <> '{}'::jsonb then raise exception 'Missing workflow event' using errcode = '22023'; end if;

  for k in select key from jsonb_each(s.versions) loop
    if not (p_versions ? k) or not public.dms_is_prefix(s.versions->k,p_versions->k) then
      raise exception 'Version history is immutable' using errcode = '42501';
    end if;
  end loop;
  for k, new_versions in select key,value from jsonb_each(p_versions) loop
    if not (s.versions ? k) and new_versions = '[]'::jsonb then
      raise exception 'Empty new version history' using errcode = '22023';
    end if;
    old_versions := coalesce(s.versions->k,'[]'::jsonb);
    if not public.dms_is_prefix(old_versions,new_versions) then raise exception 'Invalid versions' using errcode = '22023'; end if;
    old_count := jsonb_array_length(old_versions);
    if jsonb_array_length(new_versions) > old_count then
      if jsonb_array_length(new_versions) <> old_count + 1 or not exists
        (select 1 from jsonb_array_elements(p_workflow_history) with ordinality x(value,n)
          where n > jsonb_array_length(s.workflow_history) and value->>'documentId' = k
            and value->>'action' in ('created','edited')) then
        raise exception 'Invalid new version' using errcode = '42501';
      end if;
      v := new_versions->-1;
      if v->>'createdBy' is distinct from me.name or v->'content' is distinct from
        (select value->'content' from jsonb_array_elements(p_documents) where value->>'id' = k) then
        raise exception 'Invalid version author or content' using errcode = '42501';
      end if;
    end if;
  end loop;
  for e in select value from jsonb_array_elements(p_workflow_history) with ordinality x(value,n)
           where n > jsonb_array_length(s.workflow_history) and value->>'action' in ('created','edited') loop
    k := e->>'documentId';
    if not (p_versions ? k) or jsonb_array_length(p_versions->k) <>
       jsonb_array_length(coalesce(s.versions->k,'[]'::jsonb)) + 1 then
      raise exception 'Creation and editing require a version' using errcode = '22023';
    end if;
  end loop;
  update public.dms_state set revision = revision + 1, documents = p_documents,
    versions = p_versions, workflow_history = p_workflow_history where singleton returning revision into p_revision;
  return p_revision;
end $$;
revoke all on function public.dms_save_state(bigint,jsonb,jsonb,jsonb) from public, anon;
grant execute on function public.dms_save_state(bigint,jsonb,jsonb,jsonb) to authenticated;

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

-- Only service_role can bootstrap data; retries are accepted only before any subsequent state change.
create function public.dms_import_state(p_import_id text, p_documents jsonb, p_versions jsonb, p_workflow_history jsonb, p_legacy_users jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare s public.dms_state;
begin
  select * into s from public.dms_state where singleton for update;
  if p_import_id !~ '^[0-9a-f]{64}$' or p_import_id is null
    or jsonb_typeof(p_documents) is distinct from 'array'
    or jsonb_typeof(p_versions) is distinct from 'object'
    or jsonb_typeof(p_workflow_history) is distinct from 'array'
    or jsonb_typeof(p_legacy_users) is distinct from 'array'
    or exists (select 1 from jsonb_array_elements(p_documents) d
      where jsonb_typeof(d->'id') is distinct from 'string' or d->>'id' = '')
    or (select count(*) from jsonb_array_elements(p_documents)) <>
       (select count(distinct d->>'id') from jsonb_array_elements(p_documents) d) then
    raise exception 'Invalid import' using errcode = '22023';
  end if;
  if s.import_id = p_import_id and s.revision = 1 and s.documents = p_documents
     and s.versions = p_versions and s.workflow_history = p_workflow_history
     and s.legacy_users = p_legacy_users then return; end if;
  if s.revision <> 0 or s.import_id is not null or s.documents <> '[]'::jsonb
     or s.versions <> '{}'::jsonb or s.workflow_history <> '[]'::jsonb or s.legacy_users <> '[]'::jsonb then
    raise exception 'Target state is not empty' using errcode = '23505';
  end if;
  update public.dms_state set documents = p_documents, versions = p_versions,
    workflow_history = p_workflow_history, legacy_users = p_legacy_users, import_id = p_import_id, revision = 1 where singleton;
end $$;
revoke all on function public.dms_import_state(text,jsonb,jsonb,jsonb,jsonb) from public, anon, authenticated;
grant execute on function public.dms_import_state(text,jsonb,jsonb,jsonb,jsonb) to service_role;

create function public.dms_import_attachment(p_import_id text, p_attachment jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare existing public.dms_attachments; a public.dms_attachments;
begin
  if not exists (select 1 from public.dms_state where singleton and import_id = p_import_id and revision = 1) then
    raise exception 'Import is not resumable after state changes' using errcode = '23505';
  end if;
  a := jsonb_populate_record(null::public.dms_attachments,p_attachment);
  if a.id is null or a.storage_path is distinct from 'legacy/' || a.id::text or a.uploaded_by is not null
     or not exists (select 1 from public.dms_state s, jsonb_array_elements(s.documents) d where d->>'id' = a.document_id)
     or not exists (select 1 from storage.objects where bucket_id = 'dms-attachments' and name = a.storage_path) then
    raise exception 'Invalid imported attachment' using errcode = '22023';
  end if;
  select * into existing from public.dms_attachments where id = a.id;
  if found then
    if to_jsonb(existing) = to_jsonb(a) then return; end if;
    raise exception 'Attachment collision' using errcode = '23505';
  end if;
  insert into public.dms_attachments select a.*;
end $$;
revoke all on function public.dms_import_attachment(text,jsonb) from public, anon, authenticated;
grant execute on function public.dms_import_attachment(text,jsonb) to service_role;
