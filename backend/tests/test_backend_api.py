import asyncio
import json
from concurrent.futures import ThreadPoolExecutor

import httpx
import pytest
from fastapi.testclient import TestClient

from app import ollama_bridge as bridge
from app.database import connection
from app.main import app

SAVE = {
    "seed": 1001,
    "case_type": "RELIC_THEFT",
    "in_game_day": 1,
    "in_game_minute": 540,
    "state_json": {"player": {"x": 15}, "title": "인장의 행방"},
}
RESULT = {
    "seed": 1024,
    "case_type": "RELIC_THEFT",
    "culprit_id": "npc_harin",
    "accused_id": "npc_harin",
    "solved": True,
    "contradictions_found": 2,
    "clues_collected": 4,
    "elapsed_real_sec": 320,
}
DIALOGUE = {
    "npc_id": "npc_mara",
    "speech_style": "다정한 해요체",
    "base_line": "광장에서 봤어요.",
    "facts": ["광장"],
}


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("ECHOVALE_DB_PATH", str(tmp_path / "saves.db"))
    monkeypatch.delenv("ECHOVALE_OLLAMA_MODEL", raising=False)
    with TestClient(app) as session:
        yield session


def test_slot_lifecycle(client):
    assert client.get("/api/saves").json() == {"slots": []}
    assert client.get("/api/saves/1").status_code == 404
    for i in range(1, 4):
        assert client.put(f"/api/saves/{i}", json=SAVE).json() == {
            "saved": True,
            "slot_id": i,
        }
    assert client.put("/api/saves/1", json={**SAVE, "seed": 11}).is_success
    slots = client.get("/api/saves").json()["slots"]
    assert [s["seed"] for s in slots] == [11, 1001, 1001]
    assert "state_json" not in slots[0]
    assert client.get("/api/saves/1").json()["state_json"] == SAVE["state_json"]
    assert "인장의 행방".encode() in client.get("/api/saves/2").content


@pytest.mark.parametrize(
    "url,patch",
    [
        ("/api/saves/4", {}),
        ("/api/saves/0", {}),
        ("/api/saves/1", {"state_json": []}),
        ("/api/saves/1", {"state_json": {"__proto__": {}}}),
        ("/api/saves/1", {"seed": True}),
        ("/api/saves/1", {"case_type": "OTHER"}),
        ("/api/saves/1", {"in_game_minute": 1440}),
    ],
)
def test_invalid_saves(client, url, patch):
    assert client.put(url, json={**SAVE, **patch}).status_code == 422
    assert not client.get("/api/saves").json()["slots"]


def test_save_size_and_origin(client):
    assert client.put("/api/saves/1", json=SAVE).is_success
    large = {**SAVE, "state_json": {"text": "한" * 180000}}
    assert client.put("/api/saves/1", json=large).status_code == 413
    assert (
        client.put(
            "/api/saves/1",
            content=iter([b" " * 300000] * 2),
            headers={"content-type": "application/json"},
        ).status_code
        == 413
    )
    assert (
        client.put(
            "/api/saves/1", content=b"{", headers={"content-type": "application/json"}
        ).status_code
        == 422
    )
    assert (
        client.put(
            "/api/saves/1", json=SAVE, headers={"Origin": "https://outside.invalid"}
        ).status_code
        == 403
    )
    assert client.get("/api/saves/1").json()["state_json"] == SAVE["state_json"]


def test_simultaneous_slot_updates_are_atomic(client):
    def store(i):
        return client.put(
            "/api/saves/2", json={**SAVE, "seed": i, "state_json": {"n": i}}
        ).status_code

    with ThreadPoolExecutor(max_workers=4) as pool:
        assert list(pool.map(store, range(8))) == [200] * 8
    entry = client.get("/api/saves/2").json()
    assert entry["state_json"]["n"] == entry["seed"]
    with connection() as db:
        assert db.execute("PRAGMA journal_mode").fetchone()[0] == "wal"
        assert db.execute("PRAGMA foreign_keys").fetchone()[0] == 1


def test_scoring_and_truth(client):
    post = lambda **change: client.post(
        "/api/cases/complete", json={**RESULT, **change}
    )
    assert post().json() == {"id": 1, "score": 940}
    assert post(accused_id="npc_mara").status_code == 422
    assert post(accused_id="npc_mara", solved=False).json()["score"] == 0
    assert post(contradictions_found=-1).status_code == 422
    assert post(elapsed_real_sec=8000).json()["score"] == 0
    assert post(clues_collected=5).status_code == 422
    with connection() as db:
        assert db.execute("SELECT count(*) FROM case_records").fetchone()[0] == 3


def test_no_network_by_default(client, monkeypatch):
    async def forbidden(*args, **kwargs):
        raise AssertionError("unexpected network request")

    monkeypatch.setattr(bridge, "_request", forbidden)
    assert client.get("/api/health").json() == {
        "status": "ok",
        "ollama_available": False,
    }
    assert (
        client.post("/api/dialogue/enhance", json=DIALOGUE).json()["text"]
        == DIALOGUE["base_line"]
    )
    assert (
        client.post(
            "/api/dialogue/enhance", json={**DIALOGUE, "url": "https://outside.invalid"}
        ).status_code
        == 422
    )


@pytest.mark.parametrize(
    "reply",
    [
        "범인은 마라입니다.",
        "숲에서 봤어요.",
        "광장에 있던 범인이에요.",
        "",
        "<script>광장</script>",
        "광장" * 800,
    ],
)
def test_fact_guard(client, monkeypatch, reply):
    monkeypatch.setenv("ECHOVALE_OLLAMA_MODEL", "test")

    async def request(path, payload=None):
        if path == "/api/tags":
            return {"models": [{"name": "test"}]}
        return {"response": reply}

    monkeypatch.setattr(bridge, "_request", request)
    assert (
        client.post("/api/dialogue/enhance", json=DIALOGUE).json()["provider"]
        == "offline"
    )


def test_fixed_loopback_and_timeout(client, monkeypatch):
    monkeypatch.setenv("ECHOVALE_OLLAMA_MODEL", "test")
    requests = []

    async def transport(self, request, **kwargs):
        requests.append(request)
        assert request.url.host == "127.0.0.1" and request.url.port == 11434
        if request.url.path == "/api/tags":
            return httpx.Response(
                200, json={"models": [{"name": "test"}]}, request=request
            )
        return httpx.Response(
            200, json={"response": "광장에서 직접 봤어요."}, request=request
        )

    monkeypatch.setattr(httpx.AsyncClient, "send", transport)
    assert client.get("/api/health").json()["ollama_available"]
    response = client.post("/api/dialogue/enhance", json=DIALOGUE)
    assert response.json() == {"text": "광장에서 직접 봤어요.", "provider": "ollama"}
    assert requests[-1].url.path == "/api/generate"

    async def stalled(*args, **kwargs):
        await asyncio.sleep(1)

    monkeypatch.setattr(bridge, "_request", stalled)
    monkeypatch.setattr(bridge, "TIMEOUT", 0.01)
    assert (
        client.post("/api/dialogue/enhance", json=DIALOGUE).json()["provider"]
        == "offline"
    )


def test_body_at_limit_and_corrupt_record(client):
    body = json.dumps(SAVE).encode()
    exact = body + b" " * (512 * 1024 - len(body))
    headers = {"content-type": "application/json"}
    assert client.put("/api/saves/1", content=exact, headers=headers).is_success
    for invalid in [
        b"\xff",
        b"[" * 1200 + b"]" * 1200,
        b'{"text":"\\ud800"}',
        b'{"id":NaN}',
    ]:
        assert (
            client.put("/api/saves/1", content=invalid, headers=headers).status_code
            == 422
        )
    with connection() as db:
        db.execute("UPDATE save_slots SET state_json='{' WHERE slot_id=1")
    assert client.get("/api/saves/1").status_code == 409
    assert client.get("/api/saves").json()["slots"][0]["seed"] == 1001


def test_rollback(client):
    assert client.put("/api/saves/2", json=SAVE).is_success
    with pytest.raises(RuntimeError), connection() as db:
        db.execute("DELETE FROM save_slots")
        raise RuntimeError()
    assert client.get("/api/saves/2").json()["state_json"] == SAVE["state_json"]


def test_corrupt_versioned_save_never_overwrites_good_slot(client):
    assert client.put("/api/saves/3", json=SAVE).is_success
    corrupt = {
        **SAVE,
        "state_json": {"version": 1, "player": {"x": 32, "y": 10}, "clock": -3},
    }
    assert client.put("/api/saves/3", json=corrupt).status_code == 422
    assert client.get("/api/saves/3").json()["state_json"] == SAVE["state_json"]


@pytest.mark.parametrize("status", [200, 307, 500])
def test_local_bridge_rejects_oversize_or_redirects(client, monkeypatch, status):
    monkeypatch.setenv("ECHOVALE_OLLAMA_MODEL", "test")
    calls = []

    async def invalid(self, request, **kw):
        calls.append(request.url.host)
        return httpx.Response(
            status,
            content=b" " * 300000,
            request=request,
            headers={"location": "https://outside.invalid"},
        )

    monkeypatch.setattr(httpx.AsyncClient, "send", invalid)
    assert (
        client.post("/api/dialogue/enhance", json=DIALOGUE).json()["provider"]
        == "offline"
    )
    assert calls == ["127.0.0.1"]
