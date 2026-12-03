-- Operator defaults. Amounts are pesewas. The API uses the same numbers when a row is missing or invalid.

INSERT INTO app_config (key, value)
VALUES
  (
    'pricing',
    '{"base":300,"perKm":150,"minFactor":0.7,"maxFactor":1.6}'::jsonb
  ),
  (
    'fees',
    '[{"uptoM":3000,"fee":200},{"uptoM":8000,"fee":300},{"uptoM":15000,"fee":400}]'::jsonb
  )
ON CONFLICT (key) DO NOTHING;
