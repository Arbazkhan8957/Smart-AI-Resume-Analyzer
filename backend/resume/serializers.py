from rest_framework import serializers
from .models import Resume, ResumeAnalysis, AIAnalysis, Feedback, AdminLog

class ResumeAnalysisSerializer(serializers.ModelSerializer):
    class Meta:
        model = ResumeAnalysis
        fields = '__all__'

class ResumeSerializer(serializers.ModelSerializer):
    analysis = ResumeAnalysisSerializer(many=True, read_only=True)

    class Meta:
        model = Resume
        fields = '__all__'

class AIAnalysisSerializer(serializers.ModelSerializer):
    date = serializers.DateTimeField(source='created_at', format='%b %d, %Y', read_only=True)
    score = serializers.IntegerField(source='resume_score', read_only=True)

    class Meta:
        model = AIAnalysis
        fields = ['id', 'model_used', 'resume_score', 'score', 'job_role', 'pii_masked', 'pii_redacted_count', 'created_at', 'date']

class FeedbackSerializer(serializers.ModelSerializer):
    class Meta:
        model = Feedback
        fields = '__all__'

class AdminLogSerializer(serializers.ModelSerializer):
    formatted_time = serializers.DateTimeField(source='timestamp', format='%Y-%m-%d %H:%M:%S', read_only=True)

    class Meta:
        model = AdminLog
        fields = ['id', 'admin_email', 'action', 'timestamp', 'formatted_time']


from .models import TrainingRun, RoundMetric, JobApplication, CareerPracticeLog


class JobApplicationSerializer(serializers.ModelSerializer):
    updated_label = serializers.DateTimeField(source='updated_at', format='%b %d, %Y', read_only=True)

    class Meta:
        model = JobApplication
        fields = [
            'id', 'resume', 'company_name', 'role_title', 'portal_source', 'location',
            'job_url', 'status', 'jd_fit_score', 'notes', 'created_at', 'updated_at', 'updated_label',
        ]
        read_only_fields = ['id', 'created_at', 'updated_at', 'updated_label']


class CareerPracticeLogSerializer(serializers.ModelSerializer):
    date = serializers.DateTimeField(source='created_at', format='%b %d, %Y', read_only=True)

    class Meta:
        model = CareerPracticeLog
        fields = ['id', 'activity_type', 'target_role', 'item_title', 'score', 'created_at', 'date']
        read_only_fields = ['id', 'created_at', 'date']

class RoundMetricSerializer(serializers.ModelSerializer):
    class Meta:
        model = RoundMetric
        fields = ['id', 'round_num', 'train_loss', 'test_loss', 'test_accuracy', 'test_macro_f1']

class TrainingRunSerializer(serializers.ModelSerializer):
    formatted_date = serializers.DateTimeField(source='created_at', format='%b %d, %Y %H:%M', read_only=True)

    class Meta:
        model = TrainingRun
        exclude = ['model_weights']

class TrainingRunDetailSerializer(serializers.ModelSerializer):
    metrics = RoundMetricSerializer(many=True, read_only=True)
    formatted_date = serializers.DateTimeField(source='created_at', format='%b %d, %Y %H:%M', read_only=True)

    class Meta:
        model = TrainingRun
        exclude = ['model_weights']

