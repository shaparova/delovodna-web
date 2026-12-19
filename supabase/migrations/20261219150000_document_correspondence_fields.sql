do $$
declare
  function_definition text;
  updated_definition text;
  old_allowlist text := '''deadline'',''status'',''dateReceived'',''createdAt'',''createdBy'',''createdByName'',''updatedAt'',''updatedBy''';
  new_allowlist text := '''deadline'',''status'',''dateReceived'',''createdAt'',''createdBy'',''createdByName'',''updatedAt'',''updatedBy'',''sender'',''senderNumber'',''recipient''';
begin
  select pg_get_functiondef(
    'public.dms_save_state_unchecked(bigint,jsonb,jsonb,jsonb)'::regprocedure
  ) into function_definition;

  if function_definition is null or position(old_allowlist in function_definition) = 0 then
    raise exception 'Could not find the expected dms_save_state_unchecked draft allowlist';
  end if;
  if position(old_allowlist in substring(function_definition from position(old_allowlist in function_definition) + length(old_allowlist))) > 0 then
    raise exception 'The dms_save_state_unchecked draft allowlist is ambiguous';
  end if;

  updated_definition := replace(function_definition, old_allowlist, new_allowlist);
  execute updated_definition;
end
$$;

notify pgrst, 'reload schema';
