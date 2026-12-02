from django.urls import path
from . import views

urlpatterns = [
    # Authentication & Session
    path('auth/csrf/', views.CSRFView.as_view(), name='csrf'),
    path('auth/login/', views.LoginView.as_view(), name='login'),
    path('auth/logout/', views.LogoutView.as_view(), name='logout'),
    path('auth/me/', views.AuthMeView.as_view(), name='auth-me'),
    path('auth/register/', views.RegisterView.as_view(), name='register'),
    path('auth/forgot-password/', views.ForgotPasswordView.as_view(), name='forgot-password'),
    path('auth/verify-code/', views.VerifyResetCodeView.as_view(), name='verify-code'),
    path('auth/reset-password/', views.ResetPasswordView.as_view(), name='reset-password'),
    path('health/', views.HealthView.as_view(), name='health'),

    path('job-roles/', views.JobRolesView.as_view(), name='job-roles'),
    path('courses/', views.CoursesView.as_view(), name='courses'),
    path('videos/', views.VideosView.as_view(), name='videos'),

    # Resume Analyzers
    path('resume/analyze/', views.ResumeAnalyzeView.as_view(), name='resume-analyze'),
    path('resume/batch-rank/', views.BatchResumeRankView.as_view(), name='resume-batch-rank'),
    path('resume/github-verify/', views.GitHubVerifyView.as_view(), name='resume-github-verify'),
    path('ai/analyze/', views.AIAnalyzeView.as_view(), name='ai-analyze'),
    path('ai/download-pdf/', views.AIDownloadPDFView.as_view(), name='ai-download-pdf'),
    path('ai/stats/', views.AIStatsView.as_view(), name='ai-stats'),
    path('ai/stats/reset/', views.AIStatsResetView.as_view(), name='ai-stats-reset'),

    # Resume Builder
    path('builder/generate/', views.ResumeBuilderGenerateView.as_view(), name='builder-generate'),
    path('builder/submit/', views.BuilderSubmitView.as_view(), name='builder-submit'),
    path('builder/ats-audit/', views.BuilderATSAuditView.as_view(), name='builder-ats-audit'),
    path('builder/starter/', views.BuilderStarterView.as_view(), name='builder-starter'),
    path('builder/enhance/', views.BuilderEnhanceView.as_view(), name='builder-enhance'),
    path('builder/cover-letter/', views.CoverLetterGenerateView.as_view(), name='builder-cover-letter'),
    path('builder/cover-letter/export/', views.CoverLetterExportView.as_view(), name='builder-cover-letter-export'),

    # Dashboard & Admin
    path('dashboard/overview/', views.DashboardOverviewView.as_view(), name='dashboard-overview'),
    path('dashboard/metrics/', views.DashboardMetricsView.as_view(), name='dashboard-metrics'),
    path('dashboard/charts/', views.DashboardChartsView.as_view(), name='dashboard-charts'),
    path('dashboard/insights/', views.DashboardInsightsView.as_view(), name='dashboard-insights'),
    path('dashboard/filters/', views.DashboardFiltersView.as_view(), name='dashboard-filters'),
    path('dashboard/resumes/', views.DashboardResumesView.as_view(), name='dashboard-resumes'),
    path('dashboard/resumes/compare/', views.DashboardResumeCompareView.as_view(), name='dashboard-resumes-compare'),
    path('dashboard/resumes/<int:pk>/', views.DashboardResumeDetailView.as_view(), name='dashboard-resume-detail'),
    path('dashboard/feedback/<int:pk>/', views.DashboardFeedbackDetailView.as_view(), name='dashboard-feedback-detail'),
    path('dashboard/export/', views.DashboardExportView.as_view(), name='dashboard-export'),
    path('admin-logs/export/', views.AdminLogsExportView.as_view(), name='admin-logs-export'),
    path('admin-logs/', views.AdminLogsListView.as_view(), name='admin-logs-list'),

    # Jobs
    path('jobs/hub/', views.JobHubBootstrapView.as_view(), name='jobs-hub'),
    path('jobs/live-feed/', views.JobLiveFeedView.as_view(), name='jobs-live-feed'),
    path('jobs/jd-fit/', views.JobJDFitView.as_view(), name='jobs-jd-fit'),
    path('jobs/applications/', views.JobApplicationListCreateView.as_view(), name='jobs-applications'),
    path('jobs/applications/<int:pk>/', views.JobApplicationDetailView.as_view(), name='jobs-application-detail'),
    path('jobs/suggestions/', views.JobSuggestionsView.as_view(), name='jobs-suggestions'),
    path('jobs/locations/', views.LocationSuggestionsView.as_view(), name='jobs-locations'),
    path('jobs/filters/', views.JobFiltersView.as_view(), name='jobs-filters'),
    path('jobs/insights/', views.JobMarketInsightsView.as_view(), name='jobs-insights'),
    path('jobs/portal-search/', views.JobPortalSearchView.as_view(), name='jobs-portal-search'),
    path('jobs/linkedin/', views.LinkedInScraperStartView.as_view(), name='jobs-linkedin-start'),
    path('jobs/linkedin/<str:task_id>/', views.LinkedInScraperStatusView.as_view(), name='jobs-linkedin-status'),
    path('companies/', views.CompaniesView.as_view(), name='companies'),

    # Feedback
    path('feedback/', views.FeedbackView.as_view(), name='feedback-submit'),
    path('feedback/stats/', views.FeedbackStatsView.as_view(), name='feedback-stats'),

    # Profile Score (Section 6.11)
    path('profile-score/', views.ProfileScoreView.as_view(), name='profile-score'),

    # Career Acceleration Suite (AI Command Center, Gap Analysis, Interview Lab, Coach)
    path('career/gap-analysis/', views.GapAnalysisView.as_view(), name='career-gap-analysis'),
    path('career/coding-fundamentals/', views.CodingFundamentalsView.as_view(), name='career-coding-fundamentals'),
    path('career/interview-prep/', views.InterviewPrepView.as_view(), name='career-interview-prep'),
    path('career/interview-evaluate/', views.InterviewEvaluateView.as_view(), name='career-interview-evaluate'),
    path('career/interview-chat/', views.InterviewChatView.as_view(), name='career-interview-chat'),
    path('career/bullet-enhance/', views.BulletEnhanceView.as_view(), name='career-bullet-enhance'),
    path('career/activity/', views.CareerActivityView.as_view(), name='career-activity'),

    # SkillMatch-FL & Job Recommendation
    path('fl/runs/', views.FLRunsListView.as_view(), name='fl-runs-list'),
    path('fl/runs/<int:pk>/', views.FLRunDetailView.as_view(), name='fl-run-detail'),
    path('fl/predict/', views.FLPredictView.as_view(), name='fl-predict'),
    path('fl/simulate/', views.FLSimulateView.as_view(), name='fl-simulate'),
    path('fl/research-context/', views.FLResearchContextView.as_view(), name='fl-research-context'),
    path('fl/dataset/', views.FLDatasetView.as_view(), name='fl-dataset'),
    path('fl/sample-resume/', views.FLSampleResumeView.as_view(), name='fl-sample-resume'),
    path('fl/privacy-audit/', views.FLPrivacyAuditView.as_view(), name='fl-privacy-audit'),
    path('fl/viva-ask/', views.FLVivaAskView.as_view(), name='fl-viva-ask'),
    path('fl/train/', views.FLTrainView.as_view(), name='fl-train'),
    path('fl/retrain-resumes/', views.FLRetrainFromResumesView.as_view(), name='fl-retrain-resumes'),
    path('jobs/recommend/', views.JobRecommendView.as_view(), name='jobs-recommend'),
]

