import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateAttachment } from '../upload-validation.js';

test('accepts a PDF with the matching signature', async () => {
    const file = new File(['%PDF-1.7'], 'scan.pdf', { type: 'application/pdf' });
    assert.deepEqual(await validateAttachment(file), { extension: 'pdf', mimeType: 'application/pdf' });
});

test('rejects a disguised file and unsupported MIME types', async () => {
    await assert.rejects(validateAttachment(new File(['not a PDF'], 'scan.pdf', { type: 'application/pdf' })));
    await assert.rejects(validateAttachment(new File(['%PDF-1.7'], 'scan.pdf', { type: 'text/plain' })));
});

test('rejects files larger than 25 MB', async () => {
    const file = new File([new Uint8Array(25 * 1024 * 1024 + 1)], 'scan.png', { type: 'image/png' });
    await assert.rejects(validateAttachment(file));
});
