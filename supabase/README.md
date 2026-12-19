# Supabase backend

Apply `schema.sql` once in a **new** Supabase project using its SQL editor. Enable email/password Auth and disable public signup. Deploy the `admin-create-user` Edge Function from the repository root:

```sh
supabase functions deploy admin-create-user
```

The function uses Supabase's managed `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` environment variables. Never expose a service-role key to the browser. The schema grants `service_role` `SELECT`/`INSERT` on `dms_profiles` and column-level `UPDATE` only on `must_change_password`; application clients still cannot create or update profiles directly. The functions validate the caller's active administrator profile before allowing administrative changes.

Create the first administrator in the Supabase Auth dashboard, then provision that user with their actual Auth UUID in the SQL editor:

```sql
insert into public.dms_profiles (id, name, role, status, department, department_name)
values ('AUTH-USER-UUID', 'Name', 'администратор', 'активен', 'ИД', 'Department');
```

Replace placeholders. Provision the first administrator this way. After the function is deployed, active administrators can create users and set a temporary password for another user from the application's **Потребители** screen. Deploy the password functions with:

```sh
supabase functions deploy admin-reset-user-password
supabase functions deploy complete-forced-password-change
```

For an existing project, apply `migrations/20261217110000_force_password_change.sql` in the Supabase SQL Editor before deploying these functions. This blocks application data reads and writes until a user changes an administrator-assigned temporary password. For a new project, `schema.sql` already includes the required database changes.

For an existing project, also apply `migrations/20261219150000_document_correspondence_fields.sql` in the Supabase SQL Editor before using the incoming/outgoing document fields. It extends the existing draft validator to accept sender, sender number, and recipient values; it does not change existing documents. New projects get this validator from `schema.sql`.

For an existing project, apply `migrations/20261219185400_related_document_links.sql` in the Supabase SQL Editor before using related-document links or response numbering. It extends the same validator to accept the related document ID and does not change existing documents. New projects get this validator from `schema.sql`.

The administrator chooses a temporary password and must provide it to the user through a secure channel. The user must sign in with it and choose a personal password before accessing the application. Roles: `администратор`, `мениджър`, `служител`, `преглед`; statuses: `активен`, `деактивиран`. An active administrator can call `dms_set_profile_status(p_id uuid, p_status text)` for another user; self-deactivation is blocked. Profile recovery for a locked-out administrator still requires the dashboard/SQL editor. Inactive/missing profiles cannot use the application even with a valid Auth session.

Users can change their own password from **Потребители** after confirming their current password. The login screen also sends password-recovery email; the recovery link returns to the application at `?password-recovery=1`. Configure Supabase Auth email delivery (SMTP for production) and add the exact deployed callback URL (for example, `https://your-app.example/?password-recovery=1`) under **Authentication → URL Configuration → Redirect URLs**. Add the localhost callback too when testing locally. The app never sends or stores a user's password in an administrator profile.

## API contract

`dms_get_state()` returns `{revision, documents, users, versions, workflowHistory, currentUser}`, with profile `departmentName` and `createdAt` in camelCase. Users represent real profiles, not imported historical accounts. `dms_save_state(p_revision, p_documents, p_versions, p_workflow_history)` returns the numeric new revision. A stale revision raises SQLSTATE `40001`; reload and explicitly resolve, never blindly overwrite. Profiles are not writable through state.

No document deletion or historical log rewriting is permitted, including for administrators. New drafts must have the legacy document shape and authenticated author; staff can change only content and update metadata on their own drafts. Managers can additionally approve/reject pending documents by appending an approval. Administrators may change other fields, but not creation provenance or prior approvals. Each changed document requires exactly one matching, current-user workflow event; creation/editing requires one appended version authored by that user with matching content. Read-only users cannot save.

The private bucket `dms-attachments` accepts uploads from active non-read-only users at `<documentId>/<uuid>.<pdf|jpg|jpeg|png>`. Insert a `dms_attachments` row after the object upload with `document_id`, `original_name`, `storage_path`, `mime_type`, `size`, and `uploaded_by` equal to the Auth UUID; `id` and `uploaded_at` default automatically. The policy checks the document, path and object owner. All active users can read metadata and objects. Storage and database operations are separate: failed metadata insertion can leave a private orphan, and only a trusted operator should reconcile/remove orphans; client deletion is denied to protect recorded attachments. The database does not inspect file bytes or independently verify client-supplied filename/MIME/size; do not treat these as security scanning. Serve untrusted files safely and add trusted server-side inspection if required.

## Local migration (Node.js 24+)

Stop the old application and prevent writes to the new one for the entire migration. Back up the SQLite database **and its WAL** and uploads first. Apply the schema to an empty target, provision users separately, and from a trusted local shell set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `DMS_SQLITE_PATH` to the existing SQLite file. Then run `node supabase\migrate.mjs` from the web directory. The script reads `uploads` beside the SQLite file, sends data directly to the configured project over HTTPS (HTTP only for localhost), and logs counts rather than content. Do not copy the SQLite database, uploads, Excel snapshot, or credentials into the deployment.

Only a completely empty state is accepted. The initial import and each attachment are retryable with the identical source snapshot until any application state write occurs. Existing storage objects are compared byte-for-byte before reuse and metadata collisions are rejected; failed attachments are counted and cause a nonzero exit. Correct failures and rerun before enabling writes. Original legacy document actor IDs, workflow and versions remain unchanged; sanitized legacy user records are retained in the private state for privileged audit, not converted into fake Auth users. Legacy draft ownership therefore does not automatically transfer to new Auth accounts; an administrator must handle those drafts. Historical attachment uploader names are retained as `uploaded_by_name`, with `uploaded_by` null; no identity association is invented. Missing/mismatched/symlinked source files cause attachment failures. If the source changes between attempts, import is refused.

Run local tests with `node --test supabase\migrate.test.mjs`. These use synthetic data and do not contact Supabase. Run role/RLS/CAS and upload integration tests against an isolated Supabase project before production deployment.
