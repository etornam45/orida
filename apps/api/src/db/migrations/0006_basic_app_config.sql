-- Operator defaults beyond fare pricing and platform fees.
-- Amounts are pesewas. Durations are milliseconds. The API uses the same numbers when a row is missing or invalid.

INSERT INTO app_config (key, value)
VALUES
  (
    'topup',
    '{"min":500,"max":20000}'::jsonb
  ),
  (
    'wallet',
    '{"minOnlineAvailable":400,"maxOnlineFee":400,"restrictAfterDays":2,"blockAfterDays":7,"reversalWeeklyCap":3}'::jsonb
  ),
  (
    'service',
    '{"lat":6.6885,"lng":-1.6244,"radiusM":30000,"quoteMinM":50,"quoteMaxM":30000}'::jsonb
  ),
  (
    'offers',
    '{"ttlMs":90000,"maxRounds":2,"searchTtlMs":300000,"widenDelayMs":45000}'::jsonb
  ),
  (
    'limits',
    '{"maxActiveOrders":1,"savedPlacesMax":20,"maxPackageWeightKg":20}'::jsonb
  )
ON CONFLICT (key) DO NOTHING;
