import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import { readFileSync, realpathSync, lstatSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const hash = value => createHash('sha256').update(value).digest('hex');

export function readSnapshot(dbPath) {
    const db = new DatabaseSync(dbPath, { readOnly: true });
    try {
        db.exec('BEGIN');
        const documents = db.prepare('SELECT data FROM documents ORDER BY rowid').all().map(row => JSON.parse(row.data));
        const state = new Map(db.prepare("SELECT key, value FROM app_state WHERE key IN ('users','versions','workflowHistory')").all()
            .map(row => [row.key, JSON.parse(row.value)]));
        const users = (state.get('users') || []).map(({ id, name, role, department, departmentName, status, createdAt }) =>
            ({ id, name, role, department, departmentName, status, createdAt }));
        const attachments = db.prepare('SELECT id, document_id, original_name, stored_name, mime_type, size, uploaded_at, uploaded_by FROM attachments ORDER BY id').all();
        const payload = {
            p_documents: documents,
            p_versions: state.get('versions') || {},
            p_workflow_history: state.get('workflowHistory') || [],
            p_legacy_users: users
        };
        db.exec('COMMIT');
        return { payload, attachments, importId: hash(JSON.stringify(payload)) };
    } finally {
        db.close();
    }
}

export function readAttachment(uploadsDir, row) {
    if (!uuid.test(row.id) || typeof row.stored_name !== 'string'
        || path.basename(row.stored_name) !== row.stored_name
        || path.win32.basename(row.stored_name) !== row.stored_name
        || row.stored_name === '.' || row.stored_name === '..') throw new Error('Invalid attachment path or ID');
    if (lstatSync(uploadsDir).isSymbolicLink()) throw new Error('Attachment directory symlink is not allowed');
    const root = realpathSync(uploadsDir);
    const file = path.join(root, row.stored_name);
    if (lstatSync(file).isSymbolicLink() || realpathSync(file) !== file) throw new Error('Attachment symlinks are not allowed');
    const info = lstatSync(file);
    if (!info.isFile() || info.size !== row.size || info.size > 26214400) throw new Error('Attachment size mismatch');
    const bytes = readFileSync(file);
    if (bytes.length !== row.size) throw new Error('Attachment changed during read');
    return bytes;
}

function configuration(env) {
    if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY || !env.DMS_SQLITE_PATH) {
        throw new Error('Set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and DMS_SQLITE_PATH');
    }
    const url = new URL(env.SUPABASE_URL);
    if (url.username || url.password || url.search || url.hash ||
        (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)))) {
        throw new Error('Supabase URL must use HTTPS, except localhost');
    }
    return { base: url.toString().replace(/\/$/, ''), key: env.SUPABASE_SERVICE_ROLE_KEY, dbPath: path.resolve(env.DMS_SQLITE_PATH) };
}

async function main() {
    const { base, key, dbPath } = configuration(process.env);
    const { payload, attachments, importId } = readSnapshot(dbPath);
    const headers = { apikey: key, Authorization: `Bearer ${key}` };
    async function rpc(name, body) {
        const response = await fetch(`${base}/rest/v1/rpc/${name}`, {
            method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(body)
        });
        if (!response.ok) throw new Error(`${name} failed (HTTP ${response.status})`);
    }
    await rpc('dms_import_state', { p_import_id: importId, ...payload });
    let failed = 0;
    for (const row of attachments) {
        try {
            const bytes = readAttachment(path.join(path.dirname(dbPath), 'uploads'), row);
            const objectPath = `legacy/${row.id.toLowerCase()}`;
            const objectUrl = `${base}/storage/v1/object/dms-attachments/${objectPath}`;
            const existing = await fetch(`${base}/storage/v1/object/authenticated/dms-attachments/${objectPath}`, { headers });
            if (existing.ok) {
                if (hash(Buffer.from(await existing.arrayBuffer())) !== hash(bytes)) throw new Error('Object collision');
            } else if (existing.status === 404 || existing.status === 400) {
                const uploaded = await fetch(objectUrl, {
                    method: 'POST', headers: { ...headers, 'Content-Type': row.mime_type, 'x-upsert': 'false' }, body: bytes
                });
                if (!uploaded.ok) throw new Error('Object upload failed');
            } else throw new Error('Object lookup failed');
            await rpc('dms_import_attachment', { p_import_id: importId, p_attachment: {
                id: row.id, document_id: row.document_id, original_name: row.original_name,
                storage_path: objectPath, mime_type: row.mime_type, size: row.size,
                uploaded_at: row.uploaded_at, uploaded_by: null, uploaded_by_name: row.uploaded_by
            } });
        } catch (error) {
            failed++;
            console.error(`Attachment ${row.id} failed: ${error.message}`);
        }
    }
    console.log(`State imported; attachments: ${attachments.length - failed} succeeded, ${failed} failed.`);
    if (failed) {
        console.error('Some attachments failed. Fix source/access errors and rerun before allowing application writes.');
        process.exitCode = 1;
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
    main().catch(error => {
        console.error(`Migration failed: ${error.message}`);
        process.exitCode = 1;
    });
}
