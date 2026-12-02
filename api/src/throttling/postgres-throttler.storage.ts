import { Injectable } from '@nestjs/common'
import type { ThrottlerStorage } from '@nestjs/throttler'
import { PrismaService } from '../prisma/prisma.module.js'

interface ThrottlerStorageRecord {
  totalHits: number
  timeToExpire: number
  isBlocked: boolean
  timeToBlockExpire: number
}

type CounterRow = ThrottlerStorageRecord

@Injectable()
export class PostgresThrottlerStorage implements ThrottlerStorage {
  constructor(private readonly prisma: PrismaService) {}

  async increment(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    throttlerName: string,
  ): Promise<ThrottlerStorageRecord> {
    const [record] = await this.prisma.$queryRaw<CounterRow[]>`
      INSERT INTO "throttle_counters" ("key", "total_hits", "expires_at")
      VALUES (
        ${`${throttlerName}:${key}`},
        1,
        CURRENT_TIMESTAMP + (${ttl} * INTERVAL '1 millisecond')
      )
      ON CONFLICT ("key") DO UPDATE SET
        "total_hits" = CASE
          WHEN "throttle_counters"."expires_at" <= CURRENT_TIMESTAMP
            AND (
              "throttle_counters"."blocked_until" IS NULL
              OR "throttle_counters"."blocked_until" <= CURRENT_TIMESTAMP
            )
          THEN 1
          ELSE LEAST("throttle_counters"."total_hits" + 1, 2147483647)
        END,
        "expires_at" = CASE
          WHEN "throttle_counters"."expires_at" <= CURRENT_TIMESTAMP
            AND (
              "throttle_counters"."blocked_until" IS NULL
              OR "throttle_counters"."blocked_until" <= CURRENT_TIMESTAMP
            )
          THEN CURRENT_TIMESTAMP + (${ttl} * INTERVAL '1 millisecond')
          ELSE "throttle_counters"."expires_at"
        END,
        "blocked_until" = CASE
          WHEN "throttle_counters"."blocked_until" > CURRENT_TIMESTAMP
          THEN "throttle_counters"."blocked_until"
          WHEN "throttle_counters"."expires_at" <= CURRENT_TIMESTAMP
          THEN NULL
          WHEN "throttle_counters"."total_hits" <= ${limit}
            AND "throttle_counters"."total_hits" + 1 > ${limit}
          THEN CURRENT_TIMESTAMP + (${blockDuration} * INTERVAL '1 millisecond')
          ELSE NULL
        END
      RETURNING
        "total_hits" AS "totalHits",
        GREATEST(
          0,
          CEIL(EXTRACT(EPOCH FROM ("expires_at" - CURRENT_TIMESTAMP)) * 1000)::INTEGER
        ) AS "timeToExpire",
        COALESCE("blocked_until" > CURRENT_TIMESTAMP, false) AS "isBlocked",
        GREATEST(
          0,
          CEIL(EXTRACT(EPOCH FROM ("blocked_until" - CURRENT_TIMESTAMP)) * 1000)::INTEGER
        ) AS "timeToBlockExpire"
    `

    if (!record) throw new Error('O armazenamento compartilhado de limite não retornou um contador.')
    return record
  }
}
