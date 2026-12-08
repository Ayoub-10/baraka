"""Indicateurs agrégés par l'ORM (FP10) — aucune donnée personnelle n'est exposée."""
from django.db.models import Count, Q, Sum
from django.utils import timezone

from accounts.models import AssociationProfile, User
from donations.models import Donation
from needs.models import Need
from operations.models import Match, Operation

LEVELS = [(0, "member"), (500, "benefactor"), (2000, "ambassador"), (5000, "pillar")]
POINTS = {"distributed_donation": 120, "operation": 80, "profile_complete": 40}


def by_status(qs, field="status"):
    return {row[field]: row["n"] for row in qs.values(field).annotate(n=Count("id")).order_by()}


def impact_points(user):
    """Jetons Baraka : reconnaissance symbolique calculée à partir des actions tracées."""
    points = 0
    if user.phone and user.wilaya:
        points += POINTS["profile_complete"]
    distributed = Match.objects.filter(donation__donor=user, status="accepted", stage="distributed").count()
    points += distributed * POINTS["distributed_donation"]
    completed_ops = Operation.objects.filter(status="completed").filter(
        Q(volunteers=user) | Q(association=user)
    ).distinct().count()
    points += completed_ops * POINTS["operation"]

    level, next_threshold = LEVELS[0][1], None
    for index, (threshold, name) in enumerate(LEVELS):
        if points >= threshold:
            level = name
            next_threshold = LEVELS[index + 1][0] if index + 1 < len(LEVELS) else None
    next_level = None
    if next_threshold is not None:
        next_level = next(name for t, name in LEVELS if t == next_threshold)
    return {
        "points": points,
        "level": level,
        "next_level": next_level,
        "next_threshold": next_threshold,
        "rules": POINTS,
    }


def user_summary(user):
    now = timezone.now()
    data = {"role": user.role}
    if user.role in ("donor", "association"):
        mine = Donation.objects.filter(donor=user)
        accepted = Match.objects.filter(donation__donor=user, status="accepted")
        data["donations"] = {
            "total": mine.exclude(status="cancelled").count(),
            "by_status": by_status(mine),
            "this_month": mine.filter(created_at__year=now.year, created_at__month=now.month).count(),
            "families_helped": accepted.filter(stage="distributed").values("need_id").distinct().count(),
            "wilayas_reached": accepted.values("need__wilaya").distinct().count(),
            "in_progress": accepted.exclude(stage="distributed").count(),
            "pending_proposals": Match.objects.filter(donation__donor=user, status="proposed").count(),
        }
        next_op = (
            Operation.objects.filter(matches__donation__donor=user, status__in=Operation.ACTIVE_STATUSES,
                                     scheduled_at__gte=now)
            .order_by("scheduled_at").values("id", "title", "scheduled_at", "type").first()
        )
        data["next_operation"] = next_op
    if user.role == "beneficiary":
        mine = Need.objects.filter(beneficiary=user)
        received = Match.objects.filter(need__beneficiary=user, status="accepted", stage="distributed")
        data["needs"] = {
            "total": mine.count(),
            "by_status": by_status(mine),
            "open": mine.filter(status__in=Need.OPEN_STATUSES).count(),
            "items_received": received.aggregate(n=Sum("quantity"))["n"] or 0,
            "pending_proposals": Match.objects.filter(
                need__beneficiary=user, status="proposed"
            ).exclude(proposed_by=user).count(),
        }
    if user.role == "association":
        profile = getattr(user, "association_profile", None)
        ops = Operation.objects.filter(association=user)
        data["association"] = {
            "is_validated": bool(profile and profile.is_validated),
            "needs_to_validate": Need.objects.filter(status="declared", is_hidden=False).count(),
            "needs_validated": Need.objects.filter(validated_by=user).exclude(status="rejected").count(),
            "pending_matches": Match.objects.filter(status="proposed").count(),
            "ready_for_collection": Match.objects.filter(status="accepted", stage="reserved").count(),
            "ready_for_distribution": Match.objects.filter(status="accepted", stage="collected").count(),
            "operations": by_status(ops),
        }
    if user.role == "volunteer":
        joined = Operation.objects.filter(volunteers=user)
        data["volunteer"] = {
            "joined": joined.count(),
            "upcoming": joined.filter(status__in=Operation.ACTIVE_STATUSES).count(),
            "completed": joined.filter(status="completed").count(),
            "open_operations": Operation.objects.filter(status="planned", scheduled_at__gte=now).count(),
        }
    if user.role == "admin":
        data["admin"] = admin_stats()["totals"]
    data["impact"] = impact_points(user)
    return data


def public_stats():
    distributed = Match.objects.filter(status="accepted", stage="distributed")
    return {
        "associations_validated": AssociationProfile.objects.filter(is_validated=True).count(),
        "members": User.objects.filter(is_active=True).count(),
        "active_wilayas": Need.objects.filter(status__in=Need.PUBLIC_STATUSES).values("wilaya").distinct().count(),
        "needs_published": Need.objects.filter(status__in=Need.PUBLIC_STATUSES, is_hidden=False).count(),
        "needs_covered": Need.objects.filter(status__in=("covered", "closed")).count(),
        "donations_distributed": distributed.values("donation_id").distinct().count(),
        "items_distributed": distributed.aggregate(n=Sum("quantity"))["n"] or 0,
    }


def admin_stats():
    needs = Need.objects.all()
    donations = Donation.objects.all()
    return {
        "totals": {
            "users": User.objects.count(),
            "users_active": User.objects.filter(is_active=True).count(),
            "associations_pending": AssociationProfile.objects.filter(is_validated=False).count(),
            "associations_validated": AssociationProfile.objects.filter(is_validated=True).count(),
            "needs_active": needs.filter(status__in=Need.OPEN_STATUSES).count(),
            "needs_to_validate": needs.filter(status="declared").count(),
            "donations_distributed": donations.filter(status="distributed").count(),
            "hidden_contents": needs.filter(is_hidden=True).count() + donations.filter(is_hidden=True).count(),
        },
        "users_by_role": by_status(User.objects.all(), "role"),
        "needs_by_status": by_status(needs),
        "needs_by_category": by_status(needs, "category"),
        "needs_by_urgency": by_status(needs.filter(status__in=Need.OPEN_STATUSES), "urgency"),
        "donations_by_status": by_status(donations),
        "donations_by_category": by_status(donations, "category"),
        "matches_by_status": by_status(Match.objects.all()),
        "operations_by_status": by_status(Operation.objects.all()),
        "operations_by_type": by_status(Operation.objects.all(), "type"),
        "needs_by_wilaya": [
            {"wilaya": row["wilaya"], "n": row["n"]}
            for row in needs.values("wilaya").annotate(n=Count("id")).order_by("-n")[:10]
        ],
    }
