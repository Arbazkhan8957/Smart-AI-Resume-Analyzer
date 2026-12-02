from django.test import TestCase
from django.urls import reverse
from rest_framework.test import APIClient
from rest_framework import status
from django.contrib.auth.models import User
from resume.models import Resume, ResumeAnalysis, AdminLog

class APITestCase(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin_user = User.objects.create_user(
            username='admin@example.com',
            email='admin@example.com',
            password='testpassword123',
            is_staff=True
        )

    def test_health_check(self):
        response = self.client.get('/api/health/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['status'], 'ok')

        # Detailed mode provides live runtime diagnostics and gated counts when authenticated
        detailed_anon = self.client.get('/api/health/?detailed=1')
        self.assertEqual(detailed_anon.status_code, status.HTTP_200_OK)
        self.assertEqual(detailed_anon.data['status'], 'ok')
        self.assertTrue(detailed_anon.data['database_ok'])
        self.assertIn('libraries', detailed_anon.data)
        self.assertNotIn('counts', detailed_anon.data)

        self.client.force_authenticate(user=self.admin_user)
        detailed_auth = self.client.get('/api/health/?detailed=1')
        self.assertEqual(detailed_auth.status_code, status.HTTP_200_OK)
        self.assertIn('counts', detailed_auth.data)
        self.assertIn('resumes', detailed_auth.data['counts'])

    def test_job_roles_endpoint(self):
        response = self.client.get('/api/job-roles/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('categories', response.data)
        self.assertIn('Software Development and Engineering', response.data['categories'])

    def test_admin_endpoints_require_staff(self):
        # Guest user should get 403
        response = self.client.get('/api/dashboard/resumes/')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

        response = self.client.get('/api/dashboard/export/')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_admin_login_and_logout(self):
        # Login with correct credentials
        login_res = self.client.post('/api/auth/login/', {'email': 'admin@example.com', 'password': 'testpassword123'}, format='json')
        self.assertEqual(login_res.status_code, status.HTTP_200_OK)
        self.assertTrue(login_res.data['is_admin'])

        # Now admin endpoint is allowed
        res_list = self.client.get('/api/dashboard/resumes/')
        self.assertEqual(res_list.status_code, status.HTTP_200_OK)

        # Logout
        logout_res = self.client.post('/api/auth/logout/')
        self.assertEqual(logout_res.status_code, status.HTTP_200_OK)

    def test_builder_validation(self):
        self.client.force_authenticate(user=self.admin_user)
        # Missing full name
        res1 = self.client.post('/api/builder/generate/', {'personal_info': {'full_name': '', 'email': 'a@b.com'}}, format='json')
        self.assertEqual(res1.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(res1.data['error'], '⚠️ Please enter your full name.')

        # Missing email
        res2 = self.client.post('/api/builder/generate/', {'personal_info': {'full_name': 'John', 'email': ''}}, format='json')
        self.assertEqual(res2.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(res2.data['error'], '⚠️ Please enter your email address.')

    def test_builder_generate_docx(self):
        self.client.force_authenticate(user=self.admin_user)
        payload = {
            'template': 'Modern',
            'personal_info': {
                'full_name': 'Jane Doe',
                'email': 'jane@example.com',
                'phone': '123-456-7890',
                'location': 'San Francisco',
                'linkedin': 'https://linkedin.com/in/janedoe'
            },
            'summary': 'Experienced software engineer.',
            'experience': [{
                'company': 'Tech Corp',
                'position': 'Engineer',
                'start_date': '2021',
                'end_date': '2024',
                'description': 'Working on cloud systems'
            }],
            'education': [{
                'school': 'University',
                'degree': 'B.S.',
                'field': 'Computer Science',
                'graduation_date': '2021'
            }],
            'skills': {
                'technical': ['Python', 'Django']
            }
        }
        res = self.client.post('/api/builder/generate/', payload, format='json')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res['Content-Type'], 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')
        self.assertTrue(res.content.startswith(b'PK\x03\x04'))

        # Verify ATS single-column PDF export
        pdf_res = self.client.post('/api/builder/generate/', {**payload, 'template': 'Classic ATS', 'format': 'pdf'}, format='json')
        self.assertEqual(pdf_res.status_code, status.HTTP_200_OK)
        self.assertEqual(pdf_res['Content-Type'], 'application/pdf')
        self.assertTrue(pdf_res.content.startswith(b'%PDF'))

    def test_builder_ats_audit_starter_and_enhance_endpoints(self):
        starter_res = self.client.post('/api/builder/starter/', {
            'category': 'Software Development and Engineering',
            'role': 'Backend Developer',
        }, format='json')
        self.assertEqual(starter_res.status_code, status.HTTP_200_OK)
        self.assertEqual(starter_res.data['target_role'], 'Backend Developer')
        self.assertIn('personal_info', starter_res.data)
        self.assertIn('skills', starter_res.data)

        audit_res = self.client.post('/api/builder/ats-audit/', starter_res.data, format='json')
        self.assertEqual(audit_res.status_code, status.HTTP_200_OK)
        self.assertIn('overall_ats_score', audit_res.data)
        self.assertGreater(audit_res.data['overall_ats_score'], 50.0)
        self.assertGreater(len(audit_res.data['matched_keywords']), 0)

        enh_res = self.client.post('/api/builder/enhance/', {
            'action': 'bullets',
            'target_role': 'Backend Developer',
            'bullets': ['worked on python backend apis', 'helped with postgres queries'],
        }, format='json')
        self.assertEqual(enh_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(enh_res.data['enhanced_bullets']), 2)

    def test_feedback_submit(self):
        data = {
            'rating': 5,
            'usability_score': 5,
            'feature_satisfaction': 5,
            'missing_features': 'Dark mode everywhere',
            'improvement_suggestions': 'None, great job',
            'user_experience': 'Smooth'
        }
        res = self.client.post('/api/feedback/', data, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)

        stats_res = self.client.get('/api/feedback/stats/')
        self.assertEqual(stats_res.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(stats_res.data['total_responses'], 1)

    def test_registration_creates_normal_user_ignores_is_staff(self):
        data = {
            'email': 'newuser@example.com',
            'username': 'newuser',
            'password': 'SecureP@ssw0rd2026!',
            'name': 'New Normal User',
            'is_staff': True  # Should be ignored
        }
        res = self.client.post('/api/auth/register/', data, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        created_user = User.objects.get(email='newuser@example.com')
        self.assertFalse(created_user.is_staff)
        self.assertFalse(created_user.is_superuser)

    def test_registration_password_validation(self):
        data = {
            'email': 'weak@example.com',
            'username': 'weakuser',
            'password': '123',  # Too short / common
            'name': 'Weak User'
        }
        res = self.client.post('/api/auth/register/', data, format='json')
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('error', res.data)

    def test_forgot_password_generic_message_and_no_dev_code(self):
        # Non-existent account
        res_non = self.client.post('/api/auth/forgot-password/', {'email': 'nonexistent@example.com'}, format='json')
        self.assertEqual(res_non.status_code, status.HTTP_200_OK)
        self.assertNotIn('dev_code', res_non.data)
        self.assertIn('If an account exists', res_non.data['message'])

        # Existing account
        res_exist = self.client.post('/api/auth/forgot-password/', {'email': 'admin@example.com'}, format='json')
        self.assertEqual(res_exist.status_code, status.HTTP_200_OK)
        self.assertNotIn('dev_code', res_exist.data)
        self.assertIn('If an account exists', res_exist.data['message'])

    def test_forgot_password_attempt_limit(self):
        from resume.models import PasswordResetCode
        reset_code = PasswordResetCode.objects.create(user=self.admin_user, code='123456')

        # 4 failed attempts
        for _ in range(4):
            res = self.client.post('/api/auth/verify-code/', {'email': 'admin@example.com', 'code': '999999'}, format='json')
            self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

        reset_code.refresh_from_db()
        self.assertEqual(reset_code.attempts, 4)
        self.assertFalse(reset_code.is_used)

        # 5th failed attempt invalidates code
        res5 = self.client.post('/api/auth/verify-code/', {'email': 'admin@example.com', 'code': '999999'}, format='json')
        self.assertEqual(res5.status_code, status.HTTP_400_BAD_REQUEST)
        reset_code.refresh_from_db()
        self.assertEqual(reset_code.attempts, 5)
        self.assertTrue(reset_code.is_used)

    def test_resume_upload_validation(self):
        from django.core.files.uploadedfile import SimpleUploadedFile
        self.client.force_authenticate(user=self.admin_user)

        # Invalid extension
        txt_file = SimpleUploadedFile("resume.txt", b"Resume content", content_type="text/plain")
        res1 = self.client.post('/api/resume/analyze/', {'file': txt_file, 'job_role_category': 'Software Development and Engineering', 'job_role': 'Frontend Developer'})
        self.assertEqual(res1.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('Unsupported file type', res1.data['error'])

        # Invalid magic bytes for PDF
        fake_pdf = SimpleUploadedFile("resume.pdf", b"NOT_A_PDF_HEADER", content_type="application/pdf")
        res2 = self.client.post('/api/resume/analyze/', {'file': fake_pdf, 'job_role_category': 'Software Development and Engineering', 'job_role': 'Frontend Developer'})
        self.assertEqual(res2.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('Invalid PDF', res2.data['error'])

    def test_owner_scoping(self):
        user_a = User.objects.create_user(username='usera', email='usera@test.com', password='Password123!')
        user_b = User.objects.create_user(username='userb', email='userb@test.com', password='Password123!')

        Resume.objects.create(owner=user_a, name='User A Resume', target_role='Dev')
        Resume.objects.create(owner=user_b, name='User B Resume', target_role='Dev')

        # User A only sees their own resume
        self.client.force_authenticate(user=user_a)
        res_a = self.client.get('/api/dashboard/resumes/')
        self.assertEqual(res_a.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_a.data['resumes']), 1)
        self.assertEqual(res_a.data['resumes'][0]['name'], 'User A Resume')

        # Admin sees all resumes
        self.client.force_authenticate(user=self.admin_user)
        res_admin = self.client.get('/api/dashboard/resumes/')
        self.assertEqual(res_admin.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(len(res_admin.data['resumes']), 2)

    def test_linkedin_scraper_disabled(self):
        self.client.force_authenticate(user=self.admin_user)
        res = self.client.post('/api/jobs/linkedin/', {'job_titles': 'Engineer', 'location': 'Remote'}, format='json')
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)
        self.assertTrue(res.data.get('demo_only'))

    def test_builder_submit_validation_and_persistence(self):
        # Validation checks (clean emoji-free responses)
        bad_res = self.client.post('/api/builder/submit/', {'personal_info': {'full_name': ''}}, format='json')
        self.assertEqual(bad_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(bad_res.data['error'], 'Please enter your full name.')

        bad_email = self.client.post('/api/builder/submit/', {'personal_info': {'full_name': 'Alex', 'email': ''}}, format='json')
        self.assertEqual(bad_email.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(bad_email.data['error'], 'Please enter your email address.')

        owner = User.objects.create_user(username='builderowner', email='owner@example.com', password='Password123!')
        self.client.force_authenticate(user=owner)

        payload = {
            'template': 'Modern',
            'target_category': 'Software Development and Engineering',
            'target_role': 'Full Stack Developer',
            'personal_info': {
                'full_name': 'Riya Sharma',
                'email': 'riya.sharma@example.com',
                'phone': '+91 9876543210',
                'location': 'Bengaluru, India',
                'linkedin': 'https://linkedin.com/in/riyasharma',
                'github': 'https://github.com/riyasharma',
            },
            'summary': 'Built scalable REST APIs and React frontends handling 50k requests/day with 40% lower latency.',
            'experience': [
                {
                    'position': 'Software Engineer',
                    'company': 'Acme Tech',
                    'start_date': 'Jan 2023',
                    'end_date': 'Present',
                    'responsibilities': ['Architected Django REST APIs reducing p95 latency by 35%'],
                }
            ],
            'projects': [
                {
                    'name': 'Resume Analyzer Engine',
                    'technologies': 'Python, Django, React',
                    'responsibilities': ['Delivered ATS scoring pipeline with 92% keyword recall'],
                }
            ],
            'education': [
                {
                    'school': 'NIT Surat',
                    'degree': 'B.Tech',
                    'field': 'Computer Science',
                    'graduation_date': '2022',
                }
            ],
            'skills': {
                'technical': ['Python', 'Django', 'React', 'JavaScript', 'SQL', 'Docker'],
                'tools': ['Git', 'Linux'],
                'soft': ['Leadership'],
                'languages': ['English'],
            },
        }

        res = self.client.post('/api/builder/submit/', payload, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertTrue(res.data['success'])
        self.assertGreater(res.data['ats_score'], 0)
        self.assertEqual(res.data['template'], 'Modern')

        resume_id = res.data['resume_id']
        self.assertTrue(Resume.objects.filter(id=resume_id, owner=owner, template='Modern').exists())
        self.assertTrue(ResumeAnalysis.objects.filter(resume_id=resume_id, owner=owner).exists())

        # Visible immediately in owner dashboard list
        dash_owner = self.client.get('/api/dashboard/resumes/')
        self.assertEqual(dash_owner.status_code, status.HTTP_200_OK)
        self.assertEqual(len(dash_owner.data['resumes']), 1)
        self.assertEqual(dash_owner.data['resumes'][0]['id'], resume_id)
        self.assertEqual(dash_owner.data['resumes'][0]['template'], 'Modern')
        self.assertGreater(dash_owner.data['resumes'][0]['ats_score'], 0)

        # Also visible in Admin Panel registry
        self.client.force_authenticate(user=self.admin_user)
        dash_admin = self.client.get('/api/dashboard/resumes/')
        self.assertEqual(dash_admin.status_code, status.HTTP_200_OK)
        ids = [r['id'] for r in dash_admin.data['resumes']]
        self.assertIn(resume_id, ids)

    def test_dashboard_resume_detail_and_delete_permissions(self):
        user_a = User.objects.create_user(username='owner_a', email='ownera@example.com', password='Password123!')
        user_b = User.objects.create_user(username='other_b', email='otherb@example.com', password='Password123!')

        self.client.force_authenticate(user=user_a)
        sub = self.client.post('/api/builder/submit/', {
            'template': 'Minimal',
            'target_category': 'Data Science and Analytics',
            'target_role': 'Data Scientist',
            'personal_info': {'full_name': 'Karan Verma', 'email': 'karan@example.com'},
            'summary': 'Built predictive models achieving 94% precision on fraud detection pipelines.',
            'skills': {'technical': ['Python', 'Machine Learning', 'SQL']},
        }, format='json')
        self.assertEqual(sub.status_code, status.HTTP_201_CREATED)
        resume_id = sub.data['resume_id']

        # Unauthenticated blocked
        self.client.force_authenticate(user=None)
        self.assertEqual(self.client.get(f'/api/dashboard/resumes/{resume_id}/').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.delete(f'/api/dashboard/resumes/{resume_id}/').status_code, status.HTTP_403_FORBIDDEN)

        # Different non-staff user blocked
        self.client.force_authenticate(user=user_b)
        self.assertEqual(self.client.get(f'/api/dashboard/resumes/{resume_id}/').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.delete(f'/api/dashboard/resumes/{resume_id}/').status_code, status.HTTP_403_FORBIDDEN)

        # Owner can inspect detail with analysis
        self.client.force_authenticate(user=user_a)
        detail = self.client.get(f'/api/dashboard/resumes/{resume_id}/')
        self.assertEqual(detail.status_code, status.HTTP_200_OK)
        self.assertEqual(detail.data['resume']['id'], resume_id)
        self.assertIsNotNone(detail.data['resume']['analysis'])

        # Admin can delete and creates AdminLog
        self.client.force_authenticate(user=self.admin_user)
        deleted = self.client.delete(f'/api/dashboard/resumes/{resume_id}/')
        self.assertEqual(deleted.status_code, status.HTTP_200_OK)
        self.assertTrue(deleted.data['success'])
        self.assertFalse(Resume.objects.filter(id=resume_id).exists())
        self.assertTrue(AdminLog.objects.filter(action__contains=f'Deleted Resume #{resume_id}').exists())

        # Missing resume returns 404
        missing = self.client.delete(f'/api/dashboard/resumes/{resume_id}/')
        self.assertEqual(missing.status_code, status.HTTP_404_NOT_FOUND)

    def test_dashboard_unified_overview_scoping_and_catalog(self):
        from resume.models import AIAnalysis, Feedback

        # Guest blocked
        self.client.force_authenticate(user=None)
        guest_res = self.client.get('/api/dashboard/overview/')
        self.assertEqual(guest_res.status_code, status.HTTP_403_FORBIDDEN)

        user_a = User.objects.create_user(username='ov_a', email='ova@example.com', password='Password123!')
        user_b = User.objects.create_user(username='ov_b', email='ovb@example.com', password='Password123!')

        self.client.force_authenticate(user=user_a)
        sub = self.client.post('/api/builder/submit/', {
            'template': 'Classic ATS',
            'target_category': 'Software Development and Engineering',
            'target_role': 'Backend Developer',
            'personal_info': {'full_name': 'Dev User A', 'email': 'ova@example.com'},
            'summary': 'Built Python Django REST APIs improving throughput by 45%.',
            'skills': {'technical': ['Python', 'Django', 'SQL']},
        }, format='json')
        self.assertEqual(sub.status_code, status.HTTP_201_CREATED)

        AIAnalysis.objects.create(owner=user_a, model_used='Google Gemini', resume_score=86, job_role='Backend Developer')
        fb = Feedback.objects.create(rating=5, usability_score=4, feature_satisfaction=5, user_experience='Smooth UI!')

        # User A sees own stats, non-admin scope, catalog & FL stats, no admin_summary or private feedback entries
        ov_a = self.client.get('/api/dashboard/overview/')
        self.assertEqual(ov_a.status_code, status.HTTP_200_OK)
        self.assertEqual(ov_a.data['scope'], 'personal')
        self.assertIsNone(ov_a.data['admin_summary'])
        self.assertEqual(ov_a.data['metrics']['total_resumes'], 1)
        self.assertEqual(ov_a.data['ai_stats']['total_analyses'], 1)
        self.assertEqual(ov_a.data['feedback_summary']['total_responses'], 1)
        self.assertEqual(ov_a.data['feedback_summary']['recent_entries'], [])
        self.assertGreaterEqual(ov_a.data['platform_catalog']['target_roles'], 10)
        self.assertGreater(ov_a.data['platform_catalog']['coding_mcqs'], 0)
        self.assertGreater(ov_a.data['platform_catalog']['interview_questions'], 0)

        # User B with no submissions sees zero own resumes/AI scans
        self.client.force_authenticate(user=user_b)
        ov_b = self.client.get('/api/dashboard/overview/')
        self.assertEqual(ov_b.status_code, status.HTTP_200_OK)
        self.assertEqual(ov_b.data['metrics']['total_resumes'], 0)
        self.assertEqual(ov_b.data['ai_stats']['total_analyses'], 0)

        # Admin gets global scope, user directory, and feedback moderation inbox
        self.client.force_authenticate(user=self.admin_user)
        ov_admin = self.client.get('/api/dashboard/overview/')
        self.assertEqual(ov_admin.status_code, status.HTTP_200_OK)
        self.assertEqual(ov_admin.data['scope'], 'global')
        self.assertIsNotNone(ov_admin.data['admin_summary'])
        self.assertGreaterEqual(ov_admin.data['admin_summary']['total_users'], 3)
        self.assertEqual(len(ov_admin.data['feedback_summary']['recent_entries']), 1)

        # Feedback deletion permission check
        self.client.force_authenticate(user=user_a)
        self.assertEqual(self.client.delete(f'/api/dashboard/feedback/{fb.id}/').status_code, status.HTTP_403_FORBIDDEN)

        self.client.force_authenticate(user=self.admin_user)
        del_fb = self.client.delete(f'/api/dashboard/feedback/{fb.id}/')
        self.assertEqual(del_fb.status_code, status.HTTP_200_OK)
        self.assertFalse(Feedback.objects.filter(id=fb.id).exists())

    def test_job_recommend_handles_list_and_dict_skills(self):
        user_l = User.objects.create_user(username='listskills', email='ls@example.com', password='Password123!')
        r_list = Resume.objects.create(
            owner=user_l,
            name='List Skill User',
            target_role='Frontend Developer',
            summary='Built React TypeScript SPAs',
            skills=['React', 'TypeScript', 'CSS'],
        )
        self.client.force_authenticate(user=user_l)
        res = self.client.get(f'/api/jobs/recommend/?resume_id={r_list.id}')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn('recommendations', res.data)

    def test_job_hub_portal_search_filters_and_companies(self):
        user_j = User.objects.create_user(username='jobuser', email='job@example.com', password='Password123!')
        Resume.objects.create(
            owner=user_j,
            name='Job Seeker',
            target_role='Full Stack Developer',
            target_category='Software Development and Engineering',
        )

        # Authenticated hub bootstrap includes dynamic catalogs + user's saved resumes
        self.client.force_authenticate(user=user_j)
        hub_res = self.client.get('/api/jobs/hub/')
        self.assertEqual(hub_res.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(len(hub_res.data['suggestions']), 20)
        self.assertGreaterEqual(len(hub_res.data['locations']), 20)
        self.assertGreaterEqual(len(hub_res.data['companies']), 10)
        self.assertGreaterEqual(hub_res.data['portals_count'], 10)
        self.assertIn('Internship', hub_res.data['filters']['job_types'])
        self.assertEqual(len(hub_res.data['resumes']), 1)

        # Multi-portal search applies job_type (Remote -> f_WT=2 on LinkedIn) & experience filters
        search_res = self.client.post('/api/jobs/portal-search/', {
            'job_title': 'Python Developer',
            'location': 'Bangalore',
            'experience_id': '1-3 years',
            'salary_range': '10-15 LPA',
            'job_type': 'Remote',
        }, format='json')
        self.assertEqual(search_res.status_code, status.HTTP_200_OK)
        self.assertEqual(search_res.data['portal_count'], len(search_res.data['results']))
        self.assertGreaterEqual(search_res.data['portal_count'], 10)

        portals_by_name = {item['portal']: item for item in search_res.data['results']}
        self.assertIn('LinkedIn', portals_by_name)
        self.assertIn('f_E=2', portals_by_name['LinkedIn']['url'])
        self.assertIn('f_WT=2', portals_by_name['LinkedIn']['url'])
        self.assertIn('Wellfound', portals_by_name)
        self.assertIn('Glassdoor', portals_by_name)
        self.assertIn('Internshala', portals_by_name)
        self.assertIn('Remote', portals_by_name['LinkedIn']['filters_applied'])

        # Companies endpoint filters by category + keyword query
        comp_res = self.client.get('/api/companies/?category=Tech Giants&q=cloud')
        self.assertEqual(comp_res.status_code, status.HTTP_200_OK)
        self.assertGreater(len(comp_res.data['companies']), 0)
        for comp in comp_res.data['companies']:
            self.assertEqual(comp['group'], 'Tech Giants')

        # Hub also provides dynamic state-to-city mapping and role profiles
        self.assertGreater(len(hub_res.data.get('states', [])), 5)
        self.assertIn('Karnataka', hub_res.data.get('cities_by_state', {}))
        self.assertIn('Full Stack Developer', hub_res.data.get('role_profiles', {}))

    def test_job_jd_fit_checker(self):
        user_owner = User.objects.create_user(username='jd_owner', email='jd@example.com', password='Password123!')
        user_other = User.objects.create_user(username='jd_other', email='jdo@example.com', password='Password123!')
        r_obj = Resume.objects.create(
            owner=user_owner,
            name='JD Candidate',
            target_role='Backend Developer',
            summary='Built Python Django REST APIs and PostgreSQL services handling 50k requests/day.',
            skills={'technical': ['Python', 'Django', 'PostgreSQL', 'APIs']},
        )

        # Validation error for short JD
        bad = self.client.post('/api/jobs/jd-fit/', {'job_description': 'short', 'resume_text': 'Python'}, format='json')
        self.assertEqual(bad.status_code, status.HTTP_400_BAD_REQUEST)

        # Other user cannot inspect owner's saved resume
        self.client.force_authenticate(user=user_other)
        blocked = self.client.post('/api/jobs/jd-fit/', {
            'job_description': 'Looking for Backend Developer skilled in Python, Django, Docker, Kubernetes, and AWS.',
            'resume_id': r_obj.id,
        }, format='json')
        self.assertEqual(blocked.status_code, status.HTTP_403_FORBIDDEN)

        # Owner evaluates saved resume against JD cleanly
        self.client.force_authenticate(user=user_owner)
        ok_res = self.client.post('/api/jobs/jd-fit/', {
            'job_description': 'Looking for Backend Developer skilled in Python, Django, Docker, Kubernetes, and AWS.',
            'resume_id': r_obj.id,
        }, format='json')
        self.assertEqual(ok_res.status_code, status.HTTP_200_OK)
        self.assertIn('match_score', ok_res.data)
        self.assertIn('verdict', ok_res.data)
        self.assertIn('Python', ok_res.data['matched_skills'])
        self.assertGreater(len(ok_res.data['missing_skills']), 0)
        self.assertGreater(len(ok_res.data['action_tips']), 0)

    def test_feedback_validation_and_rich_stats(self):
        # Reject out-of-range rating scores
        bad = self.client.post('/api/feedback/', {
            'rating': 6,
            'usability_score': 5,
            'feature_satisfaction': 5,
        }, format='json')
        self.assertEqual(bad.status_code, status.HTTP_400_BAD_REQUEST)

        bad_zero = self.client.post('/api/feedback/', {
            'rating': 5,
            'usability_score': 0,
            'feature_satisfaction': 5,
        }, format='json')
        self.assertEqual(bad_zero.status_code, status.HTTP_400_BAD_REQUEST)

        # Valid submission returns immediate updated community analytics
        ok = self.client.post('/api/feedback/', {
            'rating': 5,
            'usability_score': 4,
            'feature_satisfaction': 5,
            'missing_features': 'Resume Builder export worked smoothly',
            'improvement_suggestions': '[Areas: UI & Dark Mode] Dark mode looks crisp',
            'user_experience': 'Fast ATS analyzer scoring!',
        }, format='json')
        self.assertEqual(ok.status_code, status.HTTP_201_CREATED)
        self.assertIn('stats', ok.data)
        stats = ok.data['stats']
        self.assertEqual(stats['total_responses'], 1)
        self.assertEqual(stats['positive_share_pct'], 100.0)
        self.assertEqual(len(stats['rating_distribution']), 5)
        self.assertEqual(len(stats['recent_reviews']), 1)
        self.assertIn('Resume Builder', stats['recent_reviews'][0]['topics'])
        self.assertIn('UI & Dark Mode', stats['recent_reviews'][0]['topics'])
        topics = [m['topic'] for m in stats['module_mentions']]
        self.assertIn('Resume Builder', topics)
        self.assertIn('UI & Dark Mode', topics)

    def test_analyze_saved_resume_and_resume_text_modes(self):
        regular_user = User.objects.create_user(
            username='riya@example.com',
            email='riya@example.com',
            password='Password123!',
        )
        self.client.force_authenticate(user=regular_user)

        # Create a saved Builder resume owned by regular_user
        built = Resume.objects.create(
            owner=regular_user,
            name='Riya Sharma',
            email='riya@example.com',
            target_role='Backend Developer',
            target_category='Software Development and Engineering',
            summary='Backend engineer with 4 years building Python, Django, SQL, and Docker REST APIs.',
            experience=['Backend Engineer at FinTech (2022 - 2025) • Designed Python REST APIs and SQL schemas.'],
            projects=['API Gateway • Built FastAPI & Django microservices'],
            education=['B.Tech Computer Science (2021)'],
            skills={'technical': ['Python', 'Django', 'SQL', 'APIs', 'Docker']},
            template='Modern',
        )

        # 1. Re-analyze saved Resume via Standard ATS without re-uploading a PDF
        std_saved = self.client.post('/api/resume/analyze/', {
            'resume_id': built.id,
            'job_role_category': 'Software Development and Engineering',
            'job_role': 'Backend Developer',
        }, format='json')
        self.assertEqual(std_saved.status_code, status.HTTP_201_CREATED)
        self.assertEqual(std_saved.data['resume_id'], built.id)
        self.assertEqual(std_saved.data['source_mode'], 'saved_resume')
        self.assertGreater(std_saved.data['analysis']['ats_score'], 0)
        # Re-evaluating saved resume should reuse existing Resume rather than duplicating rows
        self.assertEqual(Resume.objects.filter(owner=regular_user).count(), 1)

        # 2. Analyze direct resume_text via AI Analyze endpoint
        ai_text_res = self.client.post('/api/ai/analyze/', {
            'resume_text': (
                "TARGET ROLE: Backend Developer\n"
                "SUMMARY\nBackend developer skilled in Python, Django, SQL, APIs, and Docker.\n"
                "EXPERIENCE\n- Improved endpoint throughput by 40% for 100k requests.\n"
                "EDUCATION\n- B.Tech Computer Science (2022)"
            ),
            'job_role': 'Backend Developer',
        }, format='json')
        self.assertEqual(ai_text_res.status_code, status.HTTP_200_OK)
        self.assertIn('resume_score', ai_text_res.data)
        self.assertIn('skills_match', ai_text_res.data)

        # 3. Ensure non-staff user cannot analyze another user's private saved resume
        other_user = User.objects.create_user(username='other_user', email='other@test.com', password='Password123!')
        other_resume = Resume.objects.create(owner=other_user, name='Private Candidate', summary='Python summary')
        forbidden = self.client.post('/api/ai/analyze/', {
            'resume_id': other_resume.id,
            'job_role': 'Backend Developer',
        }, format='json')
        self.assertEqual(forbidden.status_code, status.HTTP_403_FORBIDDEN)

    def test_pii_redaction_cover_letter_batch_ranker_tracker_and_readiness(self):
        import io
        from docx import Document
        from django.core.files.uploadedfile import SimpleUploadedFile

        user = User.objects.create_user(username='career_user', email='career@test.com', password='Password123!')
        self.client.force_authenticate(user=user)

        # 1. AI Analyze with mask_pii=True
        ai_masked = self.client.post('/api/ai/analyze/', {
            'resume_text': (
                "Alex Rivera | alex.rivera@example.com | +1-415-555-0199 | https://github.com/alexrivera\n"
                "SUMMARY\nBackend developer experienced in Python, Django, SQL, Docker, and APIs.\n"
                "EXPERIENCE\n- Cut API latency by 45% across 200k daily users.\n"
                "EDUCATION\n- B.S. Computer Science"
            ),
            'job_role': 'Backend Developer',
            'mask_pii': True,
        }, format='json')
        self.assertEqual(ai_masked.status_code, status.HTTP_200_OK)
        self.assertTrue(ai_masked.data['pii_audit']['masked'])
        self.assertGreaterEqual(ai_masked.data['pii_audit']['total_redacted'], 3)
        self.assertNotIn('alex.rivera@example.com', ai_masked.data['raw_text_preview'])

        # 2. Builder submit with baseline_ats_score tracks positive ATS delta
        built = self.client.post('/api/builder/submit/', {
            'template': 'Classic ATS',
            'target_category': 'Software Development and Engineering',
            'target_role': 'Backend Developer',
            'baseline_ats_score': 52.0,
            'personal_info': {'full_name': 'Alex Rivera', 'email': 'alex@test.com', 'phone': '555-0100'},
            'summary': 'Backend Developer building Python, Django, SQL, Docker, and scalable REST APIs.',
            'experience': [{'company': 'FinTech', 'position': 'Backend Engineer', 'start_date': '2022', 'end_date': '2025', 'description': 'Scaled Python Django APIs by 45% for 200k users.'}],
            'education': [{'school': 'MIT', 'degree': 'B.S.', 'field': 'CS', 'graduation_date': '2022'}],
            'skills': {'technical': ['Python', 'Django', 'SQL', 'APIs', 'Docker']},
        }, format='json')
        self.assertEqual(built.status_code, status.HTTP_201_CREATED)
        self.assertEqual(built.data['baseline_ats_score'], 52.0)
        self.assertIsNotNone(built.data['ats_delta'])

        # 3. Cover Letter Generate & DOCX/PDF Export
        cl_gen = self.client.post('/api/builder/cover-letter/', {
            'candidate_name': 'Alex Rivera',
            'email': 'alex@test.com',
            'resume_text': 'Backend Engineer with Python, Django, Docker, PostgreSQL. Improved API throughput by 45%.',
            'target_role': 'Backend Developer',
            'company_name': 'Stripe',
            'tone': 'professional',
            'mask_pii': True,
        }, format='json')
        self.assertEqual(cl_gen.status_code, status.HTTP_200_OK)
        self.assertIn('Stripe', cl_gen.data['cover_letter'])

        cl_docx = self.client.post('/api/builder/cover-letter/export/', {
            'cover_letter': cl_gen.data['cover_letter'],
            'format': 'docx',
        }, format='json')
        self.assertEqual(cl_docx.status_code, status.HTTP_200_OK)
        self.assertTrue(cl_docx.content.startswith(b'PK\x03\x04'))

        cl_pdf = self.client.post('/api/builder/cover-letter/export/', {
            'cover_letter': cl_gen.data['cover_letter'],
            'format': 'pdf',
        }, format='json')
        self.assertEqual(cl_pdf.status_code, status.HTTP_200_OK)
        self.assertTrue(cl_pdf.content.startswith(b'%PDF'))

        # 4. Batch Resume Ranker (multi-DOCX upload + JSON leaderboard + CSV export)
        def _make_docx(name_str, body_str):
            d = Document()
            d.add_paragraph(name_str)
            d.add_paragraph(body_str)
            b = io.BytesIO()
            d.save(b)
            return SimpleUploadedFile(f"{name_str}.docx", b.getvalue(), content_type='application/vnd.openxmlformats-officedocument.wordprocessingml.document')

        f1 = _make_docx('strong_cand', 'SUMMARY\nSenior Backend Developer\nEXPERIENCE\nPython, Django, Flask, SQL, APIs, Docker, Database Design. Reduced latency 40%.\nEDUCATION\nB.Tech')
        f2 = _make_docx('weak_cand', 'SUMMARY\nCreative artist\nEXPERIENCE\nGraphic illustration and watercolor painting.\nEDUCATION\nB.A.')

        ranked = self.client.post('/api/resume/batch-rank/', {
            'files': [f2, f1],
            'job_role_category': 'Software Development and Engineering',
            'job_role': 'Backend Developer',
        }, format='multipart')
        self.assertEqual(ranked.status_code, status.HTTP_200_OK)
        self.assertEqual(ranked.data['ranked_count'], 2)
        self.assertEqual(ranked.data['candidates'][0]['filename'], 'strong_cand.docx')

        # 5. Job Application Tracker + Career Readiness Activity Log + Unified Overview
        app_res = self.client.post('/api/jobs/applications/', {
            'company_name': 'Stripe',
            'role_title': 'Backend Developer',
            'portal_source': 'LinkedIn',
            'status': 'applied',
            'jd_fit_score': 86.5,
        }, format='json')
        self.assertEqual(app_res.status_code, status.HTTP_201_CREATED)
        app_id = app_res.data['application']['id']

        patch_res = self.client.patch(f'/api/jobs/applications/{app_id}/', {'status': 'interviewing'}, format='json')
        self.assertEqual(patch_res.status_code, status.HTTP_200_OK)
        self.assertEqual(patch_res.data['application']['status'], 'interviewing')

        act_res = self.client.post('/api/career/activity/', {
            'activity_type': 'mock_interview',
            'target_role': 'Backend Developer',
            'item_title': 'STAR Scalability Deep Dive',
            'score': 88.0,
        }, format='json')
        self.assertEqual(act_res.status_code, status.HTTP_201_CREATED)
        self.assertGreater(act_res.data['readiness_summary']['readiness_score'], 0)

        ov_res = self.client.get('/api/dashboard/overview/')
        self.assertEqual(ov_res.status_code, status.HTTP_200_OK)
        self.assertIn('readiness_summary', ov_res.data)
        self.assertEqual(ov_res.data['readiness_summary']['applications']['interviewing'], 1)

    def test_hybrid_fl_job_recommender_and_incremental_retrain(self):
        from resume.ml.data_prep import get_db_resume_training_samples

        user_fl = User.objects.create_user(username='fl_retrain', email='flr@example.com', password='Password123!')
        r_ds = Resume.objects.create(
            owner=user_fl,
            name='Aarav Patel',
            email='aarav@private-mail.org',
            phone='+91-9876543210',
            target_role='Data Scientist',
            target_category='Data Science and Analytics',
            summary='Machine learning engineer building PyTorch NLP pipelines, XGBoost, Pandas, and SQL forecasting models.',
            skills={'technical': ['Python', 'Machine Learning', 'PyTorch', 'XGBoost', 'SQL', 'Pandas']},
        )

        # Verify PII stripping on DB resume sample extraction
        texts, labels, stats = get_db_resume_training_samples(owner=user_fl)
        self.assertEqual(stats['eligible_count'], 1)
        self.assertEqual(labels[0], 'Data Scientist')
        self.assertNotIn('aarav@private-mail.org', texts[0])
        self.assertNotIn('9876543210', texts[0])

        self.client.force_authenticate(user=user_fl)

        # Incremental FL retrain using base corpus + PII-redacted DB resumes
        retrain_res = self.client.post('/api/fl/retrain-resumes/', {
            'mode': 'fedavg',
            'rounds': 5,
            'local_epochs': 3,
            'num_clients': 3,
        }, format='json')
        self.assertEqual(retrain_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(retrain_res.data['status'], 'completed')
        self.assertTrue(retrain_res.data.get('deployed_to_predictor'))
        self.assertEqual(retrain_res.data['db_resume_stats']['eligible_count'], 1)

        # Hybrid Job Recommender combines trained FL model + TF-IDF cosine similarity
        rec_res = self.client.get(f'/api/jobs/recommend/?resume_id={r_ds.id}')
        self.assertEqual(rec_res.status_code, status.HTTP_200_OK)
        self.assertEqual(rec_res.data.get('ranking_engine'), 'Hybrid (SkillMatch-FL + TF-IDF)')
        self.assertIsNotNone(rec_res.data.get('fl_prediction'))
        top_rec = rec_res.data['recommendations'][0]
        self.assertIn('fl_confidence', top_rec)
        self.assertIn('tfidf_score', top_rec)
        self.assertIn('fl_track', top_rec)
        self.assertEqual(rec_res.data['fl_prediction']['top_role'], 'Data Scientist')

    def test_version_compare_github_verifier_and_live_jobs_feed(self):
        from unittest.mock import patch, MagicMock

        v_user = User.objects.create_user(username='version_user', email='ver@example.com', password='Password123!')
        self.client.force_authenticate(user=v_user)

        # 1. Builder submission with explicit version_label + Version Compare endpoint
        sub1 = self.client.post('/api/builder/submit/', {
            'template': 'Classic ATS',
            'target_category': 'Software Development and Engineering',
            'target_role': 'Backend Developer',
            'version_label': 'v1 Baseline',
            'personal_info': {'full_name': 'Karan Verma', 'email': 'ver@example.com', 'github': 'https://github.com/octocat'},
            'summary': 'Backend engineer building REST APIs.',
            'skills': {'technical': ['Python', 'SQL']},
            'experience': [{'company': 'Alpha', 'position': 'Dev', 'responsibilities': ['Built APIs']}],
        }, format='json')
        self.assertEqual(sub1.status_code, status.HTTP_201_CREATED)
        self.assertEqual(sub1.data['version_label'], 'v1 Baseline')

        sub2 = self.client.post('/api/builder/submit/', {
            'template': 'Modern',
            'target_category': 'Software Development and Engineering',
            'target_role': 'Backend Developer',
            'version_label': 'Tailored: Stripe - Backend Developer',
            'baseline_ats_score': sub1.data['ats_score'],
            'personal_info': {'full_name': 'Karan Verma', 'email': 'ver@example.com', 'github': 'https://github.com/octocat'},
            'summary': 'Senior Backend Developer scaling Python, Django, Docker, and PostgreSQL APIs.',
            'skills': {'technical': ['Python', 'Django', 'PostgreSQL', 'Docker', 'APIs']},
            'experience': [
                {'company': 'Alpha', 'position': 'Dev', 'responsibilities': ['Reduced p95 latency by 45% across 50k requests']},
                {'company': 'Beta', 'position': 'Intern', 'responsibilities': ['Built CI/CD tests with 95% coverage']},
            ],
        }, format='json')
        self.assertEqual(sub2.status_code, status.HTTP_201_CREATED)
        self.assertEqual(sub2.data['version_label'], 'Tailored: Stripe - Backend Developer')

        cmp_res = self.client.get(f"/api/dashboard/resumes/compare/?base_id={sub1.data['resume_id']}&target_id={sub2.data['resume_id']}")
        self.assertEqual(cmp_res.status_code, status.HTTP_200_OK)
        self.assertGreater(cmp_res.data['diff']['ats_delta'], 0)
        self.assertIn('Django', cmp_res.data['diff']['added_skills'])
        self.assertIn('SQL', cmp_res.data['diff']['removed_skills'])
        self.assertTrue(cmp_res.data['diff']['summary_changed'])
        self.assertEqual(cmp_res.data['diff']['experience_count_delta'], 1)

        # 2. GitHub Stack Verifier (mocked public GitHub API responses)
        def _mock_gh_get(url, **kwargs):
            m = MagicMock()
            m.status_code = 200
            m.raise_for_status.return_value = None
            if url.endswith('/repos'):
                m.json.return_value = [
                    {'name': 'django-api', 'description': 'Fast Docker PostgreSQL service', 'language': 'Python', 'stargazers_count': 42, 'forks_count': 5, 'topics': ['django', 'docker'], 'fork': False, 'html_url': 'https://github.com/octocat/django-api', 'updated_at': '2026-10-01T00:00:00Z'},
                ]
            else:
                m.json.return_value = {'login': 'octocat', 'name': 'The Octocat', 'public_repos': 8, 'followers': 100, 'html_url': 'https://github.com/octocat'}
            return m

        with patch('resume.services.github_verifier.requests.get', side_effect=_mock_gh_get):
            gh_res = self.client.post('/api/resume/github-verify/', {
                'resume_id': sub2.data['resume_id'],
                'claimed_skills': ['Python', 'Django', 'Docker', 'Rust'],
            }, format='json')
        self.assertEqual(gh_res.status_code, status.HTTP_200_OK)
        self.assertTrue(gh_res.data['verified'])
        self.assertIn('Python', gh_res.data['verified_skills'])
        self.assertIn('Django', gh_res.data['verified_skills'])
        self.assertIn('Rust', gh_res.data['unverified_skills'])

        # 3. Live Job Feed Aggregator (mocked Remotive + Arbeitnow responses -> dedup + JD match score)
        def _mock_jobs_get(url, **kwargs):
            m = MagicMock()
            m.status_code = 200
            m.raise_for_status.return_value = None
            if 'remotive.com' in url:
                m.json.return_value = {'jobs': [
                    {'id': 1, 'title': 'Senior Python Backend Developer', 'company_name': 'Stripe', 'candidate_required_location': 'Remote', 'tags': ['Python', 'Django', 'PostgreSQL', 'Docker'], 'url': 'https://example.com/1', 'description': 'Python Django PostgreSQL Docker Kubernetes APIs'},
                    {'id': 2, 'title': 'Frontend React Developer', 'company_name': 'Figma', 'candidate_required_location': 'Remote', 'tags': ['React', 'TypeScript'], 'url': 'https://example.com/2', 'description': 'React TypeScript CSS'},
                ]}
            else:
                m.json.return_value = {'data': [
                    # Duplicate title+company should be cleanly deduplicated
                    {'slug': 'dup', 'title': 'Senior Python Backend Developer', 'company_name': 'Stripe', 'location': 'Remote', 'remote': True, 'tags': ['Python'], 'url': 'https://example.com/dup', 'description': 'Python'},
                ]}
            return m

        with patch('resume.services.live_jobs_service.requests.get', side_effect=_mock_jobs_get):
            live_res = self.client.post('/api/jobs/live-feed/', {
                'resume_id': sub2.data['resume_id'],
                'query': 'Developer',
            }, format='json')
        self.assertEqual(live_res.status_code, status.HTTP_200_OK)
        self.assertEqual(live_res.data['total_found'], 2)
        self.assertEqual(live_res.data['jobs'][0]['company'], 'Stripe')
        self.assertGreater(live_res.data['jobs'][0]['match_score'], live_res.data['jobs'][1]['match_score'])

        # 4. Live FL Role Prediction directly from a Saved DB Resume via resume_id
        fl_saved_res = self.client.post('/api/fl/predict/', {
            'resume_id': sub2.data['resume_id'],
            'top_k': 3,
        }, format='json')
        self.assertEqual(fl_saved_res.status_code, status.HTTP_200_OK)
        self.assertIn('predictions', fl_saved_res.data)
        self.assertEqual(fl_saved_res.data['source_resume']['id'], sub2.data['resume_id'])
        self.assertIn('Django', fl_saved_res.data['source_resume']['text'])
