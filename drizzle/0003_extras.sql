CREATE TABLE "audit_event" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"paper_id" uuid NOT NULL,
	"actor_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"event_values" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "audit_event" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "journey_count" (
	"label" text PRIMARY KEY NOT NULL,
	"total" integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE "journey_count" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "room_check" (
	"paper_id" uuid PRIMARY KEY NOT NULL,
	"student" jsonb,
	"supervisor" jsonb,
	"differs" text[],
	"confirmed_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "room_check" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "urgent_case" (
	"paper_id" uuid PRIMARY KEY NOT NULL,
	"opened_at" timestamp with time zone NOT NULL,
	"officer_id" uuid,
	"next_update_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "urgent_case" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "centre" ADD COLUMN "office" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "paper" ADD COLUMN "student_arrived_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "paper" ADD COLUMN "family_contact" text;--> statement-breakpoint
ALTER TABLE "scribe_profile" ADD COLUMN "city" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "audit_event" ADD CONSTRAINT "audit_event_paper_id_paper_id_fk" FOREIGN KEY ("paper_id") REFERENCES "public"."paper"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_event" ADD CONSTRAINT "audit_event_actor_id_app_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."app_user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "room_check" ADD CONSTRAINT "room_check_paper_id_paper_id_fk" FOREIGN KEY ("paper_id") REFERENCES "public"."paper"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "urgent_case" ADD CONSTRAINT "urgent_case_paper_id_paper_id_fk" FOREIGN KEY ("paper_id") REFERENCES "public"."paper"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "urgent_case" ADD CONSTRAINT "urgent_case_officer_id_app_user_id_fk" FOREIGN KEY ("officer_id") REFERENCES "public"."app_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "audit_event_paper_idx" ON "audit_event" USING btree ("paper_id","created_at");