CREATE TYPE "public"."nomination_approval" AS ENUM('PENDING', 'APPROVED', 'REJECTED');--> statement-breakpoint
CREATE TYPE "public"."check_state" AS ENUM('OPEN', 'MISMATCH', 'MATCHED', 'CONFIRMED', 'CLOSED');--> statement-breakpoint
CREATE TYPE "public"."check_field" AS ENUM('date', 'startTime', 'centre', 'room', 'meetingPoint');--> statement-breakpoint
CREATE TYPE "public"."nomination_kind" AS ENUM('MAIN', 'STANDBY');--> statement-breakpoint
CREATE TYPE "public"."student_level" AS ENUM('SSC', 'HSC', 'UNIVERSITY');--> statement-breakpoint
CREATE TYPE "public"."nomination_response" AS ENUM('INVITED', 'ACCEPTED', 'DECLINED', 'WITHDRAWN');--> statement-breakpoint
CREATE TYPE "public"."role" AS ENUM('STUDENT', 'SCRIBE', 'OFFICER', 'COORDINATOR', 'ADMIN');--> statement-breakpoint
CREATE TYPE "public"."check_side" AS ENUM('STUDENT', 'SCRIBE');--> statement-breakpoint
CREATE TABLE "arrival" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nomination_id" uuid NOT NULL,
	"coordinator_id" uuid NOT NULL,
	"id_checked" boolean NOT NULL,
	"arrived_at" timestamp with time zone NOT NULL,
	CONSTRAINT "arrival_nomination_id_unique" UNIQUE("nomination_id")
);
--> statement-breakpoint
CREATE TABLE "busy_block" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"scribe_id" uuid NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"label" text NOT NULL,
	CONSTRAINT "busy_block_order" CHECK ("busy_block"."ends_at" > "busy_block"."starts_at")
);
--> statement-breakpoint
CREATE TABLE "centre" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"city" text NOT NULL,
	"meeting_points" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "check_answer" (
	"check_id" uuid NOT NULL,
	"side" "check_side" NOT NULL,
	"field" "check_field" NOT NULL,
	"value" text NOT NULL,
	"submitted_at" timestamp with time zone NOT NULL,
	CONSTRAINT "check_answer_check_id_side_field_pk" PRIMARY KEY("check_id","side","field")
);
--> statement-breakpoint
CREATE TABLE "plan_check" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nomination_id" uuid NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"state" "check_state" DEFAULT 'OPEN' NOT NULL,
	"reopened_fields" "check_field"[] DEFAULT '{}' NOT NULL,
	"student_submitted_at" timestamp with time zone,
	"scribe_submitted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "confirmation" (
	"check_id" uuid NOT NULL,
	"side" "check_side" NOT NULL,
	"confirmed_at" timestamp with time zone NOT NULL,
	CONSTRAINT "confirmation_check_id_side_pk" PRIMARY KEY("check_id","side")
);
--> statement-breakpoint
CREATE TABLE "login_attempt" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"address_hash" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "nomination" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"paper_id" uuid NOT NULL,
	"scribe_id" uuid NOT NULL,
	"kind" "nomination_kind" NOT NULL,
	"response" "nomination_response" DEFAULT 'INVITED' NOT NULL,
	"approval" "nomination_approval" DEFAULT 'PENDING' NOT NULL,
	"reason" text,
	"decided_by_id" uuid,
	"decided_at" timestamp with time zone,
	"activated_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "nomination_decision_has_reason" CHECK ("nomination"."approval" = 'PENDING' or "nomination"."reason" is not null)
);
--> statement-breakpoint
CREATE TABLE "notification" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"text" text NOT NULL,
	"link" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"read_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "paper" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"subject" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"extra_minutes" integer NOT NULL,
	"centre_id" uuid NOT NULL,
	"room" text NOT NULL,
	CONSTRAINT "paper_order" CHECK ("paper"."ends_at" > "paper"."starts_at"),
	CONSTRAINT "paper_extra_minutes" CHECK ("paper"."extra_minutes" between 0 and 180)
);
--> statement-breakpoint
CREATE TABLE "scribe_profile" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"current_class" integer NOT NULL,
	"languages" text[] NOT NULL,
	"subjects" text[] NOT NULL
);
--> statement-breakpoint
CREATE TABLE "setting" (
	"key" text PRIMARY KEY NOT NULL,
	"value" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "student_profile" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"level" "student_level" NOT NULL,
	"institution" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "app_user" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"role" "role" NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"centre_id" uuid,
	CONSTRAINT "app_user_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "arrival" ADD CONSTRAINT "arrival_nomination_id_nomination_id_fk" FOREIGN KEY ("nomination_id") REFERENCES "public"."nomination"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "arrival" ADD CONSTRAINT "arrival_coordinator_id_app_user_id_fk" FOREIGN KEY ("coordinator_id") REFERENCES "public"."app_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "busy_block" ADD CONSTRAINT "busy_block_scribe_id_app_user_id_fk" FOREIGN KEY ("scribe_id") REFERENCES "public"."app_user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "check_answer" ADD CONSTRAINT "check_answer_check_id_plan_check_id_fk" FOREIGN KEY ("check_id") REFERENCES "public"."plan_check"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plan_check" ADD CONSTRAINT "plan_check_nomination_id_nomination_id_fk" FOREIGN KEY ("nomination_id") REFERENCES "public"."nomination"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "confirmation" ADD CONSTRAINT "confirmation_check_id_plan_check_id_fk" FOREIGN KEY ("check_id") REFERENCES "public"."plan_check"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "nomination" ADD CONSTRAINT "nomination_paper_id_paper_id_fk" FOREIGN KEY ("paper_id") REFERENCES "public"."paper"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "nomination" ADD CONSTRAINT "nomination_scribe_id_app_user_id_fk" FOREIGN KEY ("scribe_id") REFERENCES "public"."app_user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "nomination" ADD CONSTRAINT "nomination_decided_by_id_app_user_id_fk" FOREIGN KEY ("decided_by_id") REFERENCES "public"."app_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification" ADD CONSTRAINT "notification_user_id_app_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."app_user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "paper" ADD CONSTRAINT "paper_student_id_app_user_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."app_user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "paper" ADD CONSTRAINT "paper_centre_id_centre_id_fk" FOREIGN KEY ("centre_id") REFERENCES "public"."centre"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scribe_profile" ADD CONSTRAINT "scribe_profile_user_id_app_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."app_user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_profile" ADD CONSTRAINT "student_profile_user_id_app_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."app_user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app_user" ADD CONSTRAINT "app_user_centre_id_centre_id_fk" FOREIGN KEY ("centre_id") REFERENCES "public"."centre"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "busy_block_scribe_idx" ON "busy_block" USING btree ("scribe_id");--> statement-breakpoint
CREATE UNIQUE INDEX "plan_check_version" ON "plan_check" USING btree ("nomination_id","version");--> statement-breakpoint
CREATE UNIQUE INDEX "plan_check_one_live" ON "plan_check" USING btree ("nomination_id") WHERE state <> 'CLOSED';--> statement-breakpoint
CREATE INDEX "login_attempt_idx" ON "login_attempt" USING btree ("email","address_hash","created_at");--> statement-breakpoint
CREATE INDEX "nomination_scribe_idx" ON "nomination" USING btree ("scribe_id");--> statement-breakpoint
CREATE UNIQUE INDEX "nomination_one_live_per_place" ON "nomination" USING btree ("paper_id","kind") WHERE response in ('INVITED', 'ACCEPTED') and approval <> 'REJECTED' and activated_at is null;--> statement-breakpoint
CREATE UNIQUE INDEX "nomination_one_live_per_scribe" ON "nomination" USING btree ("paper_id","scribe_id") WHERE response in ('INVITED', 'ACCEPTED') and approval <> 'REJECTED';--> statement-breakpoint
CREATE INDEX "notification_user_idx" ON "notification" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "paper_student_idx" ON "paper" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "paper_centre_start_idx" ON "paper" USING btree ("centre_id","starts_at");