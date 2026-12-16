-- Create dms_attachments table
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
