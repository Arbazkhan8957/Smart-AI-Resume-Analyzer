import os
import io
import re
import sys
import json
import random
import secrets
import logging
import importlib.util
from datetime import datetime

import django
from django.conf import settings
from django.db import connection
from django.utils import timezone
from django.core.mail import send_mail
from django.core.exceptions import ValidationError
from django.core.cache import cache
from django.http import HttpResponse, JsonResponse
from django.views.decorators.csrf import ensure_csrf_cookie
from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.utils.decorators import method_decorator
from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import AllowAny, IsAdminUser, IsAuthenticated

from .models import (
    Resume, ResumeAnalysis, AIAnalysis, Feedback, AdminLog, PasswordResetCode,
    TrainingRun, RoundMetric, JobApplication, CareerPracticeLog
)
from .serializers import (
    ResumeSerializer, ResumeAnalysisSerializer, AIAnalysisSerializer,
    FeedbackSerializer, AdminLogSerializer, TrainingRunSerializer,
    TrainingRunDetailSerializer, RoundMetricSerializer,
    JobApplicationSerializer, CareerPracticeLogSerializer
)
from .ml.predictor import predict_roles, invalidate_predictor_cache
from .ml.federated import FederatedTrainer, run_multi_seed_benchmark
from .ml.data_prep import DEFAULT_DATA_DIR, get_db_resume_training_samples
from .ml.research_service import (
    get_research_context,
    get_dataset_records_page,
    sample_csv_candidate,
    run_privacy_sanitization_audit,
    generate_dynamic_viva_answer,
)

from collections import OrderedDict
from concurrent.futures import ThreadPoolExecutor
import threading

_FL_SUITE_CACHE = OrderedDict()
_FL_SUITE_LOCK = threading.Lock()
from .services.job_recommender import recommend_roles_for_resume, score_jd_against_resume
from .services.live_jobs_service import fetch_live_jobs
from .services.github_verifier import verify_github_profile
from .data.job_roles import JOB_ROLES
from .data.courses import (
    COURSES_BY_CATEGORY, RESUME_VIDEOS, INTERVIEW_VIDEOS,
    get_courses_for_role, get_category_for_role,
    resolve_skill_videos_unique, get_career_videos, extract_youtube_id,
)
from .data.suggestions import (
    JOB_SUGGESTIONS,
    LOCATION_SUGGESTIONS,
    JOB_TYPES,
    EXPERIENCE_RANGES,
    SALARY_RANGES,
    get_cities_by_state,
    get_all_states,
)
from .data.companies import FEATURED_COMPANIES, JOB_MARKET_INSIGHTS, get_featured_companies
from .services.resume_analyzer import ResumeAnalyzer
from .services.ai_resume_analyzer import AIResumeAnalyzer
from .services.resume_builder import ResumeBuilder
from .services.job_portals import JobPortal
from .services.linkedin_scraper import start_linkedin_scraper, SCRAPE_TASKS
from .services.dashboard_service import DashboardService
from .services.export_service import ExportService
from .services.feedback_service import FeedbackService
from .services.profile_score import ProfileScoreAnalyzer
from .services.career_suite import CareerSuiteService
from .services.gemini_helper import is_gemini_configured

logger = logging.getLogger(__name__)

# --- Health Check ---
class HealthView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        if request.query_params.get('detailed') != '1':
            return Response({'status': 'ok'})

        db_ok = True
        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
                cursor.fetchone()
        except Exception:
            db_ok = False

        gemini_configured = is_gemini_configured()

        libs = {}
        for mod_name, label in (
            ('fitz', 'PyMuPDF (PDF Parser)'),
            ('docx', 'python-docx (DOCX Engine)'),
            ('reportlab', 'ReportLab (PDF Generator)'),
            ('sklearn', 'Scikit-learn (TF-IDF / Cosine)'),
            ('numpy', 'NumPy (Federated Matrix)'),
            ('torch', 'PyTorch (Neural Runtime)'),
            ('openpyxl', 'OpenPyXL (Excel Export)'),
        ):
            libs[mod_name] = {
                'label': label,
                'installed': importlib.util.find_spec(mod_name) is not None,
            }

        payload = {
            'status': 'ok' if db_ok else 'degraded',
            'python_version': sys.version.split()[0],
            'django_version': django.get_version(),
            'database_vendor': connection.vendor,
            'database_ok': db_ok,
            'gemini_configured': gemini_configured,
            'libraries': libs,
            'timestamp': timezone.now().isoformat(),
        }
        if request.user.is_authenticated:
            payload['counts'] = {
                'resumes': Resume.objects.count(),
                'rule_analyses': ResumeAnalysis.objects.count(),
                'ai_analyses': AIAnalysis.objects.count(),
                'fl_runs': TrainingRun.objects.count(),
                'feedback': Feedback.objects.count(),
            }
        return Response(payload)

# --- Auth Endpoints ---
class CSRFView(APIView):
    permission_classes = [AllowAny]
    @method_decorator(ensure_csrf_cookie)
    def get(self, request):
        return Response({'detail': 'CSRF cookie set'})

class AuthMeView(APIView):
    permission_classes = [AllowAny]
    def get(self, request):
        if request.user.is_authenticated:
            return Response({
                'is_admin': request.user.is_staff,
                'is_superuser': request.user.is_superuser,
                'email': request.user.email or request.user.username,
                'username': request.user.username,
                'name': request.user.get_full_name() or request.user.username
            })
        return Response({'is_admin': False, 'is_superuser': False, 'email': None, 'username': None})

class RegisterView(APIView):
    permission_classes = [AllowAny]
    def post(self, request):
        email = request.data.get('email', '').strip()
        username = request.data.get('username', '').strip()
        password = request.data.get('password', '').strip()
        name = request.data.get('name', '').strip()
        if not email or not password:
            return Response({'error': 'Email and password are required.'}, status=status.HTTP_400_BAD_REQUEST)

        # Enforce Django AUTH_PASSWORD_VALIDATORS
        try:
            validate_password(password)
        except ValidationError as e:
            return Response({'error': ' '.join(e.messages)}, status=status.HTTP_400_BAD_REQUEST)

        if not username:
            username = email.split('@')[0]

        # Ensure unique username
        base_username = username
        counter = 1
        while User.objects.filter(username=username).exists():
            username = f"{base_username}{counter}"
            counter += 1

        if User.objects.filter(email__iexact=email).exists():
            return Response({'error': 'An account with this email already exists.'}, status=status.HTTP_400_BAD_REQUEST)

        # New registered users are normal users (is_staff=False, is_superuser=False). Admin only via seed_admin.
        user = User.objects.create_user(
            username=username,
            email=email,
            password=password,
            first_name=name
        )

        # Do NOT auto-login: user must explicitly sign in to enter the app
        return Response({
            'success': True,
            'message': 'Account registered successfully! Please sign in with your credentials.',
            'email': user.email or user.username,
            'username': user.username,
            'name': user.first_name,
        }, status=status.HTTP_201_CREATED)

class LoginView(APIView):
    permission_classes = [AllowAny]
    def post(self, request):
        email = request.data.get('email', '').strip()
        password = request.data.get('password', '').strip()
        if not email or not password:
            return Response({'error': 'Email and password are required'}, status=status.HTTP_400_BAD_REQUEST)

        user = authenticate(request, username=email, password=password)
        if not user:
            try:
                user_obj = User.objects.get(email__iexact=email)
                user = authenticate(request, username=user_obj.username, password=password)
            except User.DoesNotExist:
                user = None

        if user:
            login(request, user)
            if user.is_staff:
                AdminLog.objects.create(admin_email=user.email or user.username, action='login')
            return Response({
                'success': True,
                'message': 'Logged in successfully!',
                'email': user.email or user.username,
                'username': user.username,
                'name': user.get_full_name() or user.username,
                'is_admin': user.is_staff,
                'is_superuser': user.is_superuser
            })
        else:
            return Response({'error': 'Invalid email or password.'}, status=status.HTTP_401_UNAUTHORIZED)

class LogoutView(APIView):
    permission_classes = [AllowAny]
    def post(self, request):
        email = request.user.email or request.user.username if request.user.is_authenticated else 'admin'
        if request.user.is_authenticated:
            if request.user.is_staff:
                AdminLog.objects.create(admin_email=email, action='logout')
            logout(request)
        return Response({'success': True, 'message': 'Logged out successfully!'})

class ForgotPasswordView(APIView):
    permission_classes = [AllowAny]
    def post(self, request):
        email = request.data.get('email', '').strip()
        if not email:
            return Response({'error': 'Please enter your email address.'}, status=status.HTTP_400_BAD_REQUEST)

        # Per-IP and per-email throttling
        client_ip = request.META.get('HTTP_X_FORWARDED_FOR', '').split(',')[0].strip() or request.META.get('REMOTE_ADDR', 'unknown')
        ip_key = f"throttle_fp_ip_{client_ip}"
        email_key = f"throttle_fp_email_{email.lower()}"

        ip_attempts = cache.get(ip_key, 0)
        if ip_attempts >= 5:
            return Response({'error': 'Too many password reset requests from this IP. Please try again later.'}, status=status.HTTP_429_TOO_MANY_REQUESTS)

        email_attempts = cache.get(email_key, 0)
        if email_attempts >= 3:
            return Response({'error': 'Too many password reset requests for this email. Please try again later.'}, status=status.HTTP_429_TOO_MANY_REQUESTS)

        cache.set(ip_key, ip_attempts + 1, timeout=900)
        cache.set(email_key, email_attempts + 1, timeout=900)

        # Find user without leaking whether account exists
        user = User.objects.filter(email__iexact=email).first() or User.objects.filter(username__iexact=email).first()

        generic_response = {
            'success': True,
            'message': 'If an account exists with this email, a verification code has been sent.'
        }

        if not user:
            return Response(generic_response, status=status.HTTP_200_OK)

        # Cryptographically secure 6-digit code via secrets module
        code = f"{secrets.randbelow(900000) + 100000}"
        PasswordResetCode.objects.filter(user=user, is_used=False).update(is_used=True)
        PasswordResetCode.objects.create(user=user, code=code)

        try:
            subject = "Smart Resume AI - Password Reset Code"
            message = (
                f"Hello {user.first_name or user.username},\n\n"
                f"You requested a password reset for your Smart Resume AI account.\n\n"
                f"Your 6-digit verification code is:\n"
                f"   {code}\n\n"
                f"This code will expire in 15 minutes.\n"
                f"If you did not request this code, you can safely ignore this email.\n\n"
                f"Best regards,\n"
                f"Smart Resume AI Security Team\n"
            )
            send_mail(
                subject=subject,
                message=message,
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[user.email],
                fail_silently=False
            )
            logger.info(f"Password reset code successfully sent to {user.email}")
        except Exception as e:
            logger.error(f"Failed to send email to {user.email}: {e}")

        # Never return dev_code in response
        return Response(generic_response, status=status.HTTP_200_OK)

class VerifyResetCodeView(APIView):
    permission_classes = [AllowAny]
    def post(self, request):
        email = request.data.get('email', '').strip()
        code = request.data.get('code', '').strip()

        if not email or not code:
            return Response({'error': 'Email and 6-digit code are required.'}, status=status.HTTP_400_BAD_REQUEST)

        user = User.objects.filter(email__iexact=email).first() or User.objects.filter(username__iexact=email).first()
        if not user:
            return Response({'error': 'Invalid verification code or account not found.'}, status=status.HTTP_400_BAD_REQUEST)

        reset_code = PasswordResetCode.objects.filter(user=user, is_used=False).order_by('-created_at').first()
        if not reset_code or not reset_code.is_valid():
            return Response({'error': 'Invalid or expired verification code. Please request a new code.'}, status=status.HTTP_400_BAD_REQUEST)

        if reset_code.code != code:
            reset_code.attempts += 1
            if reset_code.attempts >= 5:
                reset_code.is_used = True
            reset_code.save()
            if reset_code.attempts >= 5:
                return Response({'error': 'Too many failed attempts. This code has been invalidated. Please request a new code.'}, status=status.HTTP_400_BAD_REQUEST)
            return Response({'error': f"Invalid verification code. {5 - reset_code.attempts} attempt(s) remaining."}, status=status.HTTP_400_BAD_REQUEST)

        return Response({'success': True, 'message': 'Verification code is valid.'})

class ResetPasswordView(APIView):
    permission_classes = [AllowAny]
    def post(self, request):
        email = request.data.get('email', '').strip()
        code = request.data.get('code', '').strip()
        new_password = request.data.get('new_password', '').strip()

        if not email or not code or not new_password:
            return Response({'error': 'Email, verification code, and new password are required.'}, status=status.HTTP_400_BAD_REQUEST)

        user = User.objects.filter(email__iexact=email).first() or User.objects.filter(username__iexact=email).first()
        if not user:
            return Response({'error': 'Invalid verification code or account not found.'}, status=status.HTTP_400_BAD_REQUEST)

        # Enforce Django AUTH_PASSWORD_VALIDATORS (replaces hardcoded len < 6)
        try:
            validate_password(new_password, user=user)
        except ValidationError as e:
            return Response({'error': ' '.join(e.messages)}, status=status.HTTP_400_BAD_REQUEST)

        reset_code = PasswordResetCode.objects.filter(user=user, is_used=False).order_by('-created_at').first()
        if not reset_code or not reset_code.is_valid():
            return Response({'error': 'Invalid or expired verification code. Please request a new code.'}, status=status.HTTP_400_BAD_REQUEST)

        if reset_code.code != code:
            reset_code.attempts += 1
            if reset_code.attempts >= 5:
                reset_code.is_used = True
            reset_code.save()
            if reset_code.attempts >= 5:
                return Response({'error': 'Too many failed attempts. This code has been invalidated. Please request a new code.'}, status=status.HTTP_400_BAD_REQUEST)
            return Response({'error': f"Invalid verification code. {5 - reset_code.attempts} attempt(s) remaining."}, status=status.HTTP_400_BAD_REQUEST)

        user.set_password(new_password)
        user.save()

        reset_code.is_used = True
        reset_code.save()

        return Response({
            'success': True,
            'message': 'Password has been reset successfully! You can now log in.'
        })

# --- Job Roles, Courses, Videos ---
class JobRolesView(APIView):
    permission_classes = [AllowAny]
    def get(self, request):
        return Response({'categories': JOB_ROLES})


def _get_role_required_skills(role_name: str) -> list:
    """Resolve required_skills for exact, UI/UX composite, or partial role names."""
    if not role_name:
        return []
    for _, roles in JOB_ROLES.items():
        if role_name in roles:
            return list(roles[role_name].get('required_skills', []))
    if "UI" in role_name and "UX" in role_name:
        ui_skills = JOB_ROLES.get("UI/UX Design", {}).get("UI Designer", {}).get("required_skills", [])
        ux_skills = JOB_ROLES.get("UI/UX Design", {}).get("UX Designer", {}).get("required_skills", [])
        return list(dict.fromkeys(list(ui_skills[:3]) + list(ux_skills[:3])))
    lower_role = role_name.lower()
    for _, roles in JOB_ROLES.items():
        for r_name, r_data in roles.items():
            if lower_role in r_name.lower() or r_name.lower() in lower_role:
                return list(r_data.get('required_skills', []))
    return []


def _build_dynamic_videos_payload(role: str, primary_skills=None, randomize: bool = True, limit: int = 6) -> dict:
    """
    Build a randomized, topic-specific, zero-duplicate video bundle across
    skill_gaps, resume, and interview sections.
    """
    target_skills = [s.strip() for s in (primary_skills or []) if isinstance(s, str) and s.strip()]
    seen_lower = {s.lower() for s in target_skills}

    # Backfill up to `limit` topics using target role skills so users always get a rich set
    for role_sk in _get_role_required_skills(role):
        if len(target_skills) >= limit:
            break
        if role_sk.lower() not in seen_lower:
            target_skills.append(role_sk)
            seen_lower.add(role_sk.lower())

    skill_videos = resolve_skill_videos_unique(
        target_skills[:limit],
        role=role,
        randomize=randomize,
    )
    used_ids = {extract_youtube_id(item[1]) for item in skill_videos if len(item) > 1}
    career_videos = get_career_videos(randomize=randomize, exclude_ids=used_ids)

    return {
        'resume': career_videos['resume'],
        'interview': career_videos['interview'],
        'skill_gaps': skill_videos,
    }


class CoursesView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        role = request.query_params.get('role', '')
        missing_skills_param = request.query_params.get('missing_skills', '')
        missing_skills = [s.strip() for s in missing_skills_param.split(',') if s.strip()] if missing_skills_param else None
        courses = get_courses_for_role(role, missing_skills=missing_skills) or []
        category = get_category_for_role(role) or ''

        videos_payload = _build_dynamic_videos_payload(
            role=role,
            primary_skills=missing_skills,
            randomize=True,
            limit=6,
        )

        resp = Response({
            'role': role,
            'category': category,
            'courses': courses,
            'videos': videos_payload,
        })
        resp['Cache-Control'] = 'no-store'
        return resp


class VideosView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        career_videos = get_career_videos(randomize=True)
        resp = Response(career_videos)
        resp['Cache-Control'] = 'no-store'
        return resp

def validate_uploaded_resume(file_obj):
    """
    Validates uploaded resume file:
    - Maximum size: 5 MB (5 * 1024 * 1024 bytes)
    - Extension: .pdf or .docx only
    - Magic bytes: %PDF for PDF, PK\x03\x04 for DOCX
    """
    if not file_obj:
        return False, "Please upload a resume file."

    max_size = 5 * 1024 * 1024  # 5 MB
    if file_obj.size > max_size:
        return False, "File size exceeds maximum limit of 5 MB."

    filename = (file_obj.name or '').lower()
    if not (filename.endswith('.pdf') or filename.endswith('.docx')):
        return False, "Unsupported file type. Only PDF and DOCX files are allowed."

    try:
        initial_pos = file_obj.tell() if hasattr(file_obj, 'tell') else 0
        header = file_obj.read(4)
        file_obj.seek(initial_pos)
    except Exception as e:
        return False, f"Could not read uploaded file: {str(e)}"

    if filename.endswith('.pdf'):
        if not header.startswith(b'%PDF'):
            return False, "Invalid PDF file content. Header does not match PDF format."
    elif filename.endswith('.docx'):
        if not header.startswith(b'PK\x03\x04'):
            return False, "Invalid DOCX file content. Header does not match DOCX format."

    return True, None

# --- Standard Resume Analyzer ---
def _resolve_resume_input(request, analyzer: ResumeAnalyzer):
    """
    Resolve resume text from uploaded file, saved Resume ID, or direct resume_text.
    Returns (text, source_resume_obj, error_response).
    """
    file_obj = request.FILES.get('file')
    if file_obj is not None:
        is_valid, err_msg = validate_uploaded_resume(file_obj)
        if not is_valid:
            return None, None, Response({'error': err_msg}, status=status.HTTP_400_BAD_REQUEST)
        filename = file_obj.name.lower()
        text = (
            analyzer.extract_text_from_pdf(file_obj)
            if filename.endswith('.pdf')
            else analyzer.extract_text_from_docx(file_obj)
        )
        if not text or not text.strip():
            return None, None, Response(
                {'error': 'Could not extract any text from the uploaded file. Please try a different file.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return text, None, None

    resume_id = request.data.get('resume_id')
    if resume_id not in (None, ''):
        try:
            r_obj = Resume.objects.get(id=int(resume_id))
        except (Resume.DoesNotExist, TypeError, ValueError):
            return None, None, Response({'error': 'Saved resume not found'}, status=status.HTTP_404_NOT_FOUND)
        if not request.user.is_staff and r_obj.owner != request.user:
            return None, None, Response({'error': 'Unauthorized'}, status=status.HTTP_403_FORBIDDEN)
        serialized = _serialize_resume_obj_to_text(r_obj)
        if not serialized:
            return None, None, Response({'error': 'Saved resume has no analyzable text.'}, status=status.HTTP_400_BAD_REQUEST)
        return serialized, r_obj, None

    raw_text = (request.data.get('resume_text') or '').strip()
    if raw_text:
        return raw_text, None, None

    return None, None, Response(
        {'error': 'Please upload a PDF or DOCX file, select a saved resume, or provide resume text.'},
        status=status.HTTP_400_BAD_REQUEST,
    )


class ResumeAnalyzeView(APIView):
    throttle_scope = 'analyze'

    def post(self, request):
        category = request.data.get('job_role_category', '')
        role = request.data.get('job_role', '')

        if category not in JOB_ROLES or role not in JOB_ROLES.get(category, {}):
            return Response({'error': 'Unknown job role'}, status=status.HTTP_400_BAD_REQUEST)

        role_info = JOB_ROLES[category][role]
        required_skills = role_info.get('required_skills', [])

        analyzer = ResumeAnalyzer()
        text, source_resume_obj, err_resp = _resolve_resume_input(request, analyzer)
        if err_resp is not None:
            return err_resp

        result = analyzer.analyze_resume(text, required_skills)
        if not result.get('is_valid_resume', False):
            return Response({
                'error': result['error'],
                'document_type': result['document_type'],
                'warning': result['warning']
            }, status=status.HTTP_422_UNPROCESSABLE_ENTITY)

        # Persist to database (reuse existing Resume when re-evaluating a saved DB record)
        try:
            owner = request.user if request.user.is_authenticated else None
            if source_resume_obj is not None:
                resume_record = source_resume_obj
            else:
                resume_record = Resume.objects.create(
                    owner=owner,
                    name=result['name'],
                    email=result['email'],
                    phone=result['phone'],
                    linkedin=result['linkedin'],
                    github=result['github'],
                    portfolio=result['portfolio'],
                    summary=result['summary'],
                    target_role=role,
                    target_category=category,
                    education=result['education'],
                    experience=result['experience'],
                    projects=result['projects'],
                    skills=result['skills'],
                    template=''
                )
            ResumeAnalysis.objects.create(
                owner=owner,
                resume=resume_record,
                ats_score=result['ats_score'],
                keyword_match_score=result['keyword_match']['score'],
                format_score=result['format_score'],
                section_score=result['section_score'],
                missing_skills=",".join(result['keyword_match']['missing_skills']),
                recommendations=",".join(result['suggestions'])
            )
            resume_id = resume_record.id
        except Exception as e:
            logger.error(f"Error saving to database: {e}")
            resume_id = source_resume_obj.id if source_resume_obj else None

        missing_skills = result.get('keyword_match', {}).get('missing_skills', [])
        courses = get_courses_for_role(role, missing_skills=missing_skills) or []
        first_eight_courses = courses[:10]

        videos_payload = _build_dynamic_videos_payload(
            role=role,
            primary_skills=missing_skills,
            randomize=True,
            limit=6,
        )

        return Response({
            'resume_id': resume_id,
            'source_mode': 'saved_resume' if source_resume_obj else ('file' if request.FILES.get('file') else 'resume_text'),
            'raw_text_preview': text[:1500],
            'analysis': result,
            'courses': first_eight_courses,
            'videos': videos_payload,
        }, status=status.HTTP_201_CREATED)

# --- AI Analyzer ---
class AIAnalyzeView(APIView):
    throttle_scope = 'analyze'

    def post(self, request):
        from .services.pii_redactor import redact_pii_for_cloud

        role = request.data.get('job_role', '')
        custom_jd = request.data.get('job_description', None)
        mask_raw = str(request.data.get('mask_pii', '')).lower()
        mask_pii = mask_raw in ('1', 'true', 'yes', 'on')

        analyzer = ResumeAnalyzer()
        text, source_resume_obj, err_resp = _resolve_resume_input(request, analyzer)
        if err_resp is not None:
            return err_resp

        pii_audit = {'masked': False, 'total_redacted': 0, 'counts': {}, 'redacted_preview': ''}
        text_for_ai = text
        if mask_pii:
            text_for_ai, pii_audit = redact_pii_for_cloud(text)

        ai_analyzer = AIResumeAnalyzer()
        try:
            result = ai_analyzer.analyze_resume_with_gemini(
                resume_text=text_for_ai,
                job_role=role,
                job_description=custom_jd
            )
        except ValueError as ve:
            return Response({'error': str(ve)}, status=status.HTTP_400_BAD_REQUEST)
        except Exception as e:
            return Response({'error': f"AI Analysis failed: {str(e)}"}, status=status.HTTP_502_BAD_GATEWAY)

        # Dynamic candidate structural extraction (keep local parsed skills/sections from raw text on-server)
        personal_info = analyzer.extract_personal_info(text)
        education = analyzer.extract_education(text)
        experience = analyzer.extract_experience(text)
        skills = analyzer.extract_skills(text)
        summary = analyzer.extract_summary(text)

        # Get role's required skills from JOB_ROLES
        required_skills = []
        for cat, roles in JOB_ROLES.items():
            if role in roles:
                required_skills = roles[role].get('required_skills', [])
                break
        if not required_skills:
            for cat, roles in JOB_ROLES.items():
                for r_name, r_data in roles.items():
                    if role.lower() in r_name.lower():
                        required_skills = r_data.get('required_skills', [])
                        break
                if required_skills:
                    break

        kw_score, found_skills, missing_skills = analyzer.calculate_keyword_match(text, required_skills)
        format_score, format_deductions = analyzer.check_formatting(text)
        section_score = analyzer.check_resume_sections(text)

        result['name'] = personal_info.get('name') or 'Candidate'
        result['personal_info'] = personal_info
        result['pii_audit'] = pii_audit
        result['skills_match'] = {
            'score': round(kw_score, 1),
            'matched': found_skills,
            'missing': missing_skills
        }
        result['extracted_skills'] = skills
        result['extracted_sections'] = {
            'education': education,
            'experience': experience,
            'summary': summary
        }
        result['raw_text_preview'] = (text_for_ai if mask_pii else text)[:1500]
        result['metrics'] = {
            'keyword_density': f"{int(round(kw_score))}%",
            'impact_density': f"{int(round(result.get('ats_score') or 85))}%",
            'format_score': f"{int(round(format_score))}%",
            'action_verbs': f"{min(98, 72 + len(experience)*4)}%"
        }

        # Save AI Analysis record
        try:
            owner = request.user if request.user.is_authenticated else None
            ai_record = AIAnalysis.objects.create(
                owner=owner,
                model_used=result['model_used'],
                resume_score=result['resume_score'] or 0,
                job_role=role or 'General',
                pii_masked=mask_pii,
                pii_redacted_count=int(pii_audit.get('total_redacted', 0)),
            )
            result['analysis_id'] = ai_record.id
        except Exception as e:
            logger.error(f"Failed to save AIAnalysis record: {e}")
            result['analysis_id'] = None

        # Dynamically tailor courses based on candidate's actual missing skills and role
        role_courses = get_courses_for_role(role, missing_skills=missing_skills) or []
        result['courses'] = role_courses[:12]

        # Dynamically generate randomized, non-repeating skill-specific videos
        result['videos'] = _build_dynamic_videos_payload(
            role=role,
            primary_skills=missing_skills,
            randomize=True,
            limit=6,
        )

        return Response(result, status=status.HTTP_200_OK)

class AIDownloadPDFView(APIView):
    def post(self, request):
        analysis_data = request.data.get('analysis_result')
        candidate_name = request.data.get('candidate_name', 'Candidate')
        job_role = request.data.get('job_role', 'Target Role')

        if not analysis_data:
            return Response({'error': 'Missing analysis_result payload'}, status=status.HTTP_400_BAD_REQUEST)

        ai_analyzer = AIResumeAnalyzer()
        try:
            pdf_bytes = ai_analyzer.generate_pdf_report(analysis_data, candidate_name, job_role)
            timestamp_str = datetime.now().strftime("%Y%m%d_%H%M")
            filename = f"resume_analysis_{timestamp_str}.pdf"
            response = HttpResponse(pdf_bytes, content_type='application/pdf')
            response['Content-Disposition'] = f'attachment; filename="{filename}"'
            return response
        except Exception as e:
            logger.error(f"PDF generation failed: {e}")
            return Response({'error': 'PDF generation failed. Please try again later.'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

# --- Resume Builder ---
def _persist_builder_resume_with_audit(data: dict, owner=None):
    """
    Saves a built Resume AND computes + saves its ResumeAnalysis ATS metrics together
    so submissions show complete scores immediately in both Dashboard and Django Admin.
    """
    from .services.resume_builder import compute_builder_ats_audit

    personal_info = data.get('personal_info', {}) or {}
    full_name = (personal_info.get('full_name') or '').strip()
    email = (personal_info.get('email') or '').strip()

    baseline_raw = data.get('baseline_ats_score')
    try:
        baseline_score = float(baseline_raw) if baseline_raw not in (None, '') else None
    except (TypeError, ValueError):
        baseline_score = None

    version_label = (data.get('version_label') or '').strip()[:120]
    if not version_label:
        role_part = (data.get('target_role') or '').strip()
        tpl_part = (data.get('template') or 'Classic ATS').strip()
        version_label = f"{role_part or 'General'} ({tpl_part})"[:120]

    resume_record = Resume.objects.create(
        owner=owner,
        name=full_name,
        email=email,
        phone=personal_info.get('phone', ''),
        linkedin=personal_info.get('linkedin', ''),
        github=personal_info.get('github', ''),
        portfolio=personal_info.get('portfolio', ''),
        summary=data.get('summary', ''),
        target_role=data.get('target_role', ''),
        target_category=data.get('target_category', ''),
        education=data.get('education', []),
        experience=data.get('experience', []),
        projects=data.get('projects', []),
        skills=data.get('skills', {}),
        template=data.get('template', 'Classic ATS'),
        version_label=version_label,
        baseline_ats_score=baseline_score,
    )

    audit = compute_builder_ats_audit(data)
    analysis_record = ResumeAnalysis.objects.create(
        owner=owner,
        resume=resume_record,
        ats_score=audit['overall_ats_score'],
        keyword_match_score=audit['keyword_match_score'],
        format_score=audit['format_score'],
        section_score=audit['section_score'],
        missing_skills=', '.join(audit.get('missing_keywords', [])[:10]),
        recommendations='\n'.join(audit.get('suggestions', [])),
    )
    return resume_record, analysis_record, audit


class ResumeBuilderGenerateView(APIView):
    permission_classes = [AllowAny]
    def post(self, request):
        data = request.data
        personal_info = data.get('personal_info', {})
        full_name = personal_info.get('full_name', '').strip()
        email = personal_info.get('email', '').strip()

        # Exact validations per Section 5.3
        if not full_name:
            return Response({'error': '⚠️ Please enter your full name.'}, status=status.HTTP_400_BAD_REQUEST)
        if not email:
            return Response({'error': '⚠️ Please enter your email address.'}, status=status.HTTP_400_BAD_REQUEST)

        out_format = str(data.get('format', 'docx') or 'docx').lower().strip()
        builder = ResumeBuilder()
        try:
            if out_format == 'pdf':
                file_stream = builder.generate_pdf_resume(data)
            else:
                out_format = 'docx'
                file_stream = builder.generate_resume(data)
        except Exception as e:
            logger.error(f"Resume generation failed ({out_format}): {e}")
            return Response({'error': f"❌ Failed to generate resume: {str(e)}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        # Persist both Resume and ResumeAnalysis cleanly when not explicitly skipped
        save_warning = False
        if not data.get('skip_save'):
            try:
                owner = request.user if request.user.is_authenticated else None
                _persist_builder_resume_with_audit(data, owner=owner)
            except Exception as e:
                logger.warning(f"Resume generated but couldn't be saved to DB: {e}")
                save_warning = True

        name_slug = re.sub(r'[^a-zA-Z0-9]+', '_', full_name).strip('_') or 'candidate'
        filename = f"{name_slug}_resume.{out_format}"
        content_type = (
            'application/pdf'
            if out_format == 'pdf'
            else 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        )

        response = HttpResponse(file_stream.getvalue(), content_type=content_type)
        response['Content-Disposition'] = f'attachment; filename="{filename}"'
        if save_warning:
            response['X-Save-Warning'] = '1'
        return response


class BuilderSubmitView(APIView):
    """
    POST /api/builder/submit/
    Validates, audits, and persists a Resume + ResumeAnalysis directly into the database
    for immediate visibility in Admin Dashboard and Django Admin Panel.
    """
    permission_classes = [AllowAny]

    def post(self, request):
        data = request.data or {}
        personal_info = data.get('personal_info', {}) or {}
        full_name = (personal_info.get('full_name') or '').strip()
        email = (personal_info.get('email') or '').strip()

        if not full_name:
            return Response({'error': 'Please enter your full name.'}, status=status.HTTP_400_BAD_REQUEST)
        if not email:
            return Response({'error': 'Please enter your email address.'}, status=status.HTTP_400_BAD_REQUEST)

        owner = request.user if request.user.is_authenticated else None
        try:
            resume_rec, analysis_rec, audit = _persist_builder_resume_with_audit(data, owner=owner)
        except Exception as e:
            logger.exception("Builder submission save error: %s", e)
            return Response({'error': f'Failed to submit resume: {str(e)}'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        resp = Response({
            'success': True,
            'resume_id': resume_rec.id,
            'analysis_id': analysis_rec.id,
            'name': resume_rec.name,
            'email': resume_rec.email,
            'target_role': resume_rec.target_role,
            'target_category': resume_rec.target_category,
            'template': resume_rec.template,
            'version_label': resume_rec.version_label,
            'ats_score': analysis_rec.ats_score,
            'baseline_ats_score': resume_rec.baseline_ats_score,
            'ats_delta': round(float(analysis_rec.ats_score) - float(resume_rec.baseline_ats_score), 1)
            if resume_rec.baseline_ats_score is not None
            else None,
            'keyword_match_score': analysis_rec.keyword_match_score,
            'format_score': analysis_rec.format_score,
            'section_score': analysis_rec.section_score,
            'missing_skills': analysis_rec.missing_skills,
            'audit': audit,
            'created_at': resume_rec.created_at.isoformat() if resume_rec.created_at else None,
        }, status=status.HTTP_201_CREATED)
        resp['Cache-Control'] = 'no-store'
        return resp


class BuilderATSAuditView(APIView):
    """
    POST /api/builder/ats-audit/
    Evaluates live Resume Builder fields for ATS readiness, target keyword gaps,
    action verbs, quantified impact, and length in < 15ms.
    """
    permission_classes = [AllowAny]

    def post(self, request):
        from .services.resume_builder import compute_builder_ats_audit
        audit = compute_builder_ats_audit(request.data or {})
        resp = Response(audit)
        resp['Cache-Control'] = 'no-store'
        return resp


class BuilderStarterView(APIView):
    """
    POST /api/builder/starter/
    Dynamically synthesizes an ATS-ready starter resume from JOB_ROLES or parses an
    uploaded PDF/DOCX file to auto-fill builder sections.
    """
    permission_classes = [AllowAny]

    def post(self, request):
        from .services.resume_builder import get_builder_starter_profile, parse_uploaded_resume_to_builder
        file_obj = request.FILES.get('file')
        if file_obj:
            is_valid, err_msg = validate_uploaded_resume(file_obj)
            if not is_valid:
                return Response({'error': err_msg}, status=status.HTTP_400_BAD_REQUEST)
            try:
                parsed = parse_uploaded_resume_to_builder(file_obj)
                resp = Response(parsed)
                resp['Cache-Control'] = 'no-store'
                return resp
            except Exception as e:
                return Response({'error': f'Failed to parse uploaded resume: {str(e)}'}, status=status.HTTP_400_BAD_REQUEST)

        category = str(request.data.get('category', '') or '')
        role = str(request.data.get('role', '') or '')
        starter = get_builder_starter_profile(category=category, role=role)
        resp = Response(starter)
        resp['Cache-Control'] = 'no-store'
        return resp


class BuilderEnhanceView(APIView):
    """
    POST /api/builder/enhance/
    Batch-enhances multiple experience/project bullet lines or synthesizes a tailored summary.
    """
    permission_classes = [AllowAny]

    def post(self, request):
        action = str(request.data.get('action', 'bullets') or 'bullets').lower()
        target_role = str(request.data.get('target_role', 'Software Engineer') or 'Software Engineer')
        use_ai = bool(request.data.get('use_ai', False))

        if action == 'summary':
            from .services.resume_builder import compute_builder_ats_audit
            audit = compute_builder_ats_audit(request.data or {})
            return Response({'suggested_summary': audit['suggested_summary']})

        bullets = request.data.get('bullets', [])
        if isinstance(bullets, str):
            bullets = [line.strip() for line in bullets.split('\n') if line.strip()]
        if not isinstance(bullets, list) or not bullets:
            return Response({'error': 'bullets list is required.'}, status=status.HTTP_400_BAD_REQUEST)

        service = CareerSuiteService()
        enhanced = [
            service.enhance_resume_bullet(str(b), target_role=target_role, use_ai=use_ai)['enhanced_bullet']
            for b in bullets[:12]
        ]
        resp = Response({'enhanced_bullets': enhanced})
        resp['Cache-Control'] = 'no-store'
        return resp

# --- Dashboard Endpoints ---
def _dashboard_user_scope(request):
    if request.user.is_authenticated and not request.user.is_staff:
        return request.user
    return None


class DashboardMetricsView(APIView):
    permission_classes = [AllowAny]
    def get(self, request):
        return Response(DashboardService.get_metrics(user=_dashboard_user_scope(request)))


class DashboardChartsView(APIView):
    permission_classes = [AllowAny]
    def get(self, request):
        return Response(DashboardService.get_charts(user=_dashboard_user_scope(request)))


class DashboardInsightsView(APIView):
    permission_classes = [AllowAny]
    def get(self, request):
        return Response({'insights': DashboardService.get_insights(user=_dashboard_user_scope(request))})


class AIStatsView(APIView):
    permission_classes = [AllowAny]
    def get(self, request):
        return Response(DashboardService.get_ai_stats(user=_dashboard_user_scope(request)))


class DashboardOverviewView(APIView):
    """Unified telemetry endpoint merging all platform modules cleanly with owner/admin scoping."""

    def get(self, request):
        if not request.user.is_authenticated:
            return Response({'error': 'Authentication required'}, status=status.HTTP_403_FORBIDDEN)
        overview = DashboardService.get_unified_overview(
            user=request.user,
            is_staff=bool(request.user.is_staff),
        )
        return Response(overview)


class DashboardFeedbackDetailView(APIView):
    """Admin-only feedback entry deletion."""

    def delete(self, request, pk):
        if not request.user.is_staff:
            return Response({'error': 'Admin login required'}, status=status.HTTP_403_FORBIDDEN)
        fb = Feedback.objects.filter(pk=pk).first()
        if not fb:
            return Response({'error': 'Feedback entry not found'}, status=status.HTTP_404_NOT_FOUND)
        fb.delete()
        try:
            AdminLog.objects.create(
                admin_email=request.user.email or request.user.username or 'admin',
                action=f"Deleted Feedback #{pk}"[:50],
            )
        except Exception:
            pass
        return Response({'success': True, 'deleted_id': pk})

class AIStatsResetView(APIView):
    def post(self, request):
        if not request.user.is_staff:
            return Response({'error': 'Admin login required'}, status=status.HTTP_403_FORBIDDEN)
        AIAnalysis.objects.all().delete()
        return Response({
            'success': True,
            'message': 'AI analysis statistics have been reset successfully'
        })

class DashboardFiltersView(APIView):
    def get(self, request):
        if not request.user.is_authenticated:
            return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)
        qs = Resume.objects.all() if request.user.is_staff else Resume.objects.filter(owner=request.user)
        roles = list(qs.exclude(target_role='').values_list('target_role', flat=True).distinct())
        categories = list(qs.exclude(target_category='').values_list('target_category', flat=True).distinct())
        return Response({
            'roles': sorted(roles),
            'categories': sorted(categories)
        })

class DashboardResumesView(APIView):
    def get(self, request):
        if not request.user.is_authenticated:
            return Response({'error': 'Authentication required'}, status=status.HTTP_403_FORBIDDEN)

        role = request.query_params.get('role')
        category = request.query_params.get('category')
        user_scope = None if request.user.is_staff else request.user
        rows = ExportService._get_export_rows(role=role, category=category, user=user_scope)
        return Response({'resumes': rows, 'total': len(rows)})


class DashboardResumeCompareView(APIView):
    """
    GET /api/dashboard/resumes/compare/?base_id=<id>&target_id=<id>
    Side-by-side version comparison showing ATS/keyword deltas, added/removed skills,
    and section growth between two saved Resume snapshots.
    """

    def get(self, request):
        if not request.user.is_authenticated:
            return Response({'error': 'Authentication required'}, status=status.HTTP_403_FORBIDDEN)

        base_id = request.query_params.get('base_id')
        target_id = request.query_params.get('target_id')
        if not base_id or not target_id:
            return Response({'error': 'Both base_id and target_id are required.'}, status=status.HTTP_400_BAD_REQUEST)

        base_obj = Resume.objects.filter(pk=base_id).first()
        target_obj = Resume.objects.filter(pk=target_id).first()
        if not base_obj or not target_obj:
            return Response({'error': 'One or both resume versions were not found.'}, status=status.HTTP_404_NOT_FOUND)
        if not request.user.is_staff and (base_obj.owner_id != request.user.id or target_obj.owner_id != request.user.id):
            return Response({'error': 'Permission denied.'}, status=status.HTTP_403_FORBIDDEN)

        base_an = ResumeAnalysis.objects.filter(resume=base_obj).order_by('-created_at').first()
        target_an = ResumeAnalysis.objects.filter(resume=target_obj).order_by('-created_at').first()

        base_skills = _extract_flat_skills(base_obj.skills)
        target_skills = _extract_flat_skills(target_obj.skills)
        base_map = {s.lower(): s for s in base_skills}
        target_map = {s.lower(): s for s in target_skills}

        added_skills = [target_map[k] for k in target_map if k not in base_map]
        removed_skills = [base_map[k] for k in base_map if k not in target_map]
        shared_skills = [target_map[k] for k in target_map if k in base_map]

        base_ats = float(base_an.ats_score) if base_an else 0.0
        target_ats = float(target_an.ats_score) if target_an else 0.0
        base_kw = float(base_an.keyword_match_score) if base_an else 0.0
        target_kw = float(target_an.keyword_match_score) if target_an else 0.0

        def _snap(r_obj, an_obj, sk_list):
            return {
                'id': r_obj.id,
                'name': r_obj.name,
                'target_role': r_obj.target_role,
                'template': r_obj.template or 'Analyzer Upload',
                'version_label': r_obj.version_label or f"Resume #{r_obj.id}",
                'ats_score': round(float(an_obj.ats_score), 1) if an_obj else 0.0,
                'keyword_match_score': round(float(an_obj.keyword_match_score), 1) if an_obj else 0.0,
                'format_score': round(float(an_obj.format_score), 1) if an_obj else 0.0,
                'section_score': round(float(an_obj.section_score), 1) if an_obj else 0.0,
                'skills_count': len(sk_list),
                'experience_count': len(r_obj.experience) if isinstance(r_obj.experience, list) else (1 if r_obj.experience else 0),
                'projects_count': len(r_obj.projects) if isinstance(r_obj.projects, list) else (1 if r_obj.projects else 0),
                'summary_preview': (r_obj.summary or '')[:220],
                'created_at': r_obj.created_at.strftime('%Y-%m-%d %H:%M') if r_obj.created_at else '',
            }

        return Response({
            'base': _snap(base_obj, base_an, base_skills),
            'target': _snap(target_obj, target_an, target_skills),
            'diff': {
                'ats_delta': round(target_ats - base_ats, 1),
                'keyword_delta': round(target_kw - base_kw, 1),
                'added_skills': added_skills,
                'removed_skills': removed_skills,
                'shared_skills': shared_skills,
                'summary_changed': (base_obj.summary or '').strip() != (target_obj.summary or '').strip(),
                'experience_count_delta': (len(target_obj.experience) if isinstance(target_obj.experience, list) else 0)
                - (len(base_obj.experience) if isinstance(base_obj.experience, list) else 0),
                'projects_count_delta': (len(target_obj.projects) if isinstance(target_obj.projects, list) else 0)
                - (len(base_obj.projects) if isinstance(base_obj.projects, list) else 0),
            },
        })


class DashboardResumeDetailView(APIView):
    """Fetch full details or delete a submitted resume (admin or owner scoped)."""

    def get(self, request, pk):
        if not request.user.is_authenticated:
            return Response({'error': 'Authentication required'}, status=status.HTTP_403_FORBIDDEN)

        resume_obj = Resume.objects.filter(pk=pk).first()
        if not resume_obj:
            return Response({'error': 'Resume not found'}, status=status.HTTP_404_NOT_FOUND)
        if not (request.user.is_staff or resume_obj.owner_id == request.user.id):
            return Response({'error': 'Permission denied'}, status=status.HTTP_403_FORBIDDEN)

        analysis = ResumeAnalysis.objects.filter(resume=resume_obj).order_by('-created_at').first()

        data = ResumeSerializer(resume_obj).data
        data['analysis'] = ResumeAnalysisSerializer(analysis).data if analysis else None
        return Response({'resume': data})

    def delete(self, request, pk):
        if not request.user.is_authenticated:
            return Response({'error': 'Authentication required'}, status=status.HTTP_403_FORBIDDEN)

        resume_obj = Resume.objects.filter(pk=pk).first()
        if not resume_obj:
            return Response({'error': 'Resume not found'}, status=status.HTTP_404_NOT_FOUND)
        if not (request.user.is_staff or resume_obj.owner_id == request.user.id):
            return Response({'error': 'Permission denied'}, status=status.HTTP_403_FORBIDDEN)

        summary_label = f"{resume_obj.name} ({resume_obj.target_role or 'General'})"
        resume_obj.delete()
        try:
            AdminLog.objects.create(
                admin_email=request.user.email or request.user.username or 'admin',
                action=f"Deleted Resume #{pk}: {summary_label}"[:50],
            )
        except Exception:
            pass

        return Response({'success': True, 'deleted_id': pk})

class DashboardExportView(APIView):
    def get(self, request):
        if not request.user.is_authenticated:
            return Response({'error': 'Authentication required'}, status=status.HTTP_403_FORBIDDEN)

        fmt = request.query_params.get('format', 'xlsx').lower()
        role = request.query_params.get('role')
        category = request.query_params.get('category')
        user_scope = None if request.user.is_staff else request.user
        ts = datetime.now().strftime("%Y%m%d_%H%M")

        if fmt == 'csv':
            content = ExportService.export_csv(role, category, user=user_scope)
            response = HttpResponse(content, content_type='text/csv; charset=utf-8')
            response['Content-Disposition'] = f'attachment; filename="resume_data_{ts}.csv"'
            return response
        elif fmt == 'json':
            content = ExportService.export_json(role, category, user=user_scope)
            response = HttpResponse(content, content_type='application/json')
            response['Content-Disposition'] = f'attachment; filename="resume_data_{ts}.json"'
            return response
        else:
            excel_bytes = ExportService.export_excel(role, category, user=user_scope)
            response = HttpResponse(excel_bytes, content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
            response['Content-Disposition'] = f'attachment; filename="resume_data_{ts}.xlsx"'
            return response

class AdminLogsExportView(APIView):
    def get(self, request):
        if not request.user.is_staff:
            return Response({'error': 'Admin login required'}, status=status.HTTP_403_FORBIDDEN)

        ts = datetime.now().strftime("%Y%m%d_%H%M%S")
        excel_bytes = ExportService.export_admin_logs()
        response = HttpResponse(excel_bytes, content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
        response['Content-Disposition'] = f'attachment; filename="admin_logs_{ts}.xlsx"'
        return response

class AdminLogsListView(APIView):
    def get(self, request):
        if not request.user.is_staff:
            return Response({'error': 'Admin login required'}, status=status.HTTP_403_FORBIDDEN)
        logs = AdminLog.objects.order_by('-timestamp')[:50]
        serializer = AdminLogSerializer(logs, many=True)
        return Response({'logs': serializer.data})

# --- Jobs Endpoints ---
class JobSuggestionsView(APIView):
    permission_classes = [AllowAny]
    def get(self, request):
        return Response({'titles': JOB_SUGGESTIONS})

class LocationSuggestionsView(APIView):
    permission_classes = [AllowAny]
    def get(self, request):
        return Response({'locations': LOCATION_SUGGESTIONS})

class JobFiltersView(APIView):
    permission_classes = [AllowAny]
    def get(self, request):
        return Response({
            'experience_levels': [
                'All Levels', 'Fresher', '0-1 years', '1-3 years',
                '3-5 years', '5-7 years', '7-10 years', '10+ years'
            ],
            'salary_ranges': [s['text'] for s in SALARY_RANGES],
            'job_types': [t['text'] for t in JOB_TYPES],
        })

class JobMarketInsightsView(APIView):
    permission_classes = [AllowAny]
    def get(self, request):
        return Response(JOB_MARKET_INSIGHTS)

class JobHubBootstrapView(APIView):
    """Unified 1-request bootstrap for JobSearch UI (suggestions, locations, filters, market insights, companies, and user resumes)."""
    permission_classes = [AllowAny]

    def get(self, request):
        user_resumes = []
        if request.user.is_authenticated:
            qs = Resume.objects.all() if request.user.is_staff else Resume.objects.filter(owner=request.user)
            for r in qs[:20]:
                latest_an = r.analysis.first()
                user_resumes.append({
                    'id': r.id,
                    'name': r.name,
                    'target_role': r.target_role,
                    'target_category': r.target_category,
                    'ats_score': latest_an.ats_score if latest_an else 0.0,
                })

        cities_by_state = {}
        states_list = []
        for st in get_all_states():
            st_name = st.get('text')
            if st_name:
                states_list.append(st_name)
                cities_by_state[st_name] = [c.get('text') for c in get_cities_by_state(st_name) if c.get('text')]

        role_profiles = {}
        for cat_name, roles_dict in JOB_ROLES.items():
            for role_name, info in (roles_dict or {}).items():
                role_profiles[role_name] = {
                    'category': cat_name,
                    'description': info.get('description', ''),
                    'required_skills': info.get('required_skills', []),
                }

        return Response({
            'suggestions': JOB_SUGGESTIONS,
            'locations': LOCATION_SUGGESTIONS,
            'states': states_list,
            'cities_by_state': cities_by_state,
            'role_profiles': role_profiles,
            'filters': {
                'experience_levels': [
                    'All Levels', 'Fresher', '0-1 years', '1-3 years',
                    '3-5 years', '5-7 years', '7-10 years', '10+ years'
                ],
                'salary_ranges': [s['text'] for s in SALARY_RANGES],
                'job_types': [t['text'] for t in JOB_TYPES],
            },
            'insights': JOB_MARKET_INSIGHTS,
            'companies': get_featured_companies(),
            'company_groups': ['All Companies', 'Tech Giants', 'Indian Tech', 'Global Corps'],
            'portals_count': len(JobPortal().portal_configs),
            'resumes': user_resumes,
        })


class JobJDFitView(APIView):
    """
    POST /api/jobs/jd-fit/
    Evaluates a specific Job Description against a saved Resume (#resume_id) or raw resume_text
    before the candidate applies, returning exact matched/missing JD keywords & tailoring tips.
    """
    permission_classes = [AllowAny]

    def post(self, request):
        job_description = (request.data.get('job_description') or '').strip()
        target_role = (request.data.get('target_role') or '').strip()
        resume_id = request.data.get('resume_id')
        resume_text = (request.data.get('resume_text') or '').strip()

        if not job_description or len(job_description) < 20:
            return Response(
                {'error': 'Please paste a job description (at least 20 characters).'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        matched_resume_name = None
        if resume_id:
            if not request.user.is_authenticated:
                return Response({'error': 'Authentication required to inspect a saved resume.'}, status=status.HTTP_403_FORBIDDEN)
            r_obj = Resume.objects.filter(pk=resume_id).first()
            if not r_obj:
                return Response({'error': 'Resume not found.'}, status=status.HTTP_404_NOT_FOUND)
            if not (request.user.is_staff or r_obj.owner_id == request.user.id):
                return Response({'error': 'Permission denied.'}, status=status.HTTP_403_FORBIDDEN)
            resume_text = _serialize_resume_obj_to_text(r_obj)
            matched_resume_name = r_obj.name
            if not target_role:
                target_role = r_obj.target_role or ''

        if not resume_text:
            return Response(
                {'error': 'Select a saved resume or paste your resume text to compare against the job description.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        fit = score_jd_against_resume(job_description, resume_text, target_role=target_role)
        return Response({
            **fit,
            'resume_name': matched_resume_name or 'Custom Resume Text',
            'target_role': target_role or 'Target Job',
        })


class JobLiveFeedView(APIView):
    """
    POST /api/jobs/live-feed/
    Fetches real live job openings from public feeds (Remotive + Arbeitnow),
    deduplicates listings, and scores fit against the candidate's saved resume or text.
    """
    permission_classes = [AllowAny]

    def post(self, request):
        query = (request.data.get('query') or request.data.get('job_title') or '').strip()
        location = (request.data.get('location') or '').strip()
        remote_only = bool(request.data.get('remote_only', False))
        resume_id = request.data.get('resume_id')
        resume_text = (request.data.get('resume_text') or '').strip()

        if resume_id:
            if not request.user.is_authenticated:
                return Response({'error': 'Authentication required to score a saved resume.'}, status=status.HTTP_403_FORBIDDEN)
            r_obj = Resume.objects.filter(pk=resume_id).first()
            if not r_obj:
                return Response({'error': 'Resume not found.'}, status=status.HTTP_404_NOT_FOUND)
            if not (request.user.is_staff or r_obj.owner_id == request.user.id):
                return Response({'error': 'Permission denied.'}, status=status.HTTP_403_FORBIDDEN)
            resume_text = _serialize_resume_obj_to_text(r_obj)
            if not query and r_obj.target_role:
                query = r_obj.target_role

        result = fetch_live_jobs(
            query=query,
            location=location,
            remote_only=remote_only,
            resume_text=resume_text,
            limit=18,
        )
        return Response(result)


class GitHubVerifyView(APIView):
    """
    POST /api/resume/github-verify/
    Verifies claimed resume skills against live public GitHub repositories & languages.
    """
    permission_classes = [AllowAny]

    def post(self, request):
        github_url = (request.data.get('github_url') or request.data.get('username') or '').strip()
        claimed_skills = request.data.get('claimed_skills') or []
        resume_id = request.data.get('resume_id')

        if resume_id and not github_url:
            if not request.user.is_authenticated:
                return Response({'error': 'Authentication required.'}, status=status.HTTP_403_FORBIDDEN)
            r_obj = Resume.objects.filter(pk=resume_id).first()
            if not r_obj or not (request.user.is_staff or r_obj.owner_id == request.user.id):
                return Response({'error': 'Resume not found or permission denied.'}, status=status.HTTP_404_NOT_FOUND)
            github_url = r_obj.github or ''
            if not claimed_skills:
                claimed_skills = _extract_flat_skills(r_obj.skills)

        if not isinstance(claimed_skills, list):
            claimed_skills = [s.strip() for s in str(claimed_skills).split(',') if s.strip()]

        result = verify_github_profile(github_url, claimed_skills=claimed_skills)
        status_code = status.HTTP_200_OK if result.get('verified') else status.HTTP_400_BAD_REQUEST
        return Response(result, status=status_code)

class JobPortalSearchView(APIView):
    permission_classes = [AllowAny]
    def post(self, request):
        title = request.data.get('job_title', '').strip()
        location = request.data.get('location', '').strip()
        experience = request.data.get('experience_id', 'All Levels')
        salary_range = request.data.get('salary_range', 'All Ranges')
        job_type = request.data.get('job_type', 'All Types')

        if not title:
            return Response({'error': 'Please enter a job title or skills to search.'}, status=status.HTTP_400_BAD_REQUEST)

        portal = JobPortal()
        results = portal.search_jobs(
            title,
            location,
            experience,
            salary_range=salary_range,
            job_type=job_type,
        )
        return Response({
            'results': results,
            'portal_count': len(results),
            'query_summary': {
                'job_title': title,
                'location': location or 'India',
                'experience_level': experience,
                'salary_range': salary_range,
                'job_type': job_type,
            },
        })

class LinkedInScraperStartView(APIView):
    throttle_scope = 'linkedin'

    def post(self, request):
        if not getattr(settings, 'ENABLE_LINKEDIN_SCRAPER', False):
            return Response({
                'error': 'LinkedIn scraper is disabled (demo only). Please use Job Portal Search for live listings.',
                'is_disabled': True,
                'demo_only': True
            }, status=status.HTTP_403_FORBIDDEN)

        titles = request.data.get('job_titles', '').strip()
        location = request.data.get('location', 'India').strip()
        job_count = request.data.get('job_count', 3)

        if not titles:
            return Response({'error': 'Please enter a job title to search.'}, status=status.HTTP_400_BAD_REQUEST)
        if not location:
            return Response({'error': 'Please enter a job location to search.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            job_count = max(1, min(10, int(job_count)))
        except (ValueError, TypeError):
            job_count = 3

        task_id = start_linkedin_scraper(titles, location, job_count)
        return Response({'task_id': task_id}, status=status.HTTP_202_ACCEPTED)

class LinkedInScraperStatusView(APIView):
    throttle_scope = 'linkedin'

    def get(self, request, task_id):
        task = SCRAPE_TASKS.get(task_id)
        if not task:
            return Response({'error': 'Task not found'}, status=status.HTTP_404_NOT_FOUND)
        return Response(task)

class CompaniesView(APIView):
    permission_classes = [AllowAny]
    def get(self, request):
        cat = request.query_params.get('category')
        q = request.query_params.get('q')
        companies = get_featured_companies(cat, query=q)
        return Response({'companies': companies})

# --- Feedback Endpoints ---
class FeedbackView(APIView):
    permission_classes = [AllowAny]
    def post(self, request):
        try:
            fb_id = FeedbackService.submit_feedback(request.data)
            return Response(
                {
                    'id': fb_id,
                    'message': 'Feedback submitted successfully!',
                    'stats': FeedbackService.get_stats(),
                },
                status=status.HTTP_201_CREATED,
            )
        except Exception as e:
            return Response({'error': f"Error submitting feedback: {str(e)}"}, status=status.HTTP_400_BAD_REQUEST)

class FeedbackStatsView(APIView):
    permission_classes = [AllowAny]
    def get(self, request):
        return Response(FeedbackService.get_stats())

# --- Optional Profile Score Endpoint (Section 6.11) ---
class ProfileScoreView(APIView):
    permission_classes = [AllowAny]
    def post(self, request):
        text = request.data.get('resume_text', '')
        if not text:
            return Response({'error': 'resume_text is required'}, status=status.HTTP_400_BAD_REQUEST)
        analyzer = ProfileScoreAnalyzer()
        res = analyzer.analyze(text)
        return Response(res)


# =========================================================================
# CAREER ACCELERATION SUITE (AI Command Center, Gap Analysis, Interview Lab, Coach)
# =========================================================================
class GapAnalysisView(APIView):
    permission_classes = [AllowAny]
    def post(self, request):
        resume_text = request.data.get('resume_text', '')
        target_role = request.data.get('target_role', 'Frontend Developer')
        required_skills = request.data.get('required_skills', [])
        service = CareerSuiteService()
        result = service.get_gap_analysis(resume_text, target_role, required_skills)
        return Response(result)

class CodingFundamentalsView(APIView):
    permission_classes = [AllowAny]
    def post(self, request):
        target_role = request.data.get('target_role') or request.data.get('job_role') or 'Frontend Developer'
        missing_skills = request.data.get('missing_skills', [])
        claimed_skills = request.data.get('claimed_skills') or request.data.get('target_skills') or []
        difficulty = request.data.get('difficulty', 'all')
        focus_section = request.data.get('focus_section', 'all')
        try:
            quiz_count = int(request.data.get('quiz_count', 8))
        except (TypeError, ValueError):
            quiz_count = 8
        exclude_ids = request.data.get('exclude_ids') or {}

        service = CareerSuiteService()
        result = service.get_coding_fundamentals(
            target_role=target_role,
            missing_skills=missing_skills,
            claimed_skills=claimed_skills,
            difficulty=difficulty,
            quiz_count=quiz_count,
            exclude_ids=exclude_ids,
            focus_section=focus_section,
        )
        response = Response(result)
        response['Cache-Control'] = 'no-store'
        return response

class InterviewPrepView(APIView):
    permission_classes = [AllowAny]
    def post(self, request):
        target_role = request.data.get('target_role', 'Software Engineer')
        resume_text = request.data.get('resume_text', '')
        claimed_skills = request.data.get('claimed_skills', [])
        difficulty = request.data.get('difficulty', 'all')
        exclude_questions = request.data.get('exclude_questions', [])
        try:
            count_per_round = int(request.data.get('count_per_round', 4))
        except (TypeError, ValueError):
            count_per_round = 4

        service = CareerSuiteService()
        result = service.get_interview_prep(
            target_role=target_role,
            resume_text=resume_text,
            claimed_skills=claimed_skills,
            difficulty=difficulty,
            count_per_round=count_per_round,
            exclude_questions=exclude_questions,
        )
        response = Response(result)
        response['Cache-Control'] = 'no-store'
        return response

class InterviewEvaluateView(APIView):
    permission_classes = [AllowAny]
    def post(self, request):
        question = request.data.get('question', '')
        answer = request.data.get('answer', '')
        target_role = request.data.get('target_role', 'Software Engineer')
        service = CareerSuiteService()
        result = service.evaluate_interview_answer(question, answer, target_role)
        return Response(result)

class InterviewChatView(APIView):
    permission_classes = [AllowAny]
    def post(self, request):
        action = request.data.get('action', 'next_question')
        message = request.data.get('message', '')
        active_topic_id = request.data.get('active_topic_id')
        active_question = request.data.get('active_question')
        target_role = request.data.get('target_role', 'Software Engineer')
        difficulty = request.data.get('difficulty', 'all')
        category = request.data.get('category', 'all')
        claimed_skills = request.data.get('claimed_skills', [])
        resume_text = request.data.get('resume_text', '')
        asked_ids = request.data.get('asked_ids', [])
        history = request.data.get('history', [])

        service = CareerSuiteService()
        result = service.chat_mock_interview(
            action=action,
            message=message,
            active_topic_id=active_topic_id,
            active_question=active_question,
            target_role=target_role,
            difficulty=difficulty,
            category=category,
            claimed_skills=claimed_skills,
            resume_text=resume_text,
            asked_ids=asked_ids,
            history=history,
        )
        response = Response(result)
        response['Cache-Control'] = 'no-store'
        return response

class BulletEnhanceView(APIView):
    permission_classes = [AllowAny]
    def post(self, request):
        bullet_text = request.data.get('bullet_text', '')
        target_role = request.data.get('target_role', 'Software Engineer')
        service = CareerSuiteService()
        result = service.enhance_resume_bullet(bullet_text, target_role)
        return Response(result)


# =========================================================================
# SKILLMATCH-FL & JOB RECOMMENDATION ENDPOINTS
# =========================================================================

class FLRunsListView(APIView):
    """
    GET /api/fl/runs/
    Returns list of all training runs with summary metrics.
    """
    def get(self, request):
        runs = TrainingRun.objects.all().order_by('-created_at')
        serializer = TrainingRunSerializer(runs, many=True)
        return Response({'runs': serializer.data, 'total': runs.count()})


class FLRunDetailView(APIView):
    """
    GET /api/fl/runs/<id>/
    Returns detailed metrics and round progression for a single training run.
    """
    def get(self, request, pk):
        try:
            run = TrainingRun.objects.get(pk=pk)
        except TrainingRun.DoesNotExist:
            return Response({'error': f'TrainingRun #{pk} not found.'}, status=status.HTTP_404_NOT_FOUND)

        serializer = TrainingRunDetailSerializer(run)
        return Response(serializer.data)


class FLPredictView(APIView):
    """
    POST /api/fl/predict/
    Accepts resume_text or resume_id (for authenticated owner/staff), vectorizes in fixed
    1,024-d hash feature space, and predicts top-K roles with confidence.
    """
    def post(self, request):
        resume_text = str(request.data.get('resume_text', '') or '').strip()
        resume_id = request.data.get('resume_id')
        source_resume = None

        if resume_id:
            r_obj, err_resp = _resolve_saved_resume(request, resume_id)
            if err_resp is not None:
                return err_resp
            resume_text = _serialize_resume_obj_to_text(r_obj)
            source_resume = {
                'id': r_obj.id,
                'name': r_obj.name,
                'target_role': r_obj.target_role,
                'version_label': getattr(r_obj, 'version_label', ''),
                'text': resume_text,
            }

        if not resume_text:
            return Response({'error': 'resume_text or resume_id is required.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            top_k = max(1, min(5, int(request.data.get('top_k', 3))))
        except (TypeError, ValueError):
            top_k = 3

        try:
            prediction_res = predict_roles(resume_text, top_k=top_k)
            if source_resume:
                prediction_res['source_resume'] = source_resume
            return Response(prediction_res)
        except Exception as e:
            logger.exception("FL prediction error: %s", e)
            return Response({'error': f'Prediction failed: {str(e)}'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class FLSimulateView(APIView):
    """
    POST /api/fl/simulate/
    Executes an in-memory, non-destructive SkillMatch-FL experiment for research and exploration
    (bounded parameters, zero DB mutation), returning real round curves, MIA audit,
    RDP & SecAgg telemetry, multi-seed stats, and per-class F1.
    """
    permission_classes = [AllowAny]

    def post(self, request):
        mode = str(request.data.get('mode', 'fedavg')).lower()
        if mode not in ('central', 'fedavg', 'fedavg_dp', 'fedavg_ldp'):
            return Response(
                {'error': "mode must be one of: 'central', 'fedavg', 'fedavg_dp', 'fedavg_ldp'"},
                status=status.HTTP_400_BAD_REQUEST,
            )

        def _clamp_int(val, lo, hi, default):
            try:
                return max(lo, min(hi, int(val)))
            except (TypeError, ValueError):
                return default

        def _clamp_float(val, lo, hi, default):
            try:
                return max(lo, min(hi, float(val)))
            except (TypeError, ValueError):
                return default

        rounds = _clamp_int(request.data.get('rounds', 8), 2, 20, 8)
        local_epochs = _clamp_int(request.data.get('local_epochs', 4), 1, 5, 4)
        num_clients = _clamp_int(request.data.get('num_clients', 5), 3, 5, 5)
        client_fraction = _clamp_float(request.data.get('client_fraction', 1.0), 0.4, 1.0, 1.0)
        alpha = _clamp_float(request.data.get('dirichlet_alpha', 0.5), 0.1, 5.0, 0.5)
        lr = _clamp_float(request.data.get('learning_rate', 1.5), 0.05, 2.0, 1.5)
        proximal_mu = _clamp_float(request.data.get('proximal_mu', 0.0), 0.0, 0.5, 0.0)
        clip = _clamp_float(request.data.get('clip_norm', 1.5), 0.25, 5.0, 1.5)
        noise = _clamp_float(request.data.get('noise_multiplier', 0.4), 0.05, 2.5, 0.4)
        defense = str(request.data.get('defense', 'fedavg')).lower()
        if defense not in ('fedavg', 'median', 'trimmed_mean'):
            defense = 'fedavg'
        is_poisoned = bool(request.data.get('is_poisoned', False))
        include_suite = bool(request.data.get('include_suite', False))
        include_db_resumes = bool(request.data.get('include_db_resumes', False))
        db_owner = request.user if request.user.is_authenticated else None

        try:
            trainer = FederatedTrainer(
                mode=mode,
                rounds=rounds,
                local_epochs=local_epochs,
                learning_rate=lr,
                num_clients=num_clients,
                client_fraction=client_fraction,
                dirichlet_alpha=alpha,
                proximal_mu=proximal_mu,
                clip_norm=clip,
                noise_multiplier=noise,
                defense=defense,
                is_poisoned=is_poisoned,
                include_db_resumes=include_db_resumes,
                db_resume_owner=db_owner,
            )
            res = trainer.run_training()
            res.pop('serialized_weights', None)

            payload = {
                'experiment': res,
                'dataset_stats': {
                    'total_samples': trainer.data.get('total_samples', 0),
                    'train_samples': trainer.data.get('train_samples', 0),
                    'test_samples': trainer.data.get('test', {}).get('sample_count', 0),
                    'db_resume_samples': trainer.data.get('db_resume_samples', 0),
                    'db_resume_stats': trainer.data.get('db_resume_stats', {}),
                    'classes': trainer.classes,
                    'feature_dim': trainer.n_features,
                },
            }

            if include_suite:
                dataset_file = DEFAULT_DATA_DIR / ('resumes.csv' if (DEFAULT_DATA_DIR / 'resumes.csv').exists() else 'synthetic_sample.csv')
                dataset_mtime = dataset_file.stat().st_mtime if dataset_file.exists() else 0.0
                suite_key = (
                    num_clients,
                    round(client_fraction, 2),
                    rounds,
                    local_epochs,
                    round(lr, 4),
                    round(proximal_mu, 4),
                    round(alpha, 4),
                    round(clip, 4),
                    round(noise, 4),
                    dataset_mtime,
                )

                cached_suite = None
                with _FL_SUITE_LOCK:
                    cached_suite = _FL_SUITE_CACHE.get(suite_key)

                if cached_suite is not None:
                    payload['benchmarks'] = cached_suite['benchmarks']
                    payload['alpha_sweep'] = cached_suite['alpha_sweep']
                    payload['dp_sweep'] = cached_suite['dp_sweep']
                    payload['multi_seed'] = cached_suite['multi_seed']
                else:
                    mu_baseline = max(0.02, proximal_mu)
                    suite_specs = [
                        ('Centralized Baseline', 'central', 'fedavg', False, 0.35, alpha, 0.0),
                        ('Standard FedAvg', 'fedavg', 'fedavg', False, 0.35, alpha, 0.0),
                        ('FedProx (Non-IID Stabilizer)', 'fedavg', 'fedavg', False, 0.35, alpha, mu_baseline),
                        ('FedAvg + Central DP', 'fedavg_dp', 'fedavg', False, noise, alpha, 0.0),
                        ('Local DP + SecAgg', 'fedavg_ldp', 'fedavg', False, noise, alpha, 0.0),
                        ('FedAvg (Poisoned)', 'fedavg', 'fedavg', True, 0.35, alpha, 0.0),
                        ('Coordinate Median (Poisoned)', 'fedavg', 'median', True, 0.35, alpha, 0.0),
                        ('Trimmed Mean (Poisoned)', 'fedavg', 'trimmed_mean', True, 0.35, alpha, 0.0),
                    ]

                    def _run_bench(spec):
                        label, m_i, def_i, pois_i, nz_i, a_i, mu_i = spec
                        t_i = FederatedTrainer(
                            mode=m_i,
                            rounds=rounds,
                            local_epochs=local_epochs,
                            learning_rate=lr,
                            num_clients=num_clients,
                            client_fraction=client_fraction,
                            dirichlet_alpha=a_i,
                            proximal_mu=mu_i,
                            clip_norm=clip,
                            noise_multiplier=nz_i,
                            defense=def_i,
                            is_poisoned=pois_i,
                        ).run_training(include_report=False)
                        return {
                            'label': label,
                            'mode': m_i,
                            'defense': def_i,
                            'proximal_mu': mu_i,
                            'is_poisoned': pois_i,
                            'final_accuracy': t_i['final_accuracy'],
                            'final_macro_f1': t_i['final_macro_f1'],
                            'epsilon': t_i['epsilon'],
                            'rdp_epsilon': t_i['rdp_epsilon'],
                            'mia_auc': t_i['mia_metrics']['roc_auc'],
                            'mia_advantage': t_i['mia_metrics']['advantage'],
                            'secagg_residual': t_i['secagg_metrics']['cancellation_residual'],
                            'training_time_seconds': t_i['training_time_seconds'],
                            'round_metrics': t_i['round_metrics'],
                        }

                    def _run_alpha(a_val):
                        t_a = FederatedTrainer(
                            mode='fedavg',
                            rounds=rounds,
                            local_epochs=local_epochs,
                            learning_rate=lr,
                            num_clients=num_clients,
                            client_fraction=client_fraction,
                            dirichlet_alpha=a_val,
                        ).run_training(include_report=False)
                        t_px = FederatedTrainer(
                            mode='fedavg',
                            rounds=rounds,
                            local_epochs=local_epochs,
                            learning_rate=lr,
                            num_clients=num_clients,
                            client_fraction=client_fraction,
                            dirichlet_alpha=a_val,
                            proximal_mu=max(0.02, proximal_mu),
                        ).run_training(include_report=False)
                        return {
                            'alpha': a_val,
                            'final_accuracy': t_a['final_accuracy'],
                            'final_macro_f1': t_a['final_macro_f1'],
                            'fedprox_accuracy': t_px['final_accuracy'],
                            'fedprox_macro_f1': t_px['final_macro_f1'],
                        }

                    def _run_dp(nz_val):
                        t_dp = FederatedTrainer(
                            mode='fedavg_dp',
                            rounds=rounds,
                            local_epochs=local_epochs,
                            learning_rate=lr,
                            num_clients=num_clients,
                            client_fraction=client_fraction,
                            dirichlet_alpha=alpha,
                            clip_norm=clip,
                            noise_multiplier=nz_val,
                        ).run_training(include_report=False)
                        return {
                            'sigma': nz_val,
                            'epsilon': t_dp['epsilon'],
                            'rdp_epsilon': t_dp['rdp_epsilon'],
                            'final_accuracy': t_dp['final_accuracy'],
                            'final_macro_f1': t_dp['final_macro_f1'],
                            'mia_auc': t_dp['mia_metrics']['roc_auc'],
                            'mia_advantage': t_dp['mia_metrics']['advantage'],
                        }

                    with ThreadPoolExecutor(max_workers=4) as executor:
                        benchmarks = list(executor.map(_run_bench, suite_specs))
                        alpha_sweep = list(executor.map(_run_alpha, (0.1, 0.5, 1.0, 2.0)))
                        dp_sweep = list(executor.map(_run_dp, (0.15, 0.35, 0.5, 0.8, 1.2)))

                    multi_seed = run_multi_seed_benchmark(
                        rounds=rounds,
                        local_epochs=local_epochs,
                        learning_rate=lr,
                        num_clients=num_clients,
                        client_fraction=client_fraction,
                        dirichlet_alpha=alpha,
                        clip_norm=clip,
                        noise_multiplier=noise,
                        proximal_mu=mu_baseline,
                    )

                    with _FL_SUITE_LOCK:
                        _FL_SUITE_CACHE[suite_key] = {
                            'benchmarks': benchmarks,
                            'alpha_sweep': alpha_sweep,
                            'dp_sweep': dp_sweep,
                            'multi_seed': multi_seed,
                        }
                        if len(_FL_SUITE_CACHE) > 24:
                            _FL_SUITE_CACHE.popitem(last=False)

                    payload['benchmarks'] = benchmarks
                    payload['alpha_sweep'] = alpha_sweep
                    payload['dp_sweep'] = dp_sweep
                    payload['multi_seed'] = multi_seed

            response = Response(payload)
            response['Cache-Control'] = 'no-store'
            return response
        except Exception as e:
            logger.exception("FL live simulation error: %s", e)
            return Response({'error': f'Simulation failed: {str(e)}'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class FLResearchContextView(APIView):
    """
    GET /api/fl/research-context/
    Returns real dataset metrics, DB run/scan counts, JOB_ROLES taxonomy, equations,
    endpoint registry, and sample candidate profiles extracted directly from ml_data CSV.
    """
    permission_classes = [AllowAny]

    def get(self, request):
        try:
            payload = get_research_context()
            db_owner = request.user if request.user.is_authenticated else None
            _, _, db_stats = get_db_resume_training_samples(owner=db_owner)
            payload['db_resume_stats'] = db_stats
            resp = Response(payload)
            resp['Cache-Control'] = 'no-store'
            return resp
        except Exception as e:
            logger.exception("FL research context error: %s", e)
            return Response({'error': f'Failed to load research context: {str(e)}'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class FLSampleResumeView(APIView):
    """
    POST /api/fl/sample-resume/
    Draws a randomized real record from synthetic_sample.csv/resumes.csv OR extracts text
    from an uploaded PDF/DOCX file using PyMuPDF/python-docx for live FL inference.
    """
    permission_classes = [AllowAny]

    def post(self, request):
        file_obj = request.FILES.get('file')
        if file_obj:
            is_valid, err_msg = validate_uploaded_resume(file_obj)
            if not is_valid:
                return Response({'error': err_msg}, status=status.HTTP_400_BAD_REQUEST)

            analyzer = ResumeAnalyzer()
            filename = (file_obj.name or '').lower()
            text = analyzer.extract_text_from_pdf(file_obj) if filename.endswith('.pdf') else analyzer.extract_text_from_docx(file_obj)
            if not text or not text.strip():
                return Response({'error': 'Could not extract readable text from uploaded file.'}, status=status.HTTP_400_BAD_REQUEST)

            resp = Response({
                'source_file': file_obj.name,
                'true_category': 'Uploaded Document',
                'text': text.strip(),
                'cleaned_token_count': len(text.split()),
                'is_upload': True,
            })
            resp['Cache-Control'] = 'no-store'
            return resp

        role = request.data.get('role')
        exclude_text = request.data.get('exclude_text')
        try:
            sample = sample_csv_candidate(role=role, exclude_text=exclude_text)
            sample['is_upload'] = False
            resp = Response(sample)
            resp['Cache-Control'] = 'no-store'
            return resp
        except Exception as e:
            logger.exception("FL dataset sample error: %s", e)
            return Response({'error': f'Sampling failed: {str(e)}'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class FLDatasetView(APIView):
    """
    GET /api/fl/dataset/
    Browse, filter, search, and compare raw vs PII-stripped records from resumes.csv,
    or download the full dataset CSV when ?download=1 is passed.
    """
    permission_classes = [AllowAny]

    def get(self, request):
        download_flag = str(request.query_params.get('download', '')).lower() in ('1', 'true', 'yes')
        if download_flag:
            csv_name = 'resumes.csv' if (DEFAULT_DATA_DIR / 'resumes.csv').exists() else 'synthetic_sample.csv'
            csv_path = DEFAULT_DATA_DIR / csv_name
            if not csv_path.exists():
                return Response({'error': 'Dataset CSV not found on server.'}, status=status.HTTP_404_NOT_FOUND)
            content = csv_path.read_text(encoding='utf-8', errors='replace')
            resp = HttpResponse(content, content_type='text/csv; charset=utf-8')
            resp['Content-Disposition'] = f'attachment; filename="{csv_name}"'
            resp['Cache-Control'] = 'no-store'
            return resp

        role = request.query_params.get('role', '')
        query = request.query_params.get('q', '')
        try:
            page = int(request.query_params.get('page', 1))
        except (TypeError, ValueError):
            page = 1
        try:
            page_size = int(request.query_params.get('page_size', 12))
        except (TypeError, ValueError):
            page_size = 12

        payload = get_dataset_records_page(role=role, query=query, page=page, page_size=page_size)
        resp = Response(payload)
        resp['Cache-Control'] = 'no-store'
        return resp


class FLPrivacyAuditView(APIView):
    """
    POST /api/fl/privacy-audit/
    Executes live PII stripping (clean_text), 1,024-d hash projection, and
    <RESUME_TEXT> prompt-injection neutralization check.
    """
    permission_classes = [AllowAny]

    def post(self, request):
        raw_text = str(request.data.get('text', '') or '')
        if not raw_text.strip():
            return Response({'error': 'text is required for privacy sanitization audit.'}, status=status.HTTP_400_BAD_REQUEST)
        audit = run_privacy_sanitization_audit(raw_text)
        resp = Response(audit)
        resp['Cache-Control'] = 'no-store'
        return resp


class FLVivaAskView(APIView):
    """
    POST /api/fl/viva-ask/
    Generates live experiment-grounded thesis viva Q&A tailored to current simulation metrics.
    """
    permission_classes = [AllowAny]

    def post(self, request):
        question = str(request.data.get('question', '') or '')
        topic = str(request.data.get('topic', 'auto') or 'auto')
        raw_use_ai = request.data.get('use_ai')
        use_ai = bool(raw_use_ai) if raw_use_ai is not None else bool(question.strip())
        snapshot = request.data.get('snapshot')
        if not isinstance(snapshot, dict):
            snapshot = {}
        result = generate_dynamic_viva_answer(question=question, topic=topic, snapshot=snapshot, use_ai=use_ai)
        resp = Response(result)
        resp['Cache-Control'] = 'no-store'
        return resp


class FLTrainView(APIView):
    """
    POST /api/fl/train/
    Admin-only endpoint to initiate a SkillMatch-FL training run.
    """
    permission_classes = [IsAdminUser]

    def post(self, request):
        mode = request.data.get('mode', 'fedavg').lower()
        if mode not in ['central', 'fedavg', 'fedavg_dp', 'fedavg_ldp']:
            return Response(
                {'error': "mode must be one of: 'central', 'fedavg', 'fedavg_dp', 'fedavg_ldp'"},
                status=status.HTTP_400_BAD_REQUEST,
            )

        rounds = int(request.data.get('rounds', 10))
        local_epochs = int(request.data.get('local_epochs', 3))
        num_clients = max(3, min(5, int(request.data.get('num_clients', 3))))
        client_fraction = max(0.4, min(1.0, float(request.data.get('client_fraction', 1.0))))
        alpha = float(request.data.get('dirichlet_alpha', 0.5))
        lr = float(request.data.get('learning_rate', 0.1))
        proximal_mu = max(0.0, min(0.5, float(request.data.get('proximal_mu', 0.0))))
        clip = float(request.data.get('clip_norm', 1.0))
        noise = float(request.data.get('noise_multiplier', 0.5))
        defense = request.data.get('defense', 'fedavg').lower()
        is_poisoned = bool(request.data.get('is_poisoned', False))
        include_db_resumes = bool(request.data.get('include_db_resumes', True))
        custom_name = request.data.get('name', f"SkillMatch-FL [{mode.upper()}] R={rounds} a={alpha}")

        is_dp_mode = mode in ('fedavg_dp', 'fedavg_ldp')
        run_record = TrainingRun.objects.create(
            name=custom_name,
            mode=mode,
            status='running',
            rounds=rounds,
            local_epochs=local_epochs,
            num_clients=num_clients,
            client_fraction=client_fraction,
            dirichlet_alpha=alpha,
            learning_rate=lr,
            proximal_mu=proximal_mu,
            clip_norm=clip if is_dp_mode else None,
            noise_multiplier=noise if is_dp_mode else None,
            defense=defense,
            is_poisoned=is_poisoned,
        )

        def round_callback(metric_entry):
            RoundMetric.objects.create(
                run=run_record,
                round_num=metric_entry['round_num'],
                train_loss=metric_entry['train_loss'],
                test_loss=metric_entry['test_loss'],
                test_accuracy=metric_entry['test_accuracy'],
                test_macro_f1=metric_entry['test_macro_f1'],
            )

        try:
            trainer = FederatedTrainer(
                mode=mode,
                rounds=rounds,
                local_epochs=local_epochs,
                num_clients=num_clients,
                client_fraction=client_fraction,
                learning_rate=lr,
                dirichlet_alpha=alpha,
                proximal_mu=proximal_mu,
                clip_norm=clip,
                noise_multiplier=noise,
                defense=defense,
                is_poisoned=is_poisoned,
                include_db_resumes=include_db_resumes,
                db_resume_owner=request.user,
            )
            result = trainer.run_training(round_callback=round_callback)

            run_record.status = 'completed'
            run_record.final_accuracy = result['final_accuracy']
            run_record.final_macro_f1 = result['final_macro_f1']
            run_record.per_class_report = result['per_class_report']
            run_record.client_distributions = result['client_distributions']
            run_record.training_time_seconds = result['training_time_seconds']
            run_record.epsilon = result['epsilon']
            run_record.rdp_epsilon = result.get('rdp_epsilon')
            run_record.delta = result['delta']
            run_record.model_weights = result['serialized_weights']
            run_record.save()
            invalidate_predictor_cache()

            serializer = TrainingRunDetailSerializer(run_record)
            data = dict(serializer.data)
            data['db_resume_stats'] = result.get('db_resume_stats', {})
            return Response(data, status=status.HTTP_201_CREATED)
        except Exception as e:
            run_record.status = 'failed'
            run_record.save()
            logger.exception("FL training execution failed: %s", e)
            return Response({'error': f'Training run failed: {str(e)}'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class FLRetrainFromResumesView(APIView):
    """
    POST /api/fl/retrain-resumes/
    Retrains and deploys SkillMatch-FL weights combining the base CSV corpus with
    PII-redacted saved Resume records, then refreshes predictor cache so Job Recommender
    and Live FL Predictor immediately reflect the updated model.
    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        mode = str(request.data.get('mode', 'fedavg')).lower()
        if mode not in ('central', 'fedavg', 'fedavg_dp', 'fedavg_ldp'):
            mode = 'fedavg'

        def _clamp_int(val, lo, hi, default):
            try:
                return max(lo, min(hi, int(val)))
            except (TypeError, ValueError):
                return default

        def _clamp_float(val, lo, hi, default):
            try:
                return max(lo, min(hi, float(val)))
            except (TypeError, ValueError):
                return default

        rounds = _clamp_int(request.data.get('rounds', 10), 4, 20, 10)
        local_epochs = _clamp_int(request.data.get('local_epochs', 4), 1, 5, 4)
        num_clients = _clamp_int(request.data.get('num_clients', 5), 3, 5, 5)
        alpha = _clamp_float(request.data.get('dirichlet_alpha', 0.5), 0.1, 5.0, 0.5)
        lr = _clamp_float(request.data.get('learning_rate', 1.4), 0.1, 2.0, 1.4)
        proximal_mu = _clamp_float(request.data.get('proximal_mu', 0.02), 0.0, 0.5, 0.02)

        _, _, db_stats = get_db_resume_training_samples(owner=request.user)
        eligible_cnt = db_stats.get('eligible_count', 0)

        run_name = f"Incremental FL ({mode.upper()}) + {eligible_cnt} Saved Resumes"
        run_record = TrainingRun.objects.create(
            name=run_name,
            mode=mode,
            status='running',
            rounds=rounds,
            local_epochs=local_epochs,
            num_clients=num_clients,
            client_fraction=1.0,
            dirichlet_alpha=alpha,
            learning_rate=lr,
            proximal_mu=proximal_mu,
            defense='fedavg',
            is_poisoned=False,
        )

        def round_callback(metric_entry):
            RoundMetric.objects.create(
                run=run_record,
                round_num=metric_entry['round_num'],
                train_loss=metric_entry['train_loss'],
                test_loss=metric_entry['test_loss'],
                test_accuracy=metric_entry['test_accuracy'],
                test_macro_f1=metric_entry['test_macro_f1'],
            )

        try:
            trainer = FederatedTrainer(
                mode=mode,
                rounds=rounds,
                local_epochs=local_epochs,
                num_clients=num_clients,
                client_fraction=1.0,
                learning_rate=lr,
                dirichlet_alpha=alpha,
                proximal_mu=proximal_mu,
                include_db_resumes=True,
                db_resume_owner=request.user,
            )
            result = trainer.run_training(round_callback=round_callback)

            run_record.status = 'completed'
            run_record.final_accuracy = result['final_accuracy']
            run_record.final_macro_f1 = result['final_macro_f1']
            run_record.per_class_report = result['per_class_report']
            run_record.client_distributions = result['client_distributions']
            run_record.training_time_seconds = result['training_time_seconds']
            run_record.epsilon = result['epsilon']
            run_record.rdp_epsilon = result.get('rdp_epsilon')
            run_record.delta = result['delta']
            run_record.model_weights = result['serialized_weights']
            run_record.save()
            invalidate_predictor_cache()

            serializer = TrainingRunDetailSerializer(run_record)
            payload = dict(serializer.data)
            payload['db_resume_stats'] = result.get('db_resume_stats', db_stats)
            payload['deployed_to_predictor'] = True
            return Response(payload, status=status.HTTP_201_CREATED)
        except Exception as e:
            run_record.status = 'failed'
            run_record.save()
            logger.exception("Incremental resume FL retraining failed: %s", e)
            return Response({'error': f'Retraining failed: {str(e)}'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


def _extract_flat_skills(skills_val) -> list[str]:
    """Normalizes dict/list/string Resume.skills into a clean ordered list of unique skills."""
    items: list[str] = []
    if isinstance(skills_val, dict):
        for val in skills_val.values():
            if isinstance(val, list):
                items.extend(str(v).strip() for v in val if str(v).strip())
            elif val:
                items.extend(s.strip() for s in str(val).split(',') if s.strip())
    elif isinstance(skills_val, list):
        items.extend(str(v).strip() for v in skills_val if str(v).strip())
    elif isinstance(skills_val, str) and skills_val.strip():
        items.extend(s.strip() for s in re.split(r'[,|\n]', skills_val) if s.strip())

    deduped: list[str] = []
    seen = set()
    for sk in items:
        low = sk.lower()
        if low not in seen:
            seen.add(low)
            deduped.append(sk)
    return deduped


def _serialize_resume_obj_to_text(r_obj: Resume) -> str:
    sections = []
    contact_bits = [bit for bit in (r_obj.name, r_obj.email, r_obj.phone, r_obj.linkedin, r_obj.github, r_obj.portfolio) if bit]
    if contact_bits:
        sections.append("\n".join(contact_bits))
    if r_obj.target_role or r_obj.target_category:
        sections.append(f"TARGET ROLE: {r_obj.target_role or ''} {r_obj.target_category or ''}".strip())
    if r_obj.summary:
        sections.append(f"SUMMARY\n{r_obj.summary}")

    for heading, block in (('EXPERIENCE', r_obj.experience), ('PROJECTS', r_obj.projects), ('EDUCATION', r_obj.education)):
        if isinstance(block, list) and block:
            items = [f"- {item}" for item in block if str(item).strip()]
            if items:
                sections.append(f"{heading}\n" + "\n".join(items))
        elif isinstance(block, str) and block.strip():
            sections.append(f"{heading}\n{block.strip()}")

    flat_skills = _extract_flat_skills(r_obj.skills)
    if flat_skills:
        sections.append("SKILLS\n- " + ", ".join(flat_skills))

    return "\n\n".join(sections).strip()


def _resolve_saved_resume(request, resume_id):
    """Resolve a saved Resume DB record enforcing auth & owner/staff ownership."""
    if not request.user.is_authenticated:
        return None, Response({'error': 'Authentication required to inspect a saved resume.'}, status=status.HTTP_403_FORBIDDEN)
    r_obj = Resume.objects.filter(pk=resume_id).first()
    if not r_obj:
        return None, Response({'error': 'Resume not found.'}, status=status.HTTP_404_NOT_FOUND)
    if not (request.user.is_staff or r_obj.owner_id == request.user.id):
        return None, Response({'error': 'Permission denied.'}, status=status.HTTP_403_FORBIDDEN)
    return r_obj, None


class JobRecommendView(APIView):
    """
    GET or POST /api/jobs/recommend/
    Hybrid SkillMatch-FL + TF-IDF Cosine Similarity role ranking for uploaded resume or resume text.
    Provides FL predicted domain tracks, top matching keywords, and missing skills for each recommendation.
    """
    def _build_hybrid_response(self, resume_text: str) -> Response:
        fl_prediction = None
        try:
            fl_prediction = predict_roles(resume_text, top_k=5)
        except Exception as exc:
            logger.warning("FL prediction fallback to pure TF-IDF in JobRecommendView: %s", exc)

        recommendations = recommend_roles_for_resume(
            resume_text,
            top_n=6,
            fl_prediction=fl_prediction,
        )
        return Response({
            'recommendations': recommendations,
            'total_matched': len(recommendations),
            'fl_prediction': fl_prediction,
            'ranking_engine': 'Hybrid (SkillMatch-FL + TF-IDF)' if fl_prediction else 'TF-IDF Cosine Similarity',
        })

    def get(self, request):
        resume_text = ""
        resume_id = request.query_params.get('resume_id')
        if resume_id:
            try:
                r_obj = Resume.objects.get(id=resume_id)
                if not request.user.is_staff and r_obj.owner != request.user:
                    return Response({'error': 'Unauthorized'}, status=status.HTTP_403_FORBIDDEN)
                resume_text = _serialize_resume_obj_to_text(r_obj)
            except Resume.DoesNotExist:
                return Response({'error': 'Resume not found'}, status=status.HTTP_404_NOT_FOUND)
        elif request.user.is_authenticated:
            latest_resume = Resume.objects.filter(owner=request.user).first()
            if not latest_resume and request.user.is_staff:
                latest_resume = Resume.objects.first()
            if latest_resume:
                resume_text = _serialize_resume_obj_to_text(latest_resume)

        if not resume_text.strip():
            # Fallback to query parameter text if provided
            resume_text = request.query_params.get('text', '').strip()

        if not resume_text:
            return Response({
                'error': 'No resume text or valid resume found. Please provide text or upload a resume.',
                'recommendations': []
            }, status=status.HTTP_400_BAD_REQUEST)

        return self._build_hybrid_response(resume_text)

    def post(self, request):
        uploaded_file = request.FILES.get('file')
        resume_text = str(request.data.get('resume_text', '') or '').strip()
        resume_id = request.data.get('resume_id')

        if uploaded_file:
            is_valid, err = validate_uploaded_resume(uploaded_file)
            if not is_valid:
                return Response({'error': err}, status=status.HTTP_400_BAD_REQUEST)
            analyzer = ResumeAnalyzer()
            resume_text = analyzer._extract_text(uploaded_file)
        elif resume_id:
            r_obj, err_resp = _resolve_saved_resume(request, resume_id)
            if err_resp is not None:
                return err_resp
            resume_text = _serialize_resume_obj_to_text(r_obj)
        elif not resume_text:
            return Response({'error': 'Please upload a resume file, select a saved resume, or provide resume_text.'}, status=status.HTTP_400_BAD_REQUEST)

        return self._build_hybrid_response(resume_text)


class BatchResumeRankView(APIView):
    """
    POST /api/resume/batch-rank/
    Evaluates multiple uploaded PDF/DOCX resumes against a target role or JD and
    returns ranked scores (or downloads CSV/XLSX shortlist when export_format is passed).
    """
    permission_classes = [AllowAny]

    def post(self, request):
        from .services.batch_ranker import BatchResumeRanker

        files = request.FILES.getlist('files')
        if not files:
            return Response({'error': 'Please upload at least one PDF or DOCX resume.'}, status=status.HTTP_400_BAD_REQUEST)

        valid_files = []
        skipped_errors = []
        for f_obj in files[:12]:
            ok, err_msg = validate_uploaded_resume(f_obj)
            if ok:
                valid_files.append(f_obj)
            else:
                skipped_errors.append({'filename': getattr(f_obj, 'name', 'file'), 'reason': err_msg})

        if not valid_files:
            return Response(
                {'error': skipped_errors[0]['reason'] if skipped_errors else 'No valid PDF/DOCX files provided.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        ranker = BatchResumeRanker()
        result = ranker.rank_files(
            valid_files,
            job_role=str(request.data.get('job_role', 'Full Stack Developer') or 'Full Stack Developer'),
            job_role_category=str(request.data.get('job_role_category', '') or ''),
            job_description=str(request.data.get('job_description', '') or ''),
        )
        if skipped_errors:
            result['skipped'] = skipped_errors + result.get('skipped', [])

        export_fmt = str(request.data.get('export_format', 'json') or 'json').lower().strip()
        if export_fmt == 'csv':
            csv_body = ranker.export_csv(result['candidates'])
            resp = HttpResponse(csv_body, content_type='text/csv; charset=utf-8')
            resp['Content-Disposition'] = 'attachment; filename="ranked_candidates.csv"'
            return resp
        if export_fmt == 'xlsx':
            xlsx_bytes = ranker.export_xlsx(result['candidates'])
            resp = HttpResponse(
                xlsx_bytes,
                content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            )
            resp['Content-Disposition'] = 'attachment; filename="ranked_candidates.xlsx"'
            return resp

        resp = Response(result)
        resp['Cache-Control'] = 'no-store'
        return resp


class CoverLetterGenerateView(APIView):
    """POST /api/builder/cover-letter/ - Generates tailored role & JD cover letter."""
    permission_classes = [AllowAny]

    def post(self, request):
        from .services.cover_letter_service import CoverLetterService

        data = request.data or {}
        resume_text = (data.get('resume_text') or '').strip()
        resume_id = data.get('resume_id')
        candidate_name = (data.get('candidate_name') or '').strip() or 'Candidate'
        email = (data.get('email') or '').strip()
        phone = (data.get('phone') or '').strip()

        if not resume_text and resume_id not in (None, ''):
            try:
                r_obj = Resume.objects.get(id=int(resume_id))
                if not request.user.is_staff and r_obj.owner != request.user:
                    return Response({'error': 'Unauthorized'}, status=status.HTTP_403_FORBIDDEN)
                resume_text = _serialize_resume_obj_to_text(r_obj)
                candidate_name = r_obj.name or candidate_name
                email = r_obj.email or email
                phone = r_obj.phone or phone
            except (Resume.DoesNotExist, TypeError, ValueError):
                return Response({'error': 'Saved resume not found.'}, status=status.HTTP_404_NOT_FOUND)

        if not resume_text:
            return Response({'error': 'Provide resume summary/skills or select a saved resume.'}, status=status.HTTP_400_BAD_REQUEST)

        mask_pii = str(data.get('mask_pii', '')).lower() in ('1', 'true', 'yes', 'on')
        svc = CoverLetterService()
        res = svc.generate(
            candidate_name=candidate_name,
            email=email,
            phone=phone,
            resume_text=resume_text,
            target_role=str(data.get('target_role', 'Software Engineer') or 'Software Engineer'),
            company_name=str(data.get('company_name', 'Hiring Team') or 'Hiring Team'),
            job_description=str(data.get('job_description', '') or ''),
            tone=str(data.get('tone', 'professional') or 'professional'),
            mask_pii=mask_pii,
        )
        resp = Response(res)
        resp['Cache-Control'] = 'no-store'
        return resp


class CoverLetterExportView(APIView):
    """POST /api/builder/cover-letter/export/ - Downloads cover letter as DOCX or PDF."""
    permission_classes = [AllowAny]

    def post(self, request):
        from .services.cover_letter_service import CoverLetterService

        data = request.data or {}
        letter_text = (data.get('cover_letter') or '').strip()
        if not letter_text:
            return Response({'error': 'cover_letter text is required.'}, status=status.HTTP_400_BAD_REQUEST)

        fmt = str(data.get('format', 'docx') or 'docx').lower().strip()
        title = str(data.get('title', 'Tailored Cover Letter') or 'Tailored Cover Letter')
        svc = CoverLetterService()
        if fmt == 'pdf':
            content = svc.export_pdf(letter_text, title=title)
            resp = HttpResponse(content, content_type='application/pdf')
            resp['Content-Disposition'] = 'attachment; filename="cover_letter.pdf"'
            return resp

        content = svc.export_docx(letter_text, title=title)
        resp = HttpResponse(
            content,
            content_type='application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        )
        resp['Content-Disposition'] = 'attachment; filename="cover_letter.docx"'
        return resp


class JobApplicationListCreateView(APIView):
    """GET / POST /api/jobs/applications/ - Persistent personal job application tracker."""

    def get(self, request):
        if not request.user.is_authenticated:
            return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)
        qs = JobApplication.objects.all() if request.user.is_staff else JobApplication.objects.filter(owner=request.user)
        return Response({'applications': JobApplicationSerializer(qs, many=True).data})

    def post(self, request):
        if not request.user.is_authenticated:
            return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)
        company = (request.data.get('company_name') or '').strip()
        role_title = (request.data.get('role_title') or '').strip()
        if not company or not role_title:
            return Response({'error': 'company_name and role_title are required.'}, status=status.HTTP_400_BAD_REQUEST)

        status_val = str(request.data.get('status', 'saved') or 'saved').lower()
        if status_val not in dict(JobApplication.STATUS_CHOICES):
            status_val = 'saved'

        resume_obj = None
        if request.data.get('resume_id'):
            cand = Resume.objects.filter(pk=request.data.get('resume_id')).first()
            if cand and (request.user.is_staff or cand.owner_id == request.user.id):
                resume_obj = cand

        jd_fit = request.data.get('jd_fit_score')
        try:
            jd_fit_val = float(jd_fit) if jd_fit not in (None, '') else None
        except (TypeError, ValueError):
            jd_fit_val = None

        app = JobApplication.objects.create(
            owner=request.user,
            resume=resume_obj,
            company_name=company[:200],
            role_title=role_title[:200],
            portal_source=str(request.data.get('portal_source', 'Direct Portal') or 'Direct Portal')[:100],
            location=str(request.data.get('location', '') or '')[:150],
            job_url=str(request.data.get('job_url', '') or '')[:600],
            status=status_val,
            jd_fit_score=jd_fit_val,
            notes=str(request.data.get('notes', '') or ''),
        )
        return Response({'application': JobApplicationSerializer(app).data}, status=status.HTTP_201_CREATED)


class JobApplicationDetailView(APIView):
    """PATCH / DELETE /api/jobs/applications/<pk>/"""

    def patch(self, request, pk):
        if not request.user.is_authenticated:
            return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)
        app = JobApplication.objects.filter(pk=pk).first()
        if not app:
            return Response({'error': 'Application not found'}, status=status.HTTP_404_NOT_FOUND)
        if not (request.user.is_staff or app.owner_id == request.user.id):
            return Response({'error': 'Permission denied'}, status=status.HTTP_403_FORBIDDEN)

        if 'status' in request.data:
            st = str(request.data.get('status', '')).lower()
            if st in dict(JobApplication.STATUS_CHOICES):
                app.status = st
        if 'notes' in request.data:
            app.notes = str(request.data.get('notes') or '')
        if 'jd_fit_score' in request.data:
            try:
                app.jd_fit_score = float(request.data.get('jd_fit_score'))
            except (TypeError, ValueError):
                pass
        app.save()
        return Response({'application': JobApplicationSerializer(app).data})

    def delete(self, request, pk):
        if not request.user.is_authenticated:
            return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)
        app = JobApplication.objects.filter(pk=pk).first()
        if not app:
            return Response({'error': 'Application not found'}, status=status.HTTP_404_NOT_FOUND)
        if not (request.user.is_staff or app.owner_id == request.user.id):
            return Response({'error': 'Permission denied'}, status=status.HTTP_403_FORBIDDEN)
        app.delete()
        return Response({'success': True})


class CareerActivityView(APIView):
    """GET / POST /api/career/activity/ - Persistent Coding & Interview practice sync."""

    def get(self, request):
        if not request.user.is_authenticated:
            return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)
        scope = None if request.user.is_staff else request.user
        return Response(DashboardService.get_readiness_summary(user=scope))

    def post(self, request):
        if not request.user.is_authenticated:
            return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)
        act_type = str(request.data.get('activity_type', 'coding_challenge') or 'coding_challenge')
        if act_type not in dict(CareerPracticeLog.ACTIVITY_CHOICES):
            return Response({'error': 'Invalid activity_type'}, status=status.HTTP_400_BAD_REQUEST)

        title = (request.data.get('item_title') or '').strip() or act_type
        role = (request.data.get('target_role') or '').strip()
        try:
            score_val = max(0.0, min(100.0, float(request.data.get('score', 100.0))))
        except (TypeError, ValueError):
            score_val = 100.0

        log_entry = CareerPracticeLog.objects.create(
            owner=request.user,
            activity_type=act_type,
            target_role=role[:150],
            item_title=title[:220],
            score=score_val,
        )
        scope = None if request.user.is_staff else request.user
        return Response({
            'log': CareerPracticeLogSerializer(log_entry).data,
            'readiness_summary': DashboardService.get_readiness_summary(user=scope),
        }, status=status.HTTP_201_CREATED)

