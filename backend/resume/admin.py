from django.contrib import admin
from .models import (
    AdminLog,
    AIAnalysis,
    CareerPracticeLog,
    Feedback,
    JobApplication,
    Resume,
    ResumeAnalysis,
    ResumeSkill,
    RoundMetric,
    TrainingRun,
)


class ResumeAnalysisInline(admin.TabularInline):
    model = ResumeAnalysis
    extra = 0
    readonly_fields = (
        'ats_score',
        'keyword_match_score',
        'format_score',
        'section_score',
        'missing_skills',
        'recommendations',
        'created_at',
    )
    can_delete = False


@admin.register(Resume)
class ResumeAdmin(admin.ModelAdmin):
    list_display = (
        'id',
        'name',
        'email',
        'phone',
        'target_role',
        'target_category',
        'template',
        'get_ats_score',
        'owner',
        'created_at',
    )
    search_fields = ('name', 'email', 'target_role', 'target_category', 'template')
    list_filter = ('target_category', 'template', 'created_at')
    readonly_fields = ('created_at',)
    inlines = [ResumeAnalysisInline]
    list_per_page = 25

    @admin.display(description='ATS Score (%)')
    def get_ats_score(self, obj):
        latest = obj.analysis.first()
        return f"{latest.ats_score:.1f}%" if latest else '-'


@admin.register(ResumeAnalysis)
class ResumeAnalysisAdmin(admin.ModelAdmin):
    list_display = ('id', 'resume', 'ats_score', 'keyword_match_score', 'format_score', 'section_score', 'created_at')
    search_fields = ('resume__name', 'resume__email', 'resume__target_role')
    list_filter = ('created_at',)


@admin.register(ResumeSkill)
class ResumeSkillAdmin(admin.ModelAdmin):
    list_display = ('id', 'resume', 'skill_name', 'skill_category', 'proficiency_score', 'created_at')
    search_fields = ('skill_name', 'skill_category', 'resume__name')
    list_filter = ('skill_category', 'created_at')


@admin.register(AIAnalysis)
class AIAnalysisAdmin(admin.ModelAdmin):
    list_display = ('id', 'model_used', 'resume_score', 'job_role', 'owner', 'created_at')
    search_fields = ('job_role', 'model_used')
    list_filter = ('model_used', 'created_at')


@admin.register(Feedback)
class FeedbackAdmin(admin.ModelAdmin):
    list_display = ('id', 'rating', 'usability_score', 'feature_satisfaction', 'timestamp')
    list_filter = ('rating', 'timestamp')


@admin.register(AdminLog)
class AdminLogAdmin(admin.ModelAdmin):
    list_display = ('id', 'admin_email', 'action', 'timestamp')
    search_fields = ('admin_email',)
    list_filter = ('action', 'timestamp')


class RoundMetricInline(admin.TabularInline):
    model = RoundMetric
    extra = 0
    readonly_fields = ('round_num', 'train_loss', 'test_loss', 'test_accuracy', 'test_macro_f1')


@admin.register(TrainingRun)
class TrainingRunAdmin(admin.ModelAdmin):
    list_display = ('id', 'name', 'mode', 'defense', 'status', 'rounds', 'dirichlet_alpha', 'final_accuracy', 'final_macro_f1', 'epsilon', 'rdp_epsilon', 'created_at')
    list_filter = ('mode', 'defense', 'status', 'is_poisoned', 'created_at')
    search_fields = ('name',)
    inlines = [RoundMetricInline]


@admin.register(JobApplication)
class JobApplicationAdmin(admin.ModelAdmin):
    list_display = ('id', 'owner', 'company_name', 'role_title', 'status', 'portal_source', 'jd_fit_score', 'updated_at')
    list_filter = ('status', 'portal_source', 'updated_at')
    search_fields = ('company_name', 'role_title', 'location', 'owner__email')


@admin.register(CareerPracticeLog)
class CareerPracticeLogAdmin(admin.ModelAdmin):
    list_display = ('id', 'owner', 'activity_type', 'target_role', 'item_title', 'score', 'created_at')
    list_filter = ('activity_type', 'created_at')
    search_fields = ('item_title', 'target_role', 'owner__email')
