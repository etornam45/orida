-- A rider is a rider_profiles row. users.role stays customer except for admins.
-- The rider enum value stays so access tokens issued before this migration still parse.

UPDATE users
SET role = 'customer'::user_role,
    updated_at = now()
WHERE role = 'rider'::user_role;
