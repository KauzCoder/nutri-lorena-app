CREATE TABLE "throttle_counters" (
    "key" TEXT NOT NULL,
    "total_hits" INTEGER NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "blocked_until" TIMESTAMPTZ(3),
    CONSTRAINT "throttle_counters_pkey" PRIMARY KEY ("key"),
    CONSTRAINT "throttle_counters_total_hits_valid" CHECK ("total_hits" > 0)
);

CREATE INDEX "throttle_counters_expires_at_idx" ON "throttle_counters"("expires_at");
