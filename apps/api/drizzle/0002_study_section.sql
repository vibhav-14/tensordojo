CREATE TYPE "public"."roadmap_section" AS ENUM('learn', 'build', 'both');--> statement-breakpoint
CREATE TYPE "public"."study_section" AS ENUM('learn', 'build');--> statement-breakpoint
CREATE TABLE "course" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"summary" text NOT NULL,
	"section" "study_section" NOT NULL,
	"position" integer NOT NULL,
	"content_hash" text NOT NULL,
	"is_archived" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "course_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "course_module" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"course_id" uuid NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"summary" text NOT NULL,
	"position" integer NOT NULL,
	"is_archived" boolean DEFAULT false NOT NULL,
	CONSTRAINT "course_module_course_id_slug_unique" UNIQUE("course_id","slug"),
	CONSTRAINT "course_module_id_course_id_unique" UNIQUE("id","course_id")
);
--> statement-breakpoint
CREATE TABLE "lab" (
	"key" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"summary" text NOT NULL,
	"category" text NOT NULL,
	"position" integer NOT NULL,
	"content_hash" text NOT NULL,
	"is_archived" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "lesson" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"course_id" uuid NOT NULL,
	"module_id" uuid NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"summary" text NOT NULL,
	"body_md" text NOT NULL,
	"estimated_minutes" integer NOT NULL,
	"position" integer NOT NULL,
	"content_hash" text NOT NULL,
	"is_archived" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lesson_course_id_slug_unique" UNIQUE("course_id","slug"),
	CONSTRAINT "lesson_module_id_slug_unique" UNIQUE("module_id","slug")
);
--> statement-breakpoint
CREATE TABLE "lesson_lab" (
	"lesson_id" uuid NOT NULL,
	"lab_key" text NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "lesson_lab_lesson_id_lab_key_pk" PRIMARY KEY("lesson_id","lab_key")
);
--> statement-breakpoint
CREATE TABLE "lesson_notation" (
	"lesson_id" uuid NOT NULL,
	"notation_id" uuid NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "lesson_notation_lesson_id_notation_id_pk" PRIMARY KEY("lesson_id","notation_id")
);
--> statement-breakpoint
CREATE TABLE "lesson_prerequisite" (
	"lesson_id" uuid NOT NULL,
	"prerequisite_id" uuid NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "lesson_prerequisite_lesson_id_prerequisite_id_pk" PRIMARY KEY("lesson_id","prerequisite_id"),
	CONSTRAINT "lesson_prerequisite_not_self" CHECK ("lesson_prerequisite"."lesson_id" <> "lesson_prerequisite"."prerequisite_id")
);
--> statement-breakpoint
CREATE TABLE "lesson_problem" (
	"lesson_id" uuid NOT NULL,
	"problem_id" uuid NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "lesson_problem_lesson_id_problem_id_pk" PRIMARY KEY("lesson_id","problem_id")
);
--> statement-breakpoint
CREATE TABLE "lesson_progress" (
	"user_id" text NOT NULL,
	"lesson_id" uuid NOT NULL,
	"completed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lesson_progress_user_id_lesson_id_pk" PRIMARY KEY("user_id","lesson_id")
);
--> statement-breakpoint
CREATE TABLE "notation" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"symbol_latex" text NOT NULL,
	"reading" text NOT NULL,
	"meaning_md" text NOT NULL,
	"example_latex" text,
	"category" text NOT NULL,
	"position" integer NOT NULL,
	"content_hash" text NOT NULL,
	"is_archived" boolean DEFAULT false NOT NULL,
	CONSTRAINT "notation_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "roadmap" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"summary" text NOT NULL,
	"section" "roadmap_section" NOT NULL,
	"position" integer NOT NULL,
	"content_hash" text NOT NULL,
	"is_archived" boolean DEFAULT false NOT NULL,
	CONSTRAINT "roadmap_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "roadmap_step" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"roadmap_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	CONSTRAINT "roadmap_step_roadmap_id_position_unique" UNIQUE("roadmap_id","position")
);
--> statement-breakpoint
CREATE TABLE "roadmap_step_lesson" (
	"step_id" uuid NOT NULL,
	"lesson_id" uuid NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "roadmap_step_lesson_step_id_lesson_id_pk" PRIMARY KEY("step_id","lesson_id")
);
--> statement-breakpoint
ALTER TABLE "course_module" ADD CONSTRAINT "course_module_course_id_course_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."course"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lesson" ADD CONSTRAINT "lesson_course_id_course_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."course"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lesson" ADD CONSTRAINT "lesson_module_id_course_id_fk" FOREIGN KEY ("module_id","course_id") REFERENCES "public"."course_module"("id","course_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lesson_lab" ADD CONSTRAINT "lesson_lab_lesson_id_lesson_id_fk" FOREIGN KEY ("lesson_id") REFERENCES "public"."lesson"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lesson_lab" ADD CONSTRAINT "lesson_lab_lab_key_lab_key_fk" FOREIGN KEY ("lab_key") REFERENCES "public"."lab"("key") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lesson_notation" ADD CONSTRAINT "lesson_notation_lesson_id_lesson_id_fk" FOREIGN KEY ("lesson_id") REFERENCES "public"."lesson"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lesson_notation" ADD CONSTRAINT "lesson_notation_notation_id_notation_id_fk" FOREIGN KEY ("notation_id") REFERENCES "public"."notation"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lesson_prerequisite" ADD CONSTRAINT "lesson_prerequisite_lesson_id_lesson_id_fk" FOREIGN KEY ("lesson_id") REFERENCES "public"."lesson"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lesson_prerequisite" ADD CONSTRAINT "lesson_prerequisite_prerequisite_id_lesson_id_fk" FOREIGN KEY ("prerequisite_id") REFERENCES "public"."lesson"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lesson_problem" ADD CONSTRAINT "lesson_problem_lesson_id_lesson_id_fk" FOREIGN KEY ("lesson_id") REFERENCES "public"."lesson"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lesson_problem" ADD CONSTRAINT "lesson_problem_problem_id_problem_id_fk" FOREIGN KEY ("problem_id") REFERENCES "public"."problem"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lesson_progress" ADD CONSTRAINT "lesson_progress_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lesson_progress" ADD CONSTRAINT "lesson_progress_lesson_id_lesson_id_fk" FOREIGN KEY ("lesson_id") REFERENCES "public"."lesson"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roadmap_step" ADD CONSTRAINT "roadmap_step_roadmap_id_roadmap_id_fk" FOREIGN KEY ("roadmap_id") REFERENCES "public"."roadmap"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roadmap_step_lesson" ADD CONSTRAINT "roadmap_step_lesson_step_id_roadmap_step_id_fk" FOREIGN KEY ("step_id") REFERENCES "public"."roadmap_step"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roadmap_step_lesson" ADD CONSTRAINT "roadmap_step_lesson_lesson_id_lesson_id_fk" FOREIGN KEY ("lesson_id") REFERENCES "public"."lesson"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "course_module_live_position_unique" ON "course_module" USING btree ("course_id","position") WHERE is_archived = false;--> statement-breakpoint
CREATE UNIQUE INDEX "lesson_module_live_position_unique" ON "lesson" USING btree ("module_id","position") WHERE is_archived = false;--> statement-breakpoint
CREATE INDEX "lesson_lab_lab_key_idx" ON "lesson_lab" USING btree ("lab_key");--> statement-breakpoint
CREATE INDEX "lesson_notation_notation_id_idx" ON "lesson_notation" USING btree ("notation_id");--> statement-breakpoint
CREATE INDEX "lesson_prerequisite_prerequisite_id_idx" ON "lesson_prerequisite" USING btree ("prerequisite_id");--> statement-breakpoint
CREATE INDEX "lesson_problem_problem_id_idx" ON "lesson_problem" USING btree ("problem_id");--> statement-breakpoint
CREATE INDEX "lesson_progress_user_completed_idx" ON "lesson_progress" USING btree ("user_id","completed_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "notation_category_position_idx" ON "notation" USING btree ("category","position");--> statement-breakpoint
CREATE INDEX "roadmap_step_lesson_lesson_id_idx" ON "roadmap_step_lesson" USING btree ("lesson_id");