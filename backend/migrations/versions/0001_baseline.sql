-- Bootstrap an EMPTY PostgreSQL database only. Existing installs require a reviewed
-- baseline adoption; never run this migration against an existing untracked schema.
-- Keep in sync with app.database.models; SQLAlchemy create_all is development-only.
CREATE TABLE users (
 id varchar(36) PRIMARY KEY, email varchar(255) NOT NULL UNIQUE,
 full_name varchar(255) NOT NULL, hashed_password varchar(255) NOT NULL,
 role varchar(20) NOT NULL, is_active boolean NOT NULL,
 created_at timestamp NOT NULL, last_login timestamp
);
CREATE INDEX ix_users_email ON users(email);
CREATE TABLE user_preferences (
 id varchar(36) PRIMARY KEY, user_id varchar(36) NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
 theme varchar(20) NOT NULL, default_test_duration integer NOT NULL,
 data_retention_days integer NOT NULL, notifications_enabled boolean NOT NULL,
 created_at timestamp NOT NULL, updated_at timestamp NOT NULL
);
CREATE TYPE testsource AS ENUM ('REAL', 'DEMO');
CREATE TABLE network_tests (
 id varchar(36) PRIMARY KEY, user_id varchar(36) REFERENCES users(id) ON DELETE SET NULL,
 timestamp timestamp NOT NULL, download_mbps double precision NOT NULL,
 upload_mbps double precision NOT NULL, ping_ms double precision NOT NULL,
 jitter_ms double precision NOT NULL, packet_loss_pct double precision,
 isp_name varchar(255), ip_address varchar(45), connection_type varchar(50),
 server_region varchar(255), quality_score double precision, quality_grade varchar(5),
 source testsource NOT NULL, download_samples json, upload_samples json, ping_samples json
);
CREATE INDEX ix_network_tests_timestamp ON network_tests(timestamp);
CREATE INDEX ix_network_tests_source ON network_tests(source);
CREATE TYPE diagnosiscondition AS ENUM ('HIGH_LATENCY', 'UNSTABLE', 'HIGH_JITTER', 'LOW_DOWNLOAD', 'LOW_UPLOAD', 'CONGESTION_POSSIBLE', 'NORMAL');
CREATE TYPE severity AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');
CREATE TABLE diagnoses (
 id varchar(36) PRIMARY KEY, network_test_id varchar(36) NOT NULL REFERENCES network_tests(id) ON DELETE CASCADE,
 user_id varchar(36) REFERENCES users(id) ON DELETE SET NULL,
 condition diagnosiscondition NOT NULL, severity severity NOT NULL,
 confidence double precision NOT NULL, evidence json, explanations json,
 recommendations json, created_at timestamp NOT NULL, source testsource NOT NULL
);
CREATE TYPE issuetype AS ENUM ('SLOW_INTERNET', 'HIGH_LATENCY', 'NO_CONNECTION', 'POOR_UPLOAD', 'FREQUENT_DISCONNECTS', 'UNSTABLE_NETWORK', 'POOR_INDOOR', 'LOCATION_ISSUE', 'OTHER');
CREATE TYPE reportseverity AS ENUM ('LOW', 'MEDIUM', 'HIGH');
CREATE TYPE reportstatus AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'RESOLVED');
CREATE TABLE community_reports (
 id varchar(36) PRIMARY KEY, user_id varchar(36) REFERENCES users(id) ON DELETE SET NULL,
 latitude double precision NOT NULL, longitude double precision NOT NULL,
 geo_cell varchar(50), issue_type issuetype NOT NULL, severity reportseverity NOT NULL,
 description text, status reportstatus NOT NULL, is_demo boolean NOT NULL,
 created_at timestamp NOT NULL, reviewed_at timestamp,
 reviewed_by varchar(36) REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX ix_community_reports_is_demo ON community_reports(is_demo);
CREATE INDEX ix_community_reports_created_at ON community_reports(created_at);
CREATE TYPE reportsource AS ENUM ('REAL', 'DEMO');
CREATE TABLE diagnostic_reports (
 id varchar(36) PRIMARY KEY, user_id varchar(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 network_test_id varchar(36) REFERENCES network_tests(id) ON DELETE SET NULL,
 diagnosis_id varchar(36) REFERENCES diagnoses(id) ON DELETE SET NULL,
 title varchar(255) NOT NULL, summary json, test_results json,
 diagnosis json, recommendations json, source reportsource NOT NULL,
 generated_at timestamp NOT NULL
);
CREATE TYPE complaintstatus AS ENUM ('SUBMITTED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED');
CREATE TABLE complaint_tracking (
 id varchar(36) PRIMARY KEY, user_id varchar(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 reference_number varchar(50) NOT NULL UNIQUE, status complaintstatus NOT NULL,
 issue_description text NOT NULL, internal_notes text,
 created_at timestamp NOT NULL, updated_at timestamp NOT NULL
);
CREATE TABLE audit_logs (
 id varchar(36) PRIMARY KEY, user_id varchar(36) REFERENCES users(id) ON DELETE SET NULL,
 action varchar(100) NOT NULL, entity_type varchar(50), entity_id varchar(50),
 metadata json, created_at timestamp NOT NULL
);
CREATE INDEX ix_audit_logs_created_at ON audit_logs(created_at);
