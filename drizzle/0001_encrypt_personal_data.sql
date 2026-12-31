-- Earlier rows hold readable names and emails. They are demo data only, so they are removed here and added again,
-- encrypted, by scripts/setup-db.ts. A database with real people would need its rows encrypted instead.
TRUNCATE TABLE "centre", "app_user", "setting", "login_attempt" CASCADE;--> statement-breakpoint
ALTER TABLE "arrival" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "busy_block" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "centre" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "check_answer" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "plan_check" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "confirmation" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "login_attempt" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "nomination" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "notification" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "paper" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "scribe_profile" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "setting" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "student_profile" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "app_user" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "app_user" DROP CONSTRAINT "app_user_email_unique";--> statement-breakpoint
DROP INDEX "login_attempt_idx";--> statement-breakpoint
ALTER TABLE "login_attempt" ADD COLUMN "email_hash" text NOT NULL;--> statement-breakpoint
ALTER TABLE "app_user" ADD COLUMN "email_hash" text NOT NULL;--> statement-breakpoint
CREATE INDEX "login_attempt_idx" ON "login_attempt" USING btree ("email_hash","address_hash","created_at");--> statement-breakpoint
ALTER TABLE "login_attempt" DROP COLUMN "email";--> statement-breakpoint
ALTER TABLE "app_user" ADD CONSTRAINT "app_user_email_hash_unique" UNIQUE("email_hash");