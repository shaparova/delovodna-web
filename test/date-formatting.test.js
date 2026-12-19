import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatDateDdMmYyyy, parseDateDdMmYyyyToIso } from '../date-formatting.js';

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

test('parses DD/MM/YYYY into the existing ISO storage format', () => {
    assert.equal(parseDateDdMmYyyyToIso('19/12/2026'), '2026-12-19');
    assert.equal(parseDateDdMmYyyyToIso(''), null);
});

test('rejects invalid dates and other input formats', () => {
    assert.equal(parseDateDdMmYyyyToIso('31/02/2026'), null);
    assert.equal(parseDateDdMmYyyyToIso('2026-12-19'), null);
});
