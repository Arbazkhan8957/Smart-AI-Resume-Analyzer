import time
import re
import uuid
import threading
import logging
from typing import Dict, Any, List

logger = logging.getLogger(__name__)

# Global in-memory task registry for scraping tasks
SCRAPE_TASKS: Dict[str, Dict[str, Any]] = {}

def process_job_description(text: str) -> str:
    if not text:
        return "Description not available"
    paragraphs = text.split('\n')
    formatted = []
    known_headers = [
        'responsibilities', 'requirements', 'qualifications', 'skills', 'about the job',
        'about the role', 'about the company', 'about the team', "what you'll do", "what you'll need",
        'benefits', 'perks', 'job description', 'job summary', 'overview', 'education',
        'experience', 'required skills', 'preferred qualifications', 'key responsibilities', 'position'
    ]
    for p in paragraphs:
        clean = p.strip()
        if not clean:
            continue
        clean_lower = clean.lower()
        if any(clean_lower.startswith(h) or clean_lower == h for h in known_headers):
            formatted.append(f"\n**{clean}**\n")
        elif clean.startswith(('-', '*', '•')):
            formatted.append(f"• {clean.lstrip('-*•').strip()}")
        else:
            formatted.append(clean)
    return "\n".join(formatted)

def _run_linkedin_scrape(task_id: str, job_titles: str, location: str, job_count: int):
    task = SCRAPE_TASKS.get(task_id)
    if not task:
        return

    try:
        task['status'] = 'running'
        task['progress'] = 10
        task['step'] = "Setting up Chrome webdriver..."

        from .webdriver_utils import setup_webdriver
        driver = setup_webdriver()

        try:
            task['progress'] = 25
            task['step'] = f"Loading LinkedIn jobs page... Searching for: {job_titles} in {location}"

            titles_param = "%2C%20".join([t.strip().replace(" ", "%20") for t in job_titles.split(",") if t.strip()])
            loc_param = location.strip().replace(" ", "%20")
            search_url = f"https://in.linkedin.com/jobs/search?keywords={titles_param}&location={loc_param}&geoId=102713980&f_TPR=r604800&position=1&pageNum=0"

            driver.get(search_url)
            driver.implicitly_wait(5)
            time.sleep(2)

            task['progress'] = 45
            task['step'] = "Scraping job listings..."

            # Scroll loop
            scroll_count = min(job_count + 5, 15)
            for _ in range(scroll_count):
                try:
                    driver.execute_script("window.scrollTo(0, document.body.scrollHeight);")
                    time.sleep(1.0)
                except Exception:
                    pass

            from selenium.webdriver.common.by import By
            cards = driver.find_elements(By.CSS_SELECTOR, "div.base-card")
            job_rows = []

            for card in cards[:job_count]:
                try:
                    title_elem = card.find_element(By.CSS_SELECTOR, "h3.base-search-card__title")
                    comp_elem = card.find_element(By.CSS_SELECTOR, "h4.base-search-card__subtitle")
                    loc_elem = card.find_element(By.CSS_SELECTOR, "span.job-search-card__location")
                    link_elem = card.find_element(By.CSS_SELECTOR, "a.base-card__full-link")

                    title = title_elem.text.strip()
                    company = comp_elem.text.strip()
                    loc = loc_elem.text.strip()
                    url = link_elem.get_attribute("href")

                    job_rows.append({
                        'title': title,
                        'company': company,
                        'location': loc,
                        'url': url,
                        'description': 'Click to view full description on LinkedIn'
                    })
                except Exception:
                    continue

            task['progress'] = 80
            task['step'] = "Fetching job descriptions..."

            # Detail scraping
            for idx, job in enumerate(job_rows):
                task['step'] = f"Scraping job {idx + 1} of {len(job_rows)}..."
                try:
                    driver.get(job['url'])
                    time.sleep(1.5)
                    desc_elems = driver.find_elements(By.CSS_SELECTOR, "div.show-more-less-html__markup, div.description__text")
                    if desc_elems:
                        raw_desc = desc_elems[0].text
                        job['description'] = process_job_description(raw_desc)
                except Exception:
                    pass

            task['status'] = 'done'
            task['progress'] = 100
            task['step'] = "Complete"
            task['result'] = {
                'jobs': job_rows,
                'count': len(job_rows),
                'search_url': search_url,
                'searched_for': job_titles,
                'location': location
            }

        finally:
            try:
                driver.quit()
            except Exception:
                pass

    except Exception as e:
        logger.error(f"LinkedIn scraper error: {e}")
        task['status'] = 'failed'
        task['error'] = f"Failed to initialize Chrome webdriver or scrape listings: {str(e)}"

def start_linkedin_scraper(job_titles: str, location: str, job_count: int) -> str:
    task_id = str(uuid.uuid4())
    SCRAPE_TASKS[task_id] = {
        'status': 'pending',
        'progress': 0,
        'step': 'Task registered',
        'result': None,
        'error': None
    }
    t = threading.Thread(target=_run_linkedin_scrape, args=(task_id, job_titles, location, job_count), daemon=True)
    t.start()
    return task_id
