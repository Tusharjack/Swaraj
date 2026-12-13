-- ============================================================================
-- IndoProperty (Swaraj) — Migration: App Update Notice + Scale Indexes
-- Date: 2026-12-13
--
-- Adds admin-controlled "please update the app" notice columns to
-- platform_settings, and performance indexes that keep the app responsive
-- as the user base grows (hundreds → thousands of users).
--
-- Safe to re-run (idempotent).
-- Run in Supabase → SQL Editor.
-- ============================================================================


-- ─────────────────────────────────────────────────────────────────────────────
-- 1. APP UPDATE NOTICE COLUMNS
--    Lets an admin publish an "update available" prompt from the Admin Panel.
-- ─────────────────────────────────────────────────────────────────────────────
ALTER TABLE public.platform_settings
  ADD COLUMN IF NOT EXISTS app_update_enabled  BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS latest_app_version  TEXT    NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS force_app_update    BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS app_update_url      TEXT    NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS app_update_message  TEXT    NOT NULL DEFAULT '';

-- Ensure the single settings row (id = 1) exists
INSERT INTO public.platform_settings (id) VALUES (1)
ON CONFLICT (id) DO NOTHING;

-- Pre-fill the Play Store link if it is still empty
UPDATE public.platform_settings
SET app_update_url = 'https://play.google.com/store/apps/details?id=com.swaraj.realestate'
WHERE id = 1 AND (app_update_url IS NULL OR app_update_url = '');

-- Policies already exist from the coin-wallet migration:
--   platform_settings_select_all   → everyone can READ the notice
--   platform_settings_admin_update → only admins can CHANGE it


-- ─────────────────────────────────────────────────────────────────────────────
-- 2. SCALE INDEXES
--    Foreign keys and "ORDER BY created_at DESC" queries are the hot paths.
--    Without these, list/filter queries do full table scans once the tables
--    grow past a few thousand rows.
-- ─────────────────────────────────────────────────────────────────────────────

-- Properties (search, city filter, owner dashboard)
CREATE INDEX IF NOT EXISTS idx_properties_created_at ON public.properties (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_properties_owner      ON public.properties (owner_id);
CREATE INDEX IF NOT EXISTS idx_properties_city       ON public.properties (city);
CREATE INDEX IF NOT EXISTS idx_properties_listing    ON public.properties (listing_type);

-- Reels feed
CREATE INDEX IF NOT EXISTS idx_reels_created_at ON public.reels (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reels_user_id    ON public.reels (user_id);
CREATE INDEX IF NOT EXISTS idx_reels_status     ON public.reels (status);

-- Reel interactions
CREATE INDEX IF NOT EXISTS idx_reel_likes_reel    ON public.reel_likes (reel_id);
CREATE INDEX IF NOT EXISTS idx_reel_likes_user    ON public.reel_likes (user_id);
CREATE INDEX IF NOT EXISTS idx_reel_comments_reel ON public.reel_comments (reel_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reel_saves_reel    ON public.reel_saves (reel_id);

-- Saved properties & follows
CREATE INDEX IF NOT EXISTS idx_saved_properties_user ON public.saved_properties (user_id);
CREATE INDEX IF NOT EXISTS idx_followers_follower    ON public.followers (follower_id);
CREATE INDEX IF NOT EXISTS idx_followers_following   ON public.followers (following_id);

-- Enquiries
CREATE INDEX IF NOT EXISTS idx_enquiries_recipient ON public.enquiries (recipient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_enquiries_sender    ON public.enquiries (sender_id);

-- Chat (messages are polled/realtime per enquiry thread)
CREATE INDEX IF NOT EXISTS idx_chat_messages_enquiry ON public.chat_messages (enquiry_id, created_at);
CREATE INDEX IF NOT EXISTS idx_chat_messages_sender  ON public.chat_messages (sender_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_receiver ON public.chat_messages (receiver_id, read);

-- Notifications
CREATE INDEX IF NOT EXISTS idx_notifications_user ON public.notifications (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_unread ON public.notifications (user_id, read);

-- Tokens, loans, reports
CREATE INDEX IF NOT EXISTS idx_token_tx_user   ON public.token_transactions (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_loans_user      ON public.loan_applications (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_loans_status    ON public.loan_applications (status);
CREATE INDEX IF NOT EXISTS idx_reports_created ON public.reports (created_at DESC);

-- ─────────────────────────────────────────────────────────────────────────────
-- Done. Verify the new columns:
--   SELECT * FROM public.platform_settings;
-- ─────────────────────────────────────────────────────────────────────────────
