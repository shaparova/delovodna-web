import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateNewPassword } from '../password-validation.js';

test('rejects passwords shorter than six characters', () => {
    assert.equal(validateNewPassword('12345', '12345'), 'Новата парола трябва да е поне 6 символа.');
});

test('counts Unicode characters rather than UTF-16 code units', () => {
    assert.equal(validateNewPassword('😀😀😀', '😀😀😀'), 'Новата парола трябва да е поне 6 символа.');
});

test('rejects mismatched password confirmation', () => {
    assert.equal(validateNewPassword('123456', '654321'), 'Новите пароли не съвпадат.');
});

test('accepts matching passwords with at least six characters', () => {
    assert.equal(validateNewPassword('abc123', 'abc123'), null);
});
