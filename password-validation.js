export function validateNewPassword(password, confirmation) {
    if (Array.from(password).length < 6) return 'Новата парола трябва да е поне 6 символа.';
    if (password !== confirmation) return 'Новите пароли не съвпадат.';
    return null;
}
