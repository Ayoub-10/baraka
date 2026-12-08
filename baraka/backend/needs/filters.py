import django_filters

from common.choices import Category, Urgency

from .models import Need


class NeedFilter(django_filters.FilterSet):
    """Filtres FP4 : catégorie, zone (wilaya), urgence, statut."""

    category = django_filters.MultipleChoiceFilter(choices=Category.choices)
    urgency = django_filters.MultipleChoiceFilter(choices=Urgency.choices)
    status = django_filters.MultipleChoiceFilter(choices=Need.Status.choices)
    wilaya = django_filters.CharFilter()
    mine = django_filters.BooleanFilter(method="filter_mine")
    open = django_filters.BooleanFilter(method="filter_open")

    class Meta:
        model = Need
        fields = ("category", "urgency", "status", "wilaya", "commune")

    def filter_mine(self, queryset, name, value):
        user = self.request.user
        if value and user.is_authenticated:
            return queryset.filter(beneficiary=user)
        return queryset

    def filter_open(self, queryset, name, value):
        if value:
            return queryset.filter(status__in=Need.OPEN_STATUSES)
        return queryset
