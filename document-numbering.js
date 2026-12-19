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
