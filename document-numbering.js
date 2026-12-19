export function getNextSequentialDocumentNumber(documents, documentType = '') {
    const type = String(documentType).trim().toLocaleLowerCase('bg-BG');
    const isOrder = type === 'заповед' || type === 'разпореждане';
    const isCorrespondence = type === 'входящ' || type === 'изходящ';

    if (isOrder) {
        let maxNumber = 51;
        for (const document of documents || []) {
            const match = typeof document?.docNumber === 'string'
                ? /^01-(\d{3})$/.exec(document.docNumber.trim())
                : null;
            if (match) maxNumber = Math.max(maxNumber, Number.parseInt(match[1], 10));
        }
        return `01-${String(maxNumber + 1).padStart(3, '0')}`;
    }

    if (isCorrespondence) {
        let maxNumber = 176;
        for (const document of documents || []) {
            const match = typeof document?.docNumber === 'string'
                ? /^01-(\d{3})-01$/.exec(document.docNumber.trim())
                : null;
            if (match) maxNumber = Math.max(maxNumber, Number.parseInt(match[1], 10));
        }
        return `01-${String(maxNumber + 1).padStart(3, '0')}-01`;
    }

    let maxNumber = 0;
    for (const document of documents || []) {
        const value = typeof document?.docNumber === 'string' ? document.docNumber.trim() : '';
        const match = /^(\d+)$/.exec(value) || /(?:^|[-_/\\s])(\d{1,3})$/.exec(value);
        if (match) maxNumber = Math.max(maxNumber, Number.parseInt(match[1], 10));
    }
    return String(maxNumber + 1).padStart(3, '0');
}

export function findDocumentByNumber(documents, documentNumber) {
    const number = String(documentNumber || '').trim();
    if (!number) return null;

    const matches = (documents || []).filter(document =>
        String(document.docNumber || '').trim() === number
    );
    return matches.length === 1 ? matches[0] : null;
}

function getConversationRoot(documents, relatedDocumentId) {
    const documentsById = new Map((documents || []).map(document => [document.id, document]));
    let current = documentsById.get(relatedDocumentId);
    if (!current) return null;

    const chain = [];
    const visited = new Set();
    while (current && !visited.has(current.id)) {
        chain.push(current);
        visited.add(current.id);
        current = current.relatedDocumentId
            ? documentsById.get(current.relatedDocumentId)
            : null;
    }

    return [...chain].reverse().find(document => document.type === 'входящ')
        || chain[chain.length - 1]
        || null;
}

export function getNextOutgoingResponseNumber(documents, relatedDocumentId) {
    const root = getConversationRoot(documents, relatedDocumentId);
    if (!root || !root.docNumber) return null;

    const responseCount = (documents || []).filter(document =>
        document.type === 'изходящ' &&
        getConversationRoot(documents, document.relatedDocumentId)?.id === root.id
    ).length;

    return `${root.docNumber}-${String(responseCount + 1).padStart(3, '0')}`;
}
