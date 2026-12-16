-- SQL to execute in Supabase SQL Editor to set up test user
-- Go to: https://supabase.com/dashboard/project/nvwwdksdvocnxgckedid/sql

-- Create test user profile
INSERT INTO public.dms_profiles (id, name, role, status, department, department_name) 
VALUES 
  ('2277f734-77fb-4a9a-b52d-827acd916064', 'Test Administrator', 'администратор', 'активен', 'admin', 'Администрация'),
  ('test-user-2', 'Test User', 'служител', 'активен', 'general', 'Персонал');

-- Check if profiles were created
SELECT * FROM public.dms_profiles;
