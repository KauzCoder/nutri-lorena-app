CREATE TYPE "ReviewStatus" AS ENUM ('pending', 'approved', 'rejected');
CREATE TYPE "CouponType" AS ENUM ('percentage', 'fixed');
CREATE TYPE "CouponUseStatus" AS ENUM ('reserved', 'approved', 'released');

ALTER TABLE "orders"
ADD COLUMN "subtotal_amount" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN "discount_amount" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN "coupon_id" UUID,
ADD COLUMN "coupon_code" TEXT;

UPDATE "orders" SET "subtotal_amount" = "amount";

ALTER TABLE "orders"
ALTER COLUMN "subtotal_amount" DROP DEFAULT,
ADD CONSTRAINT "orders_amount_breakdown_valid" CHECK (
    "subtotal_amount" > 0
    AND "discount_amount" >= 0
    AND "amount" = "subtotal_amount" - "discount_amount"
    AND (
        ("coupon_id" IS NULL AND "coupon_code" IS NULL AND "discount_amount" = 0)
        OR ("coupon_id" IS NOT NULL AND "coupon_code" IS NOT NULL AND "discount_amount" > 0)
    )
);

CREATE TABLE "ebook_reviews" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "purchase_id" UUID NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" TEXT NOT NULL,
    "status" "ReviewStatus" NOT NULL DEFAULT 'pending',
    "moderated_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "ebook_reviews_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ebook_reviews_rating_valid" CHECK ("rating" BETWEEN 1 AND 5),
    CONSTRAINT "ebook_reviews_comment_valid" CHECK (length(btrim("comment")) BETWEEN 1 AND 2000)
);

CREATE TABLE "coupons" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" TEXT NOT NULL,
    "type" "CouponType" NOT NULL,
    "value" DECIMAL(10,2) NOT NULL,
    "valid_from" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "valid_until" TIMESTAMPTZ(3),
    "max_uses" INTEGER,
    "used_count" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "coupons_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "coupons_value_valid" CHECK (
        "value" > 0 AND ("type" <> 'percentage' OR "value" <= 100)
    ),
    CONSTRAINT "coupons_usage_valid" CHECK (
        ("max_uses" IS NULL OR "max_uses" > 0) AND "used_count" >= 0
    ),
    CONSTRAINT "coupons_validity_period_valid" CHECK (
        "valid_until" IS NULL OR "valid_until" > "valid_from"
    )
);

CREATE TABLE "coupon_uses" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "coupon_id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "status" "CouponUseStatus" NOT NULL DEFAULT 'reserved',
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "approved_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "coupon_uses_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "coupon_uses_approval_valid" CHECK (
        ("status" = 'approved') = ("approved_at" IS NOT NULL)
    )
);

CREATE UNIQUE INDEX "ebook_reviews_purchase_id_key" ON "ebook_reviews"("purchase_id");
CREATE INDEX "ebook_reviews_status_created_at_idx" ON "ebook_reviews"("status", "created_at" DESC);
CREATE UNIQUE INDEX "coupons_code_key" ON "coupons"("code");
CREATE INDEX "coupons_active_valid_from_valid_until_idx" ON "coupons"("active", "valid_from", "valid_until");
CREATE UNIQUE INDEX "coupon_uses_order_id_key" ON "coupon_uses"("order_id");
CREATE INDEX "coupon_uses_coupon_id_status_expires_at_idx" ON "coupon_uses"("coupon_id", "status", "expires_at");
CREATE INDEX "orders_coupon_id_idx" ON "orders"("coupon_id");

ALTER TABLE "orders"
ADD CONSTRAINT "orders_coupon_id_fkey" FOREIGN KEY ("coupon_id") REFERENCES "coupons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ebook_reviews"
ADD CONSTRAINT "ebook_reviews_purchase_id_fkey" FOREIGN KEY ("purchase_id") REFERENCES "purchases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "coupon_uses"
ADD CONSTRAINT "coupon_uses_coupon_id_fkey" FOREIGN KEY ("coupon_id") REFERENCES "coupons"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
ADD CONSTRAINT "coupon_uses_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
