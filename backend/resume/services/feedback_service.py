import re
from django.db.models import Avg
from ..models import Feedback


TRACKED_TOPIC_PATTERNS = [
    ('Resume Builder', r'\b(builder|template|pdf|docx|export|reset|draft)\b'),
    ('ATS & AI Analyzer', r'\b(ats|analyzer|gemini|scan|keyword|score)\b'),
    ('SkillMatch-FL', r'\b(federated|fedavg|fl\s*lab|privacy|skillmatch)\b'),
    ('Coding & Interview Lab', r'\b(coding|interview|quiz|mock|star|challenge)\b'),
    ('Job Search & Portals', r'\b(job|portal|linkedin|naukri|salary|company)\b'),
    ('Dashboard & Admin', r'\b(dashboard|admin|analytics|chart|table|export)\b'),
    ('UI & Dark Mode', r'\b(dark\s*mode|ui|design|theme|layout|mobile|speed|fast)\b'),
]


class FeedbackService:
    @staticmethod
    def _parse_score(raw_val, field_name: str) -> int:
        try:
            score = int(raw_val)
        except (TypeError, ValueError):
            raise ValueError(f"{field_name} must be an integer between 1 and 5.")
        if score < 1 or score > 5:
            raise ValueError(f"{field_name} must be between 1 and 5.")
        return score

    @staticmethod
    def submit_feedback(data: dict) -> int:
        rating = FeedbackService._parse_score(data.get('rating'), 'rating')
        usability = FeedbackService._parse_score(data.get('usability_score'), 'usability_score')
        satisfaction = FeedbackService._parse_score(data.get('feature_satisfaction'), 'feature_satisfaction')

        fb = Feedback.objects.create(
            rating=rating,
            usability_score=usability,
            feature_satisfaction=satisfaction,
            missing_features=str(data.get('missing_features') or '').strip(),
            improvement_suggestions=str(data.get('improvement_suggestions') or '').strip(),
            user_experience=str(data.get('user_experience') or '').strip(),
        )
        return fb.id

    @staticmethod
    def get_stats() -> dict:
        total = Feedback.objects.count()
        empty_dist = [{'rating': star, 'count': 0, 'pct': 0.0} for star in range(5, 0, -1)]
        if total == 0:
            return {
                'total_responses': 0,
                'avg_rating': 0.0,
                'avg_usability': 0.0,
                'avg_satisfaction': 0.0,
                'positive_share_pct': 0.0,
                'rating_distribution': empty_dist,
                'module_mentions': [],
                'recent_reviews': [],
            }

        aggregates = Feedback.objects.aggregate(
            avg_r=Avg('rating'),
            avg_u=Avg('usability_score'),
            avg_s=Avg('feature_satisfaction'),
        )

        rating_distribution = []
        positive_count = 0
        for star in range(5, 0, -1):
            cnt = Feedback.objects.filter(rating=star).count()
            if star >= 4:
                positive_count += cnt
            rating_distribution.append({
                'rating': star,
                'count': cnt,
                'pct': round((cnt / total) * 100.0, 1),
            })

        positive_share_pct = round((positive_count / total) * 100.0, 1)

        topic_counts = {label: 0 for label, _ in TRACKED_TOPIC_PATTERNS}
        recent_reviews = []
        for fb in Feedback.objects.order_by('-timestamp'):
            combined_text = " ".join([
                fb.missing_features or '',
                fb.improvement_suggestions or '',
                fb.user_experience or '',
            ]).strip()

            if combined_text:
                low_text = combined_text.lower()
                matched_topics = []
                for label, pattern in TRACKED_TOPIC_PATTERNS:
                    if re.search(pattern, low_text):
                        topic_counts[label] += 1
                        matched_topics.append(label)

                if len(recent_reviews) < 25:
                    recent_reviews.append({
                        'id': fb.id,
                        'rating': fb.rating,
                        'usability_score': fb.usability_score,
                        'feature_satisfaction': fb.feature_satisfaction,
                        'missing_features': fb.missing_features,
                        'improvement_suggestions': fb.improvement_suggestions,
                        'user_experience': fb.user_experience,
                        'topics': matched_topics,
                        'timestamp': fb.timestamp.isoformat() if fb.timestamp else None,
                    })

        module_mentions = [
            {'topic': label, 'count': cnt}
            for label, cnt in sorted(topic_counts.items(), key=lambda x: x[1], reverse=True)
            if cnt > 0
        ]

        return {
            'total_responses': total,
            'avg_rating': round(aggregates['avg_r'] or 0.0, 1),
            'avg_usability': round(aggregates['avg_u'] or 0.0, 1),
            'avg_satisfaction': round(aggregates['avg_s'] or 0.0, 1),
            'positive_share_pct': positive_share_pct,
            'rating_distribution': rating_distribution,
            'module_mentions': module_mentions,
            'recent_reviews': recent_reviews,
        }
