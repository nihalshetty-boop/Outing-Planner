/*
  Warnings:

  - You are about to drop the column `finalSlotId` on the `Outing` table. All the data in the column will be lost.
  - You are about to drop the column `finalVenueId` on the `Outing` table. All the data in the column will be lost.
  - You are about to drop the column `outingId` on the `TimeSlot` table. All the data in the column will be lost.
  - You are about to drop the column `outingId` on the `Venue` table. All the data in the column will be lost.
  - Added the required column `stopId` to the `TimeSlot` table without a default value. This is not possible if the table is not empty.
  - Added the required column `stopId` to the `Venue` table without a default value. This is not possible if the table is not empty.

*/
-- CreateTable
CREATE TABLE "Stop" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "outingId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "finalSlotId" TEXT,
    "finalVenueId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Stop_outingId_fkey" FOREIGN KEY ("outingId") REFERENCES "Outing" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Outing" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "hostToken" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO "new_Outing" ("createdAt", "description", "hostToken", "id", "status", "title") SELECT "createdAt", "description", "hostToken", "id", "status", "title" FROM "Outing";
DROP TABLE "Outing";
ALTER TABLE "new_Outing" RENAME TO "Outing";
CREATE TABLE "new_TimeSlot" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "stopId" TEXT NOT NULL,
    "startsAt" DATETIME NOT NULL,
    "endsAt" DATETIME NOT NULL,
    CONSTRAINT "TimeSlot_stopId_fkey" FOREIGN KEY ("stopId") REFERENCES "Stop" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_TimeSlot" ("endsAt", "id", "startsAt") SELECT "endsAt", "id", "startsAt" FROM "TimeSlot";
DROP TABLE "TimeSlot";
ALTER TABLE "new_TimeSlot" RENAME TO "TimeSlot";
CREATE INDEX "TimeSlot_stopId_idx" ON "TimeSlot"("stopId");
CREATE TABLE "new_Venue" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "stopId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT,
    "placeId" TEXT,
    "photoUrl" TEXT,
    "rating" REAL,
    "priceLevel" INTEGER,
    "url" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Venue_stopId_fkey" FOREIGN KEY ("stopId") REFERENCES "Stop" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Venue" ("address", "createdAt", "id", "name", "photoUrl", "placeId", "priceLevel", "rating", "url") SELECT "address", "createdAt", "id", "name", "photoUrl", "placeId", "priceLevel", "rating", "url" FROM "Venue";
DROP TABLE "Venue";
ALTER TABLE "new_Venue" RENAME TO "Venue";
CREATE INDEX "Venue_stopId_idx" ON "Venue"("stopId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "Stop_outingId_idx" ON "Stop"("outingId");
