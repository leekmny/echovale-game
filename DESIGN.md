# 03. Echovale Game 설계서 (`echovale-game`)

외부 이미지나 오디오 파일 없이 Canvas 2D 절차적 픽셀 아트와 Web Audio 신스만으로 구동되는 2D 탑다운 자율 NPC 마을 시뮬레이션 및 절차적 추리 게임 설계서다.

---

## Section 1. Domain Research & Standards

### 1.1 고정 타임스텝 게임 루프 (Glenn Fiedler "Fix Your Timestep")
- 물리 및 AI 시뮬레이션은 `FIXED_DT = 1 / 60` (16.6667 ms) 고정 주기로 갱신한다.
- 프레임 드롭 시 나선형 지연을 막기 위해 프레임 델타 `frameTime`은 최대 `0.25 s`로 클램프하고, 렌더링은 `alpha = accumulator / FIXED_DT`로 캐릭터 좌표를 선형 보간한다.

### 1.2 자율 에이전트 아키텍처 (Utility AI + Episodic Memory)
- **A* 탐색 (Hart, Nilsson, Raphael)**: 4방향 격자(`32x32`), 휴리스틱 $h(n) = |x_n - x_g| + |y_n - y_g|$, 문 타일은 통과 가능, 타 NPC 점유 타일에는 소프트 페널티(`+3.0`)를 부여해 길막힘을 피한다.
- **Utility AI (Dave Mark)**: 각 행동 후보의 효용을 `[0.0, 1.0]` 정규화 응답 곡선(선형/로지스틱)의 가중 곱으로 산출하고 최고 효용 행동을 선택한다.
- **Episodic Memory & Gossip**: 시야각(`110°`, 반경 `6`타일, Bresenham 광선 차폐)과 청각 반경(`4`타일)으로 사건을 기억하고, 망각 곡선과 성격 기반 왜곡 확률로 NPC 간 소문을 전파한다.

### 1.3 추리 게임 논리 정합성 (Solvability Invariant)
- 모든 절차적 시드 사건은 게임 시작 전에 **Solvability Validator**를 통과해야 한다. 모순 진술, 알리바이 교차검증, 물리 단서 집합의 교집합이 정확히 1명의 범인으로 수렴함이 증명된 시드만 플레이에 투입한다.

---

## Section 2. System Architecture & Directory Tree

```mermaid
flowchart TB
    subgraph Client["Frontend: Vite + React + TypeScript (:5103)"]
        Loop["Fixed-Timestep Engine (60FPS)"]
        World["32x32 Tilemap + Dynamic Lighting + Weather"]
        Render["Procedural Pixel Atlas & Sprite Renderer"]
        Audio["Web Audio Chiptune & SFX Synth"]
        AI["A* + Utility AI + Memory/Gossip Bus"]
        Mystery["Procedural Case Generator + Solvability Validator"]
        Board["Evidence Board & Contradiction Engine"]
        Dialogue["Offline Korean Grammar Engine"]
    end

    subgraph OptionalBackend["Backend: FastAPI Save & Ollama Proxy (:8104)"]
        Saves["SQLite Save Slots & Case Stats"]
        Ollama["Optional Local Ollama Bridge (:11434, 3.5s Timeout)"]
    end

    Loop --> AI --> World --> Render
    Mystery --> AI
    Mystery --> Board
    Dialogue --> Ollama
    Board --> Saves
```

### 디렉터리 구조

```text
echovale-game/
├── DESIGN.md
├── README.md
├── LICENSE
├── AUDIT_REPORT.md
├── .gitignore
├── .gitattributes
├── .env.example
├── start.ps1
├── .github/workflows/ci.yml
├── backend/
│   ├── requirements.txt
│   ├── app/
│   │   ├── main.py                  # FastAPI (:8104), 세이브 슬롯 및 Ollama 브리지
│   │   ├── database.py              # SQLite WAL (save_slots, case_records)
│   │   ├── models.py                # Pydantic v2 스키마
│   │   └── ollama_bridge.py         # localhost:11434 헬스체크/요청/폴백 처리
│   └── tests/
│       └── test_backend_api.py
└── frontend/
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts
    └── src/
        ├── App.tsx
        ├── types/game.ts
        ├── engine/
        │   ├── loop.ts              # 60FPS 고정 타임스텝 루프
        │   ├── mapData.ts           # 32x32 타일맵 및 14개 구역/건물 좌표 정의
        │   ├── pathfinding.ts       # A* 경로탐색 + Bresenham 시야 차폐
        │   ├── lighting.ts          # 낮/노을/밤/새벽 광원 알파 마스크
        │   ├── weather.ts           # 비/안개/낙엽 파티클 시스템
        │   ├── pixelRenderer.ts     # 절차적 타일/스프라이트/지붕 페이드 렌더러
        │   └── audioSynth.ts        # Web Audio API 칩튠/효과음 합성기
        ├── simulation/
        │   ├── npcBible.ts          # NPC 8명 캐릭터 스펙, 24시간 스케줄, 8x8 관계 매트릭스
        │   ├── utilityAi.ts         # Utility AI 행동 효용 계산기
        │   ├── memoryGossip.ts      # 에피소딕 메모리, 망각, 소문 전파/왜곡 엔진
        │   ├── mysteryGenerator.ts  # 4종 사건 절차적 생성기 (시드 기반 PRNG)
        │   ├── solvabilityValidator.ts # 100% 풀이 가능성 수학적 검증기
        │   ├── contradictionEngine.ts  # 증거 제시(Present Evidence) 모순 판정
        │   └── dialogueGrammar.ts   # 오프라인 한국어 동적 대화 문법 + Ollama 연동
        ├── components/
        │   ├── GameCanvas.tsx
        │   ├── HudOverlay.tsx
        │   ├── DialogueModal.tsx
        │   ├── EvidenceBoardModal.tsx
        │   ├── AccusationModal.tsx
        │   └── CaseSummaryModal.tsx
        └── __tests__/
            ├── pathfinding.test.ts
            ├── memoryGossip.test.ts
            ├── mysterySolvability.test.ts
            └── contradictionEngine.test.ts
```

---

## Section 3. Data Models & Persistence Schema

### 3.1 SQLite DDL (`backend/app/database.py`)

```sql
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS save_slots (
    slot_id INTEGER PRIMARY KEY CHECK (slot_id BETWEEN 1 AND 3),
    seed INTEGER NOT NULL,
    case_type TEXT NOT NULL CHECK (case_type IN ('RELIC_THEFT', 'POISONED_WELL', 'FORGED_DEED', 'SABOTAGED_BOAT')),
    in_game_day INTEGER NOT NULL DEFAULT 1,
    in_game_minute INTEGER NOT NULL CHECK (in_game_minute BETWEEN 0 AND 1439),
    state_json TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS case_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    seed INTEGER NOT NULL,
    case_type TEXT NOT NULL,
    culprit_id TEXT NOT NULL,
    accused_id TEXT NOT NULL,
    solved INTEGER NOT NULL CHECK (solved IN (0, 1)),
    contradictions_found INTEGER NOT NULL DEFAULT 0,
    clues_collected INTEGER NOT NULL DEFAULT 0,
    elapsed_real_sec INTEGER NOT NULL DEFAULT 0,
    score INTEGER NOT NULL DEFAULT 0,
    completed_at TEXT NOT NULL DEFAULT (datetime('now'))
);
```

### 3.2 핵심 TypeScript 인터페이스 (`frontend/src/types/game.ts`)

```typescript
export type CaseType = "RELIC_THEFT" | "POISONED_WELL" | "FORGED_DEED" | "SABOTAGED_BOAT";
export type WeatherType = "CLEAR" | "RAIN" | "FOG" | "AUTUMN_LEAVES";
export type NpcActionType =
  | "FOLLOW_SCHEDULE" | "SOCIALIZE" | "INVESTIGATE_CLUE"
  | "HIDE_EVIDENCE" | "REST" | "CONFRONT";

export interface PersonalityVector {
  honesty: number;     // 0..100
  curiosity: number;   // 0..100
  sociability: number; // 0..100
  caution: number;     // 0..100
  greed: number;       // 0..100
}

export interface EpisodicMemory {
  id: string;
  timestampMin: number;
  subjectNpcId: string;
  locationId: string;
  factKey: string;
  factValue: string;
  salience: number;          // 0.0..1.0
  strength: number;          // 0.0..1.0 (decays over time)
  source: "DIRECT_SIGHT" | "DIRECT_SOUND" | "GOSSIP";
  hopCount: number;
  distortionFlags: Array<"TIME_SHIFT" | "LOCATION_DRIFT" | "BLAME_SHIFT">;
}

export interface EvidenceNode {
  id: string;
  kind: "SUSPECT" | "CLUE" | "TESTIMONY" | "LOCATION" | "TIMELINE_EVENT";
  title: string;
  summary: string;
  factKey?: string;
  factValue?: string;
  linkedNpcId?: string;
  x: number;
  y: number;
}

export interface EvidenceEdge {
  id: string;
  fromNodeId: string;
  toNodeId: string;
  relation: "SUPPORTS" | "CONTRADICTS" | "PLACES_AT" | "OWNED_BY";
}

export interface StatementRecord {
  id: string;
  speakerNpcId: string;
  factKey: string;
  claimedValue: string;
  text: string;
  isLie: boolean;
  refuted: boolean;
}
```

---

## Section 4. Core Algorithms, Math & Domain Rules

### 4.1 32x32 타일맵 좌표 설계 (`mapData.ts`)
각 타일은 `32x32 px`이며 전체 월드는 `1024x1024 px`다. 건물 경계 안에 플레이어가 진입하면 해당 건물의 `roofAlpha`가 220ms 동안 `1.0`에서 `0.12`로 선형 감쇠해 실내 가구와 단서를 노출한다.

| 구역 ID | 명칭 | 타일 경계 `(x1, y1) ~ (x2, y2)` | 출입구 `(x, y)` | 주요 기능 / 배치 소품 |
| :--- | :--- | :---: | :---: | :--- |
| `PLAZA` | 중앙 광장 | `(12, 12) ~ (19, 19)` | 개방 | 중앙 우물 `(15,15)`, 게시판 `(13,13)`, 가로등 4기 |
| `TOWN_HALL` | 에코베일 시청 | `(12, 3) ~ (19, 9)` | `(15, 9)` | 금고 `(18,4)`, 유물 전시대 `(14,5)`, 문서 책상 |
| `INN` | 은빛 등불 여관 | `(3, 11) ~ (9, 17)` | `(9, 14)` | 주점 카운터, 벽난로, 객실 2실, 식자재 창고 |
| `FORGE` | 아이언루트 대장간 | `(22, 11) ~ (28, 16)` | `(22, 14)` | 화로(동적 주황 광원), 모루, 도구 선반 |
| `LIBRARY` | 기록보관 도서관 | `(21, 3) ~ (28, 8)` | `(24, 8)` | 고서 서가 4열, 열람실, 고문서 금고 |
| `APOTHECARY` | 브라이어 약초상 | `(3, 3) ~ (9, 8)` | `(6, 8)` | 약병 선반, 조제대, 건조 약초 다발 |
| `WOODS` | 속삭임 숲 | `(0, 0) ~ (2, 24)` 및 `(29, 0) ~ (31, 24)` | 다중 오솔길 | 자작나무/소나무, 숨겨진 바위 틈 `(1, 18)` |
| `PIER` | 안개 부두 | `(10, 26) ~ (22, 31)` | `(15, 25)` | 수면 타일(`y >= 28`), 목재 잔교, 어선 2척 `(13,29)`, `(19,29)` |
| `COTTAGE_1` | 민가 1 (마라) | `(3, 19) ~ (7, 23)` | `(5, 19)` | 침대, 일기장 탁자 |
| `COTTAGE_2` | 민가 2 (도린) | `(24, 18) ~ (28, 22)` | `(26, 18)` | 공구함, 침대 |
| `COTTAGE_3` | 민가 3 (엘라) | `(3, 25) ~ (7, 29)` | `(5, 25)` | 식물 표본함, 침대 |
| `COTTAGE_4` | 민가 4 (세드릭) | `(24, 24) ~ (28, 28)` | `(24, 26)` | 낚시 장비, 침대 |
| `COTTAGE_5` | 민가 5 (노아) | `(9, 20) ~ (12, 23)` | `(11, 20)` | 원고 뭉치, 침대 |
| `COTTAGE_6` | 민가 6 (하린) | `(19, 20) ~ (22, 23)` | `(20, 20)` | 장부 상자, 침대 |

### 4.2 절차적 픽셀 아트, 동적 광원 및 Web Audio 신스
- **타일/스프라이트 팔레트**: 잔디 `#3A5A40`/`#4A6B4F`, 돌바닥 `#64748B`/`#475569`, 목재 `#7C4A2D`/`#5C341E`, 지붕 슬레이트 `#334155`/`#1E293B`, 수면 `#1D4ED8`/`#2563EB`/`#60A5FA`(0.6초 주기 시머링). 모든 스프라이트는 `16x16` 픽셀 매트릭스를 오프스크린 캔버스에 캐싱해 2배(`32x32`) 확대 렌더링한다.
- **24시간 광원 어둡기 곡선**:
  - `07:00~17:30`: 어둠 알파 `0.00`
  - `17:30~20:00`: 노을 틴트 `#EA580C`, 어둠 알파 선형 증가 `0.00 -> 0.35`
  - `20:00~05:00`: 밤 틴트 `#0B1026`, 어둠 알파 `0.72` (가로등 반경 `96px`, 창문 `64px`, 랜턴 `88px`를 `destination-out` 방사형 그라디언트로 천공 후 `#FDE68A` `0.18` 알파 가산 블렌딩)
  - `05:00~07:00`: 새벽 틴트 `#312E81`, 어둠 알파 선형 감소 `0.72 -> 0.00`
- **Web Audio 파라미터**:
  - 배경 BGM: D 마이너 펜타토닉(`D4, F4, G4, A4, C5, D5`), 삼각파 오실레이터 + 로우패스 `900Hz`, `112 BPM`, 8마디 순환(밤에는 1옥타브 하향).
  - 효과음: 발소리(밴드패스 노이즈 `420Hz`, `35ms`), 단서 발견(사각파 아르페지오 `C5-E5-G5-C6`, 각 `70ms`), 모순 적발(톱니파 불협화음 `F#3+C4` `180ms` + 저음 임팩트 `90Hz`), 비 소리(연속 핑크 노이즈 로우패스 `1200Hz`, gain `0.06`).

### 4.3 NPC 8명 캐릭터 바이블 (`npcBible.ts`)

| ID | 이름 / 직업 | 성격 `(정직/호기심/사교/신중/탐욕)` | 거주지 / 일터 | 고유 비밀 | 말투 톤 | 24시간 스케줄 `(시간:구역)` |
| :--- | :--- | :---: | :--- | :--- | :--- | :--- |
| `npc_mara` | 마라 / 여관 주인 | `72 / 85 / 92 / 55 / 35` | `COTTAGE_1` / `INN` | 여관 부채를 갚으려 세무 장부를 일부 누락함 | 다정하고 수다스러운 해요체 | `00-06:COTTAGE_1`, `06-11:INN`, `11-13:PLAZA`, `13-22:INN`, `22-24:COTTAGE_1` |
| `npc_dorin` | 도린 / 대장장이 | `80 / 35 / 40 / 70 / 25` | `COTTAGE_2` / `FORGE` | 시청 금고 열쇠 복제 의뢰를 익명으로 받은 적 있음 | 무뚝뚝하고 짧은 하오체/반말 혼합 | `00-06:COTTAGE_2`, `06-12:FORGE`, `12-13:INN`, `13-19:FORGE`, `19-21:INN`, `21-24:COTTAGE_2` |
| `npc_ella` | 엘라 / 약초상 | `65 / 78 / 50 / 82 / 40` | `COTTAGE_3` / `APOTHECARY` | 희귀 마취 약초를 숲 외곽에서 무허가 채집함 | 차분하고 조심스러운 합쇼체 | `00-06:COTTAGE_3`, `06-08:WOODS`, `08-15:APOTHECARY`, `15-17:PLAZA`, `17-20:APOTHECARY`, `20-24:COTTAGE_3` |
| `npc_cedric` | 세드릭 / 어부 | `58 / 45 / 62 / 60 / 68` | `COTTAGE_4` / `PIER` | 야간에 항만세를 피해 외지 상인과 물물교환함 | 호탕하고 직설적인 구어체 | `00-05:COTTAGE_4`, `05-12:PIER`, `12-14:INN`, `14-18:PIER`, `18-21:INN`, `21-24:COTTAGE_4` |
| `npc_noah` | 노아 / 기록관 | `88 / 95 / 45 / 75 / 20` | `COTTAGE_5` / `LIBRARY` | 마을 초대 토지대장의 원본 분실 사실을 숨김 | 학구적이고 정확한 문어체 | `00-07:COTTAGE_5`, `07-12:LIBRARY`, `12-13:PLAZA`, `13-18:LIBRARY`, `18-20:TOWN_HALL`, `20-24:COTTAGE_5` |
| `npc_harin` | 하린 / 회계 서기 | `48 / 60 / 68 / 85 / 82` | `COTTAGE_6` / `TOWN_HALL` | 부두 개발 투자 실패로 공금 횡령 위기에 몰림 | 예의 바르지만 방어적인 존댓말 | `00-07:COTTAGE_6`, `07-12:TOWN_HALL`, `12-13:INN`, `13-18:TOWN_HALL`, `18-20:PIER`, `20-24:COTTAGE_6` |
| `npc_victor` | 빅터 / 촌장 | `55 / 50 / 80 / 90 / 70` | `TOWN_HALL` / `TOWN_HALL` | 유물 감정가를 부풀려 마을 채권을 발행함 | 권위적이고 격식 있는 합쇼체 | `00-07:TOWN_HALL`, `07-10:PLAZA`, `10-16:TOWN_HALL`, `16-18:LIBRARY`, `18-21:INN`, `21-24:TOWN_HALL` |
| `npc_soren` | 소렌 / 순찰대원 | `85 / 72 / 58 / 88 / 15` | `TOWN_HALL` / `PLAZA` | 지난 주 야간 순찰 중 잠들어 보고서를 조작함 | 단정하고 보고서식의 경어체 | `00-04:PLAZA`, `04-09:TOWN_HALL`, `09-12:PIER`, `12-14:INN`, `14-18:PLAZA`, `18-21:WOODS`, `21-24:PLAZA` |

#### 초기 8x8 관계 매트릭스 (`-100..+100`, 행이 열을 바라보는 호감도)

| From \ To | 마라 | 도린 | 엘라 | 세드릭 | 노아 | 하린 | 빅터 | 소렌 |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **마라** | 0 | +35 | +40 | +30 | +25 | -15 | +10 | +45 |
| **도린** | +30 | 0 | +20 | +40 | +15 | -30 | -25 | +35 |
| **엘라** | +45 | +15 | 0 | +10 | +55 | +5 | -20 | +20 |
| **세드릭** | +35 | +45 | +10 | 0 | -10 | -45 | -35 | -15 |
| **노아** | +20 | +10 | +60 | -5 | 0 | +15 | -40 | +30 |
| **하린** | -10 | -25 | +5 | -40 | +20 | 0 | +50 | -20 |
| **빅터** | +15 | -20 | -15 | -30 | -35 | +45 | 0 | +25 |
| **소렌** | +40 | +30 | +25 | -10 | +35 | -15 | +20 | 0 |

### 4.4 Utility AI, 기억 감쇠 및 소문 전파 수식
1. **Utility AI 6개 행동 효용**:
   - `U(FOLLOW_SCHEDULE) = 0.55 + 0.25 * (1 - isAtScheduledZone)`
   - `U(SOCIALIZE) = (sociability / 100) * 0.70 * nearbyNpcBonus * (1 - recentChatCooldown)`
   - `U(INVESTIGATE_CLUE) = (curiosity / 100) * 0.85 * nearbyAnomalyPresent`
   - `U(HIDE_EVIDENCE) = isCulprit ? (caution / 100) * 0.90 * evidenceExposureRisk : 0`
   - `U(REST) = clamp((fatigue - 60) / 40, 0, 1) * 0.95`
   - `U(CONFRONT) = (hasSuspicionMemory && affinity(self, target) < -20) ? 0.75 : 0`
2. **기억 감쇠 공식**:
   - $\lambda = 0.0008 \cdot (1.5 - \text{salience})$ (분당 감쇠율). `strength(t) = strength_0 * exp(-lambda * deltaMin)`. `strength < 0.15`이면 회상 불가.
3. **소문 전파 및 왜곡 공식**:
   - 두 NPC가 반경 2타일 이내에서 `SOCIALIZE` 실행 시 가장 높은 `salience * strength` 기억 1건을 공유한다.
   - 왜곡 발생 확률: $P_{distort} = \min(0.85, (1 - \text{honesty}/100) \cdot 0.45 + 0.10 \cdot \text{hopCount})$
   - 왜곡 발생 시 3가지 중 1개 적용:
     - `TIME_SHIFT`: 기억 시각 `±30분` 이동.
     - `LOCATION_DRIFT`: 인접 구역으로 장소 혼동.
     - `BLAME_SHIFT`: 화자와 대상의 호감도가 `-20` 미만일 때 주체를 가장 싫어하는 제3자로 오인.

### 4.5 절차적 사건 생성기 4종 및 Solvability Validator
- **4개 사건 유형**:
  1. `RELIC_THEFT`: 시청 유물 전시대에서 에코베일 인장이 사라짐.
  2. `POISONED_WELL`: 중앙 광장 우물에 수면 독초 성분이 혼입됨.
  3. `FORGED_DEED`: 시청 금고의 부두 토지문서가 위조본으로 교체됨.
  4. `SABOTAGED_BOAT`: 안개 부두 어선의 선체가 고의로 파손됨.
- **Solvability Validator (5대 불변 제약)**:
  시드 `S`로 범인, 범행 시각 `[t_start, t_end]`, 물리 단서 4개, 목격자 기억 3개, 각 NPC 진술(범인 거짓 진술 2개 포함)을 생성한 뒤 아래 5개 조건을 전부 검증한다. 하나라도 실패하면 `S + 1` 결정론적 재시도(최대 50회)를 수행한다.
  1. **동기 유일성 보조**: 범인의 비밀 또는 관계 매트릭스(`affinity <= -15` 또는 `greed >= 60`)가 사건 유형과 일치.
  2. **기회 분리**: 범인은 `[t_start, t_end]`에 범행 구역 접근 가능하며, 무고한 NPC 최소 4명은 상호 목격 알리바이로 배제됨.
  3. **물리 단서 교집합**: 접근 가능한 맵 타일에 배치된 물리 단서 중 최소 2개가 범인 고유 특성(직업 도구, 소지품, 신발 자국)과 일치하며 후보군을 3명 이하로 압축.
  4. **모순 쌍 확보**: 범인의 거짓 진술(`isLie == true`)을 반박할 수 있는 수집 가능 단서 또는 왜곡 없는(`distortionFlags.length == 0`) 목격 진술 쌍이 최소 2쌍 존재.
  5. **유일해 증명**: `candidates = filter(motive_or_opportunity) ∩ filter(physical_clues) ∩ filter(contradiction_targets)`의 원소 수가 정확히 `1`이고 그 원소가 `culpritId`와 일치.

### 4.6 증거 제시(Present Evidence) 모순 판정 및 오프라인 대화 문법
- **모순 판정**: 플레이어가 NPC의 진술 `S`에 대해 증거 보드 항목 `E`를 제시하면 `E.factKey === S.factKey && E.factValue !== S.claimedValue`를 검사한다. 일치하면 `S.refuted = true`, NPC `composure -= 45`, `contradictionsFound += 1`을 적용하고 `composure <= 10`이면 핵심 자백/숨긴 비밀 진술을 해금한다.
- **오프라인 대화 문법**: 각 NPC의 `speechStyle`, 현재 `composure`, 질문 주제(`alibi`, `gossip`, `clue`, `secret`)를 슬롯 템플릿에 결합해 자연스러운 한국어 대사를 생성한다. Ollama(`http://127.0.0.1:11434`)가 활성화되어 있으면 백엔드 프록시(`:8104`)를 통해 동일 사실 제약(`must_include_facts`, `forbid_spoiler`) 아래 대사를 풍성하게 재작성하며, `3.5s` 초과 또는 오류 시 즉시 오프라인 문법 결과를 사용한다.

---

## Section 5. API / CLI / MCP Interface Contract

### 5.1 선택적 로컬 백엔드 API (`http://127.0.0.1:8104`)

| Method | Endpoint | 요청 | 응답 | 에러 |
| :--- | :--- | :--- | :--- | :---: |
| `GET` | `/api/health` | 없음 | `{"status":"ok","ollama_available":false}` | `500` |
| `GET` | `/api/saves` | 없음 | `{"slots":[{"slot_id":1,"seed":1024,"case_type":"RELIC_THEFT","updated_at":"..."}]}` | `500` |
| `PUT` | `/api/saves/{slot_id}` | `{"seed":1024,"case_type":"RELIC_THEFT","in_game_day":1,"in_game_minute":540,"state_json":{...}}` | `{"slot_id":1,"saved":true}` | `422` |
| `POST` | `/api/cases/complete` | `{"seed":1024,"case_type":"RELIC_THEFT","culprit_id":"npc_harin","accused_id":"npc_harin","solved":true,"contradictions_found":2,"clues_collected":4,"elapsed_real_sec":320}` | `201 {"id":1,"score":940}` | `422` |
| `POST` | `/api/dialogue/enhance` | `{"npc_id":"npc_mara","speech_style":"...","base_line":"...","facts":[...]}` | `{"text":"...","provider":"offline"|"ollama"}` | `422` |

백엔드(`:8104`)가 미실행 상태여도 프론트엔드는 `localStorage` 자동 폴백과 오프라인 대화 문법으로 100% 플레이 가능하다.

---

## Section 6. Synthetic Seed / Offline Fallback Spec

- 기본 데모 시드 4종(사건 유형별 1개)을 프리셋으로 제공한다:
  - Seed `1001`: `RELIC_THEFT` (시청 인장 도난)
  - Seed `2002`: `POISONED_WELL` (중앙 광장 우물 독극물)
  - Seed `3003`: `FORGED_DEED` (부두 토지문서 위조)
  - Seed `4004`: `SABOTAGED_BOAT` (안개 부두 어선 파손)
- 모든 프리셋 시드는 빌드 시 단위 테스트에서 `SolvabilityValidator` 100% 통과를 검증한다. 외부 에셋 URL이나 유료 LLM API 호출은 전혀 사용하지 않는다.

---

## Section 7. UI/UX & Visual Design Spec

- **컬러 팔레트 (Cozy Noir Pixel Lantern)**:
  - UI Frame Dark: `#14121D`, Panel Parchment Dark: `#1E1B2E`, Border Brass: `#8A6D3B`
  - Lantern Gold: `#FBBF24`, Clue Cyan: `#38BDF8`, Contradiction Crimson: `#F43F5E`, Alibi Emerald: `#34D399`
  - Text Primary: `#F5F0E6`, Text Secondary: `#B8B0C8`
- **화면 구성**:
  - 전체 뷰포트 Canvas 2D 카메라(플레이어 중심 스무스 추적, `32x32` 맵 경계 클램핑).
  - 좌상단 HUD: 시계(`Day 1 14:20`), 날씨 아이콘, 배속 토글(`1x/2x/4x/Pause`), 사건 요약 배지.
  - 우상단 미니맵(`160x160`) 및 단서 수집 카운터(`3/4`).
  - 하단 액션 바: `대화(E)`, `조사(F)`, `증거 보드(Tab)`, `고발하기(G)`, `사운드(M)`.
  - 증거 보드 모달: 드래그 가능한 코르크보드 노드-엣지 그래프(단서/증언/용의자 연결선 빨간 실 시각화), 진술 선택 후 증거 제시 버튼.
- **키보드 단축키**: `WASD`/화살표 이동, `E` 상호작용/대화, `Tab` 증거 보드, `Space` 일시정지, `1/2/3` 시뮬레이션 배속, `M` 오디오 음소거.

---

## Section 8. Security & Edge-Case Hardening

1. **세이브 JSON 크기 및 스키마 제한**: `PUT /api/saves/{slot_id}` 페이로드 최대 `512 KB`, 허용 슬롯 ID `1..3`.
2. **Ollama 브리지 안전 경계**: 고정 로컬 호스트 `http://127.0.0.1:11434`만 허용(사용자 입력 URL SSRF 원천 차단), 타임아웃 `3.5s`, 오류 시 예외 노출 없이 오프라인 문법 응답 반환.
3. **게임 루프 안정성**: 브라우저 탭 비활성화 후 복귀 시 `frameTime`을 `0.25s`로 클램프해 NPC 순간이동이나 벽 관통을 방지한다. A* 목적지가 벽일 경우 가장 가까운 이동 가능 인접 타일로 자동 보정한다.

---

## Section 9. Verification & Adversarial Audit Plan

- **필수 `vitest` 테스트 (14건 이상)**:
  1. `pathfinding.test.ts`: A* 최단 경로 산출, 벽 우회, 도달 불가 타일 보정, Bresenham 시야 차폐 검증.
  2. `memoryGossip.test.ts`: 시야각 110° 판정, 시간 경과 기억 감쇠 단조 감소, 소문 전파 시 `hopCount` 증가 및 정직성 0/100 경계 왜곡 확률 검증.
  3. `mysterySolvability.test.ts`: 4개 사건 유형 × 25개 연속 시드(총 100개 시드) 전부 `SolvabilityValidator` 통과 및 유일 범인 수렴(`candidates.length === 1`) 검증.
  4. `contradictionEngine.test.ts`: 거짓 진술 반박 성공(`composure` 감소 및 자백 해금), 무관한 증거 제시 시 오답 처리, 최종 고발 정답/오답 점수 계산 검증.
  5. `dialogueGrammar.test.ts`: NPC 8명 모두 오프라인 한국어 대사 비어있지 않음 확인.
- **필수 `pytest` 테스트 (4건 이상)**:
  6. 세이브 슬롯 저장/조회/범위 외 슬롯 422, 사건 완료 기록, Ollama 오프라인 시 폴백 응답 검증.
- **런타임 스모크 & 감사**: 프론트(`5103`) + 백엔드(`8104`) 기동 후 Canvas 렌더링, 60프레임 루프 콘솔 오류 0건, 100시드 솔버 통과, 포트 정상 해제 확인.

---

## Section 10. One-Click Run (`start.ps1`) & GitHub Repo Metadata

- **GitHub Description**: `2D top-down autonomous NPC village simulation and procedural detective mystery game with A*, Utility AI, episodic memory, gossip distortion, and zero external assets.`
- **Topics**: `game-dev`, `canvas-2d`, `typescript`, `react`, `utility-ai`, `procedural-generation`, `detective-game`, `web-audio`
- **README 구성**: 게임 컨셉 및 8인 NPC 소개, 자율 시뮬레이션/추리 검증 알고리즘 개요, 조작키 안내, 원클릭 실행법(`.\start.ps1`), 선택적 Ollama 연동법.
- **`start.ps1` 흐름**: UTF-8 헤더 -> 포트(`8104`, `5103`) 정리 -> 백엔드 `.venv` 준비 및 실행 -> 프론트 `npm install` 및 Vite(`5103`) 기동 -> 종료 시 프로세스/포트 정리.
