-- Occupancy / place name for CAD-created and hand-created incidents (KANCOMM place name).
ALTER TABLE "Incident" ADD COLUMN "occupancy" TEXT NOT NULL DEFAULT '';
