"""Seed demo data into the JIOPULSE database."""
import sys
import uuid
from datetime import datetime, timedelta
import random
import os

if os.environ.get("APP_ENV", "development").lower() != "development":
    raise SystemExit("Demo seed accounts are disabled outside development")

sys.path.insert(0, ".")

from app.database.connection import SessionLocal, init_db
from app.core.security import hash_password
from app.database.models.user import User
from app.database.models.network_test import NetworkTest, TestSource
from app.database.models.diagnosis import Diagnosis, DiagnosisCondition, Severity
from app.database.models.community import CommunityReport, IssueType, ReportSeverity, ReportStatus
from app.services.diagnosis_engine import diagnose_network


def seed():
    init_db()
    db = SessionLocal()
    try:
        if db.query(User).filter(User.email == "demo@jiopulse.com").first():
            print("Demo data already exists. Skipping.")
            return

        demo_user = User(
            id=str(uuid.uuid4()), email="demo@jiopulse.com", full_name="Demo User",
            hashed_password=hash_password("demo123"), role="user", is_active=True,
        )
        admin_user = User(
            id=str(uuid.uuid4()), email="admin@jiopulse.com", full_name="Admin User",
            hashed_password=hash_password("admin123"), role="admin", is_active=True,
        )
        db.add(demo_user); db.add(admin_user)
        db.commit()
        db.refresh(demo_user); db.refresh(admin_user)
        print(f"Created demo user: {demo_user.id}")
        print(f"Created admin user: {admin_user.id}")

        areas = [("Mumbai",19.0760,72.8777),("Delhi",28.7041,77.1025),("Bangalore",12.9716,77.5946),
                 ("Hyderabad",17.3850,78.4867),("Chennai",13.0827,80.2707),("Kolkata",22.5726,88.3639),
                 ("Pune",18.5204,73.8567),("Ahmedabad",23.0225,72.5714)]
        conns = ["4G","5G","Fiber","Wi-Fi"]
        isps = ["Jio Fiber","Jio 5G","Jio 4G","Airtel","BSNL"]
        now = datetime.utcnow()

        for i in range(60):
            days = random.randint(0,29)
            ts = now - timedelta(days=days, hours=random.randint(0,23), minutes=random.randint(0,59))
            area = random.choice(areas); conn = random.choice(conns); isp = random.choice(isps)
            if conn=="5G": d,u,p = random.uniform(50,150),random.uniform(20,60),random.uniform(10,30)
            elif conn=="4G": d,u,p = random.uniform(15,50),random.uniform(5,20),random.uniform(20,60)
            elif conn=="Fiber": d,u,p = random.uniform(80,300),random.uniform(30,100),random.uniform(5,20)
            else: d,u,p = random.uniform(10,80),random.uniform(3,30),random.uniform(15,50)
            jit = random.uniform(1, p*0.3)
            pl = random.uniform(0,2) if random.random()>0.7 else 0
            qs = min(100, max(0, int((d/300)*40 + (1-p/100)*30 + (1-jit/50)*20 + (1-pl/5)*10)))
            grade = "A" if qs>=80 else "B" if qs>=60 else "C" if qs>=40 else "D" if qs>=20 else "F"
            test = NetworkTest(
                id=str(uuid.uuid4()), user_id=demo_user.id if random.random()>0.3 else None,
                timestamp=ts, download_mbps=round(d,1), upload_mbps=round(u,1), ping_ms=round(p,1),
                jitter_ms=round(jit,1), packet_loss_pct=round(pl,2) if pl>0 else None,
                isp_name=isp, ip_address=f"103.{random.randint(1,255)}.{random.randint(1,255)}.{random.randint(1,255)}",
                connection_type=conn, server_region=area[0], quality_score=qs, quality_grade=grade,
                source=TestSource.DEMO,
                download_samples=[round(random.uniform(d*0.8,d*1.2),1) for _ in range(10)],
                upload_samples=[round(random.uniform(u*0.8,u*1.2),1) for _ in range(10)],
                ping_samples=[round(p+random.uniform(-5,5),1) for _ in range(10)],
            )
            db.add(test)
        db.commit()
        print("Created 60 demo network tests")

        for test in db.query(NetworkTest).filter(NetworkTest.source==TestSource.DEMO).limit(30):
            diag = diagnose_network(
                download=test.download_mbps,
                upload=test.upload_mbps,
                ping=test.ping_ms,
                jitter=test.jitter_ms,
                packet_loss=test.packet_loss_pct,
            )
            db_diag = Diagnosis(
                id=str(uuid.uuid4()), network_test_id=test.id, user_id=test.user_id,
                condition=diag["condition"],
                severity=diag["severity"],
                confidence=diag["confidence"],
                evidence=diag["evidence"],
                explanations=diag["explanations"],
                recommendations=diag["recommendations"],
                source=TestSource.DEMO,
            )
            db.add(db_diag)
        db.commit()
        print("Created 30 demo diagnoses")

        issue_types = list(IssueType); severities = list(ReportSeverity)
        descs = ["Internet keeps dropping every few minutes.","Very slow speeds during evening hours.",
                 "No connection in my area for the past 2 days.","Upload speed is extremely poor for video calls.",
                 "Latency spikes during gaming.","Intermittent connectivity issues.","Speed much lower than advertised plan."]
        for i in range(40):
            area = random.choice(areas); days = random.randint(0,14)
            report = CommunityReport(
                id=str(uuid.uuid4()), user_id=demo_user.id if random.random()>0.5 else None,
                latitude=area[1]+random.uniform(-0.05,0.05), longitude=area[2]+random.uniform(-0.05,0.05),
                geo_cell=f"{area[0][:3]}_{random.randint(1000,9999)}",
                issue_type=random.choice(issue_types), severity=random.choice(severities),
                description=random.choice(descs),
                status=ReportStatus.APPROVED if random.random()>0.2 else ReportStatus.PENDING,
                is_demo=True, created_at=now - timedelta(days=days, hours=random.randint(0,23)),
            )
            db.add(report)
        db.commit()
        print("Created 40 demo community reports")

        print("\n=== SEED COMPLETE ===")
        print("Demo credentials:")
        print("  User:    demo@jiopulse.com / demo123")
        print("  Admin:   admin@jiopulse.com / admin123")
    except Exception as e:
        print(f"Error seeding: {e}"); db.rollback(); raise
    finally:
        db.close()

if __name__ == "__main__":
    seed()