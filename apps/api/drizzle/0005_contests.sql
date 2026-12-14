CREATE TYPE "public"."contest_format" AS ENUM('icpc');--> statement-breakpoint
CREATE TABLE "contest" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"summary" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"format" "contest_format" NOT NULL,
	"rated" boolean NOT NULL,
	"content_hash" text NOT NULL,
	"is_archived" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "contest_slug_unique" UNIQUE("slug"),
	CONSTRAINT "contest_window" CHECK ("contest"."ends_at" > "contest"."starts_at")
);
--> statement-breakpoint
CREATE TABLE "contest_problem" (
	"contest_id" uuid NOT NULL,
	"problem_id" uuid NOT NULL,
	"label" text NOT NULL,
	"position" integer NOT NULL,
	"points" integer,
	CONSTRAINT "contest_problem_contest_id_problem_id_pk" PRIMARY KEY("contest_id","problem_id"),
	CONSTRAINT "contest_problem_contest_id_label_unique" UNIQUE("contest_id","label"),
	CONSTRAINT "contest_problem_contest_id_position_unique" UNIQUE("contest_id","position"),
	CONSTRAINT "contest_problem_label" CHECK ("contest_problem"."label" ~ '^[A-Z]$'),
	CONSTRAINT "contest_problem_points" CHECK ("contest_problem"."points" >= 1),
	CONSTRAINT "contest_problem_position" CHECK ("contest_problem"."position" >= 0)
);
--> statement-breakpoint
CREATE TABLE "contest_registration" (
	"contest_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"registered_at" timestamp with time zone NOT NULL,
	CONSTRAINT "contest_registration_contest_id_user_id_pk" PRIMARY KEY("contest_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "contest_submission" (
	"submission_id" uuid PRIMARY KEY NOT NULL,
	"contest_id" uuid NOT NULL,
	"submitted_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "contest_problem" ADD CONSTRAINT "contest_problem_contest_id_contest_id_fk" FOREIGN KEY ("contest_id") REFERENCES "public"."contest"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contest_problem" ADD CONSTRAINT "contest_problem_problem_id_problem_id_fk" FOREIGN KEY ("problem_id") REFERENCES "public"."problem"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contest_registration" ADD CONSTRAINT "contest_registration_contest_id_contest_id_fk" FOREIGN KEY ("contest_id") REFERENCES "public"."contest"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contest_registration" ADD CONSTRAINT "contest_registration_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contest_submission" ADD CONSTRAINT "contest_submission_submission_id_submission_id_fk" FOREIGN KEY ("submission_id") REFERENCES "public"."submission"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contest_submission" ADD CONSTRAINT "contest_submission_contest_id_contest_id_fk" FOREIGN KEY ("contest_id") REFERENCES "public"."contest"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "contest_starts_at_idx" ON "contest" USING btree ("starts_at");--> statement-breakpoint
CREATE INDEX "contest_problem_problem_id_idx" ON "contest_problem" USING btree ("problem_id");--> statement-breakpoint
CREATE INDEX "contest_registration_user_id_idx" ON "contest_registration" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "contest_submission_contest_id_idx" ON "contest_submission" USING btree ("contest_id");