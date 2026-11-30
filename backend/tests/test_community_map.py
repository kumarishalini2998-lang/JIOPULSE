"""Community map aggregation and public moderation boundaries."""
from tests.test_core_routes import CoreRoutesTest
from app.database.models.community import CommunityReport, IssueType, ReportSeverity, ReportStatus


class CommunityMapTests(CoreRoutesTest):
    def test_clusters_count_all_issues_in_cell_but_never_pending_or_demo(self):
        with self.Session() as db:
            for issue, status, demo, cell in [
                (IssueType.SLOW_INTERNET, ReportStatus.APPROVED, False, "19.08_72.88"),
                (IssueType.HIGH_LATENCY, ReportStatus.RESOLVED, False, "19.08_72.88"),
                (IssueType.OTHER, ReportStatus.APPROVED, False, "19.08_72.88"),
                (IssueType.OTHER, ReportStatus.PENDING, False, "19.08_72.88"),
                (IssueType.OTHER, ReportStatus.APPROVED, True, "19.08_72.88"),
                (IssueType.OTHER, ReportStatus.APPROVED, False, "19.09_72.88"),
            ]:
                db.add(CommunityReport(user_id=self.owner_id, latitude=float(cell.split('_')[0]), longitude=72.88,
                                       geo_cell=cell, issue_type=issue, severity=ReportSeverity.LOW,
                                       status=status, is_demo=demo))
            db.commit()
        self.assertEqual(self.client.get('/api/v1/community/clusters').json(), [
            {'geo_cell': '19.08_72.88', 'count': 3, 'latitude': 19.08, 'longitude': 72.88}
        ])
        self.assertEqual(len(self.client.get('/api/v1/community/reports').json()), 4)
        self.assertEqual(len(self.client.get('/api/v1/community/reports?include_demo=true').json()), 5)
        stats = self.client.get('/api/v1/community/stats')
        self.assertEqual(stats.status_code, 200, stats.text)
        self.assertEqual(stats.json()['by_type'], {'slow_internet': 1, 'high_latency': 1, 'other': 2})

    def test_clusters_include_equator_and_meridian_coordinates(self):
        with self.Session() as db:
            for _ in range(3):
                db.add(CommunityReport(user_id=self.owner_id, latitude=0.0, longitude=0.0,
                                       geo_cell="0.0_0.0", issue_type=IssueType.OTHER,
                                       severity=ReportSeverity.LOW, status=ReportStatus.APPROVED, is_demo=False))
            db.commit()
        response = self.client.get('/api/v1/community/clusters')
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json(), [{'geo_cell': '0.0_0.0', 'count': 3,
                                            'latitude': 0.0, 'longitude': 0.0}])
