"""E1.01 – bộ so bất biến phát hiện đúng mọi loại thay đổi (kiểm trên dữ liệu trong bộ nhớ, không cần CSDL)."""
from __future__ import annotations

import copy

from tools.kiem_tra_bat_bien import compare, env_problems, load, save

BASE = {
    "risk": [["2026-11-12", "1", "10", "RED", "30", "0", "2", "0", "1"],
             ["2026-11-12", "1", "11", "GREEN", "0", "0", "0", "0", "1"]],
    "progress": [["2026-11-12", "1", "1", "0", "1"]],
    "rules": [["1", "GLOBAL", "", "1", "v1.1", "DEFAULT", "{}", "True"]],
    "levels": {"GREEN": 1, "RED": 1},
    "moodle": {"mdl_user": {"rows": 2, "checksum": "abc"}},
}


def test_no_change_passes():
    assert compare(BASE, copy.deepcopy(BASE)) == []


def test_detects_risk_level_change():
    cur = copy.deepcopy(BASE)
    cur["risk"][0][3] = "YELLOW"
    problems = compare(BASE, cur)
    assert any(p.startswith("risk: 1 dòng") for p in problems)


def test_detects_removed_row_progress_rules_and_moodle():
    cur = copy.deepcopy(BASE)
    cur["risk"].pop()
    cur["progress"][0][2] = "2"
    cur["rules"][0][7] = "False"
    cur["moodle"]["mdl_user"]["checksum"] = "xyz"
    cur["levels"] = {"RED": 1}
    joined = " ".join(compare(BASE, cur))
    for needle in ("risk: 1 dòng", "progress: 1 dòng", "risk_rule_set", "moodle mdl_user", "Số lượt theo mức"):
        assert needle in joined


def test_save_load_roundtrip(tmp_path):
    save("t", BASE, tmp_path)
    assert compare(BASE, load("t", tmp_path)) == []


def test_env_problems(monkeypatch):
    monkeypatch.setenv("LMS_AS_OF", "2026-11-12T15:00:00+07:00")
    monkeypatch.delenv("MESSAGING_ALLOW_LIVE", raising=False)
    assert env_problems() == []
    monkeypatch.setenv("MESSAGING_ALLOW_LIVE", "true")
    monkeypatch.setenv("LMS_AS_OF", "")
    assert len(env_problems()) == 2
