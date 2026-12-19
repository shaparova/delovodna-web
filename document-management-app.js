import { createClient } from '@supabase/supabase-js';
import { validateAttachment } from './upload-validation.js';
import { validateNewPassword } from './password-validation.js';
import {
    getNextOutgoingResponseNumber,
    getNextSequentialDocumentNumber
} from './document-numbering.js';
import { formatDateDdMmYyyy, parseDateDdMmYyyyToIso } from './date-formatting.js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
let supabase = null;
let revision = null;
let passwordResetTarget = null;

// Application State
let app = {
    currentUser: null,
    documents: [],
    users: [],
    versions: {},
    workflowHistory: []
};

async function initApp() {
    const isPasswordRecovery = new URLSearchParams(window.location.search).get('password-recovery') === '1';
    try {
        if (!supabaseUrl || !supabaseKey) throw new Error('Липсват настройките за Supabase. Вижте инструкциите за инсталация.');
        supabase = createClient(supabaseUrl, supabaseKey);
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        if (isPasswordRecovery) {
            if (!data.session) {
                clearPasswordRecoveryUrl();
                showLoginScreen('Линкът за възстановяване е невалиден или е изтекъл. Заявете нов.');
                return;
            }
            showPasswordRecoveryScreen();
            return;
        }
        if (!data.session) {
            showLoginScreen();
            return;
        }
        const { data: userData, error: userError } = await supabase.auth.getUser();
        if (userError) throw userError;
        if (userData.user?.app_metadata?.force_password_change === true) {
            showForcedPasswordChangeScreen();
            return;
        }
        await loadDataFromStorage();
    } catch (error) {
        console.error('Грешка при зареждане на системата:', error);
        if (error.message === 'Password change required') {
            showForcedPasswordChangeScreen();
            return;
        }
        if (isAuthSessionError(error)) {
            await clearCachedAuthSession();
            showLoginScreen('Сесията е остаряла. Влезте отново с новата парола.');
            return;
        }
        if (isPasswordRecovery && supabase) {
            clearPasswordRecoveryUrl();
            showLoginScreen('Линкът за възстановяване е невалиден или е изтекъл. Заявете нов.');
            return;
        }
        showStartupError(error);
        return;
    }

    document.getElementById('footerYear').textContent = new Date().getFullYear();
    if (!app.currentUser) {
        showLoginScreen();
    } else {
        updateUI();
        loadDashboard();
    }
}

function showStartupError(error) {
    document.body.innerHTML = `
        <main style="max-width:640px;margin:10vh auto;padding:32px;font-family:Segoe UI,Tahoma,sans-serif;background:#fff;border-radius:16px">
            <h1>Системата не може да бъде заредена</h1>
            <p id="startupError" style="margin:16px 0;color:#626575"></p>
            <p>Проверете настройките и достъпа си. За вход с друг профил изчистете сесията чрез бутона по-долу.</p>
            <button type="button" id="resetSession">Изход</button>
        </main>`;
    document.getElementById('startupError').textContent = error.message;
    document.getElementById('resetSession').addEventListener('click', async () => {
        if (supabase) {
            const { error: signOutError } = await supabase.auth.signOut();
            if (signOutError) {
                document.getElementById('startupError').textContent = signOutError.message;
                return;
            }
        }
        location.reload();
    });
}

async function loadDataFromStorage() {
    const { data: state, error } = await supabase.rpc('dms_get_state');
    if (error) throw error;
    if (!state || !state.currentUser) throw new Error('Няма активен потребителски профил.');
    revision = state.revision;
    app.currentUser = state.currentUser;
    app.documents = state.documents;
    app.users = state.users;
    app.versions = state.versions;
    app.workflowHistory = state.workflowHistory;
}

async function saveToStorage() {
    const { data, error } = await supabase.rpc('dms_save_state', {
        p_revision: revision,
        p_documents: app.documents,
        p_versions: app.versions,
        p_workflow_history: app.workflowHistory
    });
    if (error) throw error;
    revision = data;
}

async function persistChanges() {
    try {
        await saveToStorage();
        return true;
    } catch (error) {
        console.error('Промените не бяха записани:', error);
        showAlert(`Промените не бяха записани: ${error.message}. Зареждат се актуалните данни.`, 'error');
        try {
            await loadDataFromStorage();
        } catch (reloadError) {
            console.error('Неуспешно презареждане:', reloadError);
            showStartupError(reloadError);
        }
        return false;
    }
}

// Organizational Structure from Registry
const ORGANIZATION = {
    departments: [
        { code: 'ИД', name: 'Изпълнителен Директор', number: 1 },
        { code: 'ПУП', name: 'звено "Планиране и управление на превозите"', number: 2 },
        { code: 'Бзп', name: 'звено "Безопасност"', number: 3 },
        { code: 'ПЖПС', name: 'отдел "Експлоатация и ремонт на ПЖПС"', number: 4 },
        { code: 'ООП', name: 'отдел "Организация и отчет на превозите"', number: 5 },
        { code: 'ОУП', name: 'отдел "Оперативно управление на превозите"', number: 6 },
        { code: 'УС', name: 'отдел "Управление на собствеността"', number: 7 },
        { code: 'ЧР', name: 'отдел "Човешки ресурси и административно обслужване"', number: 8 },
        { code: 'МТС', name: 'отдел "Материално техническо снабдяване"', number: 9 },
        { code: 'ЖиС', name: 'Жалби и сигнали', number: 10 }
    ],
    
    documentTypes: [
        'входящ',
        'изходящ',
        'заповед',
        'вътрешен',
        'служебна записка',
        'покана',
        'решение',
        'протокол',
        'доклад',
        'разпореждане',
        'справка',
        'запитване по ЗДОИ'
    ]
};

// Show Login Screen
function showLoginScreen(message = '') {
    clearPasswordRecoveryUrl();
    document.body.innerHTML = `
        <main class="login-shell">
            <div class="login-card">
                <span class="brand-mark" aria-hidden="true">IE</span>
                <span class="section-kicker">Ивкони Експрес · Деловодна система</span>
                <h1>Добре дошли</h1>
                <p class="section-description" id="authDescription">Влезте, за да продължите към работното си пространство.</p>
                
                <form id="authForm">
                    <div class="form-group">
                        <label for="authEmail">Имейл</label>
                        <input type="email" id="authEmail" autocomplete="username" required>
                    </div>
                    <div class="form-group">
                        <label for="authPassword">Парола</label>
                        <input type="password" id="authPassword" autocomplete="current-password" required>
                    </div>
                    <button type="submit" class="btn btn-primary" id="authSubmitBtn">Вход</button>
                </form>
                <button type="button" class="login-reset-button" id="clearAuthSessionBtn">Изчисти запазената сесия</button>
                <button type="button" class="login-reset-button" id="forgotPasswordBtn">Забравена парола?</button>
                <p class="form-status" id="authMessage" role="status" aria-live="polite"></p>
                <p class="login-note">За достъп до системата се обърнете към администратора.</p>
            </div>
        </main>
    `;

    setFormStatus('authMessage', message);
    document.getElementById('authForm').addEventListener('submit', handleLogin);
    document.getElementById('clearAuthSessionBtn').addEventListener('click', clearAuthSessionAndReload);
    document.getElementById('forgotPasswordBtn').addEventListener('click', sendPasswordRecovery);
}

function isAuthSessionError(error) {
    if (!error) return false;
    const message = String(error.message || error).toLowerCase();
    return message.includes('session') ||
        message.includes('refresh token') ||
        message.includes('jwt') ||
        message.includes('token') ||
        message.includes('authsession') ||
        message.includes('invalid grant');
}

async function clearCachedAuthSession() {
    if (supabase) {
        try {
            await supabase.auth.signOut({ scope: 'local' });
        } catch (error) {
            console.warn('Локалната сесия не беше изчистена чрез Supabase:', error);
        }
    }

    for (const storage of [window.localStorage, window.sessionStorage]) {
        const keys = [];
        for (let index = 0; index < storage.length; index += 1) {
            const key = storage.key(index);
            if (key && /^sb-.+-auth-token$/.test(key)) keys.push(key);
        }
        for (const key of keys) storage.removeItem(key);
    }
}

async function clearAuthSessionAndReload() {
    await clearCachedAuthSession();
    setFormStatus('authMessage', 'Запазената сесия е изчистена.');
    location.reload();
}

function clearPasswordRecoveryUrl(removeMarker = true) {
    const url = new URL(window.location.href);
    url.searchParams.delete('code');
    if (removeMarker) url.searchParams.delete('password-recovery');
    url.hash = '';
    window.history.replaceState({}, document.title, `${url.pathname}${url.search}`);
}

function setFormStatus(elementId, message, type = '') {
    const element = document.getElementById(elementId);
    if (!element) return;
    element.textContent = message;
    element.className = `form-status${type ? ` form-status-${type}` : ''}`;
}

async function sendPasswordRecovery() {
    const emailInput = document.getElementById('authEmail');
    emailInput.setCustomValidity('');
    if (!emailInput.value.trim() || !emailInput.checkValidity()) {
        emailInput.reportValidity();
        return;
    }

    const button = document.getElementById('forgotPasswordBtn');
    button.disabled = true;
    setFormStatus('authMessage', '');
    try {
        const redirectUrl = new URL(window.location.pathname, window.location.origin);
        redirectUrl.searchParams.set('password-recovery', '1');
        const { error } = await supabase.auth.resetPasswordForEmail(emailInput.value.trim(), {
            redirectTo: redirectUrl.toString()
        });
        if (error) throw error;
        setFormStatus('authMessage', 'Ако има профил с този имейл, ще получите инструкции за смяна на паролата.', 'success');
    } catch (error) {
        console.error('Заявката за възстановяване на парола не беше изпратена:', error);
        setFormStatus('authMessage', `Заявката не беше изпратена: ${error.message}`, 'error');
    } finally {
        button.disabled = false;
    }
}

function showPasswordRecoveryScreen() {
    clearPasswordRecoveryUrl(false);
    document.body.innerHTML = `
        <main class="login-shell">
            <div class="login-card">
                <span class="brand-mark" aria-hidden="true">IE</span>
                <span class="section-kicker">Ивкони Експрес · Деловодна система</span>
                <h1>Нова парола</h1>
                <p class="section-description">Изберете нова парола за профила си.</p>
                <form id="passwordRecoveryForm">
                    <div class="form-group">
                        <label for="recoveryPassword">Нова парола</label>
                        <input type="password" id="recoveryPassword" minlength="6" autocomplete="new-password" required>
                    </div>
                    <div class="form-group">
                        <label for="recoveryPasswordConfirm">Повторете новата парола</label>
                        <input type="password" id="recoveryPasswordConfirm" minlength="6" autocomplete="new-password" required>
                    </div>
                    <button type="submit" class="btn btn-primary" id="recoveryPasswordSubmit">Запази новата парола</button>
                </form>
                <p class="form-status" id="recoveryPasswordMessage" role="status" aria-live="polite"></p>
                <button type="button" class="login-reset-button" id="cancelPasswordRecovery">Назад към вход</button>
            </div>
        </main>
    `;

    document.getElementById('passwordRecoveryForm').addEventListener('submit', handlePasswordRecovery);
    document.getElementById('cancelPasswordRecovery').addEventListener('click', cancelPasswordRecovery);
}

function showForcedPasswordChangeScreen() {
    document.body.innerHTML = `
        <main class="login-shell">
            <div class="login-card">
                <span class="brand-mark" aria-hidden="true">IE</span>
                <span class="section-kicker">Ивкони Експрес · Деловодна система</span>
                <h1>Сменете временната парола</h1>
                <p class="section-description">Администраторът зададе временна парола. Създайте лична парола, за да продължите.</p>
                <form id="forcedPasswordChangeForm">
                    <div class="form-group">
                        <label for="forcedNewPassword">Нова парола</label>
                        <input type="password" id="forcedNewPassword" minlength="6" autocomplete="new-password" required>
                    </div>
                    <div class="form-group">
                        <label for="forcedNewPasswordConfirm">Повторете новата парола</label>
                        <input type="password" id="forcedNewPasswordConfirm" minlength="6" autocomplete="new-password" required>
                    </div>
                    <button type="submit" class="btn btn-primary" id="forcedPasswordChangeSubmit">Запази и продължи</button>
                </form>
                <p class="form-status" id="forcedPasswordChangeMessage" role="status" aria-live="polite"></p>
                <button type="button" class="login-reset-button" id="forcedPasswordSignOut">Изход</button>
            </div>
        </main>
    `;

    document.getElementById('forcedPasswordChangeForm').addEventListener('submit', completeForcedPasswordChange);
    document.getElementById('forcedPasswordSignOut').addEventListener('click', signOutFromForcedPasswordChange);
}

async function completeForcedPasswordChange(event) {
    event.preventDefault();
    const password = document.getElementById('forcedNewPassword').value;
    const confirmation = document.getElementById('forcedNewPasswordConfirm').value;
    const validationError = validateNewPassword(password, confirmation);
    if (validationError) {
        setFormStatus('forcedPasswordChangeMessage', validationError, 'error');
        return;
    }

    const button = document.getElementById('forcedPasswordChangeSubmit');
    button.disabled = true;
    setFormStatus('forcedPasswordChangeMessage', '');
    try {
        const { error } = await supabase.functions.invoke('complete-forced-password-change', {
            body: { password }
        });
        if (error) throw error;

        const { error: signOutError } = await supabase.auth.signOut();
        if (signOutError) {
            setFormStatus('forcedPasswordChangeMessage', `Паролата е сменена, но излизането не успя: ${signOutError.message}. Използвайте бутона „Изход“ и влезте отново.`, 'error');
            return;
        }
        showLoginScreen('Паролата е сменена. Влезте с новата парола.');
    } catch (error) {
        console.error('Задължителната смяна на парола не беше завършена:', error);
        setFormStatus('forcedPasswordChangeMessage', `Паролата не беше сменена: ${error.message}`, 'error');
    } finally {
        button.disabled = false;
    }
}

async function signOutFromForcedPasswordChange() {
    const { error } = await supabase.auth.signOut();
    if (error) {
        setFormStatus('forcedPasswordChangeMessage', `Излизането не успя: ${error.message}`, 'error');
        return;
    }
    showLoginScreen();
}

async function handlePasswordRecovery(event) {
    event.preventDefault();
    const password = document.getElementById('recoveryPassword').value;
    const confirmation = document.getElementById('recoveryPasswordConfirm').value;
    const validationError = validateNewPassword(password, confirmation);
    if (validationError) {
        setFormStatus('recoveryPasswordMessage', validationError, 'error');
        return;
    }

    const button = document.getElementById('recoveryPasswordSubmit');
    button.disabled = true;
    setFormStatus('recoveryPasswordMessage', '');
    try {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;

        const { error: signOutError } = await supabase.auth.signOut();
        if (signOutError) {
            console.error('Паролата е сменена, но сесията не беше прекратена:', signOutError);
            setFormStatus('recoveryPasswordMessage', 'Паролата е сменена, но излизането не успя. Затворете и отворете приложението отново.', 'error');
            return;
        }
        showLoginScreen('Паролата е сменена. Влезте с новата парола.');
    } catch (error) {
        console.error('Паролата не беше сменена:', error);
        setFormStatus('recoveryPasswordMessage', `Паролата не беше сменена: ${error.message}`, 'error');
    } finally {
        button.disabled = false;
    }
}

async function cancelPasswordRecovery() {
    const { error } = await supabase.auth.signOut();
    if (error) {
        setFormStatus('recoveryPasswordMessage', `Сесията не беше прекратена: ${error.message}`, 'error');
        return;
    }
    showLoginScreen();
}

async function changeOwnPassword(event) {
    event.preventDefault();
    const form = document.getElementById('changePasswordForm');
    const currentPasswordInput = document.getElementById('currentPassword');
    const password = document.getElementById('newPassword').value;
    const confirmation = document.getElementById('newPasswordConfirm').value;
    const validationError = validateNewPassword(password, confirmation);
    if (validationError) {
        setFormStatus('changePasswordMessage', validationError, 'error');
        return;
    }

    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    setFormStatus('changePasswordMessage', '');
    try {
        const { data, error: userError } = await supabase.auth.getUser();
        if (userError) throw userError;
        if (!data.user || !data.user.email) throw new Error('Не може да се потвърди имейлът на профила.');

        const { error: reauthenticationError } = await supabase.auth.signInWithPassword({
            email: data.user.email,
            password: currentPasswordInput.value
        });
        if (reauthenticationError) throw new Error('Текущата парола е грешна.');

        const { error: updateError } = await supabase.auth.updateUser({ password });
        if (updateError) throw updateError;

        form.reset();
        setFormStatus('changePasswordMessage', 'Паролата е сменена успешно.', 'success');
    } catch (error) {
        console.error('Паролата не беше сменена:', error);
        currentPasswordInput.value = '';
        setFormStatus('changePasswordMessage', `Паролата не беше сменена: ${error.message}`, 'error');
    } finally {
        button.disabled = false;
    }
}

// Handle Login
async function handleLogin(event) {
    event.preventDefault();
    const email = document.getElementById('authEmail').value.trim();
    const password = document.getElementById('authPassword').value;
    const button = document.getElementById('authSubmitBtn');
    button.disabled = true;
    setFormStatus('authMessage', '');

    try {
        await clearCachedAuthSession();
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        location.reload();
    } catch (error) {
        setFormStatus('authMessage', `Входът не успя: ${error.message}`, 'error');
    } finally {
        button.disabled = false;
    }
}

// Update UI with current user
function updateUI() {
    document.getElementById('currentUser').textContent = app.currentUser.name;
    document.getElementById('currentRole').textContent = app.currentUser.role;
    document.getElementById('userCreatePanel').hidden = app.currentUser.role !== 'администратор';
    document.getElementById('adminPasswordResetPanel').hidden = app.currentUser.role !== 'администратор';
    populateRelatedDocumentOptions();
    if (app.currentUser.role === 'преглед') {
        document.querySelector('.nav-item[onclick="switchSection(\'create\')"]').hidden = true;
    }
}

// Switch Sections
function switchSection(sectionName) {
    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    document.getElementById(sectionName).classList.add('active');
    const navItem = document.querySelector(`.nav-item[onclick="switchSection('${sectionName}')"]`);
    if (navItem) navItem.classList.add('active');

    if (sectionName === 'documents') loadDocuments();
    if (sectionName === 'registry') loadRegistry();
    if (sectionName === 'users') loadUsers();
    if (sectionName === 'workflow') loadWorkflow();
    if (sectionName === 'reports') loadReports();
    if (sectionName === 'dashboard') loadDashboard();
}

function loadRegistry() {
    const query = document.getElementById('registryQuery').value.trim().toLocaleLowerCase('bg-BG');
    const dateFromInput = document.getElementById('registryDateFrom').value.trim();
    const dateToInput = document.getElementById('registryDateTo').value.trim();
    const dateFrom = parseDateDdMmYyyyToIso(dateFromInput);
    const dateTo = parseDateDdMmYyyyToIso(dateToInput);
    const type = document.getElementById('registryType').value;
    const invalidDate = (dateFromInput && !dateFrom) || (dateToInput && !dateTo);
    const invalidRange = dateFrom && dateTo && dateFrom > dateTo;
    document.getElementById('registryFilterError').textContent = invalidRange
        ? 'Началната дата трябва да е преди или равна на крайната.'
        : invalidDate
            ? 'Въведете валидна дата във формат ДД/MM/ГГГГ.'
        : '';
    const registered = app.documents.filter(doc => doc.isInRegistry);
    const matches = registered.filter(doc => {
        if (invalidDate || invalidRange || (type && (doc.type || doc.category) !== type)) return false;
        if (dateFrom || dateTo) {
            const date = String(doc.registryDate || doc.dateReceived || '').match(/^\d{4}-\d{2}-\d{2}(?=$|T)/);
            if (!date) return false;
            const parsedDate = new Date(`${date[0]}T00:00:00Z`);
            if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date[0]) return false;
            if ((dateFrom && date[0] < dateFrom) || (dateTo && date[0] > dateTo)) return false;
        }
        const relatedDocument = getRelatedDocument(doc);
        const fields = [
            doc.docNumber, doc.title, doc.type, doc.category, doc.department,
            doc.departmentName, doc.dateReceived, doc.registryDate, doc.owner,
            doc.sender, doc.senderNumber, doc.recipient, doc.content, doc.excelSource && doc.excelSource.sheet,
            relatedDocument && relatedDocument.docNumber, relatedDocument && relatedDocument.title,
            ...(doc.excelSource ? doc.excelSource.cells : [])
        ];
        return fields.some(value => String(value == null ? '' : value).toLocaleLowerCase('bg-BG').includes(query));
    });

    document.getElementById('registryCount').textContent =
        `Показани: ${matches.length} от ${registered.length} регистрирани документа`;
    document.getElementById('registryTable').innerHTML = matches.map(doc => {
        const source = doc.excelSource;
        const institution = source && source.sheet === 'РЕГ-кореспонденция'
            ? source.cells[3]
            : doc.sender || doc.recipient || '';
        const relatedDocument = getRelatedDocument(doc);
        return `<tr>
            <td>${escapeHtml(source ? source.cells[0] : '')}</td>
            <td>${escapeHtml(doc.docNumber || 'Не е посочен')}</td>
            <td>${escapeHtml(formatDateDdMmYyyy(doc.registryDate || doc.dateReceived))}</td>
            <td><span class="registry-type">${escapeHtml(doc.type || doc.category || 'Не е посочен')}</span></td>
            <td>${escapeHtml(doc.department || 'Не е посочен')}</td>
            <td>${escapeHtml(institution || 'Не е посочена')}</td>
            <td>${relatedDocument
                ? `<button type="button" class="btn btn-action" data-document-id="${escapeHtml(relatedDocument.id)}" onclick="viewDocumentDetails(this.dataset.documentId)">№ ${escapeHtml(relatedDocument.docNumber || 'Без номер')}</button>`
                : '—'}</td>
            <td>${escapeHtml(doc.title)}</td>
            <td>${escapeHtml(source ? source.sheet : 'Система')}</td>
            <td><button type="button" class="btn btn-action" data-document-id="${escapeHtml(doc.id)}" onclick="viewDocumentDetails(this.dataset.documentId)">${uiIcon('eye')} Преглед</button></td>
        </tr>`;
    }).join('') || '<tr><td colspan="10">Няма намерени регистрирани документи.</td></tr>';
}

function clearRegistryFilters() {
    ['registryQuery', 'registryDateFrom', 'registryDateTo', 'registryType'].forEach(id => {
        document.getElementById(id).value = '';
    });
    loadRegistry();
}

// Load Dashboard
function loadDashboard() {
    const stats = {
        total: app.documents.length,
        pending: app.documents.filter(d => d.status === 'одобрение').length,
        approved: app.documents.filter(d => d.status === 'одобрен').length,
        users: app.users.length
    };

    document.getElementById('totalDocs').textContent = stats.total;
    document.getElementById('pendingDocs').textContent = stats.pending;
    document.getElementById('approvedDocs').textContent = stats.approved;
    document.getElementById('totalUsers').textContent = stats.users;

    // Recent Documents
    const recent = app.documents.slice(-5).reverse().map(doc => `
        <div class="document-card">
            <div class="document-title">${escapeHtml(doc.title)}</div>
            ${renderDocumentMeta(doc)}
            <div style="margin-top: 10px;">
                <span class="status-badge status-${escapeHtml(doc.status.replace(/ /g, '-'))}">${escapeHtml(doc.status)}</span>
            </div>
            <div class="document-actions">
                <button class="btn btn-action" data-id="${escapeHtml(doc.id)}" onclick="viewDocumentDetails(this.dataset.id)">${uiIcon('eye')} Преглед</button>
                ${canEditDocument(doc) ? `<button class="btn btn-action" data-id="${escapeHtml(doc.id)}" onclick="editDocument(this.dataset.id)">${uiIcon('edit')} Редактирай</button>` : ''}
            </div>
        </div>
    `).join('');

    document.getElementById('recentDocuments').innerHTML = `
        <h4>Скорошни документи</h4>
        ${recent || '<p style="color: #7f8c8d;">Няма документи</p>'}
    `;
}

// Create Document with Registry Validation
async function createDocument(event) {
    event.preventDefault();
    if (app.currentUser.role === 'преглед') {
        showAlert('Нямате право да създавате документи.', 'error');
        return;
    }

    const title = document.getElementById('docTitle').value;
    const type = document.getElementById('docCategory').value;
    const priority = document.getElementById('docPriority').value;
    const content = document.getElementById('docContent').value;
    const owner = document.getElementById('docOwner').value || app.currentUser.name;
    const department = document.getElementById('docDepartment').value || app.currentUser.department || 'ИД';
    const deadlineInput = document.getElementById('docDeadline').value.trim();
    const deadline = deadlineInput ? parseDateDdMmYyyyToIso(deadlineInput) : '';
    const sender = document.getElementById('docSender').value.trim();
    const senderNumber = document.getElementById('docSenderNumber').value.trim();
    const recipient = document.getElementById('docRecipient').value.trim();
    const relatedDocumentId = document.getElementById('docRelatedDocument').value;
    const relatedDocument = relatedDocumentId
        ? app.documents.find(document => document.id === relatedDocumentId)
        : null;

    if (deadlineInput && !deadline) {
        showAlert('Въведете валидна дата във формат ДД/MM/ГГГГ.', 'error');
        return;
    }

    // Validate document type from registry
    if (!ORGANIZATION.documentTypes.includes(type)) {
        showAlert('⚠️ Невалиден тип документ!', 'error');
        return;
    }
    if (relatedDocumentId && !relatedDocument) {
        showAlert('Избраният свързан документ вече не е наличен. Обновете страницата и опитайте отново.', 'error');
        return;
    }

    const docNumber = type === 'изходящ' && relatedDocumentId
        ? getNextOutgoingResponseNumber(app.documents, relatedDocumentId) || generateDocumentNumber(type)
        : generateDocumentNumber(type);

    const doc = {
        id: 'doc_' + crypto.randomUUID(),
        docNumber: docNumber,
        title: title,
        type: type,
        priority: priority,
        content: content,
        owner: owner,
        department: department,
        departmentName: getDepartmentName(department),
        deadline: deadline,
        status: 'черновик',
        dateReceived: new Date().toISOString().split('T')[0],
        createdAt: new Date().toISOString(),
        createdBy: app.currentUser.id,
        createdByName: app.currentUser.name,
        updatedAt: new Date().toISOString(),
        updatedBy: app.currentUser.id,
        approvals: [],
        isInRegistry: false,
        ...(relatedDocumentId ? { relatedDocumentId } : {}),
        ...(type === 'входящ' ? { sender, senderNumber } : {}),
        ...(type === 'изходящ' ? { recipient } : {})
    };

    app.documents.push(doc);
    app.versions[doc.id] = [{
        version: 1,
        content: doc.content,
        createdAt: doc.createdAt,
        createdBy: app.currentUser.name,
        changes: 'Начално създаване'
    }];

    addWorkflowEvent(doc.id, 'created', `Документ №${docNumber} създаден от ${app.currentUser.name}`);
    if (!await persistChanges()) return;

    showAlert(`✅ Документ №${docNumber} успешно създаден!`, 'success');
    event.target.reset();
    populateRelatedDocumentOptions();
    toggleDocumentPartyFields();
    switchSection('documents');
}

function toggleDocumentPartyFields() {
    const type = document.getElementById('docCategory').value;
    document.getElementById('incomingDocumentFields').hidden = type !== 'входящ';
    document.getElementById('outgoingDocumentFields').hidden = type !== 'изходящ';
}

// Generate the next sequential document number for the selected document type.
function generateDocumentNumber(documentType) {
    return getNextSequentialDocumentNumber(app.documents, documentType);
}

function populateRelatedDocumentOptions() {
    const select = document.getElementById('docRelatedDocument');
    const selectedId = select.value;
    const options = app.documents.slice().reverse().map(document =>
        `<option value="${escapeHtml(document.id)}">${escapeHtml(document.docNumber || 'Без номер')} — ${escapeHtml(document.title)} (${escapeHtml(document.type || document.category || 'Документ')})</option>`
    );
    select.innerHTML = '<option value="">Без свързан документ</option>' + options.join('');
    if (app.documents.some(document => document.id === selectedId)) {
        select.value = selectedId;
    }
}

function getRelatedDocument(document) {
    return document.relatedDocumentId
        ? app.documents.find(candidate => candidate.id === document.relatedDocumentId) || null
        : null;
}

// Get department name by code
function getDepartmentName(departmentCode) {
    const dept = ORGANIZATION.departments.find(d => d.code === departmentCode);
    return dept ? dept.name : 'Неизвестен отдел';
}

// Add document to registry
async function addToRegistry(docId) {
    const doc = app.documents.find(d => d.id === docId);
    if (!doc) return;

    if (!doc.isInRegistry) {
        doc.isInRegistry = true;
        doc.registryDate = new Date().toISOString().split('T')[0];
        doc.status = 'регистриран';
        
        addWorkflowEvent(docId, 'registered', `Документ №${doc.docNumber} регистриран в деловодството`);
        if (!await persistChanges()) {
            loadDocuments();
            return;
        }
        
        showAlert(`✅ Документ №${doc.docNumber} добавлен в регистъра!`, 'success');
        loadDocuments();
    }
}

// Generate registry report
function generateRegistryReport() {
    const registeredDocs = app.documents.filter(d => d.isInRegistry);
    const byDepartment = {};
    const byType = {};
    
    registeredDocs.forEach(doc => {
        // Count by department
        byDepartment[doc.department] = (byDepartment[doc.department] || 0) + 1;
        // Count by type
        byType[doc.type] = (byType[doc.type] || 0) + 1;
    });
    
    return {
        totalDocuments: registeredDocs.length,
        byDepartment: byDepartment,
        byType: byType,
        documents: registeredDocs
    };
}

// Load Documents
function renderDocumentMeta(doc, showDepartment = false) {
    const relatedDocument = getRelatedDocument(doc);
    return `<div class="document-meta">
        <span>${uiIcon('file')} ${escapeHtml(doc.type || doc.category || 'Не е посочен')}</span>
        ${showDepartment ? `<span>${uiIcon('building')} ${escapeHtml(doc.department || 'Не е посочен')} (${escapeHtml(doc.departmentName || 'Не е посочен')})</span>` : ''}
        <span>${uiIcon('user')} ${escapeHtml(doc.owner)}</span>
        <span>${uiIcon('calendar')} ${documentDisplayDate(doc)}</span>
        ${relatedDocument ? `<span>${uiIcon('file')} Свързан с №${escapeHtml(relatedDocument.docNumber || 'Без номер')}</span>` : ''}
        ${showDepartment ? `<span>Приоритет: <strong>${escapeHtml(doc.priority)}</strong></span>` : ''}
    </div>`;
}

function loadDocuments() {
    const html = app.documents.length > 0 ? app.documents.map(doc => `
        <div class="document-card">
            <div class="document-title">
                ${uiIcon('file')} <span>${escapeHtml(doc.docNumber || 'Без номер')} - ${escapeHtml(doc.title)}</span>
                ${doc.isInRegistry ? `<span class="registry-badge">${uiIcon('check')} В регистъра</span>` : ''}
            </div>
            ${renderDocumentMeta(doc, true)}
            <div style="margin: 10px 0;">
                <span class="status-badge status-${escapeHtml(doc.status.replace(/ /g, '-'))}">${escapeHtml(doc.status)}</span>
            </div>
            <div class="document-actions">
                <button class="btn btn-action" data-id="${escapeHtml(doc.id)}" onclick="viewDocumentDetails(this.dataset.id)">${uiIcon('eye')} Преглед</button>
                ${canEditDocument(doc) ? `<button class="btn btn-action" data-id="${escapeHtml(doc.id)}" onclick="editDocument(this.dataset.id)">${uiIcon('edit')} Редактирай</button>` : ''}
                ${canApproveDocument(doc) ? `<button class="btn btn-action btn-action-success" data-id="${escapeHtml(doc.id)}" onclick="approveDocument(this.dataset.id)">${uiIcon('check')} Одобри</button>` : ''}
                ${canRejectDocument(doc) ? `<button class="btn btn-action btn-action-danger" data-id="${escapeHtml(doc.id)}" onclick="rejectDocument(this.dataset.id)">${uiIcon('x')} Отхвърли</button>` : ''}
                ${app.currentUser.role === 'администратор' && !doc.isInRegistry ? `<button class="btn btn-action" data-id="${escapeHtml(doc.id)}" onclick="addToRegistry(this.dataset.id)">${uiIcon('plus')} В регистъра</button>` : ''}
                <button class="btn btn-action" data-id="${escapeHtml(doc.id)}" onclick="showVersionHistory(this.dataset.id)">${uiIcon('history')} История</button>
            </div>
        </div>
    `).join('') : '<div class="empty-state"><p>Няма документи</p></div>';

    document.getElementById('documentsList').innerHTML = html;
}

// View Document Details
function viewDocumentDetails(docId) {
    const doc = app.documents.find(d => d.id === docId);
    if (!doc) return;

    const versions = app.versions[docId] || [];
    const relatedDocument = getRelatedDocument(doc);
    const html = `
        <div style="margin-bottom: 20px; background: #f0f4ff; padding: 15px; border-radius: 8px; border-left: 4px solid #667eea;">
            <h4>Данни по регистъра</h4>
            <p><strong>Номер на документ:</strong> ${escapeHtml(doc.docNumber || 'Не е посочен')}</p>
            <p><strong>Дата на регистрация:</strong> ${escapeHtml(formatDateDdMmYyyy(doc.dateReceived))}</p>
            <p><strong>Отдел:</strong> [${escapeHtml(doc.department || '')}] ${escapeHtml(doc.departmentName || 'Не е посочен')}</p>
            <p><strong>Тип документ:</strong> ${escapeHtml(doc.type || doc.category || 'Не е посочен')}</p>
            ${doc.type === 'входящ' ? `
                <p><strong>Подател:</strong> ${escapeHtml(doc.sender || 'Не е посочен')}</p>
                <p><strong>Входящ номер на подателя:</strong> ${escapeHtml(doc.senderNumber || 'Не е посочен')}</p>
            ` : ''}
            ${doc.type === 'изходящ' ? `
                <p><strong>Получател:</strong> ${escapeHtml(doc.recipient || 'Не е посочен')}</p>
            ` : ''}
            ${relatedDocument ? `
                <p><strong>${doc.type === 'изходящ' ? 'Отговор на' : 'Свързан документ'}:</strong>
                    <button type="button" class="btn btn-action" data-document-id="${escapeHtml(relatedDocument.id)}" onclick="viewDocumentDetails(this.dataset.documentId)">
                        № ${escapeHtml(relatedDocument.docNumber || 'Без номер')} — ${escapeHtml(relatedDocument.title)}
                    </button>
                </p>
            ` : ''}
            <p><strong>Статус в регистъра:</strong> ${doc.isInRegistry ? 'Регистриран на ' + escapeHtml(formatDateDdMmYyyy(doc.registryDate)) : 'Не е регистриран'}</p>
        </div>

        <div style="margin-bottom: 20px;">
            <h4>Информация</h4>
            <p><strong>Заглавие:</strong> ${escapeHtml(doc.title)}</p>
            <p><strong>Приоритет:</strong> ${escapeHtml(doc.priority)}</p>
            <p><strong>Собственик:</strong> ${escapeHtml(doc.owner)}</p>
            <p><strong>Създан от:</strong> ${escapeHtml(doc.createdByName || 'Не е посочен')}</p>
            <p><strong>Статус:</strong> <span class="status-badge status-${escapeHtml(doc.status.replace(/ /g, '-'))}">${escapeHtml(doc.status)}</span></p>
            <p><strong>Краен срок:</strong> ${escapeHtml(doc.deadline ? formatDateDdMmYyyy(doc.deadline) : 'Не е указан')}</p>
            <p><strong>Създан на:</strong> ${doc.excelSource ? 'Не е посочена' : formatDate(doc.createdAt)}</p>
            <p><strong>Последно редактиран:</strong> ${formatDate(doc.updatedAt)}</p>
        </div>

        <div style="margin-bottom: 20px;">
            <h4>Съдържание</h4>
            <div style="background: #f8f9fa; padding: 15px; border-radius: 5px; border-left: 4px solid #667eea;">
                ${escapeHtml(doc.content).replace(/\n/g, '<br>')}
            </div>
        </div>

        <div class="attachment-section">
            <h4>Сканирани копия</h4>
            <p class="filter-hint">Разрешени формати: PDF, JPG и PNG. Максимален размер: 25 MB.</p>
            ${app.currentUser.role !== 'преглед' ? `<form class="attachment-upload" data-document-id="${escapeHtml(doc.id)}" onsubmit="uploadAttachment(event)">
                <input type="file" name="scan" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" required>
                <button type="submit" class="btn btn-primary">Качи сканирано копие</button>
            </form>` : ''}
            <div id="attachmentList-${escapeHtml(doc.id)}" aria-live="polite">Зареждане на файловете…</div>
        </div>

        ${doc.excelSource ? `
            <div style="margin-bottom: 20px;">
                <h4>Данни от Excel: ${escapeHtml(doc.excelSource.sheet)}, ред ${escapeHtml(doc.excelSource.row)}</h4>
                ${doc.excelSource.cells.map((value, index) => value === null || value === '' ? '' :
                    `<p><strong>${escapeHtml(excelColumnLabel(doc.excelSource.sheet, index))}:</strong> ${escapeHtml(value)}</p>`).join('')}
            </div>
        ` : ''}

        ${versions.length > 0 ? `
            <div class="version-history">
                <h4>История на версиите</h4>
                ${versions.map((v, i) => `
                    <div class="version-item">
                        <strong>Версия ${escapeHtml(v.version)}</strong>
                        <div class="version-time">${formatDate(v.createdAt)} - ${escapeHtml(v.createdBy)}</div>
                        <small style="color: #7f8c8d;">${escapeHtml(v.changes)}</small>
                    </div>
                `).join('')}
            </div>
        ` : ''}

        ${doc.approvals.length > 0 ? `
            <div style="margin-top: 20px; background: #f8f9fa; padding: 15px; border-radius: 5px;">
                <h4>Одобрения</h4>
                ${doc.approvals.map(a => `
                    <div style="margin-top: 10px;">
                        <strong>${escapeHtml(a.approvedBy)}</strong> - ${escapeHtml(a.status)}
                        <div style="font-size: 12px; color: #7f8c8d;">${formatDate(a.approvedAt)}</div>
                    </div>
                `).join('')}
            </div>
        ` : ''}
    `;

    document.getElementById('detailsTitle').textContent = doc.title;
    document.getElementById('detailsBody').innerHTML = html;
    document.getElementById('detailsModal').classList.add('active');
    loadAttachments(doc.id);
}

async function loadAttachments(docId) {
    const list = document.getElementById(`attachmentList-${docId}`);
    if (!list) return;

    try {
        const { data: attachments, error } = await supabase.from('dms_attachments')
            .select('id, original_name, size, uploaded_at, storage_path')
            .eq('document_id', docId).order('uploaded_at', { ascending: false });
        if (error) throw error;
        if (!document.getElementById(`attachmentList-${docId}`)) return;
        list.innerHTML = attachments.length ? `
            <ul class="attachment-list">
                ${attachments.map(attachment => `
                    <li>
                        <button type="button" class="btn btn-action" data-path="${escapeHtml(attachment.storage_path)}" data-name="${escapeHtml(attachment.original_name)}" onclick="downloadAttachment(this.dataset.path, this.dataset.name)">
                            ${escapeHtml(attachment.original_name)}
                        </button>
                        <span>${formatFileSize(attachment.size)} · ${formatDate(attachment.uploaded_at)}</span>
                    </li>
                `).join('')}
            </ul>
        ` : '<p>Няма прикачени сканирани копия.</p>';
    } catch (error) {
        console.error('Грешка при зареждане на прикачените файлове:', error);
        list.textContent = `Файловете не могат да бъдат заредени: ${error.message}`;
    }
}

async function downloadAttachment(path, name) {
    const popup = window.open('about:blank', '_blank');
    if (!popup) {
        showAlert('Разрешете изскачащите прозорци, за да изтеглите файла.', 'error');
        return;
    }
    popup.opener = null;
    try {
        const { data, error } = await supabase.storage.from('dms-attachments')
            .createSignedUrl(path, 60, { download: name });
        if (error) throw error;
        popup.location.replace(data.signedUrl);
    } catch (error) {
        popup.close();
        showAlert(`Файлът не може да бъде отворен: ${error.message}`, 'error');
    }
}

async function uploadAttachment(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const docId = form.dataset.documentId;
    const fileInput = form.elements.namedItem('scan');
    const submitButton = form.querySelector('button[type="submit"]');
    if (!fileInput.files.length) return;

    const file = fileInput.files[0];
    submitButton.disabled = true;

    try {
        const { extension, mimeType } = await validateAttachment(file);
        const path = `${docId}/${crypto.randomUUID()}.${extension}`;
        const bucket = supabase.storage.from('dms-attachments');
        const { error: uploadError } = await bucket.upload(path, file, { contentType: mimeType });
        if (uploadError) throw uploadError;
        const { error: metadataError } = await supabase.from('dms_attachments').insert({
            document_id: docId,
            original_name: file.name,
            storage_path: path,
            mime_type: mimeType,
            size: file.size,
            uploaded_by: app.currentUser.id
        });
        if (metadataError) {
            throw new Error(`${metadataError.message}. Каченият файл може да остане в частното хранилище; уведомете администратора.`);
        }
        form.reset();
        await loadAttachments(docId);
        showAlert('Сканираното копие е записано.', 'success');
    } catch (error) {
        console.error('Грешка при качване на сканираното копие:', error);
        showAlert(`Файлът не беше записан: ${error.message}`, 'error');
    } finally {
        submitButton.disabled = false;
    }
}

function formatFileSize(size) {
    if (size < 1024 * 1024) return `${Math.max(1, Math.round(size / 1024))} KB`;
    return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

// Can Edit Document
function canEditDocument(doc) {
    if (app.currentUser.role === 'администратор') return true;
    if (app.currentUser.role !== 'преглед' && doc.createdBy === app.currentUser.id && doc.status === 'черновик') return true;
    return false;
}

// Can Approve Document
function canApproveDocument(doc) {
    if (app.currentUser.role === 'администратор' || app.currentUser.role === 'мениджър') {
        return doc.status === 'одобрение';
    }
    return false;
}

// Can Reject Document
function canRejectDocument(doc) {
    return canApproveDocument(doc);
}

// Edit Document
async function editDocument(docId) {
    const doc = app.documents.find(d => d.id === docId);
    if (!doc || !canEditDocument(doc)) {
        alert('Нямате право да редактирате този документ');
        return;
    }

    const newContent = prompt('Редактирайте съдържанието:', doc.content);
    if (newContent && newContent !== doc.content) {
        const oldContent = doc.content;
        doc.content = newContent;
        doc.updatedAt = new Date().toISOString();
        doc.updatedBy = app.currentUser.id;

        // Add version
        const versions = app.versions[docId] || [];
        const lastVersion = versions[versions.length - 1];
        const newVersion = lastVersion ? lastVersion.version + 1 : 1;

        versions.push({
            version: newVersion,
            content: newContent,
            createdAt: new Date().toISOString(),
            createdBy: app.currentUser.name,
            changes: 'Редактиране'
        });

        app.versions[docId] = versions;
        addWorkflowEvent(docId, 'edited', `Редактиран от ${app.currentUser.name}`);
        if (!await persistChanges()) {
            loadDocuments();
            return;
        }

        showAlert('Документ успешно редактиран!', 'success');
        loadDocuments();
    }
}

// Approve Document
async function approveDocument(docId) {
    const doc = app.documents.find(d => d.id === docId);
    if (!doc) return;

    doc.status = 'одобрен';
    doc.approvals.push({
        approvedBy: app.currentUser.name,
        approvedAt: new Date().toISOString(),
        status: 'одобрен'
    });

    addWorkflowEvent(docId, 'approved', `Одобрен от ${app.currentUser.name}`);
    if (!await persistChanges()) {
        loadDocuments();
        return;
    }

    showAlert('Документ успешно одобрен!', 'success');
    loadDocuments();
}

// Reject Document
async function rejectDocument(docId) {
    const reason = prompt('Причина за отхвърляне:');
    if (!reason) return;

    const doc = app.documents.find(d => d.id === docId);
    if (!doc) return;

    doc.status = 'отхвърлен';
    doc.approvals.push({
        approvedBy: app.currentUser.name,
        approvedAt: new Date().toISOString(),
        status: 'отхвърлен',
        reason: reason
    });

    addWorkflowEvent(docId, 'rejected', `Отхвърлен от ${app.currentUser.name}: ${reason}`);
    if (!await persistChanges()) {
        loadDocuments();
        return;
    }

    showAlert('Документ отхвърлен!', 'error');
    loadDocuments();
}

// Show Version History
function showVersionHistory(docId) {
    viewDocumentDetails(docId);
}

// Search Documents
function performSearch() {
    const query = document.getElementById('searchQuery').value.toLowerCase();
    if (!query) {
        showAlert('Въведете ключови думи за търсене', 'info');
        return;
    }

    const results = app.documents.filter(doc =>
        doc.title.toLowerCase().includes(query) ||
        doc.content.toLowerCase().includes(query) ||
        (doc.type || doc.category || '').toLowerCase().includes(query) ||
        (doc.docNumber || '').toLowerCase().includes(query) ||
        doc.owner.toLowerCase().includes(query) ||
        [doc.sender, doc.senderNumber, doc.recipient]
            .some(value => String(value || '').toLowerCase().includes(query)) ||
        (doc.excelSource && doc.excelSource.cells.some(value => String(value || '').toLowerCase().includes(query)))
    );

    const html = results.length > 0 ? results.map(doc => `
        <div class="document-card">
            <div class="document-title">${highlightSearchTerm(doc.title, query)}</div>
            ${renderDocumentMeta(doc)}
            <div style="margin: 10px 0; max-height: 100px; overflow: hidden;">
                ${highlightSearchTerm(doc.content.substring(0, 200), query)}...
            </div>
            <div style="margin-top: 10px;">
                <span class="status-badge status-${escapeHtml(doc.status.replace(/ /g, '-'))}">${escapeHtml(doc.status)}</span>
            </div>
            <button class="btn btn-action" data-id="${escapeHtml(doc.id)}" onclick="viewDocumentDetails(this.dataset.id)" style="margin-top: 10px;">${uiIcon('eye')} Преглед</button>
        </div>
    `).join('') : '<div class="empty-state"><p>Няма намерени документи</p></div>';

    document.getElementById('searchResults').innerHTML = `
        <div style="margin-bottom: 20px;">
            <strong>Намерени: ${results.length} документи</strong>
        </div>
        ${html}
    `;
}

// Filter Documents
function filterDocuments() {
    const status = document.getElementById('filterStatus').value.toLowerCase();
    const filtered = app.documents.filter(d => d.status.toLowerCase().includes(status));

    const html = filtered.length > 0 ? filtered.map(doc => `
        <div class="document-card">
            <div class="document-title">${escapeHtml(doc.title)}</div>
            ${renderDocumentMeta(doc)}
            <div style="margin: 10px 0;">
                <span class="status-badge status-${escapeHtml(doc.status.replace(/ /g, '-'))}">${escapeHtml(doc.status)}</span>
            </div>
            <button class="btn btn-action" data-id="${escapeHtml(doc.id)}" onclick="viewDocumentDetails(this.dataset.id)" style="margin-top: 10px;">${uiIcon('eye')} Преглед</button>
        </div>
    `).join('') : '<div class="empty-state"><p>Няма документи със този статус</p></div>';

    document.getElementById('documentsList').innerHTML = html;
}

// Clear Filter
function clearFilter() {
    document.getElementById('filterStatus').value = '';
    loadDocuments();
}

// Load Workflow
function loadWorkflow() {
    const html = app.workflowHistory.length > 0 ? app.workflowHistory.slice(-10).reverse().map(event => `
        <tr>
            <td>${escapeHtml(event.documentTitle)}</td>
            <td>${escapeHtml(event.action)}</td>
            <td>${escapeHtml(event.user)}</td>
            <td>${formatDate(event.timestamp)}</td>
        </tr>
    `).join('') : '<tr><td colspan="4" style="text-align: center; color: #7f8c8d;">Няма история</td></tr>';

    document.getElementById('workflowTable').innerHTML = html;
}

// Add Workflow Event
function addWorkflowEvent(docId, action, details) {
    const doc = app.documents.find(d => d.id === docId);
    if (!doc) return;

    app.workflowHistory.push({
        documentId: docId,
        documentTitle: doc.title,
        action: action,
        details: details,
        user: app.currentUser.name,
        timestamp: new Date().toISOString()
    });
}

// Load Users
function loadUsers() {
    const filter = document.getElementById('userStatusFilter').value;
    const visibleUsers = app.users.filter(user => filter === 'всички' || user.status === filter);
    const html = visibleUsers.length > 0 ? visibleUsers.map(user => `
        <tr>
            <td>${escapeHtml(user.name)}</td>
            <td>${escapeHtml(user.role)}</td>
            <td><span class="status-badge ${user.status === 'активен' ? 'user-status-active' : 'user-status-inactive'}">${escapeHtml(user.status)}</span></td>
            <td>
                ${app.currentUser.role === 'администратор' && user.id !== app.currentUser.id
                    ? `<div class="user-actions">
                        <button class="btn btn-action" data-id="${escapeHtml(user.id)}" onclick="toggleUserStatus(this.dataset.id)">${user.status === 'активен' ? 'Деактивирай' : 'Активирай'}</button>
                        <button class="btn btn-action" data-id="${escapeHtml(user.id)}" onclick="selectUserForPasswordReset(this.dataset.id)">Задай парола</button>
                    </div>`
                    : '-'}
            </td>
        </tr>
    `).join('') : `<tr><td colspan="4" style="text-align: center; color: #7f8c8d;">Няма ${filter === 'деактивиран' ? 'деактивирани' : filter === 'активен' ? 'активни' : ''} потребители</td></tr>`;

    document.getElementById('usersTable').innerHTML = html;
}

function selectUserForPasswordReset(userId) {
    if (app.currentUser.role !== 'администратор') {
        showAlert('Само администратор може да сменя пароли на други потребители.', 'error');
        return;
    }
    const user = app.users.find(item => item.id === userId);
    if (!user || user.id === app.currentUser.id) {
        showAlert('Изберете друг съществуващ потребител.', 'error');
        return;
    }

    passwordResetTarget = user.id;
    document.getElementById('adminPasswordResetForm').reset();
    setFormStatus('adminPasswordResetMessage', '');
    document.getElementById('adminPasswordResetHeading').textContent = `Временна парола за ${user.name}`;
    document.getElementById('adminPasswordResetPanel').hidden = false;
    document.getElementById('adminTemporaryPassword').focus();
}

function cancelUserPasswordReset() {
    passwordResetTarget = null;
    document.getElementById('adminPasswordResetForm').reset();
    setFormStatus('adminPasswordResetMessage', '');
    document.getElementById('adminPasswordResetPanel').hidden = true;
}

async function resetUserPassword(event) {
    event.preventDefault();
    if (app.currentUser.role !== 'администратор') {
        showAlert('Само администратор може да сменя пароли на други потребители.', 'error');
        return;
    }
    const user = app.users.find(item => item.id === passwordResetTarget);
    if (!user || user.id === app.currentUser.id) {
        setFormStatus('adminPasswordResetMessage', 'Избраният потребител вече не е наличен.', 'error');
        return;
    }

    const password = document.getElementById('adminTemporaryPassword').value;
    const confirmation = document.getElementById('adminTemporaryPasswordConfirm').value;
    const validationError = validateNewPassword(password, confirmation);
    if (validationError) {
        setFormStatus('adminPasswordResetMessage', validationError, 'error');
        return;
    }

    const button = document.getElementById('adminPasswordResetSubmit');
    button.disabled = true;
    setFormStatus('adminPasswordResetMessage', '');
    try {
        const { error } = await supabase.functions.invoke('admin-reset-user-password', {
            body: { userId: user.id, password }
        });
        if (error) {
            let message = error.message;
            if (error.context instanceof Response) {
                const responseBody = await error.context.clone().json().catch(() => null);
                if (typeof responseBody?.error === 'string') message = responseBody.error;
            }
            throw new Error(message);
        }

        cancelUserPasswordReset();
        showAlert('Временната парола е зададена. Предайте я по защитен канал; при следващото влизане потребителят трябва да избере нова парола.', 'success');
    } catch (error) {
        console.error('Временната парола не беше зададена:', error);
        setFormStatus('adminPasswordResetMessage', `Паролата не беше зададена: ${error.message}`, 'error');
    } finally {
        button.disabled = false;
    }
}

async function toggleUserStatus(userId) {
    const user = app.users.find(item => item.id === userId);
    if (!user || app.currentUser.role !== 'администратор') return;
    const status = user.status === 'активен' ? 'деактивиран' : 'активен';
    const { error } = await supabase.rpc('dms_set_profile_status', { p_id: userId, p_status: status });
    if (error) {
        showAlert(`Статусът не беше променен: ${error.message}`, 'error');
        return;
    }
    try {
        await loadDataFromStorage();
        loadUsers();
        showAlert('Статусът е актуализиран.', 'success');
    } catch (reloadError) {
        showStartupError(reloadError);
    }
}

async function createUser(event) {
    event.preventDefault();
    if (app.currentUser.role !== 'администратор') {
        showAlert('Само администратор може да създава потребители.', 'error');
        return;
    }

    const department = document.getElementById('newUserDepartment');
    const payload = {
        name: document.getElementById('newUserName').value.trim(),
        email: document.getElementById('newUserEmail').value.trim(),
        password: document.getElementById('newUserPassword').value,
        role: document.getElementById('newUserRole').value,
        department: department.value
    };

    try {
        const { error } = await supabase.functions.invoke('admin-create-user', { body: payload });
        if (error) throw error;
    } catch (error) {
        let message = error.message;
        if (error.context instanceof Response) {
            const responseBody = await error.context.clone().json().catch(() => null);
            if (typeof responseBody?.error === 'string') message = responseBody.error;
        }
        showAlert(`Потребителят не беше създаден: ${message}`, 'error');
        return;
    }

    document.getElementById('userCreateForm').reset();
    try {
        await loadDataFromStorage();
        loadUsers();
        showAlert('Потребителят е създаден успешно.', 'success');
    } catch (error) {
        showAlert(`Потребителят е създаден, но списъкът не беше обновен: ${error.message}`, 'error');
    }
}

// Load Reports
function loadReports() {
    // Status Report
    const statusCount = {};
    app.documents.forEach(d => {
        statusCount[d.status] = (statusCount[d.status] || 0) + 1;
    });

    const statusHtml = Object.entries(statusCount).map(([status, count]) => `
        <div style="display: flex; justify-content: space-between; padding: 8px; border-bottom: 1px solid #ecf0f1;">
            <span>${escapeHtml(status)}</span>
            <strong>${count}</strong>
        </div>
    `).join('') || '<p style="color: #7f8c8d;">Няма данни</p>';

    document.getElementById('statusReport').innerHTML = statusHtml;

    // Category Report
    const categoryCount = {};
    app.documents.forEach(d => {
        const category = d.type || d.category || 'Не е посочен';
        categoryCount[category] = (categoryCount[category] || 0) + 1;
    });

    const categoryHtml = Object.entries(categoryCount).map(([category, count]) => `
        <div style="display: flex; justify-content: space-between; padding: 8px; border-bottom: 1px solid #ecf0f1;">
            <span>${escapeHtml(category)}</span>
            <strong>${count}</strong>
        </div>
    `).join('') || '<p style="color: #7f8c8d;">Няма данни</p>';

    document.getElementById('categoryReport').innerHTML = categoryHtml;

    // User Activity Report
    const userActivity = {};
    app.workflowHistory.forEach(event => {
        userActivity[event.user] = (userActivity[event.user] || 0) + 1;
    });

    const userHtml = Object.entries(userActivity).map(([user, count]) => `
        <div style="display: flex; justify-content: space-between; padding: 8px; border-bottom: 1px solid #ecf0f1;">
            <span>${escapeHtml(user)}</span>
            <strong>${count} действия</strong>
        </div>
    `).join('') || '<p style="color: #7f8c8d;">Няма данни</p>';

    document.getElementById('userActivityReport').innerHTML = userHtml;
}

// Modal Functions
function closeModal(modalId) {
    document.getElementById(modalId).classList.remove('active');
}

// Show Alert
function showAlert(message, type = 'info') {
    const alert = document.createElement('div');
    alert.className = `alert alert-${type}`;
    alert.textContent = message;
    alert.style.position = 'fixed';
    alert.style.top = '20px';
    alert.style.right = '20px';
    alert.style.zIndex = '2000';
    alert.style.maxWidth = '300px';

    document.body.appendChild(alert);

    setTimeout(() => alert.remove(), 3000);
}

// Utility Functions
function uiIcon(name) {
    return `<svg class="icon" aria-hidden="true"><use href="#icon-${name}"></use></svg>`;
}

function formatDate(dateString) {
    return formatDateDdMmYyyy(dateString);
}

function documentDisplayDate(doc) {
    return doc.excelSource
        ? `Регистрация: ${escapeHtml(formatDateDdMmYyyy(doc.dateReceived))}`
        : formatDate(doc.createdAt);
}

function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, char => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);
}

function excelColumnLabel(sheet, index) {
    const correspondence = sheet === 'РЕГ-кореспонденция';
    const labels = correspondence
        ? ['№ запис', 'Вх/Изх', 'Външен изходящ №', 'От/до институция', 'Скрита колона E', 'Код на звено', 'Код на звено (числов)', 'Пореден № на документ', '№ на свързан документ', 'Скрита колона J', 'Скрита колона K', 'Скрита колона L', 'Дата на регистрация', 'Регистрационен №', 'Пояснение', 'ПУП', 'Бзп', 'ПЖПС', 'ООП', 'ОУП', 'УС', 'ЧР', 'МТС']
        : ['№ запис', 'Код на звено', 'Код на звено (числов)', 'Пореден № на заповед', 'Скрита колона E', 'Скрита колона F', 'Скрита колона G', 'Дата на регистрация', 'Регистрационен №', 'Пояснение', 'ПУП', 'Бзп', 'ПЖПС', 'ООП', 'ОУП', 'ТИО', 'ЧР', 'МТС'];
    return labels[index] || `Колона ${index + 1}`;
}

function highlightSearchTerm(text, term) {
    const regex = new RegExp(`(${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
    return String(text).split(regex).map((part, index) =>
        index % 2 ? `<mark style="background: #fff3cd; padding: 2px;">${escapeHtml(part)}</mark>` : escapeHtml(part)
    ).join('');
}

// Logout
async function logout() {
    if (confirm('Сигурни ли сте, че искате да излезете?')) {
        try {
            const { error } = await supabase.auth.signOut();
            if (error) throw error;
            app.currentUser = null;
            location.reload();
        } catch (error) {
            showAlert(`Неуспешно излизане: ${error.message}`, 'error');
        }
    }
}

// Initialize when page loads
Object.assign(window, {
    handleLogin, switchSection, loadRegistry, clearRegistryFilters, filterDocuments,
    clearFilter, createDocument, toggleDocumentPartyFields, performSearch, loadUsers, createUser, closeModal, logout,
    viewDocumentDetails, editDocument, approveDocument, rejectDocument, toggleUserStatus,
    addToRegistry, showVersionHistory, uploadAttachment, downloadAttachment, changeOwnPassword,
    selectUserForPasswordReset, cancelUserPasswordReset, resetUserPassword
});
window.addEventListener('DOMContentLoaded', initApp);
