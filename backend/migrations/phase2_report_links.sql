-- Apply once to existing PostgreSQL databases before deploying Phase 2.
-- Development's init_db creates these columns automatically on a new database.
ALTER TABLE diagnostic_reports ADD COLUMN network_test_id VARCHAR(36) REFERENCES network_tests(id) ON DELETE SET NULL;
ALTER TABLE diagnostic_reports ADD COLUMN diagnosis_id VARCHAR(36) REFERENCES diagnoses(id) ON DELETE SET NULL;
