"""Seed demo data for JIOPULSE."""
import uuid
import random
from datetime import datetime, timedelta
from app.database.connection import SessionLocal, init_db, Base, engine
from app.database.models.user import User
from app.database.models.network_test import NetworkTest, TestSource
from app.database.models.diagnosis import Diagnosis, DiagnosisCondition, Severity, TestSource as DiagSource
from app.database.models.community import CommunityReport, IssueType, ReportSeverity, ReportStatus
from app.database.models.report import DiagnosticReport, ReportSource
from app.services.quality_score import calculate_quality_score
from app.services.diagnosis_engine import diagnose_network
from app.core.security import hash_password


def seed_demo_data():
    """Create demo data for the hackathon demo."""
    init_db()
    db = SessionLocal()

    try:
        # Check if already seeded
        if db.query(User).filter(User.email == "demo@jiopulse.com").first():
            print("Demo data already exists. Skipping.")
            return

        # Create demo user
        demo_user = User(
            id=str(uuid.uuid4()),
            email="demo@jiopulse.com",
            full_name="Demo User",
            hashed_password=hash_password("demo123"),
            role="user",
            created_at=datetime.utcnow() - timedelta(days=30),
        )
        db.add(demo_user)
        db.flush()

        # Create admin user
        admin_user = User(
            id=str(uuid.uuid4()),
            email="admin@jiopulse.com",
            full_name="Admin User",
            hashed_password=hash_password("admin123"),
            role="admin",
            created_at=datetime.utcnow() - timedelta(days=60),
        )
        db.add(admin_user)
        db.flush()

        # Generate demo network tests over the past 30 days
        issue_types = list(IssueType)
        severities = list(ReportSeverity)

        for i in range(40):
            days_ago = random.randint(0, 30)
            ts = datetime.utcnow() - timedelta(days=days_ago, hours=random.randint(0, 23))

            # Vary the quality of tests
            quality_tier = random.choices(
                ["excellent", "good", "fair", "poor"],
                weights=[0.2, 0.4, 0.3, 0.1],
            )[0]

            if quality_tier == "excellent":
                download = random.uniform(80, 150)
                upload = random.uniform(40, 80)
                ping = random.uniform(10, 30)
                jitter = random.uniform(1, 8)
            elif quality_tier == "good":
                download = random.uniform(40, 80)
                upload = random.uniform(20, 40)
                ping = random.uniform(30, 60)
                jitter = random.uniform(5, 15)
            elif quality_tier == "fair":
                download = random.uniform(15, 40)
                upload = random.uniform(8, 20)
                ping = random.uniform(60, 120)
                jitter = random.uniform(10, 25)
            else:
                download = random.uniform(3, 15)
                upload = random.uniform(1, 8)
                ping = random.uniform(120, 250)
                jitter = random.uniform(20, 50)

            quality = calculate_quality_score(download, upload, ping, jitter)

            test = NetworkTest(
                id=str(uuid.uuid4()),
                user_id=demo_user.id,
                timestamp=ts,
                download_mbps=round(download, 2),
                upload_mbps=round(upload, 2),
                ping_ms=round(ping, 2),
                jitter_ms=round(jitter, 2),
                packet_loss_pct=random.choice([None, 0, 0, 0, 0.5, 1.0, 2.5]),
                isp_name="Jio Fiber",
                ip_address=f"103.{random.randint(1,255)}.{random.randint(1,255)}.{random.randint(1,255)}",
                connection_type=random.choice(["WiFi", "Ethernet", "4G"]),
                quality_score=quality["score"],
                quality_grade=quality["grade"],
                source=TestSource.DEMO,
                download_samples=[round(download * random.uniform(0.8, 1.2), 2) for _ in range(10)],
                ping_samples=[round(ping * random.uniform(0.8, 1.2), 2) for _ in range(20)],
            )
            db.add(test)
            db.flush()

            # Create diagnosis for each test
            diag_result = diagnose_network(download, upload, ping, jitter, test.packet_loss_pct)
            diagnosis = Diagnosis(
                id=str(uuid.uuid4()),
                network_test_id=test.id,
                user_id=demo_user.id,
                condition=diag_result["condition"],
                severity=diag_result["severity"],
                confidence=diag_result["confidence"],
                evidence=diag_result["evidence"],
                explanations=diag_result["explanations"],
                recommendations=diag_result["recommendations"],
                source=DiagSource.DEMO,
            )
            db.add(diagnosis)

        # Generate community reports across India (coarse coordinates)
        # Major Indian cities with some variation
        city_coords = [
            ("Mumbai", 19.0760, 72.8777),
            ("Delhi", 28.7041, 77.1025),
            ("Bangalore", 12.9716, 77.5946),
            ("Hyderabad", 17.3850, 78.4867),
            ("Chennai", 13.0827, 80.2707),
            ("Kolkata", 22.5726, 88.3639),
            ("Pune", 18.5204, 73.8567),
            ("Ahmedabad", 23.0225, 72.5714),
            ("Jaipur", 26.9124, 75.7873),
            ("Lucknow", 26.8467, 80.9462),
        ]

        demo_report_count = 0
        for city, base_lat, base_lng in city_coords:
            # Generate 3-8 reports per city
            count = random.randint(3, 8)
            for _ in range(count):
                lat = base_lat + random.uniform(-0.05, 0.05)
                lng = base_lng + random.uniform(-0.05, 0.05)
                issue_type = random.choice(issue_types)
                severity = random.choices(
                    severities, weights=[0.3, 0.5, 0.2]
                )[0]

                report = CommunityReport(
                    id=str(uuid.uuid4()),
                    user_id=None,  # Anonymous demo reports
                    latitude=round(lat, 2),
                    longitude=round(lng, 2),
                    geo_cell=f"{round(lat, 2)}_{round(lng, 2)}",
                    issue_type=issue_type.value,
                    severity=severity.value,
                    description=f"Experiencing {issue_type.value.replace('_', ' ')} in {city} area",
                    status=ReportStatus.APPROVED,
                    is_demo=True,
                    created_at=datetime.utcnow() - timedelta(days=random.randint(0, 14)),
                )
                db.add(report)
                demo_report_count += 1

        # Create a few demo diagnostic reports
        for i in range(3):
            test = (
                db.query(NetworkTest)
                .filter(NetworkTest.user_id == demo_user.id, NetworkTest.source == TestSource.DEMO)
                .offset(i * 10)
                .first()
            )
            if test:
                diag = (
                    db.query(Diagnosis)
                    .filter(Diagnosis.network_test_id == test.id)
                    .first()
                )
                report = DiagnosticReport(
                    id=str(uuid.uuid4()),
                    user_id=demo_user.id,
                    title=f"Demo Diagnostic Report {i+1}",
                    summary={
                        "test_date": test.timestamp.isoformat(),
                        "download_mbps": test.download_mbps,
                        "upload_mbps": test.upload_mbps,
                        "ping_ms": test.ping_ms,
                        "quality_grade": test.quality_grade,
                    },
                    test_results={
                        "download_mbps": test.download_mbps,
                        "upload_mbps": test.upload_mbps,
                        "ping_ms": test.ping_ms,
                        "jitter_ms": test.jitter_ms,
                    },
                    diagnosis={
                        "condition": diag.condition if diag else "normal",
                        "severity": diag.severity if diag else "low",
                    } if diag else None,
                    recommendations=diag.recommendations if diag else ["Connection is performing well."],
                    source=ReportSource.DEMO.value,
                    generated_at=test.timestamp,
                )
                db.add(report)

        db.commit()
        print(f"Demo data seeded successfully!")
        print(f"  - Demo user: demo@jiopulse.com / demo123")
        print(f"  - Admin user: admin@jiopulse.com / admin123")
        print(f"  - {demo_report_count} demo community reports")
        print(f"  - 40 demo network tests with diagnoses")

    except Exception as e:
        db.rollback()
        print(f"Error seeding demo data: {e}")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    seed_demo_data()
