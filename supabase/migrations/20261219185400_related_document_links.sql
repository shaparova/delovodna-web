do $$
declare
  function_definition text;
  updated_definition text;
  old_allowlist_pattern text := '''sender'',''senderNumber'',''recipient'',[[:space:]]*''approvals'',''isInRegistry''';
  new_allowlist text := '''sender'',''senderNumber'',''recipient'',''relatedDocumentId'',''approvals'',''isInRegistry''';
  match_count integer;
begin
  select pg_get_functiondef(
    'public.dms_save_state_unchecked(bigint,jsonb,jsonb,jsonb)'::regprocedure
  ) into function_definition;

  if function_definition is null then
    raise exception 'Could not load dms_save_state_unchecked';
  end if;

  select count(*) into match_count
  from regexp_matches(function_definition, old_allowlist_pattern, 'g');
  if match_count <> 1 then
    raise exception 'Could not find the expected dms_save_state_unchecked correspondence allowlist';
  end if;

  updated_definition := regexp_replace(function_definition, old_allowlist_pattern, new_allowlist, 'g');
  execute updated_definition;
end
$$;

notify pgrst, 'reload schema';
