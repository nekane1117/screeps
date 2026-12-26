/*eslint sort-keys: "error"*/
export const TERMINAL_LIMIT = 10000;

export const MY_NAME = "Nekane";

export const STORAGE_ENERGY_RESERVE = 50000;

export const TRANSFER_THRESHOLD = 1000;

export const LAB_STRATEGY: Partial<Record<ROLES, AllMinerals[]>> = {
  builder: ["L", "H", "LH", "H", "O", "OH", "LH", "OH", "LH2O", "LH2O", "X", "XLH2O", "XUHO2", "XGH2O"],
  mineralHarvester: ["U", "O", "UO", "H", "O", "OH", "UO", "OH", "UHO2", "UHO2", "X", "XUHO2", "XLH2O", "XGH2O"],
  upgrader: ["Z", "K", "ZK", "U", "L", "UL", "ZK", "UL", "G", "G", "H", "GH", "H", "O", "OH", "GH", "OH", "GH2O", "GH2O", "X", "XGH2O", "XLH2O", "XUHO2"],
};

export const REVERSE_REACTIONS: Record<AllMinerals, [AllMinerals, AllMinerals] | undefined> = {
  G: ["UL", "ZK"],
  GH: ["G", "H"],
  GH2O: ["GH", "OH"],
  GHO2: ["GO", "OH"],
  GO: ["G", "O"],
  H: undefined,
  K: undefined,
  KH: ["H", "K"],
  KH2O: ["KH", "OH"],
  KHO2: ["KO", "OH"],
  KO: ["K", "O"],
  L: undefined,
  LH: ["H", "L"],
  LH2O: ["LH", "OH"],
  LHO2: ["LO", "OH"],
  LO: ["L", "O"],
  O: undefined,
  OH: ["H", "O"],
  U: undefined,
  UH: ["H", "U"],
  UH2O: ["UH", "OH"],
  UHO2: ["UO", "OH"],
  UL: ["L", "U"],
  UO: ["O", "U"],
  X: undefined,
  XGH2O: ["GH2O", "X"],
  XGHO2: ["GHO2", "X"],
  XKH2O: ["KH2O", "X"],
  XKHO2: ["KHO2", "X"],
  XLH2O: ["LH2O", "X"],
  XLHO2: ["LHO2", "X"],
  XUH2O: ["UH2O", "X"],
  XUHO2: ["UHO2", "X"],
  XZH2O: ["X", "ZH2O"],
  XZHO2: ["X", "ZHO2"],
  Z: undefined,
  ZH: ["H", "Z"],
  ZH2O: ["ZH", "OH"],
  ZHO2: ["ZO", "OH"],
  ZK: ["K", "Z"],
  ZO: ["O", "Z"],
};

export const ROAD_DECAY_AMOUNT_SWAMP = 500;
export const ROAD_DECAY_AMOUNT_WALL = 15000;

export const ROOM_SIZE = 50;

/** 分析用計測単位 */
export const ANALYSIS_UNIT = 500;
