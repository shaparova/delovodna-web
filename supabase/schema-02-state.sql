-- Create dms_state table
create table public.dms_state (
  singleton boolean primary key default true check (singleton),
  revision bigint not null default 0,
  documents jsonb not null default '[]',
  versions jsonb not null default '{}',
  workflow_history jsonb not null default '[]',
  legacy_users jsonb not null default '[]',
  import_id text
);

-- Initialize singleton row
insert into public.dms_state(singleton) values (true);
