import json
from typing import Annotated, Literal, get_args

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

CaseType = Literal["RELIC_THEFT", "POISONED_WELL", "FORGED_DEED", "SABOTAGED_BOAT"]
Resident = Literal[
    "npc_mara",
    "npc_dorin",
    "npc_ella",
    "npc_cedric",
    "npc_noah",
    "npc_harin",
    "npc_victor",
    "npc_soren",
]
Seed = Annotated[int, Field(ge=0, le=2147483647)]
Fact = Annotated[str, Field(min_length=1, max_length=256)]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, allow_inf_nan=False)


class Position(Input):
    x: float = Field(ge=0, le=31)
    y: float = Field(ge=0, le=31)


class Facing(Input):
    x: float = Field(ge=-1, le=1)
    y: float = Field(ge=-1, le=1)


class Villager(Position):
    id: Resident
    facing: Facing
    action: Literal[
        "FOLLOW_SCHEDULE",
        "SOCIALIZE",
        "INVESTIGATE_CLUE",
        "HIDE_EVIDENCE",
        "REST",
        "CONFRONT",
    ]
    memories: list[dict] = Field(max_length=16)
    route: list[Position] = Field(max_length=1024)
    nextDecision: float = Field(ge=0, le=2**31)
    lastDecision: float = Field(ge=0, le=2**31)
    lastChat: float = Field(ge=-15, le=2**31)
    fatigue: float = Field(ge=0, le=100)
    rng: int = Field(ge=0, le=2**32 - 1)


class Snapshot(Input):
    version: int = Field(ge=1, le=1)
    savedAt: int = Field(ge=0, le=2**53 - 1)
    player: Position
    clock: float = Field(ge=0, lt=1440 * 999999)
    speed: int
    elapsed: float = Field(ge=0, le=2**31 - 1)
    residents: list[Villager] = Field(min_length=8, max_length=8)
    collected: list[str] = Field(max_length=4)
    heard: list[str] = Field(max_length=16)
    interviewed: list[Resident] = Field(max_length=8)
    witnessed: list[str] = Field(max_length=3)
    positions: dict[str, dict[str, float]]
    refutations: list[dict[str, str]] = Field(max_length=16)


class Save(Input):
    seed: Seed
    case_type: CaseType
    in_game_day: int = Field(ge=1, le=999999)
    in_game_minute: int = Field(ge=0, lt=1440)
    state_json: dict

    @model_validator(mode="after")
    def check_snapshot(self):
        # The REST contract also accepts unversioned JSON objects from other clients.
        if "version" in self.state_json:
            s = Snapshot.model_validate(self.state_json)
            if tuple(n.id for n in s.residents) != get_args(Resident):
                raise ValueError("주민 목록을 확인하세요.")
            if (
                s.speed not in (0, 1, 2, 4)
                or int(s.clock // 1440) + 1 != self.in_game_day
                or int(s.clock % 1440) != self.in_game_minute
            ):
                raise ValueError("저장된 게임 시각과 진행 상태를 확인하세요.")
            for ids in (s.collected, s.heard, s.interviewed, s.witnessed):
                if len(set(ids)) != len(ids):
                    raise ValueError("저장된 항목이 중복됩니다.")
        return self

    @field_validator("state_json")
    @classmethod
    def validate_tree(cls, state):
        pending = [(state, 0)]
        while pending:
            value, depth = pending.pop()
            if depth > 48:
                raise ValueError("저장 데이터가 너무 깊습니다.")
            if isinstance(value, dict):
                if value.keys() & {"__proto__", "prototype", "constructor"}:
                    raise ValueError("허용하지 않는 속성입니다.")
                pending.extend((v, depth + 1) for v in value.values())
            elif isinstance(value, list):
                pending.extend((v, depth + 1) for v in value)
        json.dumps(state, ensure_ascii=False, allow_nan=False).encode("utf-8")
        return state


class CaseResult(Input):
    seed: Seed
    case_type: CaseType
    culprit_id: Resident
    accused_id: Resident
    solved: bool
    contradictions_found: int = Field(ge=0, le=10000)
    clues_collected: int = Field(ge=0, le=4)
    elapsed_real_sec: int = Field(ge=0, le=2**31 - 1)

    @model_validator(mode="after")
    def consistency(self):
        if self.solved != (self.culprit_id == self.accused_id):
            raise ValueError("고발 결과가 일치하지 않습니다.")
        return self

    def score(self):
        if not self.solved:
            return 0
        bonus = 50 * self.clues_collected + 110 * min(self.contradictions_found, 2)
        return max(0, 600 + bonus - self.elapsed_real_sec // 4)


class Dialogue(Input):
    npc_id: Resident
    speech_style: str = Field(min_length=1, max_length=180)
    base_line: str = Field(min_length=1, max_length=1600)
    facts: list[Fact] = Field(default_factory=list, max_length=24)
