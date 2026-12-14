CREATE TYPE "public"."problem_kind" AS ENUM('function', 'program');--> statement-breakpoint
CREATE TYPE "public"."programming_language" AS ENUM('python', 'cpp');--> statement-breakpoint
ALTER TABLE "problem" ALTER COLUMN "function_metadata" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "problem" ADD COLUMN "kind" "problem_kind" DEFAULT 'function' NOT NULL;--> statement-breakpoint
ALTER TABLE "problem" ADD COLUMN "program" jsonb;--> statement-breakpoint
ALTER TABLE "submission" ADD COLUMN "language" "programming_language" DEFAULT 'python' NOT NULL;--> statement-breakpoint
ALTER TABLE "problem" ADD CONSTRAINT "problem_kind_fields" CHECK (("problem"."kind" = 'function') = ("problem"."function_metadata" is not null) and ("problem"."kind" = 'program') = ("problem"."program" is not null));