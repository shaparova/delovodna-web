import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getNextSequentialDocumentNumber } from '../document-numbering.js';

test('continues order numbering from 01-052', () => {
    assert.equal(getNextSequentialDocumentNumber([], 'заповед'), '01-052');
});

test('continues orders after the highest existing order number', () => {
    const documents = [
        { docNumber: '01-052' },
        { docNumber: '01-060' }
    ];
    assert.equal(getNextSequentialDocumentNumber(documents, 'разпореждане'), '01-061');
});

test('continues incoming numbering from 01-177-01', () => {
    assert.equal(getNextSequentialDocumentNumber([], 'входящ'), '01-177-01');
});

test('continues outgoing numbering after the highest existing correspondence number', () => {
    const documents = [
        { docNumber: '01-177-01' },
        { docNumber: '01-182-01' }
    ];
    assert.equal(getNextSequentialDocumentNumber(documents, 'изходящ'), '01-183-01');
});
