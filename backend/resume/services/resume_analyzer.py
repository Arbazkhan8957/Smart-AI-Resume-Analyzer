import re
import io
import logging
from typing import Dict, List, Tuple, Any

logger = logging.getLogger(__name__)

class ResumeAnalyzer:
    def __init__(self):
        self.doc_types = {
            'resume': ['experience', 'education', 'skills', 'work', 'project', 'objective', 'summary', 'employment', 'qualification', 'achievements'],
            'marksheet': ['grade', 'marks', 'score', 'semester', 'cgpa', 'sgpa', 'examination', 'result', 'academic year', 'percentage'],
            'certificate': ['certificate', 'certification', 'awarded', 'completed', 'achievement', 'training', 'course completion', 'qualified'],
            'id_card': ['id card', 'identity', 'student id', 'employee id', 'valid until', 'date of issue', 'identification']
        }

    def detect_document_type(self, text: str) -> str:
        text_lower = text.lower()
        word_count = len(text.split())
        scores = {}
        for doc_type, keywords in self.doc_types.items():
            matches = sum(1 for kw in keywords if kw in text_lower)
            density = matches / len(keywords)
            frequency = matches / (word_count + 1)
            scores[doc_type] = density * 0.7 + frequency * 0.3
        
        best_type = max(scores, key=scores.get)
        if scores[best_type] > 0.15:
            return best_type
        return "unknown"

    SKILL_ALIASES = {
        'javascript': ['javascript', 'js', 'vanilla js'],
        'js': ['javascript', 'js'],
        'typescript': ['typescript', 'ts'],
        'ts': ['typescript', 'ts'],
        'react': ['react', 'reactjs', 'react.js'],
        'reactjs': ['react', 'reactjs', 'react.js'],
        'node': ['node', 'nodejs', 'node.js'],
        'nodejs': ['node', 'nodejs', 'node.js'],
        'golang': ['golang', 'go'],
        'go': ['golang', 'go'],
        'c++': ['c++', 'cpp'],
        'cpp': ['c++', 'cpp'],
        'c#': ['c#', 'csharp', 'c-sharp'],
        'csharp': ['c#', 'csharp', 'c-sharp'],
        '.net': ['.net', 'dotnet'],
        'dotnet': ['.net', 'dotnet'],
        'postgresql': ['postgresql', 'postgres', 'psql'],
        'postgres': ['postgresql', 'postgres', 'psql'],
        'mongodb': ['mongodb', 'mongo'],
        'mongo': ['mongodb', 'mongo'],
        'kubernetes': ['kubernetes', 'k8s'],
        'k8s': ['kubernetes', 'k8s'],
        'aws': ['aws', 'amazon web services'],
        'gcp': ['gcp', 'google cloud', 'google cloud platform'],
        'azure': ['azure', 'microsoft azure'],
        'docker': ['docker', 'containerization'],
        'python': ['python', 'py'],
        'py': ['python', 'py'],
        'html': ['html', 'html5'],
        'css': ['css', 'css3'],
    }

    def matches_skill(self, skill: str, resume_text: str) -> bool:
        """
        Word-boundary regex skill matcher with escaping and alias map.
        Prevents false matches (e.g. 'Java' inside 'JavaScript', or 'R', 'C', 'Go' inside regular words).
        """
        skill_clean = skill.strip()
        if not skill_clean:
            return False

        skill_lower = skill_clean.lower()
        variants = [skill_lower]
        if skill_lower in self.SKILL_ALIASES:
            variants.extend(self.SKILL_ALIASES[skill_lower])
        # Deduplicate preserving order
        variants = list(dict.fromkeys(variants))

        for variant in variants:
            escaped = re.escape(variant)
            # Negative lookbehind & lookahead around word characters and special code symbols (#, +)
            pattern = rf'(?<![\w#+]){escaped}(?![\w#+])'
            if re.search(pattern, resume_text, re.IGNORECASE):
                return True
        return False

    def calculate_keyword_match(self, resume_text: str, required_skills: List[str]) -> Tuple[float, List[str], List[str]]:
        if not required_skills:
            return 0.0, [], []
        found_skills = []
        missing_skills = []
        for skill in required_skills:
            if self.matches_skill(skill, resume_text):
                found_skills.append(skill)
            else:
                missing_skills.append(skill)
        score = (len(found_skills) / len(required_skills)) * 100.0
        return score, found_skills, missing_skills

    def check_resume_sections(self, text: str) -> float:
        text_lower = text.lower()
        keyword_groups = {
            'contact': ['email', 'phone', 'address', 'linkedin'],
            'education': ['education', 'university', 'college', 'degree', 'academic'],
            'experience': ['experience', 'work', 'employment', 'job', 'internship'],
            'skills': ['skills', 'technologies', 'tools', 'proficiencies', 'expertise']
        }
        total_score = 0.0
        for group, kws in keyword_groups.items():
            found = sum(1 for kw in kws if kw in text_lower)
            group_score = min(25.0, (found / len(kws)) * 25.0)
            total_score += group_score
        return min(100.0, total_score)

    def check_formatting(self, text: str) -> Tuple[float, List[str]]:
        score = 100.0
        deductions = []
        lines = [line.strip() for line in text.split('\n')]

        if len(text) < 300:
            score -= 30.0
            deductions.append("Resume is too short")

        has_uppercase_header = any(line.isupper() and len(line) > 2 for line in lines)
        if not has_uppercase_header:
            score -= 20.0
            deductions.append("No clear section headers found")

        bullets = ('•', '-', '*', '→')
        has_bullets = any(line.startswith(bullets) for line in lines if line)
        if not has_bullets:
            score -= 20.0
            deductions.append("No bullet points found for listing details")

        raw_lines = text.split('\n')
        has_double_blank = False
        for i in range(len(raw_lines) - 1):
            if raw_lines[i].strip() == '' and raw_lines[i+1].strip() == '':
                has_double_blank = True
                break
        if has_double_blank:
            score -= 15.0
            deductions.append("Inconsistent spacing between sections")

        email_match = re.search(r'\b[\w\.-]+@[\w\.-]+\.\w+\b', text)
        phone_match = re.search(r'\b\d{3}[-.]?\d{3}[-.]?\d{4}\b', text)
        linkedin_match = re.search(r'linkedin\.com/\w+', text)
        if not (email_match or phone_match or linkedin_match):
            score -= 15.0
            deductions.append("Missing or improperly formatted contact information")

        return max(0.0, score), deductions

    def extract_personal_info(self, text: str) -> Dict[str, str]:
        email_match = re.search(r'[\w\.-]+@[\w\.-]+\.\w+', text)
        phone_match = re.search(r'(\+\d{1,3}[-.]?)?\s*\(?\d{3}\)?[-.]?\s*\d{3}[-.]?\s*\d{4}', text)
        linkedin_match = re.search(r'linkedin\.com/in/[\w-]+', text)
        github_match = re.search(r'github\.com/[\w-]+', text)

        lines = [l.strip() for l in text.split('\n') if l.strip()]
        name = lines[0] if lines else "Unknown"

        return {
            'name': name,
            'email': email_match.group(0) if email_match else "",
            'phone': phone_match.group(0) if phone_match else "",
            'linkedin': linkedin_match.group(0) if linkedin_match else "",
            'github': github_match.group(0) if github_match else "",
            'portfolio': ""
        }

    def extract_education(self, text: str) -> List[str]:
        edu_kws = ['education', 'academic', 'qualification', 'degree', 'university', 'college', 'school', 'institute',
                   'certification', 'diploma', 'bachelor', 'master', 'phd', 'b.tech', 'm.tech', 'b.e', 'm.e', 'b.sc',
                   'm.sc', 'bca', 'mca', 'b.com', 'm.com', 'b.cs-it', 'imca', 'bba', 'mba', 'honors', 'scholarship']
        entries = []
        current_entry = []
        in_section = False
        other_sections = ['experience', 'work history', 'projects', 'skills', 'summary', 'objective']

        for line in text.split('\n'):
            line_str = line.strip()
            line_lower = line_str.lower()
            if not line_str:
                if current_entry:
                    entries.append(" ".join(current_entry))
                    current_entry = []
                continue

            if any(k in line_lower for k in other_sections) and not any(k in line_lower for k in edu_kws):
                in_section = False

            if any(k in line_lower for k in edu_kws):
                in_section = True
                current_entry.append(line_str)
            elif in_section:
                current_entry.append(line_str)

        if current_entry:
            entries.append(" ".join(current_entry))
        return entries

    def extract_experience(self, text: str) -> List[str]:
        exp_kws = ['experience', 'employment', 'work history', 'professional experience', 'work experience',
                   'career history', 'professional background', 'employment history', 'job history', 'positions held',
                   'job title', 'job responsibilities', 'job description', 'job summary']
        other_sections = ['education', 'projects', 'skills', 'summary', 'objective']
        entries = []
        current_entry = []
        in_section = False

        for line in text.split('\n'):
            line_str = line.strip()
            line_lower = line_str.lower()
            if not line_str:
                if current_entry:
                    entries.append(" ".join(current_entry))
                    current_entry = []
                continue

            if any(k in line_lower for k in other_sections) and not any(k in line_lower for k in exp_kws):
                in_section = False

            if any(k in line_lower for k in exp_kws):
                in_section = True
                current_entry.append(line_str)
            elif in_section:
                current_entry.append(line_str)

        if current_entry:
            entries.append(" ".join(current_entry))
        return entries

    def extract_projects(self, text: str) -> List[str]:
        proj_kws = ['projects', 'personal projects', 'academic projects', 'key projects', 'major projects',
                    'professional projects', 'project experience', 'relevant projects', 'featured projects',
                    'latest projects', 'top projects']
        other_sections = ['education', 'experience', 'skills', 'summary', 'objective', 'work history']
        entries = []
        current_entry = []
        in_section = False

        for line in text.split('\n'):
            line_str = line.strip()
            line_lower = line_str.lower()
            if not line_str:
                if current_entry:
                    entries.append(" ".join(current_entry))
                    current_entry = []
                continue

            if any(k in line_lower for k in other_sections) and not any(k in line_lower for k in proj_kws):
                in_section = False

            if any(k in line_lower for k in proj_kws):
                in_section = True
                current_entry.append(line_str)
            elif in_section:
                current_entry.append(line_str)

        if current_entry:
            entries.append(" ".join(current_entry))
        return entries

    def extract_skills(self, text: str) -> List[str]:
        skills_kws = ['skills', 'technical skills', 'competencies', 'expertise', 'core competencies',
                      'professional skills', 'key skills', 'technical expertise', 'proficiencies',
                      'qualifications', 'top skills', 'key skill', 'major skill', 'personal skill',
                      'soft skills', 'soft skill', 'soft skillset']
        other_sections = ['education', 'experience', 'projects', 'summary', 'objective', 'work history']
        skills_set = set()
        in_section = False

        for line in text.split('\n'):
            line_str = line.strip()
            line_lower = line_str.lower()
            if not line_str:
                continue

            if any(k in line_lower for k in other_sections) and not any(k in line_lower for k in skills_kws):
                in_section = False

            if any(k in line_lower for k in skills_kws):
                in_section = True
                raw_items = re.split(r'[,•|/\\·>–—\-]', line_str)
                for item in raw_items:
                    clean = item.strip()
                    if clean and len(clean) > 1 and not any(k in clean.lower() for k in skills_kws):
                        skills_set.add(clean)
            elif in_section:
                raw_items = re.split(r'[,•|/\\·>–—\-]', line_str)
                for item in raw_items:
                    clean = item.strip()
                    if clean and len(clean) > 1:
                        skills_set.add(clean)

        return sorted(list(skills_set))

    def extract_summary(self, text: str) -> str:
        summary_kws = ['summary', 'professional summary', 'career summary', 'objective', 'career objective',
                       'professional objective', 'about me', 'profile', 'professional profile', 'career profile',
                       'overview', 'skill summary']
        lines = [l.strip() for l in text.split('\n')]
        summary_lines = []
        in_summary = False

        for line in lines:
            if not line:
                if in_summary:
                    break
                continue
            line_lower = line.lower()
            if any(k in line_lower for k in summary_kws):
                in_summary = True
                continue
            elif in_summary:
                if any(sec in line_lower for sec in ['experience', 'education', 'skills', 'projects']):
                    break
                summary_lines.append(line)

        if summary_lines:
            return " ".join(summary_lines)

        # Fallback: candidate summary from top non-empty lines
        non_empty = [l for l in lines if l]
        candidate_lines = []
        for l in non_empty[:10]:
            lower = l.lower()
            if any(skip in lower for skip in ['@', 'phone', 'http', 'linkedin', 'github', 'tel', 'mobile']):
                continue
            words = l.split()
            if len(words) > 10:
                candidate_lines.append(l)
                if len(candidate_lines) >= 3:
                    break
        return " ".join(candidate_lines)

    def extract_text_from_pdf(self, file_obj) -> str:
        # Try pdfplumber
        try:
            import pdfplumber
            file_obj.seek(0)
            text = ""
            with pdfplumber.open(file_obj) as pdf:
                for page in pdf.pages:
                    extracted = page.extract_text()
                    if extracted:
                        text += extracted + "\n"
            if text.strip():
                return text
        except Exception as e:
            logger.warning(f"PDF extraction failed with pdfplumber: {e}")

        # Try pypdf
        try:
            from pypdf import PdfReader
            file_obj.seek(0)
            reader = PdfReader(file_obj)
            text = ""
            for page in reader.pages:
                extracted = page.extract_text()
                if extracted:
                    text += extracted + "\n"
            if text.strip():
                return text
        except Exception as e:
            logger.warning(f"Alternative pypdf extraction failed: {e}")

        # Try OCR fallback
        try:
            import os
            from pdf2image import convert_from_bytes
            import pytesseract
            poppler_path = os.getenv('POPPLER_PATH') or None
            file_obj.seek(0)
            images = convert_from_bytes(file_obj.read(), dpi=300, poppler_path=poppler_path)
            ocr_text = ""
            for img in images:
                ocr_text += pytesseract.image_to_string(img) + "\n"
            if ocr_text.strip():
                return ocr_text
        except Exception as e:
            logger.warning(f"OCR extraction failed: {e}")

        return ""

    def extract_text_from_docx(self, file_obj) -> str:
        try:
            import docx
            file_obj.seek(0)
            doc = docx.Document(file_obj)
            return "\n".join([p.text for p in doc.paragraphs if p.text])
        except Exception as e:
            logger.error(f"DOCX extraction failed: {e}")
            return ""

    def analyze_resume(self, text: str, required_skills: List[str]) -> Dict[str, Any]:
        doc_type = self.detect_document_type(text)
        if doc_type != 'resume':
            return {
                'document_type': doc_type,
                'is_valid_resume': False,
                'error': f"⚠️ This appears to be a {doc_type} document, not a resume!",
                'warning': "Please upload a proper resume for ATS analysis."
            }

        personal_info = self.extract_personal_info(text)
        education = self.extract_education(text)
        experience = self.extract_experience(text)
        projects = self.extract_projects(text)
        skills = self.extract_skills(text)
        summary = self.extract_summary(text)

        keyword_score, found_skills, missing_skills = self.calculate_keyword_match(text, required_skills)
        section_score = self.check_resume_sections(text)
        format_score, format_deductions = self.check_formatting(text)

        # Exact suggestions
        contact_sugg = []
        if not personal_info['email']:
            contact_sugg.append("Add your email address")
        if not personal_info['phone']:
            contact_sugg.append("Add your phone number")
        if not personal_info['linkedin']:
            contact_sugg.append("Add your LinkedIn profile URL")

        summary_sugg = []
        summary_words = len(summary.split()) if summary else 0
        if not summary:
            summary_sugg.append("Add a professional summary to highlight your key qualifications")
        elif summary_words < 30:
            summary_sugg.append("Expand your professional summary to better highlight your experience and goals")
        elif summary_words > 100:
            summary_sugg.append("Consider making your summary more concise (aim for 50-75 words)")

        skills_sugg = []
        if not skills:
            skills_sugg.append("Add a dedicated skills section")
        elif len(skills) < 5:
            skills_sugg.append("List more relevant technical and soft skills")
        if keyword_score < 70:
            skills_sugg.append("Add more skills that match the job requirements")

        exp_sugg = []
        if not experience:
            exp_sugg.append("Add your work experience section")
        else:
            exp_text = " ".join(experience)
            if not re.search(r'\b(19|20)\d{2}\b', exp_text):
                exp_sugg.append("Include dates for each work experience")
            if not any(b in exp_text for b in ('•', '-', '*')):
                exp_sugg.append("Use bullet points to list your achievements and responsibilities")
            action_verbs = ['developed', 'managed', 'created', 'implemented', 'designed', 'led', 'improved']
            if not any(v in exp_text.lower() for v in action_verbs):
                exp_sugg.append("Start bullet points with strong action verbs")

        edu_sugg = []
        if not education:
            edu_sugg.append("Add your educational background")
        else:
            edu_text = " ".join(education)
            if not re.search(r'\b(19|20)\d{2}\b', edu_text):
                edu_sugg.append("Include graduation dates")
            degrees = ['bachelor', 'master', 'phd', 'b.', 'm.', 'diploma', 'btech', 'degree']
            if not any(d in edu_text.lower() for d in degrees):
                edu_sugg.append("Specify your degree type")

        format_sugg = [f for f in format_deductions]

        # Sub-scores
        contact_sub = max(0.0, 100.0 - 25.0 * len(contact_sugg))
        summary_sub = max(0.0, 100.0 - 33.0 * len(summary_sugg))
        skills_sub = keyword_score
        exp_sub = max(0.0, 100.0 - 25.0 * len(exp_sugg))
        edu_sub = max(0.0, 100.0 - 25.0 * len(edu_sugg))
        format_sub = format_score

        # ATS = round(contact*0.1) + round(summary*0.1) + round(skills*0.3) + round(experience*0.2) + round(education*0.1) + round(format*0.2)
        ats_score = (
            int(round(contact_sub * 0.1)) +
            int(round(summary_sub * 0.1)) +
            int(round(skills_sub * 0.3)) +
            int(round(exp_sub * 0.2)) +
            int(round(edu_sub * 0.1)) +
            int(round(format_sub * 0.2))
        )
        ats_score = max(0, min(100, ats_score))

        all_recommendations = contact_sugg + summary_sugg + skills_sugg + exp_sugg + edu_sugg + format_sugg
        if not all_recommendations:
            all_recommendations.append("Your resume is well-optimized for ATS systems")

        return {
            'is_valid_resume': True,
            'document_type': 'resume',
            'name': personal_info['name'],
            'email': personal_info['email'],
            'phone': personal_info['phone'],
            'linkedin': personal_info['linkedin'],
            'github': personal_info['github'],
            'portfolio': personal_info['portfolio'],
            'summary': summary,
            'education': education,
            'experience': experience,
            'projects': projects,
            'skills': skills,
            'ats_score': ats_score,
            'keyword_match': {
                'score': round(keyword_score, 1),
                'found_skills': found_skills,
                'missing_skills': missing_skills
            },
            'section_score': round(section_score, 1),
            'format_score': round(format_score, 1),
            'section_scores': {
                'contact': contact_sub,
                'summary': summary_sub,
                'skills': skills_sub,
                'experience': exp_sub,
                'education': edu_sub,
                'format': format_sub
            },
            'contact_suggestions': contact_sugg,
            'summary_suggestions': summary_sugg,
            'skills_suggestions': skills_sugg,
            'experience_suggestions': exp_sugg,
            'education_suggestions': edu_sugg,
            'format_suggestions': format_sugg,
            'suggestions': all_recommendations
        }
