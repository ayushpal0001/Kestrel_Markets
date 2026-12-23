DO $$
BEGIN
  ALTER TABLE "ProgressEvent" DROP CONSTRAINT IF EXISTS "ProgressEvent_key_key";
EXCEPTION WHEN undefined_object THEN
  NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE "ProgressEvent" ADD CONSTRAINT "ProgressEvent_userId_key_unique" UNIQUE ("userId", "key");
EXCEPTION WHEN duplicate_object THEN
  NULL;
END $$;