import os
from django.core.management.base import BaseCommand
from django.contrib.auth.models import User

class Command(BaseCommand):
    help = 'Seeds the default admin user with hashed password from environment'

    def handle(self, *args, **options):
        email = os.getenv('ADMIN_EMAIL', 'admin@example.com')
        password = os.getenv('ADMIN_DEFAULT_PASSWORD', 'admin123')

        user, created = User.objects.get_or_create(username=email, defaults={'email': email})
        user.set_password(password)
        user.is_staff = True
        user.is_superuser = True
        user.save()

        if created:
            self.stdout.write(self.style.SUCCESS(f"Successfully created admin user: {email}"))
        else:
            self.stdout.write(self.style.SUCCESS(f"Successfully updated admin password for: {email}"))
        self.stdout.write(self.style.WARNING("NOTE: Remember to change your default password before deploying to production."))
