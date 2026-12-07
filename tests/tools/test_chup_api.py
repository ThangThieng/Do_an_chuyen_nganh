"""E2.05 – so JSON API với mốc: phát hiện mọi khác biệt ngoài các khóa cho phép."""
from __future__ import annotations

from tools.chup_api import VOLATILE, diff, normalize


def _diff(a, b, allowed=()):
    found: list[str] = []
    diff(a, b, "x", set(allowed), found)
    return found


def test_normalize_drops_volatile_keys_deeply():
    data = {"data_updated_at": 1, "a": {"generated_at": 2, "b": [{"jobs": [], "c": 3}]}}
    assert normalize(data, VOLATILE) == {"a": {"b": [{"c": 3}]}}


def test_detects_value_added_removed_and_length():
    assert _diff({"a": 1}, {"a": 2}) == ["x.a: 1 -> 2"]
    assert _diff({"a": 1}, {"a": 1, "b": 2}) == ["x.b: thêm"]
    assert _diff({"a": [1, 2]}, {"a": [1]}) == ["x.a: số phần tử 2 -> 1"]


def test_allowed_keys_ignored_at_any_depth():
    assert _diff({"s": {"criteria": 1, "v": 1}}, {"s": {"criteria": 9, "v": 1}}, ["criteria"]) == []
    assert _diff({"s": {"v": 1}}, {"s": {"v": 1, "criteria": {}}}, ["criteria"]) == []
