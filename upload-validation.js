const TYPES = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png' };
const HEADERS = {
    pdf: [37, 80, 68, 70, 45],
    png: [137, 80, 78, 71, 13, 10, 26, 10],
    jpg: [255, 216, 255],
    jpeg: [255, 216, 255]
};

export async function validateAttachment(file) {
    const extension = file.name.split('.').pop().toLowerCase();
    if (!TYPES[extension] || file.type !== TYPES[extension] || file.size > 25 * 1024 * 1024 || file.size === 0) {
        throw new Error('Изберете PDF, JPG или PNG файл до 25 MB.');
    }
    const header = new Uint8Array(await file.slice(0, 8).arrayBuffer());
    if (!HEADERS[extension].every((value, index) => header[index] === value)) {
        throw new Error('Съдържанието на файла не съответства на избрания тип.');
    }
    return { extension, mimeType: TYPES[extension] };
}
