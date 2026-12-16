import pkg from 'pg';
import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const { Client } = pkg;
const __dirname = dirname(fileURLToPath(import.meta.url));

async function deploySchema() {
  const projectId = 'nvwwdksdvocnxgckedid';
  const dbPassword = process.env.SUPABASE_DB_PASSWORD;
  
  if (!dbPassword) {
    console.error('Error: SUPABASE_DB_PASSWORD environment variable is required');
    console.error('This was provided when you created the Supabase project (iNw2Dm9ycIHzFEGM)');
    process.exit(1);
  }

  const connectionString = `postgresql://postgres:${dbPassword}@db.${projectId}.supabase.co:5432/postgres`;
  console.log(`Connecting to database: db.${projectId}.supabase.co`);
  
  const client = new Client({ connectionString });

  try {
    await client.connect();
    console.log('✓ Connected to database');
    
    console.log('Reading schema.sql...');
    const schema = readFileSync(join(__dirname, 'supabase', 'schema.sql'), 'utf8');
    console.log(`✓ Schema file loaded (${schema.length} bytes)`);
    
    console.log('Deploying schema...');
    await client.query(schema);
    
    console.log('✓ Schema deployed successfully!');
  } catch (error) {
    console.error('✗ Error:', error.message);
    process.exit(1);
  } finally {
    await client.end();
  }
}

deploySchema();
