import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatDateDdMmYyyy } from '../date-formatting.js';

test('formats ISO date-only values as DD/MM/YYYY', () => {
    assert.equal(formatDateDdMmYyyy('2026-12-19'), '19/12/2026');
});

test('formats ISO timestamps without timezone date shifting', () => {
    assert.equal(formatDateDdMmYyyy('2026-12-19T23:30:00.000Z'), '19/12/2026');
});

test('shows a message for missing or invalid dates', () => {
    assert.equal(formatDateDdMmYyyy(''), 'Не е посочена');
    assert.equal(formatDateDdMmYyyy('невалидна дата'), 'Не е посочена');
});
