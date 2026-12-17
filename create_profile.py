#!/usr/bin/env python3
"""
Create user profile in Supabase dms_profiles table
"""
import os
import requests
import json
from datetime import datetime

# Supabase credentials from .env
SUPABASE_URL = "https://nvwwdksdvocnxgckedid.supabase.co"
SUPABASE_ANON_KEY = os.environ.get("VITE_SUPABASE_ANON_KEY")
if not SUPABASE_ANON_KEY:
    raise RuntimeError("VITE_SUPABASE_ANON_KEY environment variable is required")

# User info - needs to match a Supabase Auth user
USER_EMAIL = "shaparova@abv.bg"
USER_ID = "2277f734-77fb-4a9a-b52d-827acd916064"

def create_profile():
    """Create user profile in dms_profiles table"""
    
    url = f"{SUPABASE_URL}/rest/v1/dms_profiles"
    
    headers = {
        "apikey": SUPABASE_ANON_KEY,
        "Authorization": f"Bearer {SUPABASE_ANON_KEY}",
        "Content-Type": "application/json",
        "Prefer": "return=representation"
    }
    
    # Profile data
    profile_data = {
        "id": USER_ID,
        "name": "Администратор",
        "role": "администратор",
        "status": "активен",
        "department": "admin",
        "department_name": "Администрация",
    }
    
    print(f"Creating profile for {USER_EMAIL}...")
    print(f"Profile data: {json.dumps(profile_data, indent=2, ensure_ascii=False)}")
    
    response = requests.post(url, json=profile_data, headers=headers)
    
    print(f"\nResponse Status: {response.status_code}")
    print(f"Response: {response.text}")
    
    if response.status_code in [200, 201]:
        print("\nProfile created successfully!")
        return True
    else:
        print("\nFailed to create profile: " + response.text)
        return False

if __name__ == "__main__":
    create_profile()
