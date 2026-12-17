import { createClient } from 'npm:@supabase/supabase-js@2.49.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const roles = ['администратор', 'мениджър', 'служител', 'преглед'];
const departments: Record<string, string> = {
  admin: 'Администрация',
  ИД: 'Изпълнителен Директор',
  ПУП: 'звено "Планиране и управление на превозите"',
  Бзп: 'звено "Безопасност"',
  ПЖПС: 'отдел "Експлоатация и ремонт на ПЖПС"',
  ООП: 'отдел "Организация и отчет на превозите"',
  ОУП: 'отдел "Оперативно управление на превозите"',
  УС: 'отдел "Управление на собствеността"',
  ЧР: 'отдел "Човешки ресурси и административно обслужване"',
  МТС: 'отдел "Материално техническо снабдяване"',
  'ЖиС': 'Жалби и сигнали',
};

function respond(status: number, body: Record<string, string>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return respond(405, { error: 'Method not allowed' });

  const authorization = request.headers.get('Authorization');
  if (!authorization?.startsWith('Bearer ')) return respond(401, { error: 'Authentication required' });

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) return respond(500, { error: 'Server configuration is incomplete' });

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: authData, error: authError } = await supabase.auth.getUser(authorization.slice(7));
  if (authError || !authData.user) return respond(401, { error: 'Invalid authentication' });

  const { data: profile, error: profileError } = await supabase
    .from('dms_profiles')
    .select('role, status')
    .eq('id', authData.user.id)
    .maybeSingle();
  if (profileError) return respond(500, { error: 'Could not verify administrator access' });
  if (profile?.role !== 'администратор' || profile.status !== 'активен') {
    return respond(403, { error: 'Active administrator access required' });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return respond(400, { error: 'Invalid request body' });
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return respond(400, { error: 'Invalid request body' });
  }
  const input = body as Record<string, unknown>;

  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  const password = typeof input.password === 'string' ? input.password : '';
  const role = typeof input.role === 'string' ? input.role : '';
  const department = typeof input.department === 'string' ? input.department : '';
  if (!name || name.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254
    || password.length < 6 || !roles.includes(role) || !departments[department]) {
    return respond(400, { error: 'Check the name, email, password, role and department' });
  }

  const { data: created, error: createError } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (createError) return respond(400, { error: createError.message });
  if (!created.user) return respond(500, { error: 'Auth user was not returned after creation' });

  const { error: insertError } = await supabase.from('dms_profiles').insert({
    id: created.user.id,
    name,
    role,
    status: 'активен',
    department,
    department_name: departments[department],
  });
  if (insertError) {
    const { error: rollbackError } = await supabase.auth.admin.deleteUser(created.user.id);
    if (rollbackError) {
      console.error('Profile creation failed and the new Auth user could not be removed:', rollbackError);
      return respond(500, { error: 'Profile creation failed; the Auth user may need administrator cleanup' });
    }
    return respond(500, { error: 'Profile creation failed; the new Auth user was removed' });
  }

  return respond(201, { message: 'User created' });
});
