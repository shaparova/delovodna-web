import { createClient } from 'npm:@supabase/supabase-js@2.49.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function respond(status: number, body: Record<string, string>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (request: Request) => {
  let stage = 'request';
  try {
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
    stage = 'authenticate user';
    const { data: authData, error: authError } = await supabase.auth.getUser(authorization.slice(7));
    if (authError || !authData.user) return respond(401, { error: 'Invalid authentication' });

    stage = 'verify pending password change';
    const { data: profile, error: profileError } = await supabase
      .from('dms_profiles')
      .select('must_change_password')
      .eq('id', authData.user.id)
      .maybeSingle();
    if (profileError) {
      console.error('Could not verify pending password change:', profileError.message);
      return respond(500, { error: 'Could not verify pending password change' });
    }
    if (!profile || (!profile.must_change_password && authData.user.app_metadata?.force_password_change !== true)) {
      return respond(403, { error: 'No temporary password change is pending' });
    }

    stage = 'parse request';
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
    const password = typeof input.password === 'string' ? input.password : '';
    if (Array.from(password).length < 6) {
      return respond(400, { error: 'Password must be at least six characters' });
    }

    stage = 'save new password';
    const { error: updateError } = await supabase.auth.admin.updateUserById(authData.user.id, {
      password,
      app_metadata: {
        ...authData.user.app_metadata,
        force_password_change: false,
      },
    });
    if (updateError) return respond(400, { error: updateError.message });

    stage = 'restore application access';
    const { data: updatedProfile, error: profileUpdateError } = await supabase
      .from('dms_profiles')
      .update({ must_change_password: false })
      .eq('id', authData.user.id)
      .select('id')
      .maybeSingle();
    if (profileUpdateError || !updatedProfile) {
      console.error('The password was updated but application access could not be restored:', profileUpdateError?.message ?? 'Profile not found');
      return respond(500, { error: 'Password updated, but access is still blocked. Submit a new password to finish.' });
    }

    return respond(200, { message: 'Password updated' });
  } catch (error) {
    console.error(`Unexpected failure while trying to ${stage}:`, error);
    return respond(500, { error: 'Unexpected error while changing the password' });
  }
});
