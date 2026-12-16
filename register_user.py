#!/usr/bin/env python3
"""
Register a new user in Supabase Auth
"""
import os
import requests
import json
from datetime import datetime

SUPABASE_URL = "https://nvwwdksdvocnxgckedid.supabase.co"
SUPABASE_KEY = "sb_publishable_YF2KhapZFXn7B8nyxU0V5A_d84X_sfR"

USER_EMAIL = "shaparova@abv.bg"
USER_PASSWORD = "Test123456!"

def signup_user():
    """Create a new user in Supabase Auth"""
    
    url = f"{SUPABASE_URL}/auth/v1/signup"
    
    headers = {
        "apikey": SUPABASE_KEY,
        "Content-Type": "application/json"
    }
    
    # User data
    user_data = {
        "email": USER_EMAIL,
        "password": USER_PASSWORD
    }
    
    print(f"Registering user: {USER_EMAIL}...")
    print(f"Password: {USER_PASSWORD}")
    
    response = requests.post(url, json=user_data, headers=headers)
    
    print(f"\nResponse Status: {response.status_code}")
    print(f"Response: {response.text}")
    
    if response.status_code in [200, 201]:
        result = response.json()
        user_id = result.get('user', {}).get('id') or result.get('id')
        print("User registered successfully!")
        print("User ID: " + str(user_id))
        print("Email: " + USER_EMAIL)
        return user_id
    else:
        print("Failed to register user: " + response.text)
        return None

if __name__ == "__main__":
    user_id = signup_user()
    if user_id:
        print("\nNext step: Create profile for user ID: " + str(user_id))
