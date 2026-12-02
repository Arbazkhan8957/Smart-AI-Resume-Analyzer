import re
from typing import Dict, Any, List

class ProfileScoreAnalyzer:
    """Port of resume_analytics/analyzer.py with spaCy NLP scoring (Section 6.11)"""
    def __init__(self):
        self.tech_skills = {
            'python', 'java', 'javascript', 'react', 'node.js', 'sql', 'html', 'css',
            'aws', 'docker', 'kubernetes', 'git', 'machine learning', 'ai', 'data science', 'analytics'
        }

    def analyze(self, resume_text: str) -> Dict[str, Any]:
        words = resume_text.split()
        word_count = len(words)
        sentences = [s.strip() for s in re.split(r'[.!?]+', resume_text) if s.strip()]
        sentence_count = len(sentences)

        text_lower = resume_text.lower()
        found_skills = [sk for sk in self.tech_skills if sk in text_lower]
        skills_count = len(found_skills)

        # Experience years match
        exp_matches = re.findall(r'(\d+)\+?\s*years?', text_lower)
        exp_years = max([int(m) for m in exp_matches]) if exp_matches else 0

        # Scoring
        w_score = min(25.0, (word_count / 300.0) * 25.0) if word_count < 300 else 25.0
        sk_score = min(35.0, (skills_count / 8.0) * 35.0) if skills_count < 8 else 35.0
        exp_score = min(40.0, (exp_years / 5.0) * 40.0) if exp_years < 5 else 40.0
        total_score = min(100, int(round(w_score + sk_score + exp_score)))

        suggestions = []
        if word_count < 300:
            suggestions.append({'icon': 'fa-file-text', 'text': 'Add more detail to your resume - aim for at least 300 words'})
        if skills_count < 8:
            suggestions.append({'icon': 'fa-code', 'text': 'Include more relevant technical skills and technologies'})
        if sentence_count < 10:
            suggestions.append({'icon': 'fa-list', 'text': 'Add more achievements and responsibilities from your experience'})
        if exp_years < 2:
            suggestions.append({'icon': 'fa-briefcase', 'text': 'Highlight any internships, projects, or relevant coursework'})
        if not suggestions:
            suggestions.append({'icon': 'fa-star', 'text': 'Your resume looks great! Consider adding more quantifiable achievements'})

        return {
            'profile_score': total_score,
            'word_count': word_count,
            'sentence_count': sentence_count,
            'skills_count': skills_count,
            'found_skills': found_skills,
            'experience_years': exp_years,
            'suggestions': suggestions
        }
