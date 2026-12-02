import re
from datetime import timedelta
from typing import Dict, Any, List
from django.utils import timezone
from django.db.models import Avg, Count, Q
from django.contrib.auth.models import User
from ..models import Resume, ResumeAnalysis, AIAnalysis, AdminLog, Feedback, TrainingRun, JobApplication, CareerPracticeLog
from ..serializers import TrainingRunSerializer, AdminLogSerializer, FeedbackSerializer, CareerPracticeLogSerializer
from .feedback_service import FeedbackService


def _extract_skill_items(skills_data) -> List[str]:
    items: List[str] = []
    if isinstance(skills_data, dict):
        for val in skills_data.values():
            if isinstance(val, list):
                items.extend(val)
            elif isinstance(val, str):
                items.extend(re.split(r'[,•|/\n]', val))
    elif isinstance(skills_data, list):
        items.extend(skills_data)
    elif isinstance(skills_data, str):
        items.extend(re.split(r'[,•|/\n]', skills_data))
    return [str(s).strip().strip("[]'\"") for s in items if str(s).strip().strip("[]'\"")]


class DashboardService:
    @staticmethod
    def _scoped_querysets(user=None):
        resumes_qs = Resume.objects.filter(owner=user) if user is not None else Resume.objects.all()
        analyses_qs = ResumeAnalysis.objects.filter(owner=user) if user is not None else ResumeAnalysis.objects.all()
        return resumes_qs, analyses_qs

    @staticmethod
    def get_metrics(user=None) -> Dict[str, Any]:
        now = timezone.now()
        seven_days_ago = now - timedelta(days=7)

        resumes_qs, analyses_qs = DashboardService._scoped_querysets(user)
        total_resumes = resumes_qs.count()
        avg_ats = analyses_qs.aggregate(avg=Avg('ats_score'))['avg'] or 0.0
        high_performing = analyses_qs.filter(ats_score__gte=75.0).count()
        success_rate = (high_performing / total_resumes * 100.0) if total_resumes > 0 else 0.0

        builder_count = resumes_qs.exclude(template='').count()
        analyzer_count = resumes_qs.filter(template='').count()

        # Baseline comparisons (prior to 7 days ago)
        baseline_resumes = resumes_qs.filter(created_at__lt=seven_days_ago).count()
        baseline_analyses = analyses_qs.filter(created_at__lt=seven_days_ago)
        baseline_avg_ats = baseline_analyses.aggregate(avg=Avg('ats_score'))['avg'] or 0.0
        baseline_high = baseline_analyses.filter(ats_score__gte=75.0).count()
        baseline_success = (baseline_high / baseline_resumes * 100.0) if baseline_resumes > 0 else 0.0

        def calc_trend(current, baseline):
            if baseline == 0:
                return {'value': '0.0%', 'icon': '→', 'direction': 'neutral', 'change': 0.0}
            change = ((current - baseline) / baseline) * 100.0
            if change >= 0:
                return {'value': f"↑ {change:.1f}%", 'icon': '↑', 'direction': 'up', 'change': round(change, 1)}
            return {'value': f"↓ {abs(change):.1f}%", 'icon': '↓', 'direction': 'down', 'change': round(change, 1)}

        today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
        week_start = now - timedelta(days=7)
        month_start = now - timedelta(days=30)

        def period_stats(qs_resume, qs_analysis):
            t = qs_resume.count()
            a = qs_analysis.aggregate(avg_ats=Avg('ats_score'), avg_kw=Avg('keyword_match_score'))
            h = qs_analysis.filter(ats_score__gte=75.0).count()
            return {
                'total': t,
                'ats_score': round(a['avg_ats'] or 0.0, 1),
                'keyword_score': round(a['avg_kw'] or 0.0, 1),
                'high_scoring': h,
            }

        return {
            'total_resumes': total_resumes,
            'builder_count': builder_count,
            'analyzer_count': analyzer_count,
            'avg_ats_score': round(avg_ats, 1),
            'high_performing': high_performing,
            'success_rate': round(success_rate, 1),
            'trends': {
                'resumes': calc_trend(total_resumes, baseline_resumes),
                'ats': calc_trend(avg_ats, baseline_avg_ats),
                'high_performing': calc_trend(high_performing, baseline_high),
                'success_rate': calc_trend(success_rate, baseline_success),
            },
            'periods': {
                'Today': period_stats(
                    resumes_qs.filter(created_at__gte=today_start),
                    analyses_qs.filter(created_at__gte=today_start),
                ),
                'This Week': period_stats(
                    resumes_qs.filter(created_at__gte=week_start),
                    analyses_qs.filter(created_at__gte=week_start),
                ),
                'This Month': period_stats(
                    resumes_qs.filter(created_at__gte=month_start),
                    analyses_qs.filter(created_at__gte=month_start),
                ),
                'All Time': period_stats(resumes_qs, analyses_qs),
            },
            'last_updated': now.isoformat(),
        }

    @staticmethod
    def get_charts(user=None) -> Dict[str, Any]:
        now = timezone.now()
        resumes_qs, analyses_qs = DashboardService._scoped_querysets(user)

        # 1. Skill Distribution (Programming, Database, Cloud, Management, Other)
        skill_counts = {'Programming': 0, 'Database': 0, 'Cloud': 0, 'Management': 0, 'Other': 0}
        for r in resumes_qs:
            for sk in _extract_skill_items(r.skills):
                sk_clean = sk.lower()
                if any(k in sk_clean for k in ['python', 'java', 'javascript', 'typescript', 'c++', 'c#', 'react', 'node', 'programming', 'html', 'css', 'go', 'rust', 'django', 'flask']):
                    skill_counts['Programming'] += 1
                elif any(k in sk_clean for k in ['sql', 'database', 'mongodb', 'postgres', 'mysql', 'oracle', 'redis']):
                    skill_counts['Database'] += 1
                elif any(k in sk_clean for k in ['aws', 'cloud', 'azure', 'gcp', 'docker', 'kubernetes', 'devops', 'terraform', 'linux']):
                    skill_counts['Cloud'] += 1
                elif any(k in sk_clean for k in ['agile', 'scrum', 'management', 'lead', 'jira', 'project']):
                    skill_counts['Management'] += 1
                else:
                    skill_counts['Other'] += 1

        # 2. Weekly Trend (Last 7 days with weekday names)
        weekly_labels = []
        weekly_counts = []
        for i in range(6, -1, -1):
            day_date = now - timedelta(days=i)
            day_start = day_date.replace(hour=0, minute=0, second=0, microsecond=0)
            day_end = day_start + timedelta(days=1)
            count = resumes_qs.filter(created_at__gte=day_start, created_at__lt=day_end).count()
            weekly_labels.append(day_date.strftime('%a'))
            weekly_counts.append(count)

        # 3. Category Success Rate
        cats = resumes_qs.values('target_category').annotate(count=Count('id')).order_by('-count')[:5]
        cat_names = []
        cat_success = []
        for c in cats:
            c_name = c['target_category'] or 'General'
            res_ids = resumes_qs.filter(target_category=c['target_category']).values_list('id', flat=True)
            c_total = len(res_ids)
            c_high = analyses_qs.filter(resume_id__in=res_ids, ats_score__gte=75.0).count()
            rate = (c_high / c_total * 100.0) if c_total > 0 else 0.0
            cat_names.append(c_name)
            cat_success.append(round(rate, 1))

        # 4. Template / Source Breakdown
        tpl_rows = resumes_qs.values('template').annotate(count=Count('id')).order_by('-count')
        template_breakdown = []
        for t in tpl_rows:
            raw_tpl = t['template']
            label = raw_tpl.strip() if (raw_tpl or '').strip() else 'Analyzer Upload'
            res_ids = resumes_qs.filter(template=raw_tpl).values_list('id', flat=True)
            avg_t = analyses_qs.filter(resume_id__in=res_ids).aggregate(avg=Avg('ats_score'))['avg'] or 0.0
            template_breakdown.append({
                'label': label,
                'count': t['count'],
                'avg_ats': round(avg_t, 1),
            })

        # 5. Top Recurring Missing Skills from DB
        missing_freq: Dict[str, int] = {}
        for raw_missing in analyses_qs.exclude(missing_skills='').values_list('missing_skills', flat=True):
            for tok in re.split(r'[,•|\n]', raw_missing or ''):
                clean_tok = tok.strip()
                if clean_tok and len(clean_tok) > 1:
                    missing_freq[clean_tok] = missing_freq.get(clean_tok, 0) + 1
        top_missing_skills = [
            {'skill': sk, 'count': cnt}
            for sk, cnt in sorted(missing_freq.items(), key=lambda x: x[1], reverse=True)[:10]
        ]

        avg_ats = analyses_qs.aggregate(avg=Avg('ats_score'))['avg'] or 0.0

        return {
            'skill_distribution': {
                'categories': list(skill_counts.keys()),
                'counts': list(skill_counts.values()),
            },
            'weekly_trend': {
                'labels': weekly_labels,
                'counts': weekly_counts,
            },
            'job_category_success': {
                'categories': cat_names,
                'success_rates': cat_success,
            },
            'ats_gauge': {
                'value': round(avg_ats, 1),
            },
            'template_breakdown': template_breakdown,
            'top_missing_skills': top_missing_skills,
        }

    @staticmethod
    def get_insights(user=None) -> List[Dict[str, Any]]:
        insights = []
        resumes_qs, analyses_qs = DashboardService._scoped_querysets(user)

        # Top Performing Category
        cats = resumes_qs.values('target_category').annotate(count=Count('id')).filter(count__gt=0)
        top_cat_name = None
        top_cat_avg = -1.0
        top_cat_count = 0
        for c in cats:
            name = c['target_category'] or 'General'
            r_ids = resumes_qs.filter(target_category=c['target_category']).values_list('id', flat=True)
            avg_score = analyses_qs.filter(resume_id__in=r_ids).aggregate(avg=Avg('ats_score'))['avg'] or 0.0
            if avg_score > top_cat_avg:
                top_cat_avg = avg_score
                top_cat_name = name
                top_cat_count = c['count']

        if top_cat_name:
            insights.append({
                'key': 'top_category',
                'title': 'Top Performing Category',
                'description': f"{top_cat_name} leads with {top_cat_avg:.1f}% average ATS score across {top_cat_count} submissions",
                'trend_direction': 'up',
                'trend_value': f"+{top_cat_avg:.1f}%",
            })

        # Weekly Trend
        now = timezone.now()
        last_7_days = analyses_qs.filter(created_at__gte=now - timedelta(days=7)).aggregate(avg=Avg('ats_score'))['avg']
        prev_7_days = analyses_qs.filter(
            created_at__lt=now - timedelta(days=7),
            created_at__gte=now - timedelta(days=14),
        ).aggregate(avg=Avg('ats_score'))['avg']
        if last_7_days is not None and prev_7_days is not None:
            delta = last_7_days - prev_7_days
            direction = 'up' if delta >= 0 else 'down'
            verb = 'improved' if delta >= 0 else 'decreased'
            insights.append({
                'key': 'weekly_trend',
                'title': 'Weekly Trend',
                'description': f"ATS scores have {verb} by {abs(delta):.1f}% in the last week",
                'trend_direction': direction,
                'trend_value': f"{'+' if delta >= 0 else '-'}{abs(delta):.1f}%",
            })

        # Top Skills dynamically extracted from DB
        skill_freq: Dict[str, int] = {}
        for r in resumes_qs:
            for clean in _extract_skill_items(r.skills):
                normalized = clean.title()
                if len(normalized) > 1:
                    skill_freq[normalized] = skill_freq.get(normalized, 0) + 1

        sorted_skills = sorted(skill_freq.items(), key=lambda x: x[1], reverse=True)[:3]
        if sorted_skills:
            desc_parts = [f"{name} ({cnt} resumes)" for name, cnt in sorted_skills]
            insights.append({
                'key': 'top_skills',
                'title': 'Top Skills',
                'description': f"Most in-demand skills: {', '.join(desc_parts)}",
                'trend_direction': 'up',
                'trend_value': "Top 3",
            })

        return insights

    @staticmethod
    def get_ai_stats(user=None) -> Dict[str, Any]:
        now = timezone.now()
        ai_qs = AIAnalysis.objects.filter(owner=user) if user is not None else AIAnalysis.objects.all()
        total = ai_qs.count()
        if total == 0:
            return {
                'total_analyses': 0,
                'average_score': 0.0,
                'model_usage': [],
                'top_job_roles': [],
                'daily_trend': [],
                'score_distribution': [
                    {'range': '0-20', 'count': 0},
                    {'range': '21-40', 'count': 0},
                    {'range': '41-60', 'count': 0},
                    {'range': '61-80', 'count': 0},
                    {'range': '81-100', 'count': 0},
                ],
                'recent_analyses': [],
            }

        avg_score = ai_qs.aggregate(avg=Avg('resume_score'))['avg'] or 0.0

        models = ai_qs.values('model_used').annotate(count=Count('id')).order_by('-count')
        model_usage = [{'model': m['model_used'] or 'Google Gemini', 'count': m['count']} for m in models]

        roles = ai_qs.values('job_role').annotate(count=Count('id')).order_by('-count')[:5]
        top_roles = [{'role': r['job_role'] or 'General', 'count': r['count']} for r in roles]

        daily_trend = []
        for i in range(6, -1, -1):
            d = now - timedelta(days=i)
            d_start = d.replace(hour=0, minute=0, second=0, microsecond=0)
            d_end = d_start + timedelta(days=1)
            c = ai_qs.filter(created_at__gte=d_start, created_at__lt=d_end).count()
            daily_trend.append({'date': d.strftime('%b %d'), 'count': c})

        score_dist = [
            {'range': '0-20', 'count': ai_qs.filter(resume_score__gte=0, resume_score__lte=20).count()},
            {'range': '21-40', 'count': ai_qs.filter(resume_score__gt=20, resume_score__lte=40).count()},
            {'range': '41-60', 'count': ai_qs.filter(resume_score__gt=40, resume_score__lte=60).count()},
            {'range': '61-80', 'count': ai_qs.filter(resume_score__gt=60, resume_score__lte=80).count()},
            {'range': '81-100', 'count': ai_qs.filter(resume_score__gt=80, resume_score__lte=100).count()},
        ]

        recent = ai_qs.order_by('-created_at')[:8]
        recent_list = [
            {
                'id': rec.id,
                'model': rec.model_used or 'Google Gemini',
                'score': rec.resume_score,
                'job_role': rec.job_role or 'General',
                'date': rec.created_at.strftime('%b %d, %Y %H:%M'),
            }
            for rec in recent
        ]

        return {
            'total_analyses': total,
            'average_score': round(avg_score, 1),
            'model_usage': model_usage,
            'top_job_roles': top_roles,
            'daily_trend': daily_trend,
            'score_distribution': score_dist,
            'recent_analyses': recent_list,
        }

    @staticmethod
    def get_fl_summary() -> Dict[str, Any]:
        runs_qs = TrainingRun.objects.all().order_by('-created_at')
        completed_qs = runs_qs.filter(status='completed')

        best_acc = 0.0
        best_f1 = 0.0
        min_eps = None
        for run in completed_qs:
            if run.final_accuracy is not None:
                acc_val = float(run.final_accuracy)
                acc_pct = acc_val * 100.0 if acc_val <= 1.0 else acc_val
                if acc_pct > best_acc:
                    best_acc = acc_pct
            if run.final_macro_f1 is not None:
                f1_val = float(run.final_macro_f1)
                f1_pct = f1_val * 100.0 if f1_val <= 1.0 else f1_val
                if f1_pct > best_f1:
                    best_f1 = f1_pct
            if run.epsilon is not None:
                eps_val = float(run.epsilon)
                if min_eps is None or eps_val < min_eps:
                    min_eps = eps_val

        mode_counts = {
            row['mode']: row['count']
            for row in runs_qs.values('mode').annotate(count=Count('id'))
        }
        defense_counts = {
            row['defense']: row['count']
            for row in runs_qs.values('defense').annotate(count=Count('id'))
        }
        recent_runs = TrainingRunSerializer(runs_qs[:12], many=True).data

        return {
            'total_runs': runs_qs.count(),
            'completed_runs': completed_qs.count(),
            'best_accuracy': round(best_acc, 2),
            'best_macro_f1': round(best_f1, 2),
            'min_epsilon': round(min_eps, 2) if min_eps is not None else None,
            'mode_counts': mode_counts,
            'defense_counts': defense_counts,
            'recent_runs': recent_runs,
        }

    @staticmethod
    def get_feedback_summary(include_entries: bool = False) -> Dict[str, Any]:
        stats = FeedbackService.get_stats()
        rating_distribution = [
            {'rating': star, 'count': Feedback.objects.filter(rating=star).count()}
            for star in range(5, 0, -1)
        ]
        recent_entries = []
        if include_entries:
            recent_qs = Feedback.objects.order_by('-timestamp')[:25]
            recent_entries = FeedbackSerializer(recent_qs, many=True).data

        return {
            **stats,
            'rating_distribution': rating_distribution,
            'recent_entries': recent_entries,
        }

    @staticmethod
    def get_platform_catalog() -> Dict[str, Any]:
        from ..data.job_roles import JOB_ROLES
        from ..data.courses import COURSES_BY_CATEGORY
        from ..data.companies import FEATURED_COMPANIES, JOB_MARKET_INSIGHTS
        from .job_portals import JobPortal
        from .question_bank import (
            QUESTION_POOLS,
            _EXTRA_QUESTIONS_BY_DOMAIN,
            CANONICAL_TRACKS_POOL,
            DEBUG_CHALLENGES_POOL,
            OUTPUT_PREDICTION_POOL,
            COMPLEXITY_DRILLS_POOL,
            CHALLENGES_POOL,
        )
        from .interview_bank import (
            BEHAVIORAL_QUESTIONS,
            TECHNICAL_QUESTIONS,
            SCENARIO_QUESTIONS,
        )

        role_count = sum(len(roles or {}) for roles in JOB_ROLES.values())
        course_count = sum(len(items or []) for items in COURSES_BY_CATEGORY.values())
        coding_mcqs = (
            sum(len(v) for v in QUESTION_POOLS.values())
            + sum(len(v) for v in _EXTRA_QUESTIONS_BY_DOMAIN.values())
        )
        coding_drills = (
            len(DEBUG_CHALLENGES_POOL)
            + len(OUTPUT_PREDICTION_POOL)
            + len(COMPLEXITY_DRILLS_POOL)
        )
        interview_questions = (
            len(BEHAVIORAL_QUESTIONS)
            + len(TECHNICAL_QUESTIONS)
            + len(SCENARIO_QUESTIONS)
        )

        return {
            'role_categories': len(JOB_ROLES),
            'target_roles': role_count,
            'curated_courses': course_count,
            'coding_mcqs': coding_mcqs,
            'coding_sandboxes': len(CHALLENGES_POOL),
            'coding_drills': coding_drills,
            'coding_blueprints': len(CANONICAL_TRACKS_POOL),
            'interview_questions': interview_questions,
            'featured_companies': len(FEATURED_COMPANIES),
            'job_portals': len(JobPortal().portal_configs),
            'trending_skills': JOB_MARKET_INSIGHTS.get('trending_skills', [])[:6],
            'salary_insights': JOB_MARKET_INSIGHTS.get('salary_insights', [])[:6],
            'top_locations': JOB_MARKET_INSIGHTS.get('top_locations', [])[:6],
        }

    @staticmethod
    def get_admin_summary() -> Dict[str, Any]:
        users_qs = User.objects.annotate(
            resume_count=Count('resumes', distinct=True),
            ai_count=Count('ai_analyses', distinct=True),
        ).order_by('-date_joined')[:20]

        recent_users = [
            {
                'id': u.id,
                'username': u.username,
                'email': u.email or u.username,
                'is_staff': u.is_staff,
                'is_active': u.is_active,
                'resume_count': u.resume_count,
                'ai_count': u.ai_count,
                'date_joined': u.date_joined.isoformat() if u.date_joined else None,
                'last_login': u.last_login.isoformat() if u.last_login else None,
            }
            for u in users_qs
        ]

        logs_qs = AdminLog.objects.order_by('-timestamp')[:30]
        return {
            'total_users': User.objects.count(),
            'staff_users': User.objects.filter(is_staff=True).count(),
            'active_submitters': Resume.objects.exclude(owner=None).values('owner_id').distinct().count(),
            'recent_users': recent_users,
            'admin_logs_count': AdminLog.objects.count(),
            'recent_logs': AdminLogSerializer(logs_qs, many=True).data,
        }

    @staticmethod
    def get_readiness_summary(user=None) -> Dict[str, Any]:
        resumes_qs, analyses_qs = DashboardService._scoped_querysets(user)
        apps_qs = JobApplication.objects.filter(owner=user) if user is not None else JobApplication.objects.all()
        logs_qs = CareerPracticeLog.objects.filter(owner=user) if user is not None else CareerPracticeLog.objects.all()

        latest_analysis = analyses_qs.first()
        latest_ats = float(latest_analysis.ats_score) if latest_analysis else 0.0

        coding_logs = logs_qs.filter(activity_type__in=['coding_challenge', 'coding_quiz'])
        interview_logs = logs_qs.filter(activity_type='mock_interview')
        coding_avg = float(coding_logs.aggregate(avg=Avg('score'))['avg'] or 0.0)
        interview_avg = float(interview_logs.aggregate(avg=Avg('score'))['avg'] or 0.0)

        app_counts = {
            'total': apps_qs.count(),
            'saved': apps_qs.filter(status='saved').count(),
            'applied': apps_qs.filter(status='applied').count(),
            'interviewing': apps_qs.filter(status='interviewing').count(),
            'offer': apps_qs.filter(status='offer').count(),
        }
        active_apps = app_counts['applied'] + app_counts['interviewing'] * 2 + app_counts['offer'] * 3
        app_progress = min(100.0, active_apps * 20.0)

        # Meaningful weighted readiness index (0-100) across user activity
        readiness_score = round(
            (latest_ats * 0.35)
            + (coding_avg * 0.25)
            + (interview_avg * 0.25)
            + (app_progress * 0.15),
            1,
        )

        # Count resumes rebuilt with a recorded improvement delta
        improved_resumes = []
        for r in resumes_qs.exclude(baseline_ats_score=None)[:10]:
            latest_a = r.analysis.first()
            if latest_a:
                improved_resumes.append({
                    'id': r.id,
                    'name': r.name,
                    'target_role': r.target_role,
                    'baseline_ats_score': round(float(r.baseline_ats_score), 1),
                    'current_ats_score': round(float(latest_a.ats_score), 1),
                    'delta': round(float(latest_a.ats_score) - float(r.baseline_ats_score), 1),
                })

        return {
            'readiness_score': readiness_score,
            'latest_ats_score': round(latest_ats, 1),
            'coding_completed_count': coding_logs.count(),
            'coding_avg_score': round(coding_avg, 1),
            'interview_completed_count': interview_logs.count(),
            'interview_avg_score': round(interview_avg, 1),
            'applications': app_counts,
            'improved_resumes': improved_resumes,
            'recent_activities': CareerPracticeLogSerializer(logs_qs[:10], many=True).data,
        }

    @staticmethod
    def get_unified_overview(user=None, is_staff: bool = False) -> Dict[str, Any]:
        scope_user = None if is_staff else user
        return {
            'scope': 'global' if is_staff else 'personal',
            'metrics': DashboardService.get_metrics(user=scope_user),
            'charts': DashboardService.get_charts(user=scope_user),
            'insights': DashboardService.get_insights(user=scope_user),
            'ai_stats': DashboardService.get_ai_stats(user=scope_user),
            'fl_summary': DashboardService.get_fl_summary(),
            'readiness_summary': DashboardService.get_readiness_summary(user=scope_user),
            'feedback_summary': DashboardService.get_feedback_summary(include_entries=is_staff),
            'platform_catalog': DashboardService.get_platform_catalog(),
            'admin_summary': DashboardService.get_admin_summary() if is_staff else None,
            'generated_at': timezone.now().isoformat(),
        }
