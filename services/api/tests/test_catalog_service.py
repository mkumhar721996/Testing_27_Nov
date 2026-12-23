import pytest

from app.catalog.service import search_providers
from tests.fakes import FakeStore


@pytest.fixture
def store():
    return FakeStore()


def names(result):
    return [p.name for p in result.providers]


def test_only_providers_in_category_and_postcode_are_listed(store):
    r = search_providers(store, category="cleaning", postcode="2000")
    assert sorted(names(r)) == ["Brightside", "Fresh Start", "Harbour", "Kestrel"]
    assert r.outcome == "results"
    assert all("2000" in p.postcodes for p in r.providers)
    assert search_providers(store, "cleaning", "200").providers == []  # exact, not prefix


def test_category_without_postcode_lists_the_category(store):
    r = search_providers(store, category="plumbing", postcode=None)
    assert names(r) == ["Pipe Pro"]
    assert r.outcome == "results"


def test_blank_postcode_is_no_address_filter_and_never_no_coverage(store):
    r = search_providers(store, category="cleaning", postcode="  ")
    assert len(r.providers) == 4
    assert r.outcome == "results"


def test_postcode_is_trimmed(store):
    assert search_providers(store, "cleaning", " 2000 ").postcode == "2000"


def test_default_sort_is_rating_desc_unrated_last_ties_by_name(store):
    r = search_providers(store, "cleaning", "2000")
    assert names(r) == ["Harbour", "Brightside", "Kestrel", "Fresh Start"]


def test_price_sort_is_lowest_first(store):
    r = search_providers(store, "cleaning", "2000", sort="price")
    assert [p.price_cents for p in r.providers] == sorted(p.price_cents for p in r.providers)
    assert r.providers[0].name == "Fresh Start"


def test_covered_postcode_without_match_is_no_results(store):
    assert search_providers(store, "plumbing", "2000").outcome == "no_results"


def test_uncovered_postcode_is_no_coverage_never_no_results(store):
    r = search_providers(store, "cleaning", "4650")
    assert r.outcome == "no_coverage"
    assert r.outcome != "no_results"
    assert r.providers == []
