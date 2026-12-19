import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    findDocumentByNumber,
    getNextOutgoingResponseNumber,
    getNextSequentialDocumentNumber
} from '../document-numbering.js';

test('finds a related document by its manually entered number', () => {
    const document = { id: 'incoming-1', docNumber: '01-177-01' };
    assert.equal(findDocumentByNumber([document], ' 01-177-01 '), document);
});

test('does not resolve a missing or ambiguous document number', () => {
    const documents = [
        { id: 'incoming-1', docNumber: '01-177-01' },
        { id: 'incoming-2', docNumber: '01-177-01' }
    ];
    assert.equal(findDocumentByNumber(documents, '01-178-01'), null);
    assert.equal(findDocumentByNumber(documents, '01-177-01'), null);
});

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

test('numbers outgoing responses in order across an incoming-document thread', () => {
    const documents = [
        { id: 'incoming-1', type: 'входящ', docNumber: '01-177-01' },
        { id: 'outgoing-1', type: 'изходящ', docNumber: '01-177-01-001', relatedDocumentId: 'incoming-1' },
        { id: 'incoming-2', type: 'входящ', docNumber: '01-178-01', relatedDocumentId: 'outgoing-1' }
    ];

    assert.equal(getNextOutgoingResponseNumber(documents, 'incoming-1'), '01-177-01-002');
    assert.equal(getNextOutgoingResponseNumber(documents, 'incoming-2'), '01-177-01-002');
});

test('starts a new response sequence for a different conversation', () => {
    const documents = [
        { id: 'incoming-1', type: 'входящ', docNumber: '01-177-01' },
        { id: 'outgoing-1', type: 'изходящ', docNumber: '01-177-01-001', relatedDocumentId: 'incoming-1' },
        { id: 'incoming-2', type: 'входящ', docNumber: '01-178-01' }
    ];

    assert.equal(getNextOutgoingResponseNumber(documents, 'incoming-2'), '01-178-01-001');
});
