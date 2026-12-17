-- Create dms_profiles table
create table public.dms_profiles (
  id uuid primary key references auth.users(id) on delete restrict,
  name text not null check (length(trim(name)) > 0),
  role text not null check (role in ('администратор', 'мениджър', 'служител', 'преглед')),
  status text not null default 'активен' check (status in ('активен', 'деактивиран')),
  department text not null default '',
  department_name text not null default '',
  created_at timestamptz not null default now()
);

grant select, insert on public.dms_profiles to service_role;
