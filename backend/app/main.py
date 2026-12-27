"""Optional local save slots, case history and dialogue for EchoVale."""

import json
import sqlite3
from contextlib import asynccontextmanager
from typing import Annotated

from fastapi import FastAPI, HTTPException, Path, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.middleware.trustedhost import TrustedHostMiddleware

from . import ollama_bridge
from .database import connection, init_db
from .models import CaseResult, Dialogue, Save

Slot = Annotated[int, Path(ge=1, le=3)]
ORIGINS = [
    f"http://{host}:{port}"
    for port in (5103, 8104)
    for host in ("127.0.0.1", "localhost")
]


@asynccontextmanager
async def lifespan(_):
    init_db()
    yield


class BoundedJSON:
    """Limit actual ASGI bytes and reject malformed JSON before request validation."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["method"] not in {"PUT", "POST"}:
            return await self.app(scope, receive, send)
        request = Request(scope, receive)
        if request.headers.get("origin") not in (*ORIGINS, None):
            return await JSONResponse(
                {"detail": "로컬 게임에서만 저장할 수 있습니다."}, 403
            )(scope, receive, send)
        limit = 512 * 1024 if scope["path"].startswith("/api/saves/") else 32 * 1024
        oversized = JSONResponse({"detail": "요청 크기를 줄여 주세요."}, 413)
        try:
            if int(request.headers.get("content-length", 0)) > limit:
                return await oversized(scope, receive, send)
            data = bytearray()
            while True:
                event = await receive()
                if event["type"] == "http.disconnect":
                    return
                chunk = event.get("body", b"")
                if len(data) + len(chunk) > limit:
                    return await oversized(scope, receive, send)
                data.extend(chunk)
                if not event.get("more_body"):
                    break
            decoded = json.loads(data.decode("utf-8"))
            json.dumps(decoded, ensure_ascii=False, allow_nan=False).encode()
        except (ValueError, RecursionError, OverflowError):
            return await JSONResponse(
                {"detail": "유효한 UTF-8 JSON이 필요합니다."}, 422
            )(scope, receive, send)

        async def replay():
            return {"type": "http.request", "body": bytes(data), "more_body": False}

        return await self.app(scope, replay, send)


app = FastAPI(title="EchoVale", lifespan=lifespan)
app.add_middleware(BoundedJSON)
app.add_middleware(
    TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost", "testserver"]
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=ORIGINS,
    allow_methods=["GET", "PUT", "POST"],
    allow_headers=["content-type"],
)


@app.exception_handler(RequestValidationError)
async def invalid(request, exc):
    return JSONResponse({"detail": "입력 형식이나 값의 범위를 확인하세요."}, 422)


@app.exception_handler(sqlite3.Error)
async def storage_error(request, exc):
    return JSONResponse({"detail": "저장소를 사용할 수 없습니다."}, 503)


@app.get("/api/health")
async def health():
    return {"status": "ok", "ollama_available": await ollama_bridge.available()}


@app.get("/api/saves")
def slots():
    with connection() as db:
        return {
            "slots": [
                dict(row)
                for row in db.execute(
                    "SELECT slot_id,seed,case_type,in_game_day,in_game_minute,updated_at FROM save_slots ORDER BY slot_id"
                )
            ]
        }


@app.get("/api/saves/{slot_id}")
def read_save(slot_id: Slot):
    with connection() as db:
        row = db.execute(
            "SELECT * FROM save_slots WHERE slot_id=?", (slot_id,)
        ).fetchone()
    if not row:
        raise HTTPException(404, "비어 있는 슬롯입니다.")
    value = dict(row)
    try:
        value["state_json"] = json.loads(value["state_json"])
        Save.model_validate({k: value[k] for k in Save.model_fields})
    except (ValueError, TypeError, RecursionError):
        raise HTTPException(409, "저장 데이터가 손상되었습니다.") from None
    return value


@app.put("/api/saves/{slot_id}")
def write_save(slot_id: Slot, save: Save):
    state = json.dumps(
        save.state_json, ensure_ascii=False, allow_nan=False, separators=(",", ":")
    )
    with connection() as db:
        db.execute(
            """
            INSERT INTO save_slots(slot_id,seed,case_type,in_game_day,in_game_minute,state_json)
            VALUES (?,?,?,?,?,?)
            ON CONFLICT(slot_id) DO UPDATE SET
               seed=excluded.seed, case_type=excluded.case_type, in_game_day=excluded.in_game_day,
               in_game_minute=excluded.in_game_minute, state_json=excluded.state_json,
               updated_at=datetime('now')
        """,
            (
                slot_id,
                save.seed,
                save.case_type,
                save.in_game_day,
                save.in_game_minute,
                state,
            ),
        )
    return {"slot_id": slot_id, "saved": True}


@app.post("/api/cases/complete", status_code=201)
def complete(case: CaseResult):
    fields = {**case.model_dump(), "score": case.score()}
    with connection() as db:
        result = db.execute(
            """
          INSERT INTO case_records(seed,case_type,culprit_id,accused_id,solved,
            contradictions_found,clues_collected,elapsed_real_sec,score)
          VALUES (:seed,:case_type,:culprit_id,:accused_id,:solved,
            :contradictions_found,:clues_collected,:elapsed_real_sec,:score)
        """,
            fields,
        )
    return {"id": result.lastrowid, "score": fields["score"]}


@app.get("/api/cases")
def history():
    with connection() as db:
        return {
            "items": [
                dict(row)
                for row in db.execute(
                    "SELECT * FROM case_records ORDER BY id DESC LIMIT 100"
                )
            ]
        }


@app.post("/api/dialogue/enhance")
async def dialogue(line: Dialogue):
    return await ollama_bridge.enhance(line)
