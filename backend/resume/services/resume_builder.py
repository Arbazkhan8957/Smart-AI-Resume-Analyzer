import html
import io
import re
from typing import Any, Dict, List, Optional

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor

from resume.data.job_roles import JOB_ROLES
from resume.services.resume_analyzer import ResumeAnalyzer


_STRONG_ACTION_VERBS = {
    'architected', 'engineered', 'spearheaded', 'automated', 'optimized', 'built',
    'designed', 'developed', 'launched', 'led', 'delivered', 'reduced', 'increased',
    'improved', 'implemented', 'scaled', 'streamlined', 'deployed', 'accelerated',
    'refactored', 'orchestrated', 'migrated', 'integrated', 'mentored', 'established',
}

_STOPWORDS = {
    'with', 'that', 'this', 'from', 'your', 'will', 'have', 'been', 'work', 'team',
    'experience', 'using', 'into', 'across', 'skills', 'role', 'candidate', 'strong',
    'knowledge', 'ability', 'years', 'including', 'well', 'such', 'high', 'plus',
    'good', 'must', 'preferred', 'required', 'should', 'their', 'about', 'more',
}

_TEMPLATE_STYLES = {
    'Classic ATS': {
        'font': 'Arial',
        'accent_rgb': RGBColor(17, 24, 39),
        'accent_hex': '#111827',
        'center_header': True,
        'margin_x': 0.7,
        'margin_y': 0.55,
    },
    'Modern': {
        'font': 'Arial',
        'accent_rgb': RGBColor(159, 18, 57),
        'accent_hex': '#9F1239',
        'center_header': True,
        'margin_x': 0.7,
        'margin_y': 0.5,
    },
    'Professional': {
        'font': 'Calibri',
        'accent_rgb': RGBColor(30, 41, 59),
        'accent_hex': '#1E293B',
        'center_header': False,
        'margin_x': 0.7,
        'margin_y': 0.5,
    },
    'Minimal': {
        'font': 'Calibri',
        'accent_rgb': RGBColor(51, 65, 85),
        'accent_hex': '#334155',
        'center_header': False,
        'margin_x': 0.75,
        'margin_y': 0.55,
    },
    'Creative': {
        'font': 'Arial',
        'accent_rgb': RGBColor(190, 24, 93),
        'accent_hex': '#BE185D',
        'center_header': False,
        'margin_x': 0.65,
        'margin_y': 0.48,
    },
}


def _set_paragraph_bottom_border(paragraph, color_hex: str = 'CBD5E1', size_eighths: int = 6):
    """Adds a native Word XML bottom border instead of underscore text lines."""
    p_pr = paragraph._p.get_or_add_pPr()
    p_bdr = OxmlElement('w:pBdr')
    bottom = OxmlElement('w:bottom')
    bottom.set(qn('w:val'), 'single')
    bottom.set(qn('w:sz'), str(size_eighths))
    bottom.set(qn('w:space'), '2')
    bottom.set(qn('w:color'), color_hex.lstrip('#'))
    p_bdr.append(bottom)
    p_pr.append(p_bdr)


class ResumeBuilder:
    def _format_list_items(self, items) -> List[str]:
        if isinstance(items, list):
            res = []
            for item in items:
                if isinstance(item, str):
                    for sub in item.split('\n'):
                        clean = re.sub(r'^[\-\•\*]\s*', '', sub).strip()
                        if clean:
                            res.append(clean)
                elif item:
                    res.append(str(item).strip())
            return res
        if isinstance(items, str):
            res = []
            for line in items.split('\n'):
                clean = re.sub(r'^[\-\•\*]\s*', '', line).strip()
                if clean:
                    res.append(clean)
            return res
        return []

    def generate_resume(self, data: Dict[str, Any]) -> io.BytesIO:
        template = data.get('template', 'Classic ATS')
        style = _TEMPLATE_STYLES.get(template, _TEMPLATE_STYLES['Modern'])
        doc = Document()

        if template == 'Professional':
            self.build_professional_template(doc, data)
        elif template == 'Minimal':
            self.build_minimal_template(doc, data)
        else:
            self.build_ats_template(doc, data, style)

        stream = io.BytesIO()
        doc.save(stream)
        stream.seek(0)
        return stream

    def build_modern_template(self, doc: Document, data: Dict[str, Any]):
        self.build_ats_template(doc, data, _TEMPLATE_STYLES['Modern'])

    def build_creative_template(self, doc: Document, data: Dict[str, Any]):
        self.build_ats_template(doc, data, _TEMPLATE_STYLES['Creative'])

    def build_professional_template(self, doc: Document, data: Dict[str, Any]):
        self.build_ats_template(doc, data, _TEMPLATE_STYLES['Professional'])

    def build_minimal_template(self, doc: Document, data: Dict[str, Any]):
        self.build_ats_template(doc, data, _TEMPLATE_STYLES['Minimal'])

    def build_ats_template(self, doc: Document, data: Dict[str, Any], style: Dict[str, Any]):
        font_name = style['font']
        accent_rgb = style['accent_rgb']
        accent_hex = style['accent_hex']
        center_header = style['center_header']

        for section in doc.sections:
            section.top_margin = Inches(style['margin_y'])
            section.bottom_margin = Inches(style['margin_y'])
            section.left_margin = Inches(style['margin_x'])
            section.right_margin = Inches(style['margin_x'])

        personal_info = data.get('personal_info', {})
        full_name = (personal_info.get('full_name') or 'Your Name').strip().upper()
        headline = (personal_info.get('headline') or data.get('target_role') or '').strip()
        email = (personal_info.get('email') or '').strip()
        phone = (personal_info.get('phone') or '').strip()
        location = (personal_info.get('location') or '').strip()
        linkedin = (personal_info.get('linkedin') or '').strip()
        portfolio = (personal_info.get('portfolio') or '').strip()
        github = (personal_info.get('github') or '').strip()

        align = WD_ALIGN_PARAGRAPH.CENTER if center_header else WD_ALIGN_PARAGRAPH.LEFT

        p_name = doc.add_paragraph()
        p_name.alignment = align
        p_name.paragraph_format.space_before = Pt(2)
        p_name.paragraph_format.space_after = Pt(2)
        r_name = p_name.add_run(full_name)
        r_name.font.name = font_name
        r_name.font.size = Pt(20)
        r_name.font.bold = True
        r_name.font.color.rgb = accent_rgb

        if headline:
            p_hl = doc.add_paragraph()
            p_hl.alignment = align
            p_hl.paragraph_format.space_before = Pt(0)
            p_hl.paragraph_format.space_after = Pt(2)
            r_hl = p_hl.add_run(headline)
            r_hl.font.name = font_name
            r_hl.font.size = Pt(11)
            r_hl.font.bold = True
            r_hl.font.color.rgb = RGBColor(51, 65, 85)

        contact_parts = [p for p in [email, phone, location] if p]
        if contact_parts:
            p_contact = doc.add_paragraph()
            p_contact.alignment = align
            p_contact.paragraph_format.space_before = Pt(1)
            p_contact.paragraph_format.space_after = Pt(2)
            r_contact = p_contact.add_run(' | '.join(contact_parts))
            r_contact.font.name = font_name
            r_contact.font.size = Pt(9.5)
            r_contact.font.color.rgb = RGBColor(51, 65, 85)

        link_parts = []
        if linkedin:
            link_parts.append(f'LinkedIn: {linkedin}')
        if github:
            link_parts.append(f'GitHub: {github}')
        if portfolio:
            link_parts.append(f'Portfolio: {portfolio}')
        if link_parts:
            p_links = doc.add_paragraph()
            p_links.alignment = align
            p_links.paragraph_format.space_before = Pt(0)
            p_links.paragraph_format.space_after = Pt(6)
            r_links = p_links.add_run(' | '.join(link_parts))
            r_links.font.name = font_name
            r_links.font.size = Pt(9)
            r_links.font.color.rgb = accent_rgb

        def add_heading(title: str):
            p = doc.add_paragraph()
            p.paragraph_format.space_before = Pt(11)
            p.paragraph_format.space_after = Pt(4)
            p.paragraph_format.keep_with_next = True
            r = p.add_run(title.upper())
            r.font.name = font_name
            r.font.size = Pt(11.5)
            r.font.bold = True
            r.font.color.rgb = accent_rgb
            _set_paragraph_bottom_border(p, accent_hex, 6)

        def add_bullet(text: str):
            p_b = doc.add_paragraph()
            p_b.paragraph_format.left_indent = Inches(0.22)
            p_b.paragraph_format.first_line_indent = Inches(-0.12)
            p_b.paragraph_format.space_before = Pt(0)
            p_b.paragraph_format.space_after = Pt(2)
            r_b = p_b.add_run(f'-  {text}')
            r_b.font.name = font_name
            r_b.font.size = Pt(10)
            r_b.font.color.rgb = RGBColor(30, 41, 59)

        summary = (data.get('summary') or '').strip()
        if summary:
            add_heading('Professional Summary')
            p_sum = doc.add_paragraph()
            p_sum.paragraph_format.space_after = Pt(4)
            r_sum = p_sum.add_run(summary)
            r_sum.font.name = font_name
            r_sum.font.size = Pt(10)
            r_sum.font.color.rgb = RGBColor(30, 41, 59)

        skills = data.get('skills', {})
        if isinstance(skills, dict) and any(skills.values()):
            add_heading('Core Skills')
            labels = [
                ('technical', 'Technical Skills'),
                ('tools', 'Tools & Platforms'),
                ('soft', 'Leadership & Soft Skills'),
                ('languages', 'Languages'),
            ]
            for key, label in labels:
                items = self._format_list_items(skills.get(key, []))
                if items:
                    p_sk = doc.add_paragraph()
                    p_sk.paragraph_format.space_after = Pt(2)
                    r_lbl = p_sk.add_run(f'{label}: ')
                    r_lbl.font.name = font_name
                    r_lbl.font.size = Pt(10)
                    r_lbl.font.bold = True
                    r_lbl.font.color.rgb = RGBColor(15, 23, 42)
                    r_val = p_sk.add_run(', '.join(items))
                    r_val.font.name = font_name
                    r_val.font.size = Pt(10)
                    r_val.font.color.rgb = RGBColor(30, 41, 59)

        experience = data.get('experience', [])
        if experience:
            add_heading('Experience')
            for exp in experience:
                comp = (exp.get('company') or '').strip()
                pos = (exp.get('position') or '').strip()
                s_date = (exp.get('start_date') or '').strip()
                e_date = (exp.get('end_date') or '').strip()
                desc = (exp.get('description') or '').strip()
                resps = self._format_list_items(exp.get('responsibilities', []))
                achs = self._format_list_items(exp.get('achievements', []))

                p_exp = doc.add_paragraph()
                p_exp.paragraph_format.space_before = Pt(5)
                p_exp.paragraph_format.space_after = Pt(1)
                title_txt = f'{pos} | {comp}' if pos and comp else (pos or comp or 'Role')
                r_pos = p_exp.add_run(title_txt)
                r_pos.font.name = font_name
                r_pos.font.size = Pt(10.5)
                r_pos.font.bold = True
                r_pos.font.color.rgb = RGBColor(15, 23, 42)

                dates = f'{s_date} - {e_date}' if s_date or e_date else ''
                if dates:
                    r_d = p_exp.add_run(f'   ({dates})')
                    r_d.font.name = font_name
                    r_d.font.size = Pt(9.5)
                    r_d.font.color.rgb = accent_rgb

                if desc:
                    p_desc = doc.add_paragraph()
                    p_desc.paragraph_format.space_after = Pt(2)
                    r_desc = p_desc.add_run(desc)
                    r_desc.font.name = font_name
                    r_desc.font.size = Pt(9.8)
                    r_desc.font.color.rgb = RGBColor(51, 65, 85)

                for resp in resps:
                    add_bullet(resp)
                for ach in achs:
                    add_bullet(ach)

        projects = data.get('projects', [])
        if projects:
            add_heading('Projects')
            for proj in projects:
                name = (proj.get('name') or '').strip()
                tech = (proj.get('technologies') or '').strip()
                desc = (proj.get('description') or '').strip()
                link = (proj.get('link') or '').strip()
                resps = self._format_list_items(proj.get('responsibilities', []))
                achs = self._format_list_items(proj.get('achievements', []))

                p_proj = doc.add_paragraph()
                p_proj.paragraph_format.space_before = Pt(5)
                p_proj.paragraph_format.space_after = Pt(1)
                r_p = p_proj.add_run(name or 'Project')
                r_p.font.name = font_name
                r_p.font.size = Pt(10.5)
                r_p.font.bold = True
                if tech:
                    r_t = p_proj.add_run(f' | {tech}')
                    r_t.font.name = font_name
                    r_t.font.size = Pt(9.5)
                    r_t.font.color.rgb = accent_rgb
                if link:
                    r_l = p_proj.add_run(f' | {link}')
                    r_l.font.name = font_name
                    r_l.font.size = Pt(9)
                    r_l.font.color.rgb = RGBColor(71, 85, 105)

                if desc:
                    p_desc = doc.add_paragraph()
                    p_desc.paragraph_format.space_after = Pt(2)
                    r_desc = p_desc.add_run(desc)
                    r_desc.font.name = font_name
                    r_desc.font.size = Pt(9.8)
                for r in resps:
                    add_bullet(r)
                for a in achs:
                    add_bullet(a)

        education = data.get('education', [])
        if education:
            add_heading('Education')
            for edu in education:
                school = (edu.get('school') or '').strip()
                degree = (edu.get('degree') or '').strip()
                field = (edu.get('field') or '').strip()
                grad_date = (edu.get('graduation_date') or '').strip()
                gpa = (edu.get('gpa') or '').strip()
                achs = self._format_list_items(edu.get('achievements', []))

                p_edu = doc.add_paragraph()
                p_edu.paragraph_format.space_before = Pt(4)
                p_edu.paragraph_format.space_after = Pt(1)
                r_sch = p_edu.add_run(school or 'Institution')
                r_sch.font.name = font_name
                r_sch.font.size = Pt(10.5)
                r_sch.font.bold = True
                deg_field = f'{degree} in {field}' if degree and field else (degree or field)
                if deg_field:
                    r_deg = p_edu.add_run(f' - {deg_field}')
                    r_deg.font.name = font_name
                    r_deg.font.size = Pt(10)

                meta = [x for x in [f'Graduation: {grad_date}' if grad_date else '', f'GPA: {gpa}' if gpa else ''] if x]
                if meta:
                    p_meta = doc.add_paragraph()
                    p_meta.paragraph_format.space_after = Pt(2)
                    r_m = p_meta.add_run(' | '.join(meta))
                    r_m.font.name = font_name
                    r_m.font.size = Pt(9.5)
                    r_m.font.color.rgb = accent_rgb

                for a in achs:
                    add_bullet(a)

        certs = self._format_list_items(data.get('certifications', []))
        if certs:
            add_heading('Certifications & Achievements')
            for cert in certs:
                add_bullet(cert)

    def generate_pdf_resume(self, data: Dict[str, Any]) -> io.BytesIO:
        """
        Generates a 100% ATS-parseable single-column vector PDF using ReportLab.
        Zero multi-column bounding boxes or image-flattened text.
        """
        from reportlab.lib import colors
        from reportlab.lib.enums import TA_CENTER, TA_LEFT
        from reportlab.lib.pagesizes import letter
        from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
        from reportlab.platypus import HRFlowable, Paragraph, SimpleDocTemplate, Spacer

        template = data.get('template', 'Classic ATS')
        style_cfg = _TEMPLATE_STYLES.get(template, _TEMPLATE_STYLES['Modern'])
        accent = colors.HexColor(style_cfg['accent_hex'])
        align = TA_CENTER if style_cfg['center_header'] else TA_LEFT
        body_font = 'Times-Roman' if template == 'Minimal' else 'Helvetica'
        bold_font = 'Times-Bold' if template == 'Minimal' else 'Helvetica-Bold'

        buffer = io.BytesIO()
        doc = SimpleDocTemplate(
            buffer,
            pagesize=letter,
            leftMargin=42,
            rightMargin=42,
            topMargin=34,
            bottomMargin=34,
        )

        base = getSampleStyleSheet()
        name_style = ParagraphStyle(
            'ATSName',
            parent=base['Normal'],
            fontName=bold_font,
            fontSize=19,
            leading=22,
            alignment=align,
            textColor=accent,
            spaceAfter=2,
        )
        sub_style = ParagraphStyle(
            'ATSSub',
            parent=base['Normal'],
            fontName=body_font,
            fontSize=9.5,
            leading=13,
            alignment=align,
            textColor=colors.HexColor('#334155'),
            spaceAfter=2,
        )
        section_style = ParagraphStyle(
            'ATSSection',
            parent=base['Normal'],
            fontName=bold_font,
            fontSize=10.5,
            leading=14,
            textColor=accent,
            spaceBefore=8,
            spaceAfter=2,
            keepWithNext=True,
        )
        item_title_style = ParagraphStyle(
            'ATSItemTitle',
            parent=base['Normal'],
            fontName=bold_font,
            fontSize=10,
            leading=13,
            textColor=colors.HexColor('#0F172A'),
            spaceBefore=4,
            spaceAfter=1,
        )
        body_style = ParagraphStyle(
            'ATSBody',
            parent=base['Normal'],
            fontName=body_font,
            fontSize=9.5,
            leading=13,
            textColor=colors.HexColor('#1E293B'),
            spaceAfter=2,
        )
        bullet_style = ParagraphStyle(
            'ATSBullet',
            parent=body_style,
            leftIndent=12,
            firstLineIndent=-8,
            spaceAfter=1.5,
        )

        esc = lambda s: html.escape(str(s or '').strip())
        story = []

        personal = data.get('personal_info', {})
        full_name = (personal.get('full_name') or 'Your Name').strip().upper()
        headline = (personal.get('headline') or data.get('target_role') or '').strip()
        story.append(Paragraph(esc(full_name), name_style))
        if headline:
            story.append(Paragraph(f'<b>{esc(headline)}</b>', sub_style))

        contact_parts = [p for p in [personal.get('email'), personal.get('phone'), personal.get('location')] if p]
        if contact_parts:
            story.append(Paragraph(esc(' | '.join(contact_parts)), sub_style))

        link_parts = []
        if personal.get('linkedin'):
            link_parts.append(f"LinkedIn: {personal['linkedin']}")
        if personal.get('github'):
            link_parts.append(f"GitHub: {personal['github']}")
        if personal.get('portfolio'):
            link_parts.append(f"Portfolio: {personal['portfolio']}")
        if link_parts:
            story.append(Paragraph(esc(' | '.join(link_parts)), sub_style))

        def add_section(heading: str):
            story.append(Paragraph(esc(heading.upper()), section_style))
            story.append(HRFlowable(width='100%', thickness=0.8, color=accent, spaceAfter=4))

        summary = (data.get('summary') or '').strip()
        if summary:
            add_section('Professional Summary')
            story.append(Paragraph(esc(summary), body_style))

        skills = data.get('skills', {})
        if isinstance(skills, dict) and any(skills.values()):
            add_section('Core Skills')
            for key, label in [
                ('technical', 'Technical Skills'),
                ('tools', 'Tools & Platforms'),
                ('soft', 'Soft Skills'),
                ('languages', 'Languages'),
            ]:
                items = self._format_list_items(skills.get(key, []))
                if items:
                    story.append(Paragraph(f"<b>{esc(label)}:</b> {esc(', '.join(items))}", body_style))

        experience = data.get('experience', [])
        if experience:
            add_section('Experience')
            for exp in experience:
                pos = (exp.get('position') or '').strip()
                comp = (exp.get('company') or '').strip()
                dates = ' - '.join([d for d in [(exp.get('start_date') or '').strip(), (exp.get('end_date') or '').strip()] if d])
                header = f"{esc(pos)} | {esc(comp)}" if pos and comp else esc(pos or comp or 'Role')
                if dates:
                    header += f"  <font color='{style_cfg['accent_hex']}'>({esc(dates)})</font>"
                story.append(Paragraph(header, item_title_style))
                if exp.get('description'):
                    story.append(Paragraph(esc(exp['description']), body_style))
                for b in self._format_list_items(exp.get('responsibilities', [])) + self._format_list_items(exp.get('achievements', [])):
                    story.append(Paragraph(f"-  {esc(b)}", bullet_style))

        projects = data.get('projects', [])
        if projects:
            add_section('Projects')
            for proj in projects:
                title = esc(proj.get('name') or 'Project')
                if proj.get('technologies'):
                    title += f" | <font color='{style_cfg['accent_hex']}'>{esc(proj['technologies'])}</font>"
                if proj.get('link'):
                    title += f" | {esc(proj['link'])}"
                story.append(Paragraph(title, item_title_style))
                if proj.get('description'):
                    story.append(Paragraph(esc(proj['description']), body_style))
                for b in self._format_list_items(proj.get('responsibilities', [])) + self._format_list_items(proj.get('achievements', [])):
                    story.append(Paragraph(f"-  {esc(b)}", bullet_style))

        education = data.get('education', [])
        if education:
            add_section('Education')
            for edu in education:
                deg = ' in '.join([x for x in [(edu.get('degree') or '').strip(), (edu.get('field') or '').strip()] if x])
                hdr = f"{esc(edu.get('school') or 'Institution')}"
                if deg:
                    hdr += f" - {esc(deg)}"
                story.append(Paragraph(hdr, item_title_style))
                meta = [x for x in [f"Graduation: {edu['graduation_date']}" if edu.get('graduation_date') else '', f"GPA: {edu['gpa']}" if edu.get('gpa') else ''] if x]
                if meta:
                    story.append(Paragraph(esc(' | '.join(meta)), body_style))
                for a in self._format_list_items(edu.get('achievements', [])):
                    story.append(Paragraph(f"-  {esc(a)}", bullet_style))

        certs = self._format_list_items(data.get('certifications', []))
        if certs:
            add_section('Certifications & Achievements')
            for c in certs:
                story.append(Paragraph(f"-  {esc(c)}", bullet_style))

        story.append(Spacer(1, 2))
        doc.build(story)
        buffer.seek(0)
        return buffer


def _assemble_resume_text(data: Dict[str, Any]) -> tuple[str, List[str]]:
    """Collects linear text and normalized bullet lines for real-time ATS scoring."""
    parts: List[str] = []
    bullets: List[str] = []
    personal = data.get('personal_info') or {}
    parts.extend([
        str(personal.get('full_name') or ''),
        str(personal.get('headline') or data.get('target_role') or ''),
        str(personal.get('email') or ''),
        str(personal.get('phone') or ''),
        str(personal.get('location') or ''),
        str(data.get('summary') or ''),
    ])

    builder = ResumeBuilder()
    for exp in data.get('experience') or []:
        parts.extend([str(exp.get('position') or ''), str(exp.get('company') or ''), str(exp.get('description') or '')])
        exp_b = builder._format_list_items(exp.get('responsibilities', [])) + builder._format_list_items(exp.get('achievements', []))
        bullets.extend(exp_b)
        parts.extend(exp_b)

    for proj in data.get('projects') or []:
        parts.extend([str(proj.get('name') or ''), str(proj.get('technologies') or ''), str(proj.get('description') or '')])
        proj_b = builder._format_list_items(proj.get('responsibilities', [])) + builder._format_list_items(proj.get('achievements', []))
        bullets.extend(proj_b)
        parts.extend(proj_b)

    for edu in data.get('education') or []:
        parts.extend([str(edu.get('school') or ''), str(edu.get('degree') or ''), str(edu.get('field') or '')])
        parts.extend(builder._format_list_items(edu.get('achievements', [])))

    skills = data.get('skills') or {}
    if isinstance(skills, dict):
        for v in skills.values():
            parts.extend(builder._format_list_items(v))

    parts.extend(builder._format_list_items(data.get('certifications', [])))
    return '\n'.join([p for p in parts if p.strip()]), bullets


def _resolve_target_keywords(category: str, role: str, job_description: str) -> List[str]:
    """Resolves required + recommended role skills plus JD-extracted high-signal terms."""
    keywords: List[str] = []
    role_data = None
    if category in JOB_ROLES and role in JOB_ROLES.get(category, {}):
        role_data = JOB_ROLES[category][role]
    else:
        for cat_roles in JOB_ROLES.values():
            if role in cat_roles:
                role_data = cat_roles[role]
                break

    if role_data:
        keywords.extend(role_data.get('required_skills', []))
        rec = role_data.get('recommended_skills', {})
        if isinstance(rec, dict):
            keywords.extend(rec.get('technical', []))

    if job_description and job_description.strip():
        jd_tokens = re.findall(r'[A-Za-z][A-Za-z0-9\+\#\.\-]{1,24}', job_description)
        seen_jd = []
        for tok in jd_tokens:
            low = tok.lower()
            if low in _STOPWORDS or len(low) < 3:
                continue
            if low not in seen_jd:
                seen_jd.append(tok)
            if len(seen_jd) >= 12:
                break
        keywords.extend(seen_jd)

    # Deduplicate case-insensitively keeping clean display casing
    deduped = []
    seen = set()
    for kw in keywords:
        clean = str(kw).strip()
        if clean and clean.lower() not in seen:
            seen.add(clean.lower())
            deduped.append(clean)
    return deduped[:20]


def compute_builder_ats_audit(data: Dict[str, Any]) -> Dict[str, Any]:
    """
    Runs a real deterministic ATS audit over the live builder form state using
    ResumeAnalyzer's boundary-aware skill matcher, section readiness, verb/metric checks,
    and word budget checks (< 15ms).
    """
    full_text, bullets = _assemble_resume_text(data)
    personal = data.get('personal_info') or {}
    category = (data.get('target_category') or '').strip()
    role = (data.get('target_role') or '').strip()
    jd = (data.get('job_description') or '').strip()

    analyzer = ResumeAnalyzer()
    target_keywords = _resolve_target_keywords(category, role, jd)
    kw_pct, matched_kw, missing_kw = analyzer.calculate_keyword_match(full_text, target_keywords)

    # Section readiness
    skills = data.get('skills') or {}
    has_skills = isinstance(skills, dict) and any(
        ResumeBuilder()._format_list_items(v) for v in skills.values()
    )
    sections_check = [
        {'id': 'contact', 'label': 'Name, Email & Links', 'ok': bool(personal.get('full_name') and personal.get('email'))},
        {'id': 'summary', 'label': 'Professional Summary', 'ok': len((data.get('summary') or '').split()) >= 18},
        {'id': 'skills', 'label': 'Technical / Core Skills', 'ok': bool(has_skills)},
        {'id': 'experience', 'label': 'Work Experience / Projects', 'ok': bool(data.get('experience') or data.get('projects'))},
        {'id': 'education', 'label': 'Education Credentials', 'ok': bool(data.get('education'))},
    ]
    section_score = round((sum(1 for s in sections_check if s['ok']) / len(sections_check)) * 100.0, 1)

    # Action verbs & quantified impact across bullet lines
    strong_verbs_count = 0
    quantified_count = 0
    for b in bullets:
        first_word = (b.split()[0].lower() if b.split() else '').strip(',.:;')
        if first_word in _STRONG_ACTION_VERBS:
            strong_verbs_count += 1
        if re.search(r'\d+(?:\.\d+)?\s*(?:%|ms|x|k|m|\+|hrs|days|users|requests|\$)', b, re.IGNORECASE) or re.search(r'\b\d{2,}\b', b):
            quantified_count += 1

    total_b = max(1, len(bullets))
    impact_score = (
        round(min(100.0, ((strong_verbs_count / total_b) * 50.0) + ((quantified_count / total_b) * 50.0)), 1)
        if bullets
        else 0.0
    )

    word_count = len(full_text.split())
    length_ok = 220 <= word_count <= 850
    format_score = 100.0 if (personal.get('email') and personal.get('full_name')) else 75.0
    if word_count < 120:
        format_score = max(45.0, format_score - 25.0)

    if target_keywords:
        overall = round((kw_pct * 0.45) + (section_score * 0.25) + (impact_score * 0.15) + (format_score * 0.15), 1)
    else:
        overall = round((section_score * 0.45) + (impact_score * 0.25) + (format_score * 0.30), 1)

    suggestions: List[str] = []
    if missing_kw:
        suggestions.append(f"Add missing role keywords you genuinely know: {', '.join(missing_kw[:5])}.")
    if len(bullets) > 0 and quantified_count < max(1, len(bullets) // 2):
        suggestions.append("Quantify more bullets with measurable numbers (e.g., latency %, test coverage, users, cost saved).")
    if len(bullets) > 0 and strong_verbs_count < max(1, len(bullets) // 2):
        suggestions.append("Start bullets with strong past-tense action verbs (Architected, Automated, Reduced, Scaled).")
    if word_count < 220:
        suggestions.append(f"Current resume has ~{word_count} words; target 350-650 words for ideal ATS keyword density.")
    elif word_count > 900:
        suggestions.append(f"Current resume has ~{word_count} words; tighten older bullets to keep a crisp 1-2 page ATS layout.")

    # Generate tailored summary helper if user wants 1-click summary fill
    role_label = role or 'Software Engineer'
    top_skills_preview = ', '.join(matched_kw[:4] or target_keywords[:4] or ['System Design', 'Problem Solving'])
    suggested_summary = (
        f"Results-driven {role_label} with hands-on experience in {top_skills_preview}. "
        f"Proven track record building reliable production features, automating workflows, and delivering measurable performance gains."
    )

    return {
        'overall_ats_score': min(100.0, max(0.0, overall)),
        'keyword_match_score': round(kw_pct, 1),
        'section_score': section_score,
        'impact_score': impact_score,
        'format_score': format_score,
        'word_count': word_count,
        'length_status': 'Optimal 1-2 Page Length' if length_ok else ('Too Brief' if word_count < 220 else 'Dense / Trim Suggested'),
        'matched_keywords': matched_kw,
        'missing_keywords': missing_kw,
        'sections_check': sections_check,
        'bullets_total': len(bullets),
        'strong_verbs_count': strong_verbs_count,
        'quantified_count': quantified_count,
        'suggestions': suggestions,
        'suggested_summary': suggested_summary,
    }


def get_builder_starter_profile(category: str = '', role: str = '') -> Dict[str, Any]:
    """
    Dynamically synthesizes an ATS-ready starter resume from JOB_ROLES taxonomy
    for any selected category and target role.
    """
    resolved_cat = category
    resolved_role = role
    role_details = None

    if resolved_cat in JOB_ROLES and resolved_role in JOB_ROLES[resolved_cat]:
        role_details = JOB_ROLES[resolved_cat][resolved_role]
    else:
        for cat_name, roles in JOB_ROLES.items():
            if resolved_role and resolved_role in roles:
                resolved_cat = cat_name
                role_details = roles[resolved_role]
                break

    if role_details is None:
        resolved_cat = next(iter(JOB_ROLES.keys()))
        resolved_role = next(iter(JOB_ROLES[resolved_cat].keys()))
        role_details = JOB_ROLES[resolved_cat][resolved_role]

    req = list(role_details.get('required_skills', []))
    rec = role_details.get('recommended_skills', {})
    tech_extra = list(rec.get('technical', [])) if isinstance(rec, dict) else []
    soft_list = list(rec.get('soft', [])) if isinstance(rec, dict) else ['Problem-solving', 'Communication']
    desc = role_details.get('description', f'Deliver scalable {resolved_role} solutions')

    primary_stack = list(dict.fromkeys(req + tech_extra))
    top3 = ', '.join(primary_stack[:3] or ['modern engineering stacks'])

    return {
        'template': 'Classic ATS',
        'target_category': resolved_cat,
        'target_role': resolved_role,
        'personal_info': {
            'full_name': 'Alex Rivera',
            'headline': resolved_role,
            'email': 'alex.rivera@example.com',
            'phone': '+1 (555) 234-5678',
            'location': 'Bengaluru / Remote',
            'linkedin': 'https://linkedin.com/in/alexrivera',
            'github': 'https://github.com/alexrivera',
            'portfolio': 'https://alexrivera.dev',
        },
        'summary': (
            f"Results-focused {resolved_role} specializing in {top3}. "
            f"Experienced in {desc.lower()}, delivering reliable, measurable outcomes across production environments."
        ),
        'experience': [
            {
                'company': 'Apex Systems Lab',
                'position': resolved_role,
                'start_date': 'Jan 2023',
                'end_date': 'Present',
                'description': f'Core team contributor responsible to {desc.lower()}.',
                'responsibilities': '\n'.join([
                    f'Engineered end-to-end {resolved_role} workflows using {primary_stack[0] if primary_stack else "industry tools"} and {primary_stack[1] if len(primary_stack) > 1 else "automation"}, cutting delivery latency by 32%.',
                    f'Collaborated with cross-functional teams to enforce quality benchmarks, reducing defect regressions by 40% across quarterly releases.',
                ]),
                'achievements': f'Recognized for improving system throughput by 28% across production {primary_stack[0] if primary_stack else "platform"} workloads.',
            }
        ],
        'projects': [
            {
                'name': f'{resolved_role} Automation Platform',
                'technologies': ', '.join(primary_stack[:4]),
                'description': f'Production-grade project applying {top3} to automate core domain tasks.',
                'responsibilities': f'Architected modular pipelines integrating {primary_stack[0] if primary_stack else "APIs"} with automated validation tests covering 90%+ paths.',
                'achievements': 'Cut manual verification time from 45 minutes to under 3 minutes per workflow.',
                'link': 'https://github.com/alexrivera/starter-project',
            }
        ],
        'education': [
            {
                'school': 'National Institute of Technology',
                'degree': 'Bachelor of Technology',
                'field': 'Computer Science and Engineering',
                'graduation_date': 'May 2022',
                'gpa': '8.7 / 10.0',
                'achievements': 'Relevant Coursework: Algorithms, Distributed Systems, Applied Software Engineering',
            }
        ],
        'skills': {
            'technical': '\n'.join(req),
            'tools': '\n'.join(tech_extra),
            'soft': '\n'.join(soft_list),
            'languages': 'English (Fluent)',
        },
        'certifications': f'Verified {resolved_role} Practitioner Track',
    }


def parse_uploaded_resume_to_builder(file_obj) -> Dict[str, Any]:
    """
    Reuses ResumeAnalyzer extractors to populate Builder sections directly from a PDF or DOCX file.
    """
    analyzer = ResumeAnalyzer()
    fname = (file_obj.name or '').lower()
    text = analyzer.extract_text_from_pdf(file_obj) if fname.endswith('.pdf') else analyzer.extract_text_from_docx(file_obj)
    if not text or not text.strip():
        raise ValueError('Could not extract readable text from uploaded file.')

    p_info = analyzer.extract_personal_info(text)
    raw_summary = analyzer.extract_summary(text)
    exp_lines = analyzer.extract_experience(text)
    proj_lines = analyzer.extract_projects(text)
    edu_lines = analyzer.extract_education(text)
    extracted_skills = analyzer.extract_skills(text)

    exp_items = []
    if exp_lines:
        exp_items.append({
            'company': 'Previous Organization',
            'position': 'Experience Imported From Resume',
            'start_date': '',
            'end_date': '',
            'description': '',
            'responsibilities': '\n'.join(exp_lines[:6]),
            'achievements': '\n'.join(exp_lines[6:10]),
        })

    proj_items = []
    if proj_lines:
        proj_items.append({
            'name': 'Imported Resume Projects',
            'technologies': ', '.join(extracted_skills[:5]),
            'description': '',
            'responsibilities': '\n'.join(proj_lines[:5]),
            'achievements': '',
            'link': '',
        })

    edu_items = []
    if edu_lines:
        edu_items.append({
            'school': edu_lines[0][:90],
            'degree': 'Imported Degree Details',
            'field': '',
            'graduation_date': '',
            'gpa': '',
            'achievements': '\n'.join(edu_lines[1:4]),
        })

    return {
        'personal_info': {
            'full_name': '' if p_info.get('name') == 'Unknown' else p_info.get('name', ''),
            'headline': '',
            'email': p_info.get('email', ''),
            'phone': p_info.get('phone', ''),
            'location': '',
            'linkedin': p_info.get('linkedin', ''),
            'github': p_info.get('github', ''),
            'portfolio': p_info.get('portfolio', ''),
        },
        'summary': raw_summary,
        'experience': exp_items,
        'projects': proj_items,
        'education': edu_items,
        'skills': {
            'technical': '\n'.join(extracted_skills),
            'tools': '',
            'soft': '',
            'languages': '',
        },
        'extracted_word_count': len(text.split()),
        'source_file': file_obj.name,
    }
