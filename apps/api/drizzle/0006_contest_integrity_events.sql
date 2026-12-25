CREATE TYPE "public"."contest_integrity_event_type" AS ENUM('fullscreen_enter', 'fullscreen_exit', 'fullscreen_unavailable', 'visibility_hidden', 'visibility_visible', 'window_blur', 'window_focus', 'paste_blocked', 'drop_blocked', 'contest_left');--> statement-breakpoint
CREATE TABLE "contest_integrity_event" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"contest_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"type" "contest_integrity_event_type" NOT NULL,
	"client_ts" timestamp with time zone NOT NULL,
	"server_ts" timestamp with time zone NOT NULL,
	"meta" jsonb
);
--> statement-breakpoint
ALTER TABLE "contest_integrity_event" ADD CONSTRAINT "contest_integrity_event_contest_id_contest_id_fk" FOREIGN KEY ("contest_id") REFERENCES "public"."contest"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contest_integrity_event" ADD CONSTRAINT "contest_integrity_event_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "contest_integrity_event_contest_id_user_id_idx" ON "contest_integrity_event" USING btree ("contest_id","user_id");