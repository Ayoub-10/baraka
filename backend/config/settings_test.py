"""Réglages de test : SQLite en mémoire par défaut, PostgreSQL si TEST_DB=postgres (CI)."""
import os

from .settings import *  # noqa: F401,F403

if os.environ.get("TEST_DB") != "postgres":
    DATABASES = {"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}}

SECRET_KEY = "test-secret-key-long-enough-for-hs256-signing"
PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]
EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"
SECURE_SSL_REDIRECT = False
REST_FRAMEWORK = {**REST_FRAMEWORK, "DEFAULT_THROTTLE_RATES": {"auth": "1000/min"}}  # noqa: F405

# Pas de fichiers statiques collectés pendant les tests : WhiteNoise est inutile ici.
MIDDLEWARE = [m for m in MIDDLEWARE if "whitenoise" not in m]  # noqa: F405
