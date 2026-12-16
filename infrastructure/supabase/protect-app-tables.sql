-- Apply only to a NEW dedicated CollabDocs Supabase project, after Prisma migrations.
-- Prisma connects through a privileged database role; browser uses only Express JWT API.
-- Also disable Data API in this dedicated project's settings.
DO $$
DECLARE app_table text;
BEGIN
  FOREACH app_table IN ARRAY ARRAY[
    'User','Session','PasswordResetToken','Folder','Document','DocumentMember',
    'DocumentInvitation','DocumentVersion','DocumentFavorite','DocumentView',
    'Passkey','PasskeyChallenge','Comment','Notification','ActivityLog','FileAsset','_prisma_migrations'
  ] LOOP
    IF to_regclass(format('public.%I',app_table)) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',app_table);
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon, authenticated, PUBLIC',app_table);
    END IF;
  END LOOP;
END $$;
