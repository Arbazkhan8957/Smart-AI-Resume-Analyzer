import re
from typing import Dict, List, Any, Optional


class JobPortal:
    def __init__(self):
        self.portal_configs = [
            {
                'name': 'LinkedIn',
                'url_template': 'https://www.linkedin.com/jobs/search/?keywords={}&location={}&f_E={}',
                'color': '#0A66C2',
                'icon': 'fab fa-linkedin',
                'tag': 'Global Network',
            },
            {
                'name': 'Naukri',
                'url_template': 'https://www.naukri.com/{}-jobs-in-{}?experience={}',
                'color': '#FF7555',
                'icon': 'fas fa-building',
                'tag': 'India Enterprise',
            },
            {
                'name': 'Indeed',
                'url_template': 'https://in.indeed.com/jobs?q={}&l={}&explvl={}',
                'color': '#003A9B',
                'icon': 'fas fa-magnifying-glass-dollar',
                'tag': 'Global Aggregator',
            },
            {
                'name': 'Foundit',
                'url_template': 'https://www.foundit.in/srp/results?query={}&locations={}',
                'color': '#5D3FD3',
                'icon': 'fas fa-globe',
                'tag': 'APAC Talent Hub',
            },
            {
                'name': 'Instahyre',
                'url_template': 'https://www.instahyre.com/{}-jobs-in-{}',
                'color': '#059669',
                'icon': 'fas fa-user-tie',
                'tag': 'Curated Tech Hiring',
            },
            {
                'name': 'Wellfound',
                'url_template': 'https://wellfound.com/jobs?q={}&l={}',
                'color': '#E11D48',
                'icon': 'fas fa-rocket',
                'tag': 'Startups & Product',
            },
            {
                'name': 'Glassdoor',
                'url_template': 'https://www.glassdoor.co.in/Job/jobs.htm?sc.keyword={}&locKeyword={}',
                'color': '#0CAA41',
                'icon': 'fas fa-star-half-stroke',
                'tag': 'Reviews & Salaries',
            },
            {
                'name': 'Internshala',
                'url_template': 'https://internshala.com/jobs/keywords-{}/location-{}',
                'color': '#0284C7',
                'icon': 'fas fa-laptop-code',
                'tag': 'Early Career & Devs',
            },
            {
                'name': 'FreshersWorld',
                'url_template': 'https://www.freshersworld.com/jobs/jobsearch/{}-jobs-in-{}',
                'color': '#D97706',
                'icon': 'fas fa-graduation-cap',
                'tag': 'Entry & Campus',
            },
            {
                'name': 'TimesJobs',
                'url_template': 'https://www.timesjobs.com/candidate/job-search.html?searchType=personalizedSearch&from=submit&txtKeywords={}&txtLocation={}',
                'color': '#BE185D',
                'icon': 'fas fa-briefcase',
                'tag': 'Corporate Roles',
            },
        ]

    def format_title(self, title: str, portal_name: str) -> str:
        clean = title.strip()
        if portal_name in ('Foundit', 'Wellfound', 'Glassdoor'):
            return clean.replace(' ', '+')
        elif portal_name == 'Naukri':
            t = clean.lower()
            t = t.replace('developer', '').replace('engineer', '').strip()
            t = re.sub(r'\s+', '-', t).strip('-')
            return t or 'jobs'
        elif portal_name in ('FreshersWorld', 'Instahyre', 'Internshala'):
            t = clean.lower()
            t = re.sub(r'[^a-z0-9\s]+', ' ', t)
            t = re.sub(r'\s+', '-', t).strip('-')
            return t or 'software'
        else:  # LinkedIn, Indeed, TimesJobs
            return clean.replace(' ', '%20')

    def format_location(self, location: str, portal_name: str) -> str:
        loc = location.strip() if location and location.strip() else 'India'
        if portal_name in ('Foundit', 'Wellfound', 'Glassdoor'):
            return loc.replace(' ', '+')
        elif portal_name in ('FreshersWorld', 'Instahyre', 'Naukri', 'Internshala'):
            t = loc.lower()
            t = re.sub(r'[^a-z0-9\s]+', ' ', t)
            t = re.sub(r'\s+', '-', t).strip('-')
            return t or 'india'
        else:  # LinkedIn, Indeed, TimesJobs
            return loc.replace(' ', '%20')

    def get_experience_param(self, portal_name: str, exp_level: Optional[str]) -> str:
        exp = (exp_level or 'all').lower()
        if exp in ('all', 'all levels', ''):
            return 'entry_level' if portal_name == 'Indeed' else ''

        if portal_name == 'Foundit':
            ranges = {
                'fresher': '&experienceRanges=0~0',
                '0-1 years': '&experienceRanges=0~1',
                '1-3 years': '&experienceRanges=1~3',
                '3-5 years': '&experienceRanges=3~5',
                '5-7 years': '&experienceRanges=5~7',
                '7-10 years': '&experienceRanges=7~10',
                '10+ years': '&experienceRanges=10~50',
            }
            return ranges.get(exp, '')

        if portal_name == 'Naukri':
            ranges = {
                'fresher': '0',
                '0-1 years': '0-1',
                '1-3 years': '1-3',
                '3-5 years': '3-5',
                '5-7 years': '5-7',
                '7-10 years': '7-10',
                '10+ years': '10-50',
            }
            return ranges.get(exp, '')

        if portal_name == 'LinkedIn':
            if exp in ('fresher', '0-1 years'):
                return '1'
            if exp in ('1-3 years', '3-5 years'):
                return '2'
            if exp in ('5-7 years', '7-10 years'):
                return '3'
            if exp in ('10+ years', '7+ years'):
                return '4'
            return ''

        if portal_name == 'Indeed':
            if exp in ('fresher', '0-1 years'):
                return 'entry_level'
            if exp in ('1-3 years', '3-5 years'):
                return 'mid_level'
            return 'senior_level'

        return ''

    def _job_type_query_suffix(self, portal_name: str, job_type: Optional[str]) -> str:
        jt = (job_type or '').strip().lower()
        if not jt or jt in ('all', 'all types'):
            return ''

        if portal_name == 'LinkedIn':
            if jt == 'remote':
                return '&f_WT=2'
            mapping = {'full time': 'F', 'part time': 'P', 'contract': 'C', 'internship': 'I'}
            code = mapping.get(jt)
            return f'&f_JT={code}' if code else ''

        if portal_name == 'Indeed':
            if jt == 'remote':
                return '&remotejob=032b3046-06a3-4876-8dfd-474eb5e7ed11'
            mapping = {'full time': 'fulltime', 'part time': 'parttime', 'contract': 'contract', 'internship': 'internship'}
            code = mapping.get(jt)
            return f'&jt={code}' if code else ''

        if portal_name == 'Foundit' and jt == 'remote':
            return '&jobTypes=Work%20From%20Home'

        if portal_name == 'Wellfound' and jt == 'remote':
            return '&remote=true'

        return ''

    def search_jobs(
        self,
        job_title: str,
        location: str = 'India',
        experience: Optional[str] = None,
        salary_range: Optional[str] = None,
        job_type: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        if not job_title or not job_title.strip():
            return []

        results: List[Dict[str, Any]] = []
        clean_title = job_title.strip()
        loc_display = location.strip() if location and location.strip() else 'India'
        active_filters = [
            f for f in (
                experience if experience and 'All' not in experience else None,
                salary_range if salary_range and 'All' not in salary_range else None,
                job_type if job_type and 'All' not in job_type else None,
            ) if f
        ]

        for p in self.portal_configs:
            name = p['name']
            t_fmt = self.format_title(clean_title, name)
            l_fmt = self.format_location(loc_display, name)
            exp_param = self.get_experience_param(name, experience)
            jt_suffix = self._job_type_query_suffix(name, job_type)

            if name == 'LinkedIn':
                url = p['url_template'].format(t_fmt, l_fmt, exp_param) + jt_suffix
            elif name == 'Naukri':
                url = p['url_template'].format(t_fmt, l_fmt, exp_param)
            elif name == 'Indeed':
                url = p['url_template'].format(t_fmt, l_fmt, exp_param) + jt_suffix
            elif name == 'Foundit':
                url = p['url_template'].format(t_fmt, l_fmt) + exp_param + jt_suffix
            elif name == 'Wellfound':
                url = p['url_template'].format(t_fmt, l_fmt) + jt_suffix
            elif name in ('FreshersWorld', 'TimesJobs', 'Instahyre', 'Glassdoor', 'Internshala'):
                url = p['url_template'].format(t_fmt, l_fmt)
            else:
                url = '#'

            results.append({
                'portal': name,
                'icon': p['icon'],
                'color': p['color'],
                'tag': p.get('tag', 'Job Portal'),
                'title': f"{clean_title} jobs in {loc_display}",
                'location': loc_display,
                'filters_applied': active_filters,
                'url': url,
            })

        return results
