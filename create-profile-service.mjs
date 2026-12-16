#!/usr/bin/env node
/**
 * Create user profile using Supabase service role key
 */

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://nvwwdksdvocnxgckedid.supabase.co';
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!serviceRoleKey) {
    console.error('Error: SUPABASE_SERVICE_ROLE_KEY environment variable not set');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey);

const userId = '2277f734-77fb-4a9a-b52d-827acd916064';
const email = 'shaparova@abv.bg';

async function createProfile() {
    try {
        console.log(`Creating profile for ${email}...`);
        
        const { data, error } = await supabase
            .from('dms_profiles')
            .insert([{
                id: userId,
                name: 'Администратор',
                role: 'администратор',
                status: 'активен',
                department: 'admin',
                department_name: 'Администрация'
            }])
            .select();

        if (error) throw error;
        
        console.log('Profile created successfully!');
        console.log('Profile:', JSON.stringify(data, null, 2));
    } catch (error) {
        console.error('Error creating profile:', error);
        process.exit(1);
    }
}

createProfile();
