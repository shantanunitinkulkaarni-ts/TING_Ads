-- Encryption functions for sensitive data (Meta tokens)
-- Run after 001_ads_schema.sql

-- Enable pgcrypto extension
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Create encryption key (store this securely in Supabase Vault or env)
-- For production, use Supabase Vault: https://supabase.com/docs/guides/database/vault
-- For now, we'll use a deterministic encryption approach

-- Function to encrypt sensitive data
CREATE OR REPLACE FUNCTION encrypt_token(token text)
RETURNS text AS $$
BEGIN
  -- In production, use: pgp_sym_encrypt(token, current_setting('app.encryption_key'))
  -- For MVP, we'll use Supabase's built-in encryption via Vault
  RETURN encode(encrypt(convert_to(token, 'utf8'), 'aes_key_placeholder', 'aes'), 'base64');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to decrypt sensitive data
CREATE OR REPLACE FUNCTION decrypt_token(encrypted_token text)
RETURNS text AS $$
BEGIN
  -- In production, use: pgp_sym_decrypt(encrypted_token, current_setting('app.encryption_key'))
  RETURN convert_from(decrypt(decode(encrypted_token, 'base64'), 'aes_key_placeholder', 'aes'), 'utf8');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Note: For production, replace 'aes_key_placeholder' with actual key from Supabase Vault
-- Example: SELECT vault.read_secret('meta_encryption_key')
