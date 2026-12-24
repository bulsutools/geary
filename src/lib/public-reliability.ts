import {
  calculateFreshness,
  publicVerificationChip,
  type FreshnessRecord,
  type FreshnessResourceType,
  type PublicVerificationChip,
  type Volatility,
} from '#lib/freshness';

export function publicChipForRecord(record: FreshnessRecord, fallbackVolatility?: Volatility): PublicVerificationChip {
  const freshness = calculateFreshness(record, { fallbackVolatility });
  return publicVerificationChip({
    reviewStatus: freshness.reviewStatus,
    verificationStatus: freshness.verificationStatus,
    hasRecordedVerification: Boolean(freshness.lastVerifiedAt),
    verifiedBy: record.verifiedBy,
  });
}

export function publicResourceMeta(
  record: FreshnessRecord,
  options: { type: FreshnessResourceType; category?: string; fallbackVolatility?: Volatility },
) {
  const freshness = calculateFreshness(record, { fallbackVolatility: options.fallbackVolatility });
  return {
    lastVerifiedAt: freshness.lastVerifiedAt,
    verifiedBy: freshness.lastVerifiedAt ? record.verifiedBy?.trim() || null : null,
    chip: publicChipForRecord(record, options.fallbackVolatility),
  };
}
