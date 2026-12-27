import type { Point, ZoneId } from "../engine/mapData"
export type { Point, ZoneId }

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
  topic: "alibi" | "clue";
  alibiLocationId?: ZoneId;
}

export interface Npc {
  id: string
  name: string
  job: string
  personality: PersonalityVector
  home: ZoneId
  work: ZoneId
  secret: string
  speechStyle: string
  schedule: Array<[startHour: number, zone: ZoneId]>
  sole: string
  material: string
}

export interface Clue extends EvidenceNode {
  kind: "CLUE"
  locationId: ZoneId
  factKey: string
  factValue: string
}

export interface WitnessMemory extends EpisodicMemory {
  observerId: string
  observerTile: Point
  facing: Point
}

export interface MysteryCase {
  seed: number
  caseType: CaseType
  title: string
  summary: string
  culpritId: string
  motive: string
  locationId: ZoneId
  scene: Point
  startMin: number
  endMin: number
  clues: Clue[]
  statements: StatementRecord[]
  witnesses: WitnessMemory[]
  alibis: Array<{ first: string; second: string; locationId: ZoneId }>
}
