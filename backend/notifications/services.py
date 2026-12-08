"""Création des notifications (synchrone en V1, Celery possible plus tard)."""
import logging

from django.conf import settings
from django.core.mail import send_mail

from .models import Notification

logger = logging.getLogger(__name__)

EMAIL_SUBJECTS = {
    "need_validated": "Votre besoin a été validé",
    "need_rejected": "Votre besoin n'a pas été validé",
    "need_covered": "Votre besoin est couvert",
    "need_closed": "Votre besoin est clôturé",
    "match_proposed": "Nouvelle proposition de mise en relation",
    "match_accepted": "Mise en relation acceptée",
    "match_refused": "Mise en relation refusée",
    "donation_reserved": "Votre don a été réservé",
    "donation_collected": "Votre don a été collecté",
    "donation_distributed": "Votre don a été distribué",
    "operation_planned": "Une opération a été planifiée",
    "operation_updated": "Une opération a été mise à jour",
    "association_validated": "Votre association est validée",
    "association_revoked": "La validation de votre association a été retirée",
    "content_hidden": "Un de vos contenus a été masqué",
}


def notify(recipients, kind, params=None, link="", exclude=None):
    """Crée une notification pour chaque destinataire (sans doublon, sans l'auteur)."""
    params = params or {}
    seen = set()
    created = []
    for user in recipients:
        if user is None or user.pk in seen or (exclude is not None and user.pk == exclude.pk):
            continue
        seen.add(user.pk)
        created.append(Notification(recipient=user, kind=kind, params=params, link=link))
    Notification.objects.bulk_create(created)

    if getattr(settings, "EMAIL_NOTIFICATIONS_ENABLED", False):
        for notification in created:
            _send_email(notification)
    return created


def _send_email(notification):
    user = notification.recipient
    if not user.email:
        return
    subject = f"[Baraka] {EMAIL_SUBJECTS.get(notification.kind, 'Notification')}"
    title = notification.params.get("title", "")
    url = f"{settings.FRONTEND_URL}{notification.link}" if notification.link else settings.FRONTEND_URL
    body = f"Bonjour,\n\n{subject[9:]}{f' : {title}' if title else ''}.\n\nConsultez Baraka : {url}\n"
    try:
        send_mail(subject, body, settings.DEFAULT_FROM_EMAIL, [user.email], fail_silently=False)
    except Exception:  # l'e-mail est optionnel : son échec ne bloque pas l'opération
        logger.exception("Échec d'envoi de l'e-mail de notification %s", notification.pk)
