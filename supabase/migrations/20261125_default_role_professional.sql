-- =============================================================================
-- MIGRATION: 20261125_default_role_professional.sql
-- Changes new user default role from 'customer' to 'professional' (broker)
-- Run this in Supabase Dashboard → SQL Editor
-- =============================================================================

-- 1. Change column default
ALTER TABLE public.profiles
  ALTER COLUMN role SET DEFAULT 'professional';

-- 2. Update handle_new_user trigger to default to 'professional' + 'broker'
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ref_code TEXT;
BEGIN
  INSERT INTO public.profiles (
    id, email, full_name, role, professional_type, avatar_url, city
  )
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(
      NEW.raw_user_meta_data->>'full_name',
      NEW.raw_user_meta_data->>'name',
      split_part(NEW.email, '@', 1)
    ),
    -- Default to professional (broker), not customer
    COALESCE(NEW.raw_user_meta_data->>'role', 'professional'),
    COALESCE(NEW.raw_user_meta_data->>'professional_type', 'broker'),
    COALESCE(
      NEW.raw_user_meta_data->>'avatar_url',
      'https://api.dicebear.com/7.x/avataaars/svg?seed=' || NEW.email
    ),
    COALESCE(NEW.raw_user_meta_data->>'city', 'Mumbai')
  )
  ON CONFLICT (id) DO NOTHING;

  -- Initialize Token Wallet with 25 welcome credits
  INSERT INTO public.token_wallets (user_id, balance, total_earned, total_spent)
  VALUES (NEW.id, 25, 25, 0)
  ON CONFLICT (user_id) DO NOTHING;

  -- Welcome transaction
  INSERT INTO public.token_transactions (user_id, amount, type, description)
  VALUES (NEW.id, 25, 'earned_referred', 'Welcome bonus platform credits')
  ON CONFLICT DO NOTHING;

  -- Generate referral code
  v_ref_code := 'IP-' || UPPER(SUBSTRING(REPLACE(NEW.id::TEXT, '-', '') FROM 1 FOR 6));
  INSERT INTO public.referrals (referrer_id, referral_code, status, reward_tokens)
  VALUES (NEW.id, v_ref_code, 'pending', 50)
  ON CONFLICT DO NOTHING;

  RETURN NEW;
END;
$$;
