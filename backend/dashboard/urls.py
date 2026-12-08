from django.urls import path

from .views import AdminStatsView, MySummaryView, PublicStatsView

urlpatterns = [
    path("me/summary/", MySummaryView.as_view(), name="my-summary"),
    path("stats/public/", PublicStatsView.as_view(), name="public-stats"),
    path("admin/stats/", AdminStatsView.as_view(), name="admin-stats"),
]
