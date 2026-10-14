/*
  Warnings:

  - You are about to drop the column `finalSlotId` on the `Stop` table. All the data in the column will be lost.
  - You are about to drop the column `stopId` on the `TimeSlot` table. All the data in the column will be lost.
  - Added the required column `outingId` to the `TimeSlot` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "Outing" ADD COLUMN "finalSlotId" TEXT;

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Stop" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "outingId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "finalVenueId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Stop_outingId_fkey" FOREIGN KEY ("outingId") REFERENCES "Outing" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Stop" ("createdAt", "finalVenueId", "id", "name", "order", "outingId") SELECT "createdAt", "finalVenueId", "id", "name", "order", "outingId" FROM "Stop";
DROP TABLE "Stop";
ALTER TABLE "new_Stop" RENAME TO "Stop";
CREATE INDEX "Stop_outingId_idx" ON "Stop"("outingId");
CREATE TABLE "new_TimeSlot" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "outingId" TEXT NOT NULL,
    "startsAt" DATETIME NOT NULL,
    "endsAt" DATETIME NOT NULL,
    CONSTRAINT "TimeSlot_outingId_fkey" FOREIGN KEY ("outingId") REFERENCES "Outing" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_TimeSlot" ("endsAt", "id", "startsAt") SELECT "endsAt", "id", "startsAt" FROM "TimeSlot";
DROP TABLE "TimeSlot";
ALTER TABLE "new_TimeSlot" RENAME TO "TimeSlot";
CREATE INDEX "TimeSlot_outingId_idx" ON "TimeSlot"("outingId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
