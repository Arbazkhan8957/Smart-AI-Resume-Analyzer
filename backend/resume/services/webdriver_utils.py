import os
import sys
import logging

logger = logging.getLogger(__name__)

def setup_webdriver():
    """Configure headless Chrome webdriver with robust fallbacks"""
    from selenium import webdriver
    from selenium.webdriver.chrome.options import Options

    options = Options()
    options.add_argument("--headless=new")
    options.add_argument("--no-sandbox")
    options.add_argument("--disable-dev-shm-usage")
    options.add_argument("--disable-gpu")
    options.add_argument("--window-size=1920,1080")
    options.add_argument("--disable-blink-features=AutomationControlled")
    options.add_argument("user-agent=Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36")

    # 1. Plain webdriver
    try:
        return webdriver.Chrome(options=options)
    except Exception as e1:
        logger.warning(f"Plain webdriver.Chrome failed: {e1}")

    # 2. webdriver-manager
    try:
        from webdriver_manager.chrome import ChromeDriverManager
        from selenium.webdriver.chrome.service import Service
        service = Service(ChromeDriverManager().install())
        return webdriver.Chrome(service=service, options=options)
    except Exception as e2:
        logger.warning(f"webdriver_manager failed: {e2}")

    raise RuntimeError("Failed to initialize Chrome webdriver. Please make sure Chrome is installed.")
