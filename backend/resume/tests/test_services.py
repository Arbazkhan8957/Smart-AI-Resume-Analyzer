from django.test import TestCase
from resume.services.resume_analyzer import ResumeAnalyzer
from resume.services.ai_resume_analyzer import AIResumeAnalyzer
from resume.services.resume_builder import ResumeBuilder
from resume.services.job_portals import JobPortal

class ResumeServicesTestCase(TestCase):
    def setUp(self):
        self.analyzer = ResumeAnalyzer()
        self.portal = JobPortal()
        self.builder = ResumeBuilder()

    def test_document_type_detection(self):
        resume_text = "Experience in software development. Education: Bachelor of Technology. Skills: Python, React. Projects: Web App."
        marksheet_text = "Examination Result: Semester 5. SGPA: 8.9, CGPA: 8.5. Total marks and grade: A+. Academic year 2024."
        cert_text = "Certificate of Achievement. Awarded for successful completion of Advanced Python course certification training."

        self.assertEqual(self.analyzer.detect_document_type(resume_text), 'resume')
        self.assertEqual(self.analyzer.detect_document_type(marksheet_text), 'marksheet')
        self.assertEqual(self.analyzer.detect_document_type(cert_text), 'certificate')

    def test_keyword_match_math(self):
        resume_text = "Experienced in Python, Django, and React development."
        required = ["Python", "Django", "React", "Docker"]
        score, found, missing = self.analyzer.calculate_keyword_match(resume_text, required)
        self.assertEqual(score, 75.0)
        self.assertEqual(len(found), 3)
        self.assertEqual(missing, ["Docker"])

    def test_format_score_deductions(self):
        short_text = "Short text without uppercase or bullets."
        score, deductions = self.analyzer.check_formatting(short_text)
        self.assertTrue(score < 100.0)
        self.assertIn("Resume is too short", deductions)
        self.assertIn("No clear section headers found", deductions)
        self.assertIn("No bullet points found for listing details", deductions)

    def test_ats_score_calculation(self):
        sample_resume = """
        JOHN DOE
        john@example.com | 123-456-7890 | linkedin.com/in/johndoe
        
        SUMMARY
        Passionate software engineer with 5 years of experience developing web applications.
        
        EXPERIENCE
        Senior Developer at Tech Corp
        2020 - 2024
        • Developed full-stack applications using Python and Django.
        • Managed cloud deployments on AWS.
        
        EDUCATION
        State University
        Bachelor of Science in Computer Science
        Graduation: 2020
        
        SKILLS
        Python, Django, React, AWS, Docker, Git
        """
        result = self.analyzer.analyze_resume(sample_resume, ["Python", "Django", "AWS", "Docker"])
        self.assertTrue(result['is_valid_resume'])
        self.assertGreaterEqual(result['ats_score'], 60)
        self.assertEqual(result['document_type'], 'resume')

    def test_job_portal_urls(self):
        results = self.portal.search_jobs("Software Engineer", "Bangalore", "1-3 years")
        self.assertEqual(len(results), 10)
        portals = [r['portal'] for r in results]
        for expected in (
            'LinkedIn', 'Naukri', 'Indeed', 'Foundit', 'Instahyre',
            'Wellfound', 'Glassdoor', 'Internshala', 'FreshersWorld', 'TimesJobs',
        ):
            self.assertIn(expected, portals)

        linkedin = next(r for r in results if r['portal'] == 'LinkedIn')
        self.assertIn('f_E=2', linkedin['url'])
        self.assertIn('Bangalore', linkedin['url'])

    def test_docx_builder_generation(self):
        payload = {
            'personal_info': {
                'full_name': 'Test Candidate',
                'email': 'candidate@test.com',
                'phone': '123-456-7890',
                'location': 'New York',
                'linkedin': 'https://linkedin.com/in/test'
            },
            'summary': 'Dedicated software developer.',
            'experience': [{
                'company': 'Acme Inc',
                'position': 'Developer',
                'start_date': '2021',
                'end_date': '2023',
                'description': 'Building apps',
                'responsibilities': ['Led development of dashboard']
            }],
            'education': [{
                'school': 'Tech University',
                'degree': 'B.S.',
                'field': 'CS',
                'graduation_date': '2021'
            }],
            'skills': {
                'technical': ['Python', 'Django']
            },
            'template': 'Modern'
        }
        stream = self.builder.generate_resume(payload)
        self.assertGreater(len(stream.getvalue()), 1000)

    def test_skill_matching_exact_and_word_boundaries(self):
        # 1. Java must NOT match JavaScript
        resume_text_js = "Experienced full-stack engineer building modern JavaScript applications."
        self.assertFalse(self.analyzer.matches_skill("Java", resume_text_js))
        self.assertTrue(self.analyzer.matches_skill("JavaScript", resume_text_js))

        # 2. JavaScript matches alias 'JS'
        resume_text_alias = "Core skills: JS, HTML, CSS, React."
        self.assertTrue(self.analyzer.matches_skill("JavaScript", resume_text_alias))

        # 3. Short skills (R, C, Go) do not false-match common words
        resume_text_words = "Passionate Software Engineer with expertise in React, Cargo shipping, and Google Cloud."
        self.assertFalse(self.analyzer.matches_skill("R", resume_text_words))
        self.assertFalse(self.analyzer.matches_skill("C", resume_text_words))
        self.assertFalse(self.analyzer.matches_skill("Go", resume_text_words))

        # 4. Short skills match when present as standalone programming languages
        resume_text_short = "Proficient in C, R, and Go for backend data processing."
        self.assertTrue(self.analyzer.matches_skill("R", resume_text_short))
        self.assertTrue(self.analyzer.matches_skill("C", resume_text_short))
        self.assertTrue(self.analyzer.matches_skill("Go", resume_text_short))

        # 5. C does NOT false-match C++ or C#
        resume_text_cpp = "Developed high performance systems in C++ and C#."
        self.assertFalse(self.analyzer.matches_skill("C", resume_text_cpp))
        self.assertTrue(self.analyzer.matches_skill("C++", resume_text_cpp))
        self.assertTrue(self.analyzer.matches_skill("C#", resume_text_cpp))

    def test_ai_score_unavailable_when_unparseable(self):
        ai_analyzer = AIResumeAnalyzer()
        # Text with no numeric score
        unparseable_text = "The resume looks good overall. Strengths include leadership."
        score = ai_analyzer._extract_score(unparseable_text, r'Resume Score:\s*(\d{1,3})/100')
        self.assertIsNone(score)
