ALTER TABLE "Game" ADD COLUMN "externalId" INTEGER;
ALTER TABLE "Game" ADD COLUMN "ratingCount" INTEGER NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX "Game_externalId_key" ON "Game"("externalId");
