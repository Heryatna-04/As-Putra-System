-- Migration: 011_add_bookings_rls_policies.sql
-- Description: Add RLS policies for bookings table to allow public booking submissions, status tracking, and admin updates

-- 1. Policy agar publik (anon) dan authenticated dapat submit booking baru
DROP POLICY IF EXISTS "Public can insert bookings" ON bookings;
CREATE POLICY "Public can insert bookings"
ON bookings
FOR INSERT
TO anon, authenticated
WITH CHECK (true);

-- 2. Policy agar customer dapat membaca status tiket booking mereka (tracking)
DROP POLICY IF EXISTS "Public can read bookings" ON bookings;
CREATE POLICY "Public can read bookings"
ON bookings
FOR SELECT
TO anon, authenticated
USING (true);

-- 3. Policy agar booking dapat diperbarui statusnya oleh admin / CRM
DROP POLICY IF EXISTS "Public can update bookings" ON bookings;
CREATE POLICY "Public can update bookings"
ON bookings
FOR UPDATE
TO anon, authenticated
USING (true)
WITH CHECK (true);

-- 4. Policy agar booking dapat dihapus bila diperlukan
DROP POLICY IF EXISTS "Public can delete bookings" ON bookings;
CREATE POLICY "Public can delete bookings"
ON bookings
FOR DELETE
TO anon, authenticated
USING (true);

-- 5. Policy all access untuk authenticated user
DROP POLICY IF EXISTS "Authenticated users full access to bookings" ON bookings;
CREATE POLICY "Authenticated users full access to bookings"
ON bookings
FOR ALL
TO authenticated
USING (true)
WITH CHECK (true);

NOTIFY pgrst, 'reload schema';
