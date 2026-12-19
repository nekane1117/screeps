/// <reference types="screeps" />
declare type ROLES =
  | "builder"
  | "carrier"
  | "claimer"
  | "defender"
  | "dismantler"
  | "gatherer"
  | "harvester"
  | "hauler"
  | "labCarrier"
  | "mineralHarvester"
  | "upgrader"
  | "upgradeHauler";
declare interface CreepMemory {
  role: ROLES;
  baseRoom: string;
  // 担当作業の作業結果
  worked?: ScreepsReturnCode | ERR_ACCESS_DENIED;
  _move?: {
    dest: { x: number; y: number; room: string };
    time: typeof Game.time;
    path: PathStep[];
    room: string;
  };
  moved?: ReturnType<Creep["moveTo"]>;

  __moveRoom?: {
    route?: ReturnType<(typeof Game)["map"]["findRoute"]>;
    exit?: RoomPosition | null;
  };
  __avoidCreep: boolean;
}

/** 全部のCreepの型 */
declare type Creeps = Creep | Harvester | Upgrader | Builder | Carrier | Claimer | MineralHarvester | Defender | LabCarrier;

declare type StoreTarget = StructureContainer | StructureSpawn | StructureExtension | StructureStorage | StructureLink | StructureTerminal | StructureFactory;

declare type HasStore =
  | StructureExtension
  | StructureSpawn
  | StructureLink
  | StructureStorage
  | StructureTower
  | StructurePowerSpawn
  | StructureLab
  | StructureTerminal
  | StructureContainer
  | StructureNuker
  | StructureFactory;

declare interface Harvester extends Creep {
  memory: HarvesterMemory;
}

declare interface HarvesterMemory extends CreepMemory {
  role: "harvester";
  harvestTargetId: Source["id"];
}

declare interface Hauler extends Creep {
  memory: HaulerMemory;
}

declare interface HaulerMemory extends CreepMemory {
  role: "hauler";
  /**
   * Mode : Gather or Delivery
   */
  mode: "G" | "D";
  sourceId: Source["id"];
  targetId?: Id<Resource | AnyStoreStructure | Tombstone | Ruin>;
  transferId?: AnyStoreStructure["id"] | null | Creep["id"];
}

declare interface UpgradeHauler extends Creep {
  memory: UpgradeHaulerMemory;
}

declare interface UpgradeHaulerMemory extends CreepMemory {
  role: "upgradeHauler";
  /**
   * Mode : Gather or Delivery
   */
  mode: "G" | "D";
  controllerId: Id<StructureController>;
  /** 資源をもらいに行く先 */
  storeId?: AnyStoreStructure["id"] | null;
  transferId?: AnyStoreStructure["id"] | null;
}

declare type MyStructureCache = {
  all: AnyStructure[];
  constructedWall: StructureWall[];
  container: StructureContainer[];
  controller: StructureController | undefined;
  extension: StructureExtension[];
  extractor: StructureExtractor | undefined;
  factory: StructureFactory | undefined;
  invaderCore: StructureInvaderCore[];
  keeperLair: StructureKeeperLair[];
  lab: StructureLab[];
  link: StructureLink[];
  nuker: StructureNuker | undefined;
  observer: StructureObserver | undefined;
  portal: StructurePortal[];
  powerBank: StructurePowerBank[];
  powerSpawn: StructurePowerSpawn | undefined;
  rampart: StructureRampart[];
  road: StructureRoad[];
  spawn: StructureSpawn[];
  storage: StructureStorage | undefined;
  terminal: StructureTerminal | undefined;
  tower: StructureTower[];
  source: Source[];
};

declare interface ControllerMemory {
  latch?: boolean;
}

declare interface DestroiedStructure {
  time: number;
  type: StructureConstant;
  x: number;
  y: number;
}

type UpgradeEventSummary = {
  spent: number;
  amount: number;
};

declare interface RoomMemory {
  creeps?: CreepsCache;

  mainSpawn?: Id<StructureSpawn>;

  roadLayed: number;

  find?: {
    [FIND_STRUCTURES]?: {
      time: number;
      data: MyStructureCache;
    };
    [FIND_SOURCES]?: {
      time: number;
      data: Id<Source>[];
    };
  };

  labs?: Partial<Record<Id<StructureLab>, LabMemory>>;

  /** Measure carry size */
  carrySize?: Partial<{
    [r in ROLES]: number;
  }>;
  /** Measure carry size */
  analysis?: Partial<{
    upgradeSpentPerTick: number[];
    upgradeActualPerTick: number[];
    buildPerTick: number[];
  }>;
  roadMap: Partial<Record<number, number>>;

  // 攻撃された時刻
  attacked?: number;

  destroied: DestroiedStructure[];

  /** 固定で道路を置くところの配列 */
  staticRoad: { x: number; y: number }[];

  labMode: ROLES;

  controller: ControllerMemory;
}

declare type CreepsCache = Partial<{
  builder: Builder[];
  carrier: Carrier[];
  claimer: Claimer[];
  defender: Defender[];
  dismantler: Dismantler[];
  gatherer: Gatherer[];
  harvester: Harvester[];
  hauler: Hauler[];
  labCarrier: LabCarrier[];
  mineralHarvester: MineralHarvester[];
  upgrader: Upgrader[];
  upgradeHauler: UpgradeHauler[];
}> & {
  timestamp: number;
};

declare type AllMinerals = MineralConstant | MineralCompoundConstant;

declare interface LabMemory {
  expectedType: AllMinerals | undefined;
}

declare interface Upgrader extends Creep {
  memory: UpgraderMemory;
}

declare interface UpgraderMemory extends CreepMemory {
  role: "upgrader";
  /** 今何してるか
   * working    : 作業中
   * collecting : 資源取得中
   */
  mode: "W" | "G";
  /** 資源をもらいに行く先 */
  storeId?: AnyStoreStructure["id"] | null;

  collected?: ScreepsReturnCode;
}

declare interface Builder extends Creep {
  memory: BuilderMemory;
}

declare interface BuilderMemory extends CreepMemory {
  role: "builder";
  /** 今何してるか
   * W : 作業中
   * G : 資源取得中
   */
  mode: "W" | "G";
  /** 今建てたいもの */
  buildingId?: ConstructionSite["id"] | null;
  transferId?: AnyStoreStructure["id"] | null;
  built?: ReturnType<Creeps["build"]>;
  /** 修理するもの */
  repairId?: Id<Parameters<Creep["repair"]>[0]>;
  /** 応急手当が要るもの */
  firstAidId?: Id<Parameters<Creep["repair"]>[0]>;
  built?: ReturnType<Creeps["build"]>;
  /** 資源をもらいに行く先 */
  storeId?: Id<AnyStoreStructure | Ruin>;
}

declare interface Dismantler extends Creep {
  memory: DismantlerMemory;
}

declare interface DismantlerMemory extends CreepMemory {
  role: "dismantler";
  /** 今何してるか
   * W : 作業中
   * D : 配送中
   */
  mode: "W" | "D";
  /** 今建てたいもの */
  targetId?: AnyStructure["id"] | null;
  /** 輸送先 */
  transferId?: AnyStoreStructure["id"] | null;
}

declare interface Carrier extends Creep {
  memory: CarrierMemory;
}

declare interface CarrierMemory extends CreepMemory {
  role: "carrier";
  /** 今何してるか
   * working    : 作業中
   * collecting : 資源取得中
   * H : 自力で収集中
   */
  mode: "D" | "G";
  /** 担当倉庫 */
  storeId?: Id<StructureLink | StructureContainer | StructureStorage | StructureTerminal | StructureFactory | Resource | Tombstone | Ruin>;
  /** 配送先 */
  transferId?: Id<Parameters<Creep["transfer"]>[0]>;
}
declare interface Gatherer extends Creep {
  memory: GathererMemory;
}

declare interface GathererMemory extends CreepMemory {
  role: "gatherer";
  /** 今何してるか
   * working    : 作業中
   * collecting : 資源取得中
   * H : 自力で収集中
   */
  mode: "D" | "G";

  /** 資源をもらいに行く先 */
  storeId?: Ruin["id"] | Tombstone["id"] | Id<HasStore> | null;

  /** 解体対象 */
  dismantleId?: Id<Parameters<Creep["dismantle"]>[0]>;
}
declare interface Claimer extends Creep {
  memory: ClaimerMemory;
}

declare interface ClaimerMemory extends CreepMemory {
  role: "claimer";
  flagName: string;
}

declare interface MineralHarvester extends Creep {
  memory: MineralHarvesterMemory;
}

declare interface MineralHarvesterMemory extends CreepMemory {
  mode: "G" | "D";
  role: "mineralHarvester";
  pickUpId: Id<Resource> | undefined;
  targetId: Id<Mineral>;
  storeId?: Id<Parameters<Creep["transfer"]>[0]>;
}

declare interface Defender extends Creep {
  memory: DefenderMemory;
}
declare interface DefenderMemory extends CreepMemory {
  role: "defender";
  targetId?: Id<AnyCreep> | Id<Structure>;
}

declare interface LabCarrier extends Creep {
  memory: LabCarrierMemory;
}

declare interface LabCarrierMemory extends CreepMemory {
  role: "labCarrier";
  /** 今何してるか
   * - LW :ラボ誤りモード
   * - LC :ラボ完了モード
   * - LR :ラボリクエストモード
   * - TO:ターミナルから戻すモード
   * - TI:ターミナルへ配達モード
   * - N :やることが無いモード(持っているものがあればしまう)
   */
  mode: "LW" | "LC" | "LR" | "TO" | "TI" | "N";
  /** 担当倉庫 */
  storeId?: Id<StructureLab | StructureTerminal | StructureFactory | StructureStorage>;
  /** 指定のミネラル */
  mineralType?: ResourceConstant;
  /** 配送先 */
  transferId?: Id<AnyStoreStructure>;

  balancing?: boolean;
}
declare interface Memory {
  factories: Record<Id<StructureFactory>, FactoryMemory>;
  terminals: Record<Id<StructureTerminal>, TerminalMemory>;
  do: boolean;
  /** 前回tickの実時刻(ms) */
  lastTickAt?: number;
  /** 1tickあたりの実時間(ms)の移動平均 */
  msPerTick?: number;
}

declare interface FactoryMemory {
  lastProduced?: ResourceConstant;
}

declare interface Reserve {
  type: ORDER_BUY | ORDER_SELL;
  /** 処理予約前のクレジット */
  time: Game["time"];
  orderId: string;
}

declare interface TerminalMemory {
  reserved?: Reserve;
  lastReserve?: Reserve;
  cache?: number;
  factors?: Partial<
    Record<
      ResourceConstant,
      {
        sell?: number;
        buy?: number;
      }
    >
  >;
}

declare type CreepBehavior = (creep: Creeps) => void;

type EventAttack = { event: EVENT_ATTACK; objectId: string; data: EventData[EVENT_ATTACK] };
type EventObjectDestroyed = { event: EVENT_OBJECT_DESTROYED; objectId: string; data: EventData[EVENT_OBJECT_DESTROYED] };
type EventAttackController = { event: EVENT_ATTACK_CONTROLLER; objectId: string; data: EventData[EVENT_ATTACK_CONTROLLER] };
type EventBuild = { event: EVENT_BUILD; objectId: string; data: EventData[EVENT_BUILD] };
type EventHarvest = { event: EVENT_HARVEST; objectId: string; data: EventData[EVENT_HARVEST] };
type EventHeal = { event: EVENT_HEAL; objectId: string; data: EventData[EVENT_HEAL] };
type EventRepair = { event: EVENT_REPAIR; objectId: string; data: EventData[EVENT_REPAIR] };
type EventReserveController = { event: EVENT_RESERVE_CONTROLLER; objectId: string; data: EventData[EVENT_RESERVE_CONTROLLER] };
type EventUpgradeController = { event: EVENT_UPGRADE_CONTROLLER; objectId: string; data: EventData[EVENT_UPGRADE_CONTROLLER] };
type EventExit = { event: EVENT_EXIT; objectId: string; data: EventData[EVENT_EXIT] };
type EventPower = { event: EVENT_POWER; objectId: string; data: EventData[EVENT_POWER] };
type EventTransfer = { event: EVENT_TRANSFER; objectId: string; data: EventData[EVENT_TRANSFER] };
