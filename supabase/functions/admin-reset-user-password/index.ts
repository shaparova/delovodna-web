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
    stage = 'authenticate caller';
    const { data: authData, error: authError } = await supabase.auth.getUser(authorization.slice(7));
    if (authError || !authData.user) return respond(401, { error: 'Invalid authentication' });
    if (authData.user.app_metadata?.force_password_change === true) {
      return respond(403, { error: 'Change your temporary password before using administrator actions' });
    }

    stage = 'verify administrator profile';
    const { data: profile, error: profileError } = await supabase
      .from('dms_profiles')
      .select('role, status, must_change_password')
      .eq('id', authData.user.id)
      .maybeSingle();
    if (profileError) {
      console.error('Could not verify administrator access:', profileError.message);
      return respond(500, { error: 'Could not verify administrator access' });
    }
    if (profile?.role !== 'администратор' || profile.status !== 'активен' || profile.must_change_password) {
      return respond(403, { error: 'Active administrator access required' });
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
    const userId = typeof input.userId === 'string' ? input.userId : '';
    const password = typeof input.password === 'string' ? input.password : '';
    if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(userId)
      || userId === authData.user.id || Array.from(password).length < 6) {
      return respond(400, { error: 'Choose another user and a password of at least six characters' });
    }

    stage = 'verify target profile';
    const { data: targetProfile, error: targetProfileError } = await supabase
      .from('dms_profiles')
      .select('id, must_change_password')
      .eq('id', userId)
      .maybeSingle();
    if (targetProfileError) {
      console.error('Could not verify target profile:', targetProfileError.message);
      return respond(500, { error: 'Could not verify target profile' });
    }
    if (!targetProfile) return respond(404, { error: 'User profile not found' });

    stage = 'load target auth user';
    const { data: targetData, error: targetError } = await supabase.auth.admin.getUserById(userId);
    if (targetError || !targetData.user) return respond(404, { error: 'Auth user not found' });

    stage = 'require password change';
    const { error: flagError } = await supabase
      .from('dms_profiles')
      .update({ must_change_password: true })
      .eq('id', userId);
    if (flagError) {
      console.error('Could not require a password change:', flagError.message);
      return respond(500, { error: 'Could not prepare the account for a password reset' });
    }

    stage = 'update target password';
    const { error: updateError } = await supabase.auth.admin.updateUserById(userId, {
      password,
      app_metadata: {
        ...targetData.user.app_metadata,
        force_password_change: true,
      },
    });
    if (updateError) {
      const { error: rollbackError } = await supabase
        .from('dms_profiles')
        .update({ must_change_password: targetProfile.must_change_password })
        .eq('id', userId);
      if (rollbackError) {
        console.error('Password reset failed and the profile flag could not be restored:', rollbackError.message);
        return respond(500, { error: 'Password reset failed; the account may remain blocked. Retry the reset.' });
      }
      return respond(400, { error: updateError.message });
    }

    return respond(200, { message: 'Temporary password set' });
  } catch (error) {
    console.error(`Unexpected failure while trying to ${stage}:`, error);
    return respond(500, { error: 'Unexpected error while setting the temporary password' });
  }
});
