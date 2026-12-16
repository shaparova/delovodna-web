import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { readSnapshot, readAttachment } from './migrate.mjs';

test('reads only public legacy state and preserves historical IDs', () => {
    const dir = path.join(process.cwd(), `.dms-test-${randomUUID()}`);
    mkdirSync(dir);
    try {
        const file = path.join(dir, 'source.sqlite');
        const db = new DatabaseSync(file);
        db.exec(`CREATE TABLE documents (id TEXT, data TEXT);
                 CREATE TABLE app_state (key TEXT, value TEXT);
                 CREATE TABLE attachments (id TEXT, document_id TEXT, original_name TEXT, stored_name TEXT,
                   mime_type TEXT, size INTEGER, uploaded_at TEXT, uploaded_by TEXT);`);
        db.prepare('INSERT INTO documents VALUES (?, ?)').run('d1', JSON.stringify({ id: 'd1', createdBy: 'user1' }));
        const insert = db.prepare('INSERT INTO app_state VALUES (?, ?)');
        insert.run('users', JSON.stringify([{ id: 'user1', name: 'Legacy', password: 'secret' }]));
        insert.run('passwordVerifier', '"secret"');
        insert.run('versions', '{"d1":[{"createdBy":"Legacy"}]}');
        insert.run('workflowHistory', '[{"user":"Legacy"}]');
        db.close();
        const snapshot = readSnapshot(file);
        assert.equal(snapshot.payload.p_documents[0].createdBy, 'user1');
        assert.equal(snapshot.payload.p_legacy_users[0].name, 'Legacy');
        assert.equal(JSON.stringify(snapshot).includes('secret'), false);
        assert.equal(snapshot.importId, readSnapshot(file).importId);
    } finally {
        rmSync(dir, { recursive: true, force: true });
    }
});

test('attachment reader rejects path traversal and size mismatches', () => {
    const dir = path.join(process.cwd(), `.dms-test-${randomUUID()}`);
    mkdirSync(dir);
    try {
        writeFileSync(path.join(dir, 'file'), 'abc');
        const row = { id: randomUUID(), stored_name: 'file', size: 3 };
        assert.equal(readAttachment(dir, row).toString(), 'abc');
        assert.throws(() => readAttachment(dir, { ...row, stored_name: '..\\file' }));
        assert.throws(() => readAttachment(dir, { ...row, stored_name: '../file' }));
        assert.throws(() => readAttachment(dir, { ...row, size: 4 }));
        assert.throws(() => readAttachment(dir, { ...row, id: 'bad' }));
    } finally {
        rmSync(dir, { recursive: true, force: true });
    }
});
