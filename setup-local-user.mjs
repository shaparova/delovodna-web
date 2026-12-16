#!/usr/bin/env node
/**
 * Confirm user and create profile using pg directly
 */

import pg from 'pg';

const { Client } = pg;

const client = new Client({
    user: 'postgres',
    password: 'postgres',
    host: 'localhost',
    port: 54322,
    database: 'postgres'
});

async function setupUser() {
    try {
        await client.connect();
        console.log('Connected to database');
        
        const userId = '2277f734-77fb-4a9a-b52d-827acd916064';
        const email = 'shaparova@abv.bg';
        
        // 1. Confirm user email
        await client.query(
            `UPDATE auth.users 
             SET email_confirmed_at = NOW(), confirmed_at = NOW()
             WHERE id = $1`,
            [userId]
        );
        console.log('User confirmed');
        
        // 2. Create profile
        await client.query(
            `INSERT INTO public.dms_profiles 
             (id, name, role, status, department, department_name) 
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [userId, 'Администратор', 'администратор', 'активен', 'admin', 'Администрация']
        );
        console.log('Profile created');
        
        console.log(`\nUser setup complete!`);
        console.log(`Email: ${email}`);
        console.log(`Password: Test123456!`);
        console.log(`\nYou can now login at http://127.0.0.1:5173/`);
        
    } catch (error) {
        console.error('Error:', error);
    } finally {
        await client.end();
    }
}

setupUser();
