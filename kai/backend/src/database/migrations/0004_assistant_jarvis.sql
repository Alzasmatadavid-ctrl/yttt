ALTER TABLE "ai_settings" ALTER COLUMN "assistant_name" SET DEFAULT 'Jarvis';--> statement-breakpoint
-- El asistente pasa a llamarse Jarvis: los negocios que seguían con el nombre por defecto anterior también cambian.
UPDATE "ai_settings" SET "assistant_name" = 'Jarvis' WHERE "assistant_name" = 'KAI';
