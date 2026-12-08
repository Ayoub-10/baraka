from rest_framework.pagination import PageNumberPagination


class StandardPagination(PageNumberPagination):
    """Pagination obligatoire sur les listes (FC5 : pages légères)."""

    page_size = 20
    page_size_query_param = "page_size"
    max_page_size = 100
