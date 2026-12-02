import ast
import sqlite3
import json
import logging
from django.core.management.base import BaseCommand
from django.utils.dateparse import parse_datetime
from django.utils import timezone
from resume.models import Resume, ResumeAnalysis, AIAnalysis, Feedback, AdminLog

logger = logging.getLogger(__name__)

class Command(BaseCommand):
    help = 'Imports legacy SQLite databases into Django database'

    def add_arguments(self, parser):
        parser.add_argument('--source', type=str, default='legacy_resume_data.db', help='Path to legacy resume_data.db')
        parser.add_argument('--feedback', type=str, default='legacy_feedback.db', help='Path to legacy feedback.db')

    def parse_python_repr(self, val, default):
        if not val:
            return default
        if isinstance(val, (dict, list)):
            return val
        try:
            return json.loads(val)
        except Exception:
            pass
        try:
            return ast.literal_eval(val)
        except Exception:
            return default

    def handle(self, *args, **options):
        source_db = options['source']
        feedback_db = options['feedback']

        self.stdout.write(self.style.NOTICE(f"Importing legacy data from {source_db}..."))

        resume_count = 0
        analysis_count = 0
        ai_count = 0
        admin_log_count = 0
        feedback_count = 0

        # Import resume_data.db
        try:
            con = sqlite3.connect(source_db)
            con.row_factory = sqlite3.Row
            cur = con.cursor()

            # 1. resume_data
            try:
                cur.execute("SELECT * FROM resume_data")
                rows = cur.fetchall()
                id_map = {}
                for r in rows:
                    created_at = None
                    if 'created_at' in r.keys() and r['created_at']:
                        try:
                            created_at = parse_datetime(r['created_at'])
                        except Exception:
                            pass

                    res = Resume(
                        name=r['name'] if r['name'] else 'Unknown',
                        email=r['email'] or '',
                        phone=r['phone'] or '',
                        linkedin=r['linkedin'] or '',
                        github=r['github'] or '',
                        portfolio=r['portfolio'] or '',
                        summary=r['summary'] or '',
                        target_role=r['target_role'] if 'target_role' in r.keys() else '',
                        target_category=r['target_category'] if 'target_category' in r.keys() else '',
                        education=self.parse_python_repr(r['education'], []),
                        experience=self.parse_python_repr(r['experience'], []),
                        projects=self.parse_python_repr(r['projects'], []),
                        skills=self.parse_python_repr(r['skills'], {}),
                        template=r['template'] if 'template' in r.keys() and r['template'] else ''
                    )
                    if created_at:
                        res.created_at = created_at
                    res.save()
                    id_map[r['id']] = res
                    resume_count += 1
            except Exception as e:
                self.stdout.write(self.style.WARNING(f"Error importing resume_data: {e}"))

            # 2. resume_analysis
            try:
                cur.execute("SELECT * FROM resume_analysis")
                rows = cur.fetchall()
                for r in rows:
                    old_res_id = r['resume_id']
                    res_obj = id_map.get(old_res_id)
                    if not res_obj:
                        res_obj = Resume.objects.first()
                    if res_obj:
                        ResumeAnalysis.objects.create(
                            resume=res_obj,
                            ats_score=float(r['ats_score'] or 0.0),
                            keyword_match_score=float(r['keyword_match_score'] or 0.0),
                            format_score=float(r['format_score'] or 0.0),
                            section_score=float(r['section_score'] or 0.0),
                            missing_skills=r['missing_skills'] or '',
                            recommendations=r['recommendations'] or ''
                        )
                        analysis_count += 1
            except Exception as e:
                self.stdout.write(self.style.WARNING(f"Error importing resume_analysis: {e}"))

            # 3. ai_analysis
            try:
                cur.execute("SELECT * FROM ai_analysis")
                rows = cur.fetchall()
                for r in rows:
                    AIAnalysis.objects.create(
                        model_used=r['model_used'] or 'Google Gemini',
                        resume_score=int(r['resume_score'] or 0),
                        job_role=r['job_role'] or 'General'
                    )
                    ai_count += 1
            except Exception as e:
                self.stdout.write(self.style.WARNING(f"Error importing ai_analysis: {e}"))

            # 4. admin_logs
            try:
                cur.execute("SELECT * FROM admin_logs")
                rows = cur.fetchall()
                for r in rows:
                    AdminLog.objects.create(
                        admin_email=r['admin_email'] or 'admin@example.com',
                        action=r['action'] or 'login'
                    )
                    admin_log_count += 1
            except Exception as e:
                self.stdout.write(self.style.WARNING(f"Error importing admin_logs: {e}"))

            con.close()
        except Exception as e:
            self.stdout.write(self.style.WARNING(f"Could not open source_db {source_db}: {e}"))

        # Import feedback.db
        try:
            con_fb = sqlite3.connect(feedback_db)
            con_fb.row_factory = sqlite3.Row
            cur_fb = con_fb.cursor()
            try:
                cur_fb.execute("SELECT * FROM feedback")
                rows = cur_fb.fetchall()
                for r in rows:
                    Feedback.objects.create(
                        rating=max(1, min(5, int(r['rating'] or 5))),
                        usability_score=max(1, min(5, int(r['usability_score'] or 5))),
                        feature_satisfaction=max(1, min(5, int(r['feature_satisfaction'] or 5))),
                        missing_features=r['missing_features'] or '',
                        improvement_suggestions=r['improvement_suggestions'] or '',
                        user_experience=r['user_experience'] or ''
                    )
                    feedback_count += 1
            except Exception as e:
                self.stdout.write(self.style.WARNING(f"Error importing feedback: {e}"))
            con_fb.close()
        except Exception as e:
            self.stdout.write(self.style.WARNING(f"Could not open feedback_db {feedback_db}: {e}"))

        self.stdout.write(self.style.SUCCESS(
            f"Import complete!\n"
            f"  Resumes: {resume_count}\n"
            f"  Resume Analyses: {analysis_count}\n"
            f"  AI Analyses: {ai_count}\n"
            f"  Admin Logs: {admin_log_count}\n"
            f"  Feedback: {feedback_count}"
        ))
