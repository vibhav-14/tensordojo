ALTER TABLE "solved" ADD COLUMN "verified_at" timestamp with time zone DEFAULT now();--> statement-breakpoint
ALTER TABLE "submission" ADD COLUMN "verified" boolean DEFAULT true NOT NULL;--> statement-breakpoint
-- Every solve so far was checked by the judge.
UPDATE "solved" SET "verified_at" = "first_solved_at";
