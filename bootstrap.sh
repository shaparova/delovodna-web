#!/bin/bash
# Bootstrap script to set up Supabase

SUPABASE_URL="https://nvwwdksdvocnxgckedid.supabase.co"
SUPABASE_ANON_KEY="sb_publishable_YF2KhapZFXn7B8nyxU0V5A_d84X_sfR"
USER_ID="2277f734-77fb-4a9a-b52d-827acd916064"

echo "Setting up Supabase user profile..."

# This requires service role key - for now, we'll document what needs to be done
echo "To create the profile, you need to run this SQL in Supabase SQL Editor:"
echo ""
echo "INSERT INTO public.dms_profiles (id, name, role, status, department, department_name) VALUES"
echo "('$USER_ID', 'Администратор', 'администратор', 'активен', 'admin', 'Администрация');"
echo ""
echo "Or run this curl command with service role key:"
echo ""
echo "curl -X POST \\"
echo "  ${SUPABASE_URL}/rest/v1/dms_profiles \\"
echo "  -H 'apikey: SERVICE_ROLE_KEY' \\"
echo "  -H 'Authorization: Bearer SERVICE_ROLE_KEY' \\"
echo "  -H 'Content-Type: application/json' \\"
echo "  -d '{"id": \"${USER_ID}\", \"name\": \"Администратор\", \"role\": \"администратор\", \"status\": \"активен\", \"department\": \"admin\", \"department_name\": \"Администрация\"}'"
