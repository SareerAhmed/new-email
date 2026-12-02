CREATE TABLE "access_logs" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"viewed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"via" text NOT NULL,
	"public_slug_id" uuid,
	"share_link_id" uuid,
	"event" text NOT NULL,
	"path" text,
	"ip" text,
	"country" text,
	"region" text,
	"city" text,
	"latitude" numeric,
	"longitude" numeric,
	"device_type" text,
	"browser" text,
	"browser_version" text,
	"os" text,
	"user_agent" text,
	"referer" text,
	"accept_language" text
);
--> statement-breakpoint
CREATE TABLE "admin_users" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"username" text NOT NULL,
	"password_hash" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "archives" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" text NOT NULL,
	"period_key" text NOT NULL,
	"storage_key" text NOT NULL,
	"bytes" integer DEFAULT 0 NOT NULL,
	"entry_count" integer DEFAULT 0 NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "auth_attempts" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"task_date" date NOT NULL,
	"task_text" text NOT NULL,
	"source" text NOT NULL,
	"message_id" text,
	"line_no" integer DEFAULT 0 NOT NULL,
	"mail_uid" bigint,
	"from_address" text,
	"received_at" timestamp with time zone,
	"import_batch_id" uuid,
	"hidden" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "import_batches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"filename" text NOT NULL,
	"row_count" integer DEFAULT 0 NOT NULL,
	"skipped_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"undone_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "job_runs" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"status" text DEFAULT 'running' NOT NULL,
	"emails_seen" integer DEFAULT 0 NOT NULL,
	"entries_added" integer DEFAULT 0 NOT NULL,
	"error" text,
	"details" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "mailbox" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"host" text DEFAULT '' NOT NULL,
	"port" integer DEFAULT 993 NOT NULL,
	"secure" boolean DEFAULT true NOT NULL,
	"username" text DEFAULT '' NOT NULL,
	"password_enc" text,
	"folder" text DEFAULT 'INBOX' NOT NULL,
	"allowed_senders" text[] DEFAULT '{}'::text[] NOT NULL,
	"uid_validity" bigint,
	"last_uid" bigint DEFAULT 0 NOT NULL,
	"mark_seen" boolean DEFAULT true NOT NULL,
	"move_to_folder" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "public_slugs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"is_current" boolean DEFAULT false NOT NULL,
	"redirect_to_current" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"retired_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"timezone" text DEFAULT 'Asia/Karachi' NOT NULL,
	"schedule_kind" text DEFAULT 'daily' NOT NULL,
	"schedule_time" text DEFAULT '23:00' NOT NULL,
	"schedule_weekday" integer DEFAULT 0 NOT NULL,
	"next_run_at" timestamp with time zone,
	"group_mode" text DEFAULT 'rowspan' NOT NULL,
	"split_bullets" boolean DEFAULT true NOT NULL,
	"public_enabled" boolean DEFAULT true NOT NULL,
	"log_title" text DEFAULT 'Work Log' NOT NULL,
	"visitor_log_retention_days" integer DEFAULT 365 NOT NULL,
	"truncate_ip" boolean DEFAULT false NOT NULL,
	"published_at" timestamp with time zone,
	"published_version" integer DEFAULT 0 NOT NULL,
	"last_archive_date" date
);
--> statement-breakpoint
CREATE TABLE "share_links" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"token" text NOT NULL,
	"label" text DEFAULT '' NOT NULL,
	"password_hash" text NOT NULL,
	"password_version" integer DEFAULT 1 NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"view_count" integer DEFAULT 0 NOT NULL,
	"last_viewed_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "entries" ADD CONSTRAINT "entries_import_batch_id_import_batches_id_fk" FOREIGN KEY ("import_batch_id") REFERENCES "public"."import_batches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "access_logs_time_idx" ON "access_logs" USING btree ("viewed_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "access_logs_link_idx" ON "access_logs" USING btree ("share_link_id","viewed_at" DESC NULLS LAST);--> statement-breakpoint
CREATE UNIQUE INDEX "archives_kind_period_uq" ON "archives" USING btree ("kind","period_key");--> statement-breakpoint
CREATE INDEX "auth_attempts_key_idx" ON "auth_attempts" USING btree ("key","at");--> statement-breakpoint
CREATE INDEX "entries_order_idx" ON "entries" USING btree ("task_date" DESC NULLS LAST,"received_at" DESC NULLS LAST);--> statement-breakpoint
CREATE UNIQUE INDEX "entries_msg_line_uq" ON "entries" USING btree ("message_id","line_no") WHERE "entries"."message_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "public_slugs_slug_uq" ON "public_slugs" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "public_slugs_current_uq" ON "public_slugs" USING btree ("is_current") WHERE "public_slugs"."is_current" = true;--> statement-breakpoint
CREATE UNIQUE INDEX "share_links_token_uq" ON "share_links" USING btree ("token");