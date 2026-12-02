from django.db import models
from django.core.validators import MinValueValidator, MaxValueValidator
from django.contrib.auth.models import User

class Resume(models.Model):
    owner = models.ForeignKey(User, on_delete=models.CASCADE, null=True, blank=True, related_name='resumes')
    name = models.CharField(max_length=200, default='Unknown', blank=True)
    email = models.CharField(max_length=200, blank=True)
    phone = models.CharField(max_length=50, blank=True)
    linkedin = models.URLField(max_length=500, blank=True)
    github = models.URLField(max_length=500, blank=True)
    portfolio = models.URLField(max_length=500, blank=True)
    summary = models.TextField(blank=True)
    target_role = models.CharField(max_length=200, blank=True)
    target_category = models.CharField(max_length=200, blank=True)
    education = models.JSONField(default=list, blank=True)
    experience = models.JSONField(default=list, blank=True)
    projects = models.JSONField(default=list, blank=True)
    skills = models.JSONField(default=dict, blank=True)
    template = models.CharField(max_length=50, blank=True)
    version_label = models.CharField(max_length=120, blank=True, default='')
    baseline_ats_score = models.FloatField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'resume_data'
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.name} - {self.target_role or 'General'}"


class ResumeAnalysis(models.Model):
    owner = models.ForeignKey(User, on_delete=models.CASCADE, null=True, blank=True, related_name='resume_analyses')
    resume = models.ForeignKey(Resume, on_delete=models.CASCADE, related_name='analysis')
    ats_score = models.FloatField(default=0.0)
    keyword_match_score = models.FloatField(default=0.0)
    format_score = models.FloatField(default=0.0)
    section_score = models.FloatField(default=0.0)
    missing_skills = models.TextField(blank=True)
    recommendations = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'resume_analysis'
        ordering = ['-created_at']

    def __str__(self):
        return f"Analysis #{self.id} for Resume #{self.resume_id} (ATS: {self.ats_score})"


class ResumeSkill(models.Model):
    resume = models.ForeignKey(Resume, on_delete=models.CASCADE, related_name='tracked_skills', null=True, blank=True)
    skill_name = models.CharField(max_length=200)
    skill_category = models.CharField(max_length=200, blank=True)
    proficiency_score = models.FloatField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'resume_skills'
        ordering = ['skill_name']

    def __str__(self):
        return f"{self.skill_name} ({self.skill_category})"


class AIAnalysis(models.Model):
    owner = models.ForeignKey(User, on_delete=models.CASCADE, null=True, blank=True, related_name='ai_analyses')
    resume = models.ForeignKey(Resume, on_delete=models.SET_NULL, null=True, blank=True, related_name='ai_analyses')
    model_used = models.CharField(max_length=100, default='Google Gemini')
    resume_score = models.IntegerField(default=0)
    job_role = models.CharField(max_length=200, blank=True)
    pii_masked = models.BooleanField(default=False)
    pii_redacted_count = models.IntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'ai_analysis'
        ordering = ['-created_at']

    def __str__(self):
        return f"AIAnalysis: {self.job_role} ({self.resume_score}/100)"


class Feedback(models.Model):
    rating = models.PositiveSmallIntegerField(validators=[MinValueValidator(1), MaxValueValidator(5)])
    usability_score = models.PositiveSmallIntegerField(validators=[MinValueValidator(1), MaxValueValidator(5)])
    feature_satisfaction = models.PositiveSmallIntegerField(validators=[MinValueValidator(1), MaxValueValidator(5)])
    missing_features = models.TextField(blank=True)
    improvement_suggestions = models.TextField(blank=True)
    user_experience = models.TextField(blank=True)
    timestamp = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'feedback'
        ordering = ['-timestamp']

    def __str__(self):
        return f"Feedback #{self.id} - Rating {self.rating}/5"


class AdminLog(models.Model):
    ACTION_CHOICES = [
        ('login', 'login'),
        ('logout', 'logout'),
    ]
    admin_email = models.CharField(max_length=200)
    action = models.CharField(max_length=50, choices=ACTION_CHOICES)
    timestamp = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'admin_logs'
        ordering = ['-timestamp']

    def __str__(self):
        return f"{self.admin_email} - {self.action} at {self.timestamp}"


class PasswordResetCode(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='reset_codes')
    code = models.CharField(max_length=6)
    created_at = models.DateTimeField(auto_now_add=True)
    is_used = models.BooleanField(default=False)
    attempts = models.IntegerField(default=0)

    class Meta:
        db_table = 'password_reset_codes'
        ordering = ['-created_at']

    def __str__(self):
        return f"Reset code {self.code} for {self.user.email} (used: {self.is_used}, attempts: {self.attempts})"

    def is_valid(self):
        from django.utils import timezone
        import datetime
        return not self.is_used and self.attempts < 5 and (timezone.now() - self.created_at) < datetime.timedelta(minutes=15)


class TrainingRun(models.Model):
    MODE_CHOICES = [
        ('central', 'Centralized Baseline'),
        ('fedavg', 'Federated Averaging (FedAvg)'),
        ('fedavg_dp', 'Federated Averaging with Central DP (FedAvg + DP)'),
        ('fedavg_ldp', 'Federated Averaging with Local DP + SecAgg (FedAvg + LDP)'),
    ]
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('running', 'Running'),
        ('completed', 'Completed'),
        ('failed', 'Failed'),
    ]
    DEFENSE_CHOICES = [
        ('fedavg', 'Standard FedAvg (No Defense)'),
        ('median', 'Coordinate-wise Median'),
        ('trimmed_mean', 'Coordinate-wise Trimmed Mean'),
    ]

    name = models.CharField(max_length=200, blank=True)
    mode = models.CharField(max_length=20, choices=MODE_CHOICES, default='fedavg')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    rounds = models.IntegerField(default=10)
    local_epochs = models.IntegerField(default=3)
    num_clients = models.IntegerField(default=3)
    client_fraction = models.FloatField(default=1.0)
    dirichlet_alpha = models.FloatField(default=0.5)
    learning_rate = models.FloatField(default=0.1)
    proximal_mu = models.FloatField(default=0.0)
    clip_norm = models.FloatField(null=True, blank=True, default=1.0)
    noise_multiplier = models.FloatField(null=True, blank=True, default=0.5)
    target_delta = models.FloatField(null=True, blank=True, default=1e-5)
    epsilon = models.FloatField(null=True, blank=True)
    rdp_epsilon = models.FloatField(null=True, blank=True)
    defense = models.CharField(max_length=20, choices=DEFENSE_CHOICES, default='fedavg')
    is_poisoned = models.BooleanField(default=False)
    final_accuracy = models.FloatField(null=True, blank=True)
    final_macro_f1 = models.FloatField(null=True, blank=True)
    per_class_report = models.JSONField(default=dict, blank=True)
    client_distributions = models.JSONField(default=dict, blank=True)
    training_time_seconds = models.FloatField(default=0.0)
    model_weights = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'fl_training_runs'
        ordering = ['-created_at']

    def __str__(self):
        return f"FL Run #{self.id} [{self.mode}] - Acc: {self.final_accuracy} (Status: {self.status})"


class RoundMetric(models.Model):
    run = models.ForeignKey(TrainingRun, on_delete=models.CASCADE, related_name='metrics')
    round_num = models.IntegerField()
    train_loss = models.FloatField(null=True, blank=True)
    test_loss = models.FloatField(null=True, blank=True)
    test_accuracy = models.FloatField(null=True, blank=True)
    test_macro_f1 = models.FloatField(null=True, blank=True)

    class Meta:
        db_table = 'fl_round_metrics'
        ordering = ['round_num']

    def __str__(self):
        return f"Run #{self.run_id} - Round {self.round_num}: Acc {self.test_accuracy}"


class JobApplication(models.Model):
    STATUS_CHOICES = [
        ('saved', 'Saved'),
        ('applied', 'Applied'),
        ('interviewing', 'Interviewing'),
        ('offer', 'Offer'),
        ('rejected', 'Rejected'),
    ]

    owner = models.ForeignKey(User, on_delete=models.CASCADE, related_name='job_applications')
    resume = models.ForeignKey(Resume, on_delete=models.SET_NULL, null=True, blank=True, related_name='applications')
    company_name = models.CharField(max_length=200)
    role_title = models.CharField(max_length=200)
    portal_source = models.CharField(max_length=100, blank=True, default='Direct Portal')
    location = models.CharField(max_length=150, blank=True)
    job_url = models.CharField(max_length=600, blank=True)
    status = models.CharField(max_length=24, choices=STATUS_CHOICES, default='saved')
    jd_fit_score = models.FloatField(null=True, blank=True)
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'job_applications'
        ordering = ['-updated_at']

    def __str__(self):
        return f"{self.company_name} - {self.role_title} ({self.status})"


class CareerPracticeLog(models.Model):
    ACTIVITY_CHOICES = [
        ('coding_challenge', 'Coding Challenge Solved'),
        ('coding_quiz', 'Coding Quiz Completed'),
        ('mock_interview', 'Mock Interview Evaluated'),
    ]

    owner = models.ForeignKey(User, on_delete=models.CASCADE, related_name='career_practice_logs')
    activity_type = models.CharField(max_length=32, choices=ACTIVITY_CHOICES)
    target_role = models.CharField(max_length=150, blank=True)
    item_title = models.CharField(max_length=220)
    score = models.FloatField(default=0.0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'career_practice_logs'
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.activity_type}: {self.item_title} ({self.score})"

