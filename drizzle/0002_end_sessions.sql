CREATE TABLE "ended_session" (
	"id" uuid PRIMARY KEY NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ended_session" ENABLE ROW LEVEL SECURITY;