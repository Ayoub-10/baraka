import django_filters
from django.db.models import F

from common.choices import Category

from .models import Donation


class DonationFilter(django_filters.FilterSet):
    category = django_filters.MultipleChoiceFilter(choices=Category.choices)
    status = django_filters.MultipleChoiceFilter(choices=Donation.Status.choices)
    wilaya = django_filters.CharFilter()
    mine = django_filters.BooleanFilter(method="filter_mine")
    available = django_filters.BooleanFilter(method="filter_available")

    class Meta:
        model = Donation
        fields = ("category", "status", "wilaya", "commune", "availability")

    def filter_mine(self, queryset, name, value):
        user = self.request.user
        if value and user.is_authenticated:
            return queryset.filter(donor=user)
        return queryset

    def filter_available(self, queryset, name, value):
        if value:
            return queryset.filter(
                status__in=Donation.OPEN_STATUSES, quantity_reserved__lt=F("quantity")
            )
        return queryset
