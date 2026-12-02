from django.core.management.base import BaseCommand
from resume.services.webdriver_utils import setup_webdriver

class Command(BaseCommand):
    help = 'Tests and initializes Chrome and ChromeDriver for LinkedIn scraping'

    def handle(self, *args, **options):
        self.stdout.write("Initializing ChromeDriver...")
        try:
            driver = setup_webdriver()
            driver.quit()
            self.stdout.write(self.style.SUCCESS("ChromeDriver initialized successfully!"))
        except Exception as e:
            self.stdout.write(self.style.ERROR(f"Failed to initialize ChromeDriver: {e}"))
