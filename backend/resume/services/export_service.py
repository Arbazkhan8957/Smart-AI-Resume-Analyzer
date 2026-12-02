import io
import csv
import json
from typing import List, Dict, Any
from ..models import Resume, AdminLog


EXPORT_COLUMNS = [
    'id', 'name', 'email', 'phone', 'linkedin', 'github', 'portfolio', 'summary',
    'target_role', 'target_category', 'source', 'template', 'education', 'experience', 'projects',
    'skills', 'ats_score', 'keyword_match_score', 'format_score', 'section_score',
    'missing_skills', 'recommendations', 'created_at',
]


class ExportService:
    @staticmethod
    def _get_export_rows(role=None, category=None, user=None) -> List[Dict[str, Any]]:
        qs = Resume.objects.select_related('owner').all()
        if user is not None:
            qs = qs.filter(owner=user)
        if role and role != 'All':
            qs = qs.filter(target_role=role)
        if category and category != 'All':
            qs = qs.filter(target_category=category)

        rows = []
        for r in qs:
            analysis = r.analysis.first()
            tpl = (r.template or '').strip()
            rows.append({
                'id': r.id,
                'name': r.name,
                'email': r.email,
                'phone': r.phone,
                'linkedin': r.linkedin,
                'github': r.github,
                'portfolio': r.portfolio,
                'summary': r.summary,
                'target_role': r.target_role,
                'target_category': r.target_category,
                'source': 'Resume Builder' if tpl else 'Analyzer Upload',
                'template': tpl,
                'version_label': r.version_label or '',
                'baseline_ats_score': r.baseline_ats_score,
                'ats_delta': round(float(analysis.ats_score) - float(r.baseline_ats_score), 1)
                if (analysis and r.baseline_ats_score is not None)
                else None,
                'owner_email': r.owner.email if r.owner else '',
                'education': json.dumps(r.education) if r.education else '',
                'experience': json.dumps(r.experience) if r.experience else '',
                'projects': json.dumps(r.projects) if r.projects else '',
                'skills': json.dumps(r.skills) if r.skills else '',
                'ats_score': analysis.ats_score if analysis else 0.0,
                'keyword_match_score': analysis.keyword_match_score if analysis else 0.0,
                'format_score': analysis.format_score if analysis else 0.0,
                'section_score': analysis.section_score if analysis else 0.0,
                'missing_skills': analysis.missing_skills if analysis else '',
                'recommendations': analysis.recommendations if analysis else '',
                'created_at': r.created_at.strftime('%Y-%m-%d %H:%M:%S') if r.created_at else '',
            })
        return rows

    @staticmethod
    def export_excel(role=None, category=None, user=None) -> bytes:
        import xlsxwriter
        output = io.BytesIO()
        workbook = xlsxwriter.Workbook(output, {'in_memory': True})
        worksheet = workbook.add_worksheet('Resume Data')

        header_format = workbook.add_format({
            'bold': True,
            'text_wrap': True,
            'valign': 'top',
            'fg_color': '#D7E4BC',
            'border': 1,
        })
        cell_format = workbook.add_format({
            'border': 1,
            'valign': 'top',
        })

        for col_num, col_name in enumerate(EXPORT_COLUMNS):
            worksheet.write(0, col_num, col_name.replace('_', ' ').title(), header_format)

        rows = ExportService._get_export_rows(role, category, user=user)
        for row_num, row_data in enumerate(rows, start=1):
            for col_num, col_name in enumerate(EXPORT_COLUMNS):
                val = row_data.get(col_name, '')
                worksheet.write(row_num, col_num, str(val) if val is not None else '', cell_format)

        for col_num, col_name in enumerate(EXPORT_COLUMNS):
            max_len = len(col_name) + 2
            for row_data in rows:
                val_len = len(str(row_data.get(col_name, '')))
                if val_len > max_len:
                    max_len = val_len
            worksheet.set_column(col_num, col_num, min(max_len, 50))

        workbook.close()
        output.seek(0)
        return output.getvalue()

    @staticmethod
    def export_csv(role=None, category=None, user=None) -> str:
        rows = ExportService._get_export_rows(role, category, user=user)
        output = io.StringIO()
        writer = csv.DictWriter(output, fieldnames=EXPORT_COLUMNS)
        writer.writeheader()
        for r in rows:
            clean_r = {k: r.get(k, '') for k in EXPORT_COLUMNS}
            writer.writerow(clean_r)
        return output.getvalue()

    @staticmethod
    def export_json(role=None, category=None, user=None) -> str:
        rows = ExportService._get_export_rows(role, category, user=user)
        return json.dumps(rows, indent=2)

    @staticmethod
    def export_admin_logs() -> bytes:
        import xlsxwriter
        output = io.BytesIO()
        workbook = xlsxwriter.Workbook(output, {'in_memory': True})
        worksheet = workbook.add_worksheet('Admin Logs')

        header_format = workbook.add_format({
            'bold': True,
            'fg_color': '#D7E4BC',
            'border': 1,
        })
        cell_format = workbook.add_format({'border': 1})

        headers = ['Admin Email', 'Action', 'Timestamp']
        for col, h in enumerate(headers):
            worksheet.write(0, col, h, header_format)

        logs = AdminLog.objects.order_by('-timestamp')
        for row_idx, l in enumerate(logs, start=1):
            worksheet.write(row_idx, 0, l.admin_email, cell_format)
            worksheet.write(row_idx, 1, l.action, cell_format)
            worksheet.write(row_idx, 2, l.timestamp.strftime('%Y-%m-%d %H:%M:%S'), cell_format)

        worksheet.set_column(0, 0, 30)
        worksheet.set_column(1, 1, 35)
        worksheet.set_column(2, 2, 25)

        workbook.close()
        output.seek(0)
        return output.getvalue()
