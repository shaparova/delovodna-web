#!/usr/bin/env python3
"""
Confirm user and create profile using Python
"""
import os
import requests
import json
from datetime import datetime

SUPABASE_URL = "https://nvwwdksdvocnxgckedid.supabase.co"
# Need to get this from somewhere - for now we'll try with admin API endpoint

USER_ID = "2277f734-77fb-4a9a-b52d-827acd916064"
EMAIL = "shaparova@abv.bg"
SERVICE_ROLE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY")

def check_service_role_key():
    """Check if we have the service role key"""
    if not SERVICE_ROLE_KEY:
        print("SERVICE_ROLE_KEY not set. Need to get it from Supabase Settings > API")
        print("\nYou can set it with:")
        print("  set SUPABASE_SERVICE_ROLE_KEY=<your_key>  (Windows)")
        print("  export SUPABASE_SERVICE_ROLE_KEY=<your_key>  (Linux/Mac)")
        return False
    return True

def create_profile_and_confirm():
    """Create profile and confirm user"""
    if not check_service_role_key():
        # Try without service role key
        print("\nAttempting to create profile with guest access...")
        # This will likely fail, but we can try
        
    headers = {
        "apikey": SERVICE_ROLE_KEY or "sb_publishable_YF2KhapZFXn7B8nyxU0V5A_d84X_sfR",
        "Authorization": f"Bearer {SERVICE_ROLE_KEY or 'your_service_role_key'}",
        "Content-Type": "application/json"
    }
    
    # 1. Create profile
    profile_url = f"{SUPABASE_URL}/rest/v1/dms_profiles"
    profile_data = {
        "id": USER_ID,
        "name": "Администратор",
        "role": "администратор", 
        "status": "активен",
        "department": "admin",
        "department_name": "Администрация"
    }
    
    print(f"Creating profile...")
    response = requests.post(profile_url, json=profile_data, headers=headers)
    print(f"Status: {response.status_code}")
    print(f"Response: {response.text}\n")
    
    if response.status_code not in [200, 201]:
        print("Note: Profile creation may have failed due to permissions.")
        print("This is expected without SERVICE_ROLE_KEY.")
        print("\nTo fix this:")
        print("1. Go to https://supabase.com/dashboard/project/nvwwdksdvocnxgckedid/settings/api")
        print("2. Copy the 'service_role' (secret) key")
        print("3. Set environment variable: set SUPABASE_SERVICE_ROLE_KEY=<key>")
        print("4. Run this script again")

if __name__ == "__main__":
    create_profile_and_confirm()
