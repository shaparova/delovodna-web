import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://nvwwdksdvocnxgckedid.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im52d3dkayIsInJvbGUiOiJzdWFkbWluIiwiaWF0IjoxNzM0MzgwMjAyLCJleHAiOjI2NDAwNDgwMjB9.test';

// Use service role key - would need to be added
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!serviceRoleKey) {
  console.error('Error: SUPABASE_SERVICE_ROLE_KEY environment variable required');
  console.log('This is the "service_role" key from your Supabase project settings');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey);

async function createUserProfile() {
  const userId = '717aa886-4633-48db-8fb4-396bd97fd64d';
  
  console.log(`Creating profile for user: ${userId}`);
  
  const { data, error } = await supabase
    .from('dms_profiles')
    .insert([
      {
        id: userId,
        name: 'Administrator',
        role: 'администратор',
        status: 'активен',
        department: 'admin',
        department_name: 'Administration'
      }
    ]);

  if (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
  
  console.log('✓ Profile created successfully!');
  console.log('User can now login with email: shaparova@abv.bg');
}

createUserProfile();
