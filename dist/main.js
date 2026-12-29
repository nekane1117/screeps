"use strict";

// src/constants.ts
var MY_NAME = "Nekane";
var STORAGE_ENERGY_RESERVE = 5e4;
var TRANSFER_THRESHOLD = 1e3;
var LAB_STRATEGY = {
  builder: ["L", "H", "LH", "H", "O", "OH", "LH", "OH", "LH2O", "LH2O", "X", "XLH2O", "XUHO2", "XGH2O"],
  mineralHarvester: ["U", "O", "UO", "H", "O", "OH", "UO", "OH", "UHO2", "UHO2", "X", "XUHO2", "XLH2O", "XGH2O"],
  upgrader: ["Z", "K", "ZK", "U", "L", "UL", "ZK", "UL", "G", "G", "H", "GH", "H", "O", "OH", "GH", "OH", "GH2O", "GH2O", "X", "XGH2O", "XLH2O", "XUHO2"]
};
var REVERSE_REACTIONS = {
  G: ["UL", "ZK"],
  GH: ["G", "H"],
  GH2O: ["GH", "OH"],
  GHO2: ["GO", "OH"],
  GO: ["G", "O"],
  H: void 0,
  K: void 0,
  KH: ["H", "K"],
  KH2O: ["KH", "OH"],
  KHO2: ["KO", "OH"],
  KO: ["K", "O"],
  L: void 0,
  LH: ["H", "L"],
  LH2O: ["LH", "OH"],
  LHO2: ["LO", "OH"],
  LO: ["L", "O"],
  O: void 0,
  OH: ["H", "O"],
  U: void 0,
  UH: ["H", "U"],
  UH2O: ["UH", "OH"],
  UHO2: ["UO", "OH"],
  UL: ["L", "U"],
  UO: ["O", "U"],
  X: void 0,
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
  Z: void 0,
  ZH: ["H", "Z"],
  ZH2O: ["ZH", "OH"],
  ZHO2: ["ZO", "OH"],
  ZK: ["K", "Z"],
  ZO: ["O", "Z"]
};
var ROAD_DECAY_AMOUNT_SWAMP = 500;
var ROAD_DECAY_AMOUNT_WALL = 15e3;
var ROOM_SIZE = 50;
var ANALYSIS_UNIT = 500;

// src/utils/index.ts
function getCapacityRate(s, type = RESOURCE_ENERGY) {
  if ("store" in s) {
    return s.store.getUsedCapacity(type) / s.store.getCapacity(type);
  } else {
    return Infinity;
  }
}
var findMyStructures = (room) => {
  if (!room.memory.find) {
    room.memory.find = {};
  }
  if (room.memory.find?.[FIND_STRUCTURES]?.time === Game.time) {
    return room.memory.find[FIND_STRUCTURES].data;
  } else {
    return (room.memory.find[FIND_STRUCTURES] = {
      time: Game.time,
      data: room.find(FIND_STRUCTURES).reduce(
        (structures2, s) => {
          structures2.all.push(s);
          switch (s.structureType) {
            case STRUCTURE_CONTROLLER:
              structures2.controller = s;
              break;
            case STRUCTURE_POWER_SPAWN:
              structures2.powerSpawn = s;
              break;
            case STRUCTURE_STORAGE:
              structures2.storage = s;
              break;
            case STRUCTURE_OBSERVER:
              structures2.observer = s;
              break;
            case STRUCTURE_EXTRACTOR:
              structures2.extractor = s;
              break;
            case STRUCTURE_TERMINAL:
              structures2.terminal = s;
              break;
            case STRUCTURE_NUKER:
              structures2.nuker = s;
              break;
            case STRUCTURE_FACTORY:
              structures2.factory = s;
              break;
            default:
              if (!("my" in s) || s.my) {
                const list = structures2[s.structureType];
                list?.push(s);
              }
              break;
          }
          return structures2;
        },
        {
          all: [],
          constructedWall: [],
          container: [],
          controller: room.controller,
          extension: [],
          extractor: void 0,
          factory: void 0,
          invaderCore: [],
          keeperLair: [],
          lab: [],
          link: [],
          nuker: void 0,
          observer: void 0,
          portal: [],
          powerBank: [],
          powerSpawn: void 0,
          rampart: [],
          road: [],
          spawn: [],
          storage: room.storage,
          terminal: room.terminal,
          tower: [],
          source: room.find(FIND_SOURCES)
        }
      )
    }).data;
  }
};
function getSpawnsInRoom(r) {
  const room = _.isString(r) ? Game.rooms[r] : r;
  if (!room) {
    return [];
  }
  return Object.values(Game.spawns).filter((s) => s.pos.roomName === room.name);
}
function getSitesInRoom(r) {
  const room = _.isString(r) ? Game.rooms[r] : r;
  if (!room) {
    return [];
  }
  return Object.values(Game.constructionSites).filter((s) => s.pos.roomName === room.name);
}
function getSpawnsOrderdByRange(src, maxRooms) {
  const pos = "pos" in src ? src.pos : src;
  return _(Object.values(Game.spawns)).map((spawn) => {
    return {
      spawn,
      distance: Game.map.getRoomLinearDistance(pos.roomName, spawn.room.name)
    };
  }).filter((s) => s.spawn.room.name === "sim" || s.distance <= (maxRooms || Infinity)).sort(({ spawn: s1, distance: d1 }, { spawn: s2, distance: d2 }) => {
    const df = d1 - d2;
    if (df !== 0) {
      return df;
    }
    return pos.getRangeTo(s1) - pos.getRangeTo(s2);
  }).map((p) => p.spawn);
}
function isCompound(resource) {
  return !!(resource === RESOURCE_GHODIUM || resource.length >= 2 && /^[A-Z]/.exec(resource));
}
function getLabs(room) {
  const lab = findMyStructures(room).lab;
  return _(lab).map((lab2) => {
    return Object.assign(lab2, {
      memory: room.memory.labs?.[lab2.id]
    });
  });
}
function getTerminals() {
  return _(Object.values(Game.rooms)).map(({ terminal }) => {
    if (terminal) {
      return Object.assign(terminal, {
        memory: (Memory.terminals = Memory.terminals || {})[terminal.id] = Memory.terminals[terminal.id] || {}
      });
    } else {
      return void 0;
    }
  }).compact().run();
}
var indent = -1;
function logUsage(title, func, threthold = 0.3) {
  if (indent > 10) {
    indent = -1;
  }
  indent++;
  const start = Game.cpu.getUsed();
  const value = func();
  const used = _.floor(Game.cpu.getUsed() - start, 2);
  if (used >= threthold) {
    console.log(`${" ".repeat(indent * 2)}${used} ${title}`);
  }
  indent = Math.max(indent - 1, 0);
  return value;
}
function isHighway(room) {
  const parsed = /^[WE]([0-9]+)[NS]([0-9]+)$/.exec(room.name);
  return parsed && (Number(parsed[1]) % 10 === 0 || Number(parsed[2]) % 10 === 0);
}
function readonly(a) {
  return a;
}
function getDecayAmount(s) {
  switch (s.structureType) {
    case STRUCTURE_RAMPART:
      return RAMPART_DECAY_AMOUNT;
    case STRUCTURE_CONTAINER:
      return CONTAINER_DECAY;
    case STRUCTURE_ROAD:
      switch (s.room.getTerrain().get(s.pos.x, s.pos.y)) {
        case TERRAIN_MASK_SWAMP:
          return ROAD_DECAY_AMOUNT_SWAMP;
        case TERRAIN_MASK_WALL:
          return ROAD_DECAY_AMOUNT_WALL;
        default:
          return ROAD_DECAY_AMOUNT;
      }
    default:
      return 0;
  }
}
function getRoadUsage(room, pos) {
  const index = typeof pos === "number" ? pos : pos.y * ROOM_SIZE + pos.x;
  const value = room.memory.roadMap[index];
  return value === void 0 ? -10 : value;
}

// src/utils/array.ts
function complexOrder(arr, evaluation) {
  return _(
    [...arr].sort((e1, e2) => {
      for (const func of evaluation) {
        const result = func(e1) - func(e2);
        if (result !== 0 /* KEEP */) {
          return result;
        }
      }
      return 0 /* KEEP */;
    })
  );
}

// src/utils/creep.ts
var squareDiff = Object.freeze([
  [-1, -1],
  [0, -1],
  [1, -1],
  [-1, 0],
  [1, 0],
  [-1, 1],
  [0, 1],
  [1, 1]
]);
function filterBodiesByCost(role, cost, opts) {
  const { acrossRoom = false } = opts || {};
  const idealBody = IDEAL_BODY[role];
  if (acrossRoom) {
    const move = idealBody.filter((b) => b === MOVE);
    const notMove = idealBody.filter((b) => b !== MOVE);
    idealBody.push(..._.range(notMove.length - move.length).map(() => MOVE));
  }
  const bodies = idealBody.reduce(
    (bodies2, parts) => {
      const total = _.last(bodies2)?.total || 0;
      return bodies2.concat({
        parts,
        total: total + BODYPART_COST[parts]
      });
    },
    []
  ).filter(({ total }) => {
    return total <= cost;
  });
  return {
    bodies: complexOrder(
      bodies.map((c) => c.parts),
      [
        (p) => {
          return [TOUGH, MOVE, CARRY, WORK, CLAIM, ATTACK, RANGED_ATTACK, HEAL].indexOf(p);
        }
      ]
    ).run(),
    cost: _.last(bodies)?.total || 0
  };
}
var DIRECTIONS = {
  [TOP_LEFT]: "TOP_LEFT",
  [TOP]: "TOP",
  [TOP_RIGHT]: "TOP_RIGHT",
  [LEFT]: "LEFT",
  [RIGHT]: "RIGHT",
  [BOTTOM_LEFT]: "BOTTOM_LEFT",
  [BOTTOM]: "BOTTOM",
  [BOTTOM_RIGHT]: "BOTTOM_RIGHT"
};
function randomWalk(creep) {
  const directions = _(DIRECTIONS).keys().map((d) => Number(d)).run();
  return creep.move(directions[_.random(0, directions.length - 1)]);
}
var IDEAL_BODY = Object.freeze({
  builder: _.range(50).map((i) => {
    const b = [MOVE, WORK, MOVE, CARRY];
    return b[i % b.length];
  }),
  claimer: [CLAIM, MOVE],
  dismantler: [],
  hauler: [],
  carrier: [],
  labCarrier: [MOVE, CARRY, CARRY],
  defender: _.range(50).map((i) => {
    const b = [MOVE, RANGED_ATTACK, RANGED_ATTACK, MOVE, HEAL, HEAL, MOVE, TOUGH, ATTACK];
    return b[i % b.length];
  }),
  gatherer: [
    MOVE,
    WORK,
    MOVE,
    CARRY,
    MOVE,
    CARRY,
    MOVE,
    CARRY,
    MOVE,
    CARRY,
    MOVE,
    CARRY,
    MOVE,
    CARRY,
    MOVE,
    CARRY,
    MOVE,
    CARRY,
    MOVE,
    CARRY,
    MOVE,
    CARRY,
    MOVE,
    CARRY,
    MOVE,
    CARRY,
    MOVE,
    CARRY,
    MOVE,
    CARRY,
    MOVE,
    CARRY,
    MOVE,
    CARRY,
    MOVE,
    CARRY,
    MOVE,
    CARRY,
    MOVE,
    CARRY,
    MOVE,
    CARRY,
    MOVE,
    CARRY,
    MOVE,
    CARRY,
    MOVE,
    CARRY,
    MOVE,
    CARRY
  ],
  harvester: [
    // 最小構成
    WORK,
    MOVE,
    CARRY,
    // 作業効率
    WORK,
    WORK,
    WORK,
    WORK,
    MOVE,
    MOVE
  ],
  mineralHarvester: [
    ..._(
      _.range(50 / 4).map(() => {
        return [WORK, MOVE, CARRY, MOVE];
      })
    ).flatten().slice(0, 50).run()
  ],
  upgrader: [
    WORK,
    MOVE,
    CARRY,
    MOVE,
    WORK,
    WORK,
    MOVE,
    WORK,
    WORK,
    MOVE,
    WORK,
    WORK,
    MOVE,
    WORK,
    WORK,
    MOVE,
    WORK,
    WORK,
    MOVE,
    WORK,
    WORK,
    MOVE,
    WORK,
    WORK,
    MOVE,
    WORK,
    WORK,
    MOVE,
    WORK,
    WORK,
    MOVE,
    WORK,
    WORK,
    MOVE,
    WORK,
    WORK,
    MOVE,
    WORK,
    WORK,
    MOVE,
    WORK,
    WORK,
    MOVE,
    WORK,
    WORK,
    MOVE,
    WORK,
    WORK,
    MOVE,
    WORK
  ],
  upgradeHauler: [
    MOVE,
    WORK,
    ..._.range(24).map(() => [MOVE, CARRY]).flat()
  ]
});
var RETURN_CODE_DECODER = Object.freeze({
  [OK.toString()]: "OK",
  [ERR_NOT_OWNER.toString()]: "ERR_NOT_OWNER",
  [ERR_NO_PATH.toString()]: "ERR_NO_PATH",
  [ERR_NAME_EXISTS.toString()]: "ERR_NAME_EXISTS",
  [ERR_BUSY.toString()]: "ERR_BUSY",
  [ERR_NOT_FOUND.toString()]: "ERR_NOT_FOUND",
  [ERR_NOT_ENOUGH_RESOURCES.toString()]: "ERR_NOT_ENOUGH",
  [ERR_INVALID_TARGET.toString()]: "ERR_INVALID_TARGET",
  [ERR_FULL.toString()]: "ERR_FULL",
  [ERR_NOT_IN_RANGE.toString()]: "ERR_NOT_IN_RANGE",
  [ERR_INVALID_ARGS.toString()]: "ERR_INVALID_ARGS",
  [ERR_TIRED.toString()]: "ERR_TIRED",
  [ERR_NO_BODYPART.toString()]: "ERR_NO_BODYPART",
  [ERR_RCL_NOT_ENOUGH.toString()]: "ERR_RCL_NOT_ENOUGH",
  [ERR_GCL_NOT_ENOUGH.toString()]: "ERR_GCL_NOT_ENOUGH",
  [ERR_ACCESS_DENIED.toString()]: "ERR_ACCESS_DENIED"
});
var customMove = (creep, target, opt) => {
  if (creep.fatigue) {
    return OK;
  }
  creep.memory.moved = creep.moveTo(target, {
    // 道に２倍
    plainCost: 2,
    // plainの３倍
    swampCost: 6,
    serializeMemory: false,
    ignoreCreeps: !(creep.memory.__avoidCreep || creep.pos.inRangeTo(target, DEFAULT_CREEP_RANGE[creep.memory.role] + 2)),
    ...opt,
    visualizePathStyle: {
      opacity: 0.55,
      stroke: toColor(creep),
      ...opt?.visualizePathStyle
    }
  });
  if (creep.memory.moved === OK && Game.time % 3) {
    const { dy, dx } = creep.memory._move?.path?.[0] || {};
    const isInRange = (n) => {
      return 0 < n && n < 49;
    };
    if (dx !== void 0 && dy !== void 0 && isInRange(creep.pos.x + dx) && isInRange(creep.pos.y + dy)) {
      const blocker = _.first(creep.room.lookForAt(LOOK_CREEPS, creep.pos.x + dx, creep.pos.y + dy));
      if (blocker && blocker?.memory?.moved !== OK) {
        const pull = blocker.getActiveBodyparts(MOVE) > 0 ? blocker.move(creep) : creep.pull(blocker);
        const move = blocker.move(creep);
        creep.memory._move = void 0;
        creep.memory.__avoidCreep = true;
        blocker.memory._move = void 0;
        blocker.memory.__avoidCreep = true;
        if (pull || move) {
          console.log(JSON.stringify({ name: creep.name, pull: RETURN_CODE_DECODER[pull.toString()], move: RETURN_CODE_DECODER[move.toString()] }));
        }
      }
    }
  }
  return creep.memory.moved;
};
function getCreepsInRoom(room) {
  if (!room) {
    return { timestamp: Game.time };
  }
  if (room.memory.creeps?.timestamp === Game.time) {
    return room.memory.creeps;
  } else {
    return room.memory.creeps = Object.values(Game.creeps).filter((c) => c.memory.baseRoom === room.name).reduce(
      (creeps, c) => {
        if (!creeps[c.memory.role]) {
          creeps[c.memory.role] = [];
        }
        creeps[c.memory.role].push(c);
        return creeps;
      },
      {
        timestamp: Game.time
      }
    );
  }
}
function getMainSpawn(room) {
  const spawn = room.memory.mainSpawn && Game.getObjectById(room.memory.mainSpawn);
  if (spawn) {
    return spawn;
  } else {
    const spawn2 = _(Object.values(Game.spawns).filter((s) => s.room.name === room.name)).first();
    room.memory.mainSpawn = spawn2?.id;
    return spawn2;
  }
}
function pickUpAll(creep, resourceType = RESOURCE_ENERGY) {
  const dropped = creep.pos.findClosestByRange(FIND_DROPPED_RESOURCES, {
    filter: (s) => s.resourceType === resourceType && creep.pos.isNearTo(s)
  });
  const pickupResult = dropped ? creep.pickup(dropped) : null;
  if (pickupResult !== null) {
    return pickupResult;
  }
  const discarded = creep.pos.findClosestByRange([
    ...creep.pos.findInRange(FIND_TOMBSTONES, 1, {
      filter(s) {
        return s.store.getUsedCapacity(resourceType) > 0;
      }
    }),
    ...creep.pos.findInRange(FIND_RUINS, 1, {
      filter(s) {
        return s.store.getUsedCapacity(resourceType) > 0;
      }
    })
  ]);
  return discarded && creep.withdraw(discarded, resourceType);
}
function withdrawBy(creep, roles, type = RESOURCE_ENERGY) {
  return creep.pos.findInRange(FIND_MY_CREEPS, 1, {
    filter: (c) => {
      return roles.includes(c.memory.role) || creep.memory.role === c.memory.role && creep.store.getUsedCapacity(type) > c.store.getUsedCapacity(type) && creep.store.getFreeCapacity(type) > c.store.getUsedCapacity(type);
    }
  }).map((t) => t.transfer(creep, type));
}
function toColor({ id }) {
  return `#${id.slice(-6)}`;
}
function moveRoom(creep, fromRoom, toRoom) {
  const memory = readonly(creep.memory);
  creep.memory.__moveRoom = memory.__moveRoom || {};
  const route = memory.__moveRoom?.route || (creep.memory.__moveRoom.route = Game.map.findRoute(fromRoom, toRoom, {
    routeCallback(roomName) {
      const parsed = /^[WE]([0-9]+)[NS]([0-9]+)$/.exec(roomName);
      const isHighway2 = parsed && (Number(parsed[1]) % 10 === 0 || Number(parsed[2]) % 10 === 0);
      if (isHighway2 || Game.rooms[roomName]?.controller?.my) {
        return 1;
      } else {
        return 5;
      }
    }
  }));
  if (!Array.isArray(route)) {
    creep.memory.__moveRoom.route = void 0;
    return route;
  }
  const current = route[route.findIndex((r) => r.room === creep.pos.roomName) + 1];
  if (!current) {
    creep.memory.__moveRoom.route = void 0;
    return;
  }
  if (memory.__moveRoom?.exit?.roomName !== creep.pos.roomName) {
    creep.memory.__moveRoom.exit = creep.pos.findClosestByPath(current.exit);
  }
  const moved = memory.__moveRoom?.exit && customMove(creep, new RoomPosition(memory.__moveRoom.exit.x, memory.__moveRoom.exit.y, memory.__moveRoom.exit.roomName));
  if (moved !== OK) {
    const code = moved ? RETURN_CODE_DECODER[moved.toString()] : "no exit";
    console.log(`${creep.name}:${code}`);
    creep.say(code.replace("ERR_", ""));
    creep.memory.__moveRoom.route = void 0;
    creep.memory.__moveRoom.exit = void 0;
  }
  return moved;
}
function getCarrierBody(room, role) {
  const safetyFactor = 2;
  const bodyCycle = [MOVE, CARRY, CARRY];
  let costTotal = 0;
  const avgSize = room.memory.carrySize?.[role] || 100;
  return _.range(Math.ceil(avgSize / 50) * safetyFactor * 3).slice(0, 50).map((i) => {
    const parts = i === 4 ? WORK : bodyCycle[i % bodyCycle.length];
    costTotal += BODYPART_COST[parts];
    return { parts, costTotal };
  }).filter((p) => p.costTotal <= room.energyAvailable).map((p) => p.parts);
}
var DEFAULT_CREEP_RANGE = {
  builder: 3,
  carrier: 1,
  claimer: 1,
  defender: 3,
  dismantler: 1,
  gatherer: 1,
  harvester: 1,
  hauler: 1,
  labCarrier: 1,
  mineralHarvester: 1,
  upgrader: 1,
  upgradeHauler: 1
};
var REVERSE_BOOSTS = {
  harvest: {
    [RESOURCE_UTRIUM_OXIDE]: BOOSTS.work[RESOURCE_UTRIUM_OXIDE].harvest,
    [RESOURCE_UTRIUM_ALKALIDE]: BOOSTS.work[RESOURCE_UTRIUM_ALKALIDE].harvest,
    [RESOURCE_CATALYZED_UTRIUM_ALKALIDE]: BOOSTS.work[RESOURCE_CATALYZED_UTRIUM_ALKALIDE].harvest
  },
  repair: {
    [RESOURCE_LEMERGIUM_ACID]: BOOSTS.work[RESOURCE_LEMERGIUM_ACID].repair,
    [RESOURCE_LEMERGIUM_HYDRIDE]: BOOSTS.work[RESOURCE_LEMERGIUM_HYDRIDE].repair,
    [RESOURCE_CATALYZED_LEMERGIUM_ACID]: BOOSTS.work[RESOURCE_CATALYZED_LEMERGIUM_ACID].repair
  },
  build: {
    [RESOURCE_LEMERGIUM_ACID]: BOOSTS.work[RESOURCE_LEMERGIUM_ACID].repair,
    [RESOURCE_LEMERGIUM_HYDRIDE]: BOOSTS.work[RESOURCE_LEMERGIUM_HYDRIDE].repair,
    [RESOURCE_CATALYZED_LEMERGIUM_ACID]: BOOSTS.work[RESOURCE_CATALYZED_LEMERGIUM_ACID].repair
  }
};

// src/flags/brown.ts
function behavior(flag) {
  if (!flag.room) {
    return flag.remove();
  }
  if (flag.pos.lookFor(LOOK_STRUCTURES).length === 0) {
    return flag.remove();
  }
  const { dismantler = [] } = getCreepsInRoom(flag.room);
  if (dismantler.length) {
    return OK;
  }
  const unitCost = _.sum(DISMANTLER_BODY_UNIT, (b) => BODYPART_COST[b]);
  if (flag.room.energyCapacityAvailable < unitCost || flag.room.energyAvailable !== flag.room.energyCapacityAvailable) {
    return ERR_NOT_ENOUGH_ENERGY;
  }
  const spawn = getSpawnsInRoom(flag.room).find((s) => !s.spawning);
  if (!spawn) {
    return ERR_NOT_FOUND;
  }
  const body = _.range(Math.floor(flag.room.energyAvailable / unitCost)).map(() => DISMANTLER_BODY_UNIT).flat();
  return spawn.spawnCreep(body, `Di_${flag.room.name}_${Game.time}`, {
    memory: {
      role: "dismantler",
      baseRoom: flag.room.name,
      mode: "W"
    }
  });
}
var DISMANTLER_BODY_UNIT = [WORK, MOVE, WORK, MOVE, WORK, MOVE, WORK, MOVE, CARRY, MOVE];

// src/flags/orange.ts
function behavior2(flag) {
  if (flag.pos.lookFor(LOOK_CONSTRUCTION_SITES).length === 0) {
    return flag.remove();
  }
  return OK;
}

// src/flags/purple.ts
function behavior3(flag) {
  if (flag.color !== COLOR_PURPLE) {
    console.log(`${flag.name} is not purple`);
    return ERR_INVALID_ARGS;
  }
  const room = Game.rooms[flag.pos.roomName];
  if (room.controller?.my) {
    room.find(FIND_STRUCTURES).forEach((s) => s.destroy());
    Object.values(Game.creeps).filter((c) => c.pos.roomName === flag.pos.roomName || c.memory.baseRoom === flag.pos.roomName).forEach((c) => c.suicide());
    Object.values(Game.constructionSites).filter((c) => c.pos.roomName === flag.pos.roomName).forEach((c) => c.remove());
    room.controller.unclaim();
  }
  flag.remove();
}

// src/room/source.ts
function behaviors(source) {
  manageHarvester(source);
  manageHauler(source);
}
var HARVESTER_FIXED_BODY = [WORK, MOVE, CARRY, WORK, WORK, WORK, WORK, WORK, MOVE, MOVE, MOVE, MOVE, MOVE, MOVE];
function getBodies(cost) {
  let total = 0;
  return HARVESTER_FIXED_BODY.filter((b) => {
    total += BODYPART_COST[b];
    return total <= cost;
  });
}
function manageHarvester(source) {
  const room = source.room;
  const { harvester: allHarvester = [] } = getCreepsInRoom(room);
  const warkable = NEIGHBORS.filter(([dy, dx]) => {
    const pos = source.room.getPositionAt(source.pos.x + dx, source.pos.y + dy);
    if (pos === null) {
      return false;
    }
    return pos.lookFor(LOOK_TERRAIN).every((t) => t !== "wall") && pos.lookFor(LOOK_STRUCTURES).every((s) => OBSTACLE_OBJECT_TYPES.every((o) => o !== s.structureType));
  });
  const harvester = allHarvester.filter((h) => {
    return h.memory.harvestTargetId === source.id && (h.ticksToLive ?? Infinity) > HARVESTER_FIXED_BODY.length * CREEP_SPAWN_TIME + 25;
  });
  if (harvester.length >= warkable.length || _.sum(harvester, (h) => h.getActiveBodyparts(WORK)) >= SOURCE_ENERGY_CAPACITY / ENERGY_REGEN_TIME / HARVEST_POWER) {
    return OK;
  }
  const spawn = findSpawn(source);
  if (!spawn) {
    return ERR_NOT_ENOUGH_RESOURCES;
  }
  const spawnRoom = spawn.room;
  const bodies = getBodies(allHarvester.length === 0 ? Math.max(spawnRoom.energyAvailable, SPAWN_ENERGY_CAPACITY) : spawnRoom.energyCapacityAvailable);
  const actualCost = _.sum(bodies, (b) => BODYPART_COST[b]);
  if (spawnRoom.energyAvailable < actualCost) {
    return ERR_NOT_ENOUGH_ENERGY;
  }
  const name = `H_${room.name}_${Game.time}`;
  const spawned = spawn.spawnCreep(bodies, name, {
    memory: {
      role: "harvester",
      baseRoom: room.name,
      harvestTargetId: source.id
    }
  });
  if (spawned !== OK) {
    console.log(`spawn ${spawn.name}:${RETURN_CODE_DECODER[spawned]}: ${JSON.stringify(bodies)}`);
  }
  return spawned;
}
function findSpawn(source) {
  const spawns = getSpawnsInRoom(source.room);
  if (spawns.length > 0) {
    return spawns.find((s) => !s.spawning);
  }
  return logUsage(
    "find spawn",
    () => _(Object.values(Game.spawns)).filter((s) => !s.spawning && s.room.energyAvailable === s.room.energyCapacityAvailable).map((spawn) => {
      return {
        spawn,
        cost: PathFinder.search(source.pos, spawn.pos).cost
      };
    }).min((v) => v.cost).spawn
  );
}
function manageHauler(source) {
  const { harvester: allHarvester = [], hauler: allHauler = [] } = getCreepsInRoom(source.room);
  const harvester = allHarvester.filter((h) => {
    return h.memory.harvestTargetId === source.id && (h.ticksToLive ?? Infinity) > HARVESTER_FIXED_BODY.length * CREEP_SPAWN_TIME + 25;
  });
  if (harvester.length === 0) {
    return ERR_NOT_ENOUGH_RESOURCES;
  }
  const dist = getMainSpawn(source.room)?.pos.getRangeTo(source) || 25;
  const requestCapacity = Math.floor(dist * 2 * 10 * 1.5);
  const requestBodies = getRequestHaulerBody(requestCapacity);
  const hauler = allHauler.filter((h) => {
    return h.memory.sourceId === source.id && (h.ticksToLive || Infinity) > requestBodies.length * CREEP_SPAWN_TIME + 25;
  });
  if (hauler.length) {
    return OK;
  }
  const { container = [] } = findMyStructures(source.room);
  const filled = source.pos.findInRange(container, 1, {
    filter: (s) => s.store.energy / s.store.getCapacity(RESOURCE_ENERGY) > 0.5
  });
  if (filled.length === 0) {
    return OK;
  }
  const spawn = findSpawn(source);
  if (!spawn) {
    return ERR_NOT_ENOUGH_RESOURCES;
  }
  let totalCost = 0;
  const actualBody = requestBodies.filter((b) => {
    return (totalCost += BODYPART_COST[b]) <= spawn.room.energyCapacityAvailable;
  });
  if (actualBody.at(-1) === CARRY) {
    actualBody.pop();
  }
  const name = `Ha_${source.room.name}_${Game.time}`;
  const spawned = spawn.spawnCreep(actualBody, name, {
    memory: {
      role: "hauler",
      mode: "G",
      baseRoom: source.room.name,
      sourceId: source.id,
      targetId: filled.at(0)?.id
    }
  });
  if (spawned !== OK) {
    console.log(`spawn ${spawn.name}:${RETURN_CODE_DECODER[spawned]}: ${JSON.stringify(actualBody)}`);
  }
  return spawned;
}
function getRequestHaulerBody(requestCapacity) {
  const bodies = [WORK];
  let total = 0;
  while (total <= requestCapacity) {
    bodies.push(MOVE, CARRY);
    total += CARRY_CAPACITY;
  }
  return bodies.slice(0, 50);
}
var NEIGHBORS = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1]
];

// src/flags/red.ts
function behavior4(flag) {
  if (flag.color !== COLOR_RED) {
    console.log(`${flag.name} is not red`);
    return ERR_INVALID_ARGS;
  }
  if (!Object.values(Game.creeps).find((c) => {
    const isC2 = (c2) => {
      return c2.memory.role === "claimer";
    };
    return isC2(c) && c.memory.flagName === flag.name;
  })) {
    const spawn = getSpawnsOrderdByRange(flag).find((s) => {
      const room = Game.rooms[s.room.name];
      return room?.controller?.level && room.energyCapacityAvailable > 650;
    });
    if (spawn) {
      if (spawn.spawning) {
        console.log("closest spawn spawning");
      } else {
        if (spawn.room.energyAvailable > 650) {
          spawn.spawnCreep(filterBodiesByCost("claimer", spawn.room.energyAvailable).bodies, `C_${flag.pos.roomName}_${flag.name}`, {
            memory: {
              role: "claimer",
              baseRoom: (flag.room || spawn.room).name,
              flagName: flag.name
            }
          });
        } else {
          console.log(spawn.name, "spawn energy is shorage");
        }
      }
    } else {
      console.log("spawn not found");
    }
  }
  if (flag.room?.controller?.my) {
    if (flag.pos.createConstructionSite(STRUCTURE_SPAWN) === OK) {
      flag.remove();
    }
  } else {
    flag.room?.find(FIND_SOURCES_ACTIVE).forEach(behaviors);
  }
}

// src/flags/white.ts
function behavior5(flag) {
  flag.pos.lookFor(LOOK_STRUCTURES).forEach((s) => s.destroy());
  flag.remove();
}

// src/flags/index.ts
var flags_default = {
  [COLOR_RED]: behavior4,
  [COLOR_WHITE]: behavior5,
  [COLOR_PURPLE]: behavior3,
  [COLOR_ORANGE]: behavior2,
  [COLOR_BROWN]: behavior
};

// src/roles/carrier.ts
var behavior6 = (creep) => {
  const { room } = creep;
  const moveMeTo = (target, opt) => {
    customMove(creep, target, {
      ignoreCreeps: true,
      maxRooms: 1,
      ...opt
    });
  };
  if (!isCarrier(creep)) {
    return console.log(`${creep.name} is not Carrier`);
  }
  function checkMode3() {
    if (!isCarrier(creep)) {
      return console.log(`${creep.name} is not Carrier`);
    }
    const newMode = ((c) => {
      if (c.memory.mode === "D" && creep.store.energy === 0) {
        return "G";
      }
      if (c.memory.mode === "G" && creep.store.energy >= Math.max(creep.store.getCapacity(RESOURCE_ENERGY) / 2, EXTENSION_ENERGY_CAPACITY[creep.room.controller?.level || 0])) {
        return "D";
      }
      return c.memory.mode;
    })(creep);
    if (creep.memory.mode !== newMode) {
      creep.say(newMode);
      creep.memory.mode = newMode;
      if (newMode === "G") {
        creep.memory.storeId = void 0;
      }
      creep.memory.transferId = void 0;
      if (newMode === "D") {
        const alpha = 0.01;
        (creep.room.memory.carrySize = creep.room.memory.carrySize || {}).carrier = (creep.room.memory.carrySize?.carrier || 100) * (1 - alpha) + creep.store.energy * alpha;
      }
    }
  }
  checkMode3();
  const center = room.storage || getMainSpawn(room);
  if (!center) {
    return creep.say("center not found");
  }
  if (creep.memory.storeId) {
    const store = Game.getObjectById(creep.memory.storeId);
    if (!store || "store" in store && store.store.energy < CARRY_CAPACITY) {
      creep.memory.storeId = void 0;
    }
  }
  if (!creep.memory.storeId && creep.room.energyAvailable < creep.room.energyCapacityAvailable && (creep.room.storage?.store.energy || 0)) {
    creep.memory.storeId = creep.room.storage?.id;
  }
  if (!creep.memory.storeId) {
    creep.memory.storeId = creep.pos.findClosestByPath(FIND_DROPPED_RESOURCES, {
      filter: (d) => d.resourceType === RESOURCE_ENERGY && d.amount > 0
    })?.id;
  }
  if (!creep.memory.storeId) {
    creep.memory.storeId = creep.pos.findClosestByPath(FIND_TOMBSTONES, {
      filter: (d) => d.store.energy > 0
    })?.id;
  }
  if (!creep.memory.storeId) {
    creep.memory.storeId = creep.pos.findClosestByPath(FIND_RUINS, {
      filter: (d) => d.store.energy > 0
    })?.id;
  }
  const { container, link, storage, terminal, factory } = findMyStructures(room);
  if (!creep.memory.storeId) {
    creep.memory.storeId = link.find((l) => l.store.energy > CARRY_CAPACITY && center.pos.inRangeTo(l, 3))?.id;
  }
  const controllerContaeiner = creep.room.controller?.pos.findClosestByRange(container, {
    filter: (c) => creep.room.controller && c.pos.inRangeTo(creep.room.controller, 3)
  });
  if (!creep.memory.storeId) {
    const { hauler = [] } = getCreepsInRoom(creep.room);
    const allTargets = hauler.length ? [] : container.filter((c) => c.id !== controllerContaeiner?.id);
    allTargets.push(storage, factory, terminal);
    creep.memory.storeId = _(allTargets).compact().filter((s) => s.store.energy > 0).sortBy((s) => {
      if (s.structureType === STRUCTURE_STORAGE || s.structureType === STRUCTURE_FACTORY || s.structureType === STRUCTURE_TERMINAL) {
        return s.store.energy - s.room.energyAvailable;
      } else {
        return s.store.energy;
      }
    }).last()?.id;
  }
  if (creep.memory.storeId && creep.memory.mode === "G") {
    const store = Game.getObjectById(creep.memory.storeId);
    if (store) {
      if (!creep.pos.isNearTo(store)) {
        moveMeTo(store, { range: 1 });
      }
      if (creep.pos.isNearTo(store)) {
        creep.memory.worked = "resourceType" in store ? creep.pickup(store) : creep.withdraw(store, RESOURCE_ENERGY);
        switch (creep.memory.worked) {
          // 空の時
          case ERR_NOT_ENOUGH_RESOURCES:
            creep.memory.storeId = void 0;
            checkMode3();
            break;
          // お腹いっぱい
          case ERR_FULL:
            checkMode3();
            break;
          // 有りえない系
          case ERR_NOT_IN_RANGE:
          //先に判定してるのでないはず
          case ERR_NOT_OWNER:
          case ERR_INVALID_TARGET:
          case ERR_INVALID_ARGS:
            console.log(`${creep.name} transfer returns ${RETURN_CODE_DECODER[creep.memory.worked.toString()]}`);
            creep.say(RETURN_CODE_DECODER[creep.memory.worked.toString()]);
            break;
          // 問題ない系
          case OK:
          case ERR_BUSY:
          default:
            creep.memory.storeId = void 0;
            checkMode3();
            break;
        }
      }
    }
  }
  if (creep.memory.transferId) {
    const store = Game.getObjectById(creep.memory.transferId);
    if (store && "store" in store && store.store.getFreeCapacity(RESOURCE_ENERGY) === 0) {
      creep.memory.transferId = void 0;
    }
  }
  creep.memory.transferId = creep.memory.transferId || findTransferTarget(creep.room)?.id;
  if (!creep.memory.transferId) {
    return ERR_NOT_FOUND;
  }
  if (creep.memory.transferId && creep.memory.mode === "D") {
    const transferTarget = Game.getObjectById(creep.memory.transferId);
    if (transferTarget) {
      if (!creep.pos.isNearTo(transferTarget)) {
        moveMeTo(transferTarget, { range: 1 });
      }
      if (creep.pos.isNearTo(transferTarget)) {
        const returnVal = creep.transfer(transferTarget, RESOURCE_ENERGY);
        switch (returnVal) {
          // 手持ちがない
          case ERR_NOT_ENOUGH_RESOURCES:
            checkMode3();
            break;
          // 対象が変
          case ERR_INVALID_TARGET:
          // 対象が変
          case ERR_FULL:
            creep.memory.transferId = void 0;
            break;
          // 有りえない系
          case ERR_NOT_IN_RANGE:
          //先に判定してるのでないはず
          case ERR_NOT_OWNER:
          // 自creepじゃない
          case ERR_INVALID_ARGS:
            console.log(`${creep.name} transfer returns ${RETURN_CODE_DECODER[returnVal.toString()]}`);
            creep.say(RETURN_CODE_DECODER[returnVal.toString()]);
            break;
          // 問題ない系
          case OK:
          case ERR_BUSY:
          // spawining
          default:
            if (getCapacityRate(transferTarget) > 0.9) {
              creep.memory.transferId = void 0;
            }
            break;
        }
      } else {
        const { extension, spawn } = findMyStructures(room);
        _([...extension, ...spawn].filter((e) => creep.pos.isNearTo(e) && e.store.getFreeCapacity(RESOURCE_ENERGY))).tap(([head]) => {
          if (head) {
            creep.transfer(head, RESOURCE_ENERGY);
          }
        }).run();
      }
    } else {
      creep.memory.transferId = void 0;
    }
  }
  withdrawBy(creep, ["harvester", "hauler", "dismantler"]);
  pickUpAll(creep);
};
var carrier_default = behavior6;
function isCarrier(creep) {
  return creep.memory.role === "carrier";
}
function findTransferTarget(room) {
  const center = (room.storage || getMainSpawn(room) || room.controller)?.pos ?? new RoomPosition(25, 25, room.name);
  const { extension, spawn, tower, container, factory } = findMyStructures(room);
  const controllerContaeiner = room.controller && _(room.controller.pos.findInRange(container, 3)).first();
  const { builder = [], upgrader = [] } = getCreepsInRoom(room);
  return _([
    //spawnかextension
    ..._([...extension, ...spawn]).filter((s) => s.store.getFreeCapacity(RESOURCE_ENERGY)).sortBy((e) => {
      return Math.atan2(e.pos.y - center.y, center.x - e.pos.x) + (_(Object.values(getCreepsInRoom(room)) || []).flatten().find((c) => c.memory && "transferId" in c.memory && c.memory.transferId === e.id) ? Math.PI * 2 : 0);
    }).run(),
    // タワーに入れて防衛
    ...tower.filter((t) => t.store.getFreeCapacity(RESOURCE_ENERGY) > 0),
    room.terminal?.my && (room.terminal?.store.energy || 0) <= _.floor(TRANSFER_THRESHOLD * 2, -2) ? room.terminal : null,
    ...getLabs(room).filter((l) => l.store.getFreeCapacity(RESOURCE_ENERGY) > 0).run(),
    //貯蓄順
    (factory?.store.energy || 0) <= _.floor(TRANSFER_THRESHOLD, -2) ? factory : null,
    // storageにキャッシュ
    (room.storage?.store.energy || 0) < STORAGE_ENERGY_RESERVE && room.storage?.my ? room.storage : null,
    // コントローラー強化
    controllerContaeiner && getCapacityRate(controllerContaeiner) < 0.9 ? controllerContaeiner : null,
    room.storage,
    ...builder.filter((c) => c.store.getFreeCapacity(RESOURCE_ENERGY) > 0),
    ...upgrader.filter((c) => c.store.getFreeCapacity(RESOURCE_ENERGY) > 0)
  ]).compact().filter((s) => !("my" in s) || s.my).first();
}

// src/roles/builder.ts
var behavior7 = (creep) => {
  if (!isBuilder(creep)) {
    return console.log(`${creep.name} is not Builder`);
  }
  const mySite = _(Game.constructionSites).values().filter((c) => c.room?.name === creep.memory.baseRoom).run();
  if (creep.pos.roomName !== creep.memory.baseRoom && mySite.length > 0) {
    return customMove(
      creep,
      _.min(mySite, (s) => s.progressTotal - s.progress)
    );
  }
  const moveMeTo = (target, opt) => {
    const pos = "pos" in target ? target.pos : target;
    Game.rooms[pos.roomName]?.visual.text("x", pos, {
      color: toColor(creep)
    });
    return customMove(creep, target, {
      maxRooms: 1,
      ...opt
    });
  };
  const checkMode3 = () => {
    const newMode = ((c) => {
      if (c.memory.mode === "W" && c.store.energy === 0) {
        return "G";
      }
      if (c.memory.mode === "G" && creep.store.energy >= CARRY_CAPACITY) {
        return "W";
      }
      return c.memory.mode;
    })(creep);
    if (newMode !== creep.memory.mode) {
      creep.memory.mode = newMode;
      creep.memory.firstAidId = void 0;
      creep.memory.buildingId = void 0;
      creep.memory.storeId = void 0;
      creep.memory.transferId = void 0;
      creep.memory.repairId = void 0;
      creep.say(creep.memory.mode);
    }
  };
  checkMode3();
  const { road, rampart, container, link } = findMyStructures(creep.room);
  if (creep.memory.mode === "W") {
    if (creep.memory.firstAidId) {
      const target = Game.getObjectById(creep.memory.firstAidId);
      if (!target || target.hits > getDecayAmount(target) * 10) {
        creep.memory.firstAidId = void 0;
      }
    }
    if (!creep.memory.firstAidId) {
      creep.memory.firstAidId = _([...road, ...rampart, ...container]).filter((s) => {
        if (s.structureType === STRUCTURE_ROAD && getRoadUsage(s.room, s.pos) < 0) {
          return false;
        }
        return s.hits <= getDecayAmount(s) * 10;
      }).sortBy((s) => s.hits / (getDecayAmount(s) * 10)).first()?.id;
    }
    if (creep.memory.firstAidId) {
      const target = Game.getObjectById(creep.memory.firstAidId);
      if (target) {
        return _(creep.repair(target)).tap((code) => {
          if (code === ERR_NOT_IN_RANGE) {
            if (creep.memory.mode === "W") {
              moveMeTo(target);
            }
          }
        }).run();
      }
    }
    if (!isBoosted(creep) && boost(creep) !== null) {
      return;
    }
    const { carrier = [] } = getCreepsInRoom(creep.room);
    if (creep.room.find(FIND_HOSTILE_CREEPS).length > 0 || (creep.room.storage ? _([creep.room.storage.store.energy, ...carrier.map((c) => c.store.energy)]).compact().sum() : creep.room.energyAvailable) >= creep.room.energyCapacityAvailable) {
      if (creep.memory.buildingId) {
        const target = Game.getObjectById(creep.memory.buildingId);
        if (!target) {
          creep.memory.buildingId = void 0;
        }
      }
      if (creep.memory.buildingId || // 可読性悪いので条件は関数化
      (creep.memory.buildingId = findBuildTarget(creep))) {
        const site = Game.getObjectById(creep.memory.buildingId);
        if (site) {
          return _(creep.memory.built = creep.build(site)).tap((built) => {
            switch (built) {
              // 対象が変な時はクリアする
              case ERR_INVALID_TARGET:
                creep.memory.buildingId = void 0;
                break;
              // 建築モードで離れてるときは近寄る
              case ERR_NOT_IN_RANGE:
                moveMeTo(site, { range: 3 });
                break;
              // 有りえない系
              case ERR_NOT_OWNER:
              // 自creepじゃない
              case ERR_NO_BODYPART:
                console.log(`${creep.name} build returns ${RETURN_CODE_DECODER[built?.toString()]}`);
                creep.say(RETURN_CODE_DECODER[built?.toString()]);
                break;
              // 問題ない系
              case OK:
              case ERR_BUSY:
              case ERR_NOT_ENOUGH_RESOURCES:
              default:
                break;
            }
          }).run();
        }
      }
      if (creep.memory.repairId) {
        const target = creep.memory.repairId && Game.getObjectById(creep.memory.repairId);
        if (!target || target.hits === target.hitsMax) {
          creep.memory.repairId = void 0;
        }
      }
      if (creep.memory.repairId || (creep.memory.repairId = findRepairTarget(creep))) {
        const target = creep.memory.repairId && Game.getObjectById(creep.memory.repairId);
        if (target) {
          if (!isBoosted(creep) && boost(creep) !== null) {
            return;
          }
          target.room.visual.text("x", target.pos, {
            opacity: 1 - _.ceil(target.hits / target.hitsMax, 1)
          });
          return _(creep.repair(target)).tap((repaired) => {
            switch (repaired) {
              case ERR_NOT_IN_RANGE:
                return moveMeTo(target, { range: 3 });
              case OK:
                creep.memory.repairId = _(
                  creep.pos.findInRange(FIND_STRUCTURES, 4, {
                    filter: (s) => {
                      return s.pos.lookFor(LOOK_FLAGS).filter((f) => f.color === COLOR_BROWN).length === 0 && s.structureType === target.structureType && s.hits < s.hitsMax;
                    }
                  })
                ).min((s) => s.hits)?.id;
                return moveMeTo(target, { range: 3 });
              default:
                return;
            }
          }).run();
        }
      }
    } else {
      const preTarget = creep.memory.transferId && Game.getObjectById(creep.memory.transferId);
      if (!preTarget || preTarget.store.getFreeCapacity(RESOURCE_ENERGY) === 0) {
        creep.memory.transferId = void 0;
      }
      const transferTarget = creep.memory.transferId ? Game.getObjectById(creep.memory.transferId) : findTransferTarget(creep.room);
      if (transferTarget) {
        if (!creep.pos.isNearTo(transferTarget)) {
          moveMeTo(transferTarget, {
            ignoreCreeps: !creep.pos.inRangeTo(transferTarget, 2)
          });
        }
        if ("structureType" in transferTarget && transferTarget.structureType !== STRUCTURE_STORAGE) {
          creep.memory.transferId = transferTarget.id;
          creep.transfer(transferTarget, RESOURCE_ENERGY);
        }
      }
    }
  } else {
    const capacityThreshold = creep.room.controller ? EXTENSION_ENERGY_CAPACITY[creep.room.controller.level] : CARRY_CAPACITY;
    if (creep.memory.storeId && (Game.getObjectById(creep.memory.storeId)?.store.energy || 0) < capacityThreshold) {
      creep.memory.storeId = void 0;
    }
    if (!creep.memory.storeId) {
      creep.memory.storeId = creep.pos.findClosestByRange(
        _.compact([
          ...container,
          ...link.filter((l) => {
            const main = getMainSpawn(l.room);
            return main && l.pos.inRangeTo(main, 3);
          }),
          ...[creep.room.terminal, creep.room.storage].filter(
            (t) => t && t.store.energy > t.room.energyCapacityAvailable + creep.store.getCapacity(RESOURCE_ENERGY)
          ),
          ...creep.room.find(FIND_RUINS, { filter: (r) => r.store.energy >= capacityThreshold })
        ]),
        {
          filter: (s) => {
            return s.store.energy >= capacityThreshold;
          }
        }
      )?.id;
    }
    creep.memory.storeId = creep.memory.storeId || creep.room.storage?.id;
    const { harvester = [] } = getCreepsInRoom(creep.room);
    if (harvester.length === 0 && !creep.memory.storeId && container.filter((c) => c.store.energy > 0).length === 0) {
      const source = creep.pos.findClosestByRange(FIND_SOURCES_ACTIVE, {
        filter: (s) => s.room.name === creep.memory.baseRoom
      });
      if (source) {
        if (creep.harvest(source) === ERR_NOT_IN_RANGE) {
          moveMeTo(source);
        }
        return;
      }
    }
    const store = creep.memory.storeId && Game.getObjectById(creep.memory.storeId);
    if (store && "store" in store) {
      creep.memory.worked = creep.withdraw(store, RESOURCE_ENERGY);
      switch (creep.memory.worked) {
        case ERR_NOT_ENOUGH_RESOURCES:
        // 空っぽ
        case ERR_INVALID_TARGET:
          creep.memory.storeId = void 0;
          break;
        case ERR_NOT_IN_RANGE:
          _(moveMeTo(store)).tap((moved) => {
            if (moved !== OK) {
              console.log(`${creep.name} ${RETURN_CODE_DECODER[moved.toString()]}`);
              creep.say(RETURN_CODE_DECODER[moved.toString()]);
            }
          }).run();
          break;
        // 有りえない系
        case ERR_NOT_OWNER:
        case ERR_INVALID_ARGS:
          console.log(`${creep.name} build returns ${RETURN_CODE_DECODER[creep.memory.worked.toString()]}`);
          creep.say(RETURN_CODE_DECODER[creep.memory.worked.toString()]);
          break;
        // 問題ない系
        case OK:
        case ERR_FULL:
        case ERR_BUSY:
        default:
          if (store.store.getUsedCapacity(RESOURCE_ENERGY) < creep.getActiveBodyparts(CARRY) * CARRY_CAPACITY) {
            creep.memory.storeId = void 0;
          }
          break;
      }
    }
  }
  withdrawBy(creep, ["harvester", "upgrader", "hauler", "dismantler"]);
  pickUpAll(creep);
};
var builder_default = behavior7;
function isBuilder(creep) {
  return creep.memory.role === "builder";
}
var boosts = [RESOURCE_CATALYZED_LEMERGIUM_ACID, RESOURCE_LEMERGIUM_ACID, RESOURCE_LEMERGIUM_HYDRIDE];
function isBoosted(creep) {
  return creep.body.filter((b) => b.type === WORK).every((b) => b.boost !== void 0);
}
function boost(creep) {
  if (creep.ticksToLive || Infinity < CREEP_LIFE_TIME * 2 / 3) {
    return null;
  }
  const moveMeTo = (target, opt) => customMove(creep, target, {
    ...opt
  });
  const labs = getLabs(creep.room);
  const unBoostedBodies = creep.body.filter((b) => b.type === WORK && !b.boost);
  const lab = boosts.map((mineralType) => {
    return {
      lab: labs.find(
        (l) => l.mineralType === mineralType && l.store[l.mineralType] >= LAB_BOOST_MINERAL * unBoostedBodies.length && l.store.energy >= LAB_BOOST_ENERGY * unBoostedBodies.length
      ),
      mineralType
    };
  }).find((l) => l.lab)?.lab;
  if (lab) {
    if (creep.pos.isNearTo(lab)) {
      return lab.boostCreep(creep);
    } else {
      return moveMeTo(lab);
    }
  } else {
    return null;
  }
}
function findBuildTarget(creep) {
  const orangeFlags = Object.values(Game.flags).filter((f) => f.color === COLOR_ORANGE && f.pos.roomName === creep.memory.baseRoom);
  if (orangeFlags.length > 0) {
    const site = creep.pos.findClosestByPath([
      // 最優先があっても自分が大きくなれる場合はそっちを優先したい
      ...Object.values(Game.constructionSites).filter((s) => s.structureType === STRUCTURE_SPAWN || s.structureType === STRUCTURE_EXTENSION),
      ...orangeFlags.map((f) => f.pos.lookFor(LOOK_CONSTRUCTION_SITES)).flat()
    ]);
    if (site) {
      return site.id;
    }
  }
  const room = Game.rooms[creep.memory.baseRoom];
  const center = room.storage || getMainSpawn(room) || room.getPositionAt(25, 25);
  return _(getSitesInRoom(Game.rooms[creep.memory.baseRoom])).sortBy((s) => {
    return s.pos.getRangeTo(center) * (s.progressTotal - s.progress);
  }).first()?.id;
}
var WALL_ROAD_DECAY = 15e3;
function findRepairTarget(creep) {
  const terrain = creep.room.getTerrain();
  const { all, road } = findMyStructures(creep.room);
  const damagedTonnel = road.filter((r) => terrain.get(r.pos.x, r.pos.y) === TERRAIN_MASK_WALL && r.hits < WALL_ROAD_DECAY * 2);
  if (damagedTonnel.length) {
    return _(damagedTonnel).min((t) => t.hits).id;
  }
  return _(
    all.filter((s) => {
      const dismantleFlags = s.pos.lookFor(LOOK_FLAGS).filter((f) => f.color === COLOR_BROWN);
      if (dismantleFlags.length) {
        return false;
      }
      if (s.structureType === STRUCTURE_ROAD) {
        return false;
      }
      return s.hits < Math.min(s.hitsMax, 3e5);
    })
  ).sortBy((s) => s.hits * ROAD_DECAY_TIME + ("ticksToDecay" in s ? s.ticksToDecay || 0 : ROAD_DECAY_TIME)).first()?.id;
}

// src/roles/claimer.ts
var behavior8 = (claimer) => {
  if (!isClaimer(claimer)) {
    return console.log(`${claimer.name} is not Builder`);
  }
  const moveMeTo = (target2) => customMove(claimer, target2, {});
  const flag = Game.flags[claimer.memory.flagName];
  if (!flag) {
    claimer.suicide();
  }
  if ((flag.room?.controller?.level || 0) > 0) {
    const spawn = getSpawnsOrderdByRange(flag).first();
    if (spawn) {
      const recycle = spawn.recycleCreep(claimer);
      if (recycle === OK) {
        return recycle;
      } else if (recycle === ERR_NOT_IN_RANGE) {
        return moveMeTo(spawn);
      }
    } else {
      return ERR_NOT_FOUND;
    }
  }
  const target = flag.room?.controller || flag;
  if (target.room?.name === claimer.room.name && "structureType" in target) {
    const claimed = claimer.claimController(target);
    switch (claimed) {
      case ERR_NOT_IN_RANGE:
        moveMeTo(target);
        break;
      case OK:
        break;
      default:
        console.log("claimer", RETURN_CODE_DECODER[claimed.toString()]);
        break;
    }
  } else {
    moveMeTo(target);
  }
};
var claimer_default = behavior8;
function isClaimer(creep) {
  return creep.memory.role === "claimer";
}

// src/roles/defender.ts
var behavior9 = (creep) => {
  const moveMeTo = (target, opt) => customMove(creep, target, {
    ...opt
  });
  if (!isD(creep)) {
    return console.log(`${creep.name} is not Defender`);
  }
  if (creep.room.name !== creep.memory.baseRoom) {
    const controller = Game.rooms[creep.memory.baseRoom]?.controller;
    return controller && moveMeTo(controller);
  }
  if (creep.memory.targetId || (creep.memory.targetId = creep.pos.findClosestByRange(FIND_HOSTILE_CREEPS, { filter: (c) => c.owner.username === "Invader" })?.id) || (creep.memory.targetId = creep.pos.findClosestByRange(FIND_HOSTILE_STRUCTURES)?.id)) {
    const target = Game.getObjectById(creep.memory.targetId);
    if (target) {
      if ("structureType" in target || "body" in target && target.body.filter((b) => b.type === ATTACK).length === 0) {
        moveMeTo(target);
      } else {
        const rampartInRange = target.pos.findClosestByRange(FIND_STRUCTURES, {
          filter: (s) => s.structureType === STRUCTURE_RAMPART && s.my && target.pos.inRangeTo(s, 3)
        });
        if (rampartInRange) {
          moveMeTo(rampartInRange);
        } else if (creep.pos.isNearTo(target)) {
          const start = creep.pos.getDirectionTo(target) + 3;
          creep.move(
            _.range(start, start + 3).map((dir) => {
              if (dir > 8) {
                dir = dir - 8;
              }
              return dir;
            })[_.random(2)]
          );
        } else {
          moveMeTo(target, { range: 3 });
        }
      }
      if ((creep.room.controller?.safeMode || 0) === 0 && target) {
        if (creep.pos.findInRange(FIND_HOSTILE_CREEPS, 3).length > 1) {
          creep.rangedMassAttack();
        } else {
          creep.rangedAttack(target);
        }
        if (creep.pos.isNearTo(target)) {
          if ("structureType" in target) {
            creep.dismantle(target);
          }
          creep.attack(target);
        }
      }
    } else {
      creep.memory.targetId = void 0;
      return ERR_NOT_FOUND;
    }
  }
  const heald = _(creep.pos.findInRange(FIND_MY_CREEPS, 3, { filter: (s) => s.hits < s.hitsMax - creep.getActiveBodyparts(HEAL) * HEAL_POWER })).tap((creeps) => {
    const target = _(creeps).min((c) => c.hits);
    if (target) {
      if (creep.pos.isNearTo(target)) {
        creep.heal(target);
      } else {
        creep.rangedHeal(target);
      }
    }
  }).run().length;
  if (!creep.memory.targetId && heald === 0) {
    const spawn = creep.pos.findClosestByPath(FIND_MY_STRUCTURES, { filter: (s) => s.my && s.structureType === STRUCTURE_SPAWN });
    if (spawn && spawn.recycleCreep(creep) === ERR_NOT_IN_RANGE) {
      moveMeTo(spawn);
    }
  }
};
var defender_default = behavior9;
function isD(creep) {
  return creep.memory.role === "defender";
}

// src/roles/dismantler.ts
var behavior10 = (creep) => {
  if (!isTarget(creep)) {
    return console.log(`${creep.name} is not Dismantler`);
  }
  const checkMode3 = () => {
    const workUnit = creep.getActiveBodyparts(WORK) / 4;
    let nextMode = creep.memory.mode;
    if (creep.store.energy < workUnit) {
      nextMode = "W";
    } else if (creep.store.getFreeCapacity(RESOURCE_ENERGY) < workUnit) {
      nextMode = "D";
    }
    if (nextMode !== creep.memory.mode) {
      creep.memory.mode = nextMode;
      creep.memory.targetId = void 0;
      creep.memory.transferId = void 0;
    }
  };
  checkMode3();
  if (creep.memory.mode === "D") {
    let storage = creep.memory.transferId && Game.getObjectById(creep.memory.transferId);
    if (!storage || storage.store.getFreeCapacity(RESOURCE_ENERGY) === 0) {
      storage = creep.pos.findClosestByRange(FIND_STRUCTURES, { filter: (s) => "store" in s && s.store.getFreeCapacity(RESOURCE_ENERGY) > 0 });
      if (!storage) {
        return randomWalk(creep);
      }
      creep.memory.transferId = storage?.id;
    }
    const transfer = creep.transfer(storage, RESOURCE_ENERGY);
    switch (transfer) {
      case ERR_NOT_IN_RANGE:
        return customMove(creep, storage);
      case ERR_NO_PATH:
        creep.memory.transferId = creep.pos.findClosestByPath(FIND_STRUCTURES, {
          filter: (s) => "store" in s && s.store.getFreeCapacity(RESOURCE_ENERGY) > 0
        })?.id;
        return ERR_NO_PATH;
      default:
        creep.say(RETURN_CODE_DECODER[transfer]);
    }
  } else {
    let target = creep.memory.targetId && Game.getObjectById(creep.memory.targetId);
    if (!target) {
      target = creep.pos.findClosestByPath(FIND_STRUCTURES, {
        filter: (s) => {
          return s.pos.lookFor(LOOK_FLAGS).filter((f) => f.color === COLOR_BROWN).length;
        }
      });
      creep.memory.targetId = target?.id;
    }
    if (!target) {
      creep.say("NO TARGET");
      return OK;
    }
    const dismantle = creep.dismantle(target);
    if (dismantle === OK) {
      return OK;
    }
    if (dismantle === ERR_NOT_IN_RANGE) {
      return customMove(creep, target);
    } else {
      creep.memory.targetId = void 0;
      console.log(`dismantle ${RETURN_CODE_DECODER[dismantle]} ${target.structureType} ${target.id}`);
      creep.say(RETURN_CODE_DECODER[dismantle]);
    }
  }
};
var dismantler_default = behavior10;
var isTarget = (c) => {
  return c.memory.role === "dismantler";
};

// src/roles/gatherer.ts
var behavior11 = (creep) => {
  const { room } = creep;
  const moveMeTo = (target, opt) => {
    customMove(creep, target, {
      ...opt
    });
  };
  if (!isGatherer(creep)) {
    return console.log(`${creep.name} is not Gatherer`);
  }
  if (!creep.room.storage) {
    return creep.suicide();
  }
  function checkMode3() {
    if (!isGatherer(creep)) {
      return console.log(`${creep.name} is not Gatherer`);
    }
    const newMode = ((c) => {
      if (c.memory.mode === "D" && creep.store.getUsedCapacity() === 0) {
        return "G";
      }
      if (c.memory.mode === "G" && creep.store.getUsedCapacity() >= Math.min(creep.store.getCapacity(RESOURCE_ENERGY), creep.room.controller ? EXTENSION_ENERGY_CAPACITY[creep.room.controller.level] : CARRY_CAPACITY)) {
        return "D";
      }
      return c.memory.mode;
    })(creep);
    if (creep.memory.mode !== newMode) {
      creep.say(newMode);
      creep.memory.mode = newMode;
      delete creep.memory.dismantleId;
      if (newMode === "G") {
        creep.memory.storeId = void 0;
      }
      if (newMode === "D") {
        (creep.room.memory.carrySize = creep.room.memory.carrySize || {}).gatherer = ((creep.room.memory.carrySize?.gatherer || 100) * 100 + creep.store.energy) / 101;
      }
    }
  }
  checkMode3();
  const center = room.storage || getMainSpawn(room);
  if (!center) {
    return creep.say("center not found");
  }
  if (creep.memory.storeId) {
    const store = Game.getObjectById(creep.memory.storeId);
    if (!store || store && "store" in store && store.store.energy < CARRY_CAPACITY) {
      creep.memory.storeId = void 0;
    }
  }
  if (!creep.memory.storeId) {
    creep.memory.storeId = creep.pos.findClosestByPath(FIND_TOMBSTONES, {
      filter: (r) => {
        return r.store.getUsedCapacity() !== 0;
      }
    })?.id;
  }
  if (!creep.memory.storeId) {
    creep.memory.storeId = _(creep.room.find(FIND_HOSTILE_STRUCTURES).filter((s) => "store" in s)).sortBy((s) => s.pos.getRangeTo(creep)).first()?.id;
  }
  if (!creep.memory.storeId) {
    creep.memory.storeId = creep.pos.findClosestByPath(FIND_RUINS, {
      filter: (r) => {
        return r.store.getUsedCapacity() !== 0;
      }
    })?.id;
  }
  if (!creep.memory.storeId && creep.memory.mode === "G") {
    const spawn = creep.pos.findClosestByPath(findMyStructures(creep.room).spawn);
    return spawn?.recycleCreep(creep) === ERR_NOT_IN_RANGE && customMove(creep, spawn.pos);
  }
  if (creep.memory.storeId && creep.memory.mode === "G") {
    const dismantle = (creep.memory.dismantleId = creep.memory.dismantleId || creep.pos.findClosestByRange(FIND_HOSTILE_STRUCTURES)?.id) && Game.getObjectById(creep.memory.dismantleId);
    if (dismantle) {
      if (creep.dismantle(dismantle) === ERR_NOT_IN_RANGE) {
        return moveMeTo(dismantle);
      }
    } else {
      delete creep.memory.dismantleId;
    }
    const store = Game.getObjectById(creep.memory.storeId);
    if (store) {
      if (!creep.pos.isNearTo(store)) {
        moveMeTo(store, { range: 1 });
      }
      if (creep.pos.isNearTo(store)) {
        const target = _(RESOURCES_ALL).filter((r) => (store.store.getUsedCapacity(r) || 0) > 0).sort((r1, r2) => (store.store.getUsedCapacity(r1) || 0) - (store.store.getUsedCapacity(r2) || 0)).first();
        creep.memory.worked = target && creep.withdraw(store, target, Math.min(store.store.getUsedCapacity(target) || 0, creep.store.getFreeCapacity(target)));
        switch (creep.memory.worked) {
          // 空の時
          case ERR_NOT_ENOUGH_RESOURCES:
            creep.memory.storeId = void 0;
            checkMode3();
            break;
          // お腹いっぱい
          case ERR_FULL:
            checkMode3();
            break;
          // 有りえない系
          case ERR_NOT_IN_RANGE:
          //先に判定してるのでないはず
          case ERR_NOT_OWNER:
          case ERR_INVALID_TARGET:
          case ERR_INVALID_ARGS:
            console.log(`${creep.name} withdraw returns ${RETURN_CODE_DECODER[creep.memory.worked.toString()]}:${JSON.stringify(store)}`);
            creep.memory.storeId = void 0;
            creep.say(RETURN_CODE_DECODER[creep.memory.worked.toString()]);
            break;
          // 問題ない系
          case OK:
          case ERR_BUSY:
          default:
            creep.memory.storeId = void 0;
            checkMode3();
            break;
        }
      }
    }
  }
  if (creep.memory.mode === "D") {
    if (!creep.pos.isNearTo(creep.room.storage)) {
      moveMeTo(creep.room.storage, { range: 1 });
    }
    if (creep.pos.isNearTo(creep.room.storage)) {
      const returnVal = _(RESOURCES_ALL).map((r) => {
        return creep.room.storage && creep.transfer(creep.room.storage, r);
      }).find((ret) => ret !== OK) || OK;
      switch (returnVal) {
        // 手持ちがない
        case ERR_NOT_ENOUGH_RESOURCES:
          checkMode3();
          break;
        // 対象が変
        // 有りえない系
        case ERR_INVALID_TARGET:
        // 対象が変
        case ERR_NOT_IN_RANGE:
        //先に判定してるのでないはず
        case ERR_NOT_OWNER:
        // 自creepじゃない
        case ERR_INVALID_ARGS:
          console.log(`${creep.name} transfer returns ${RETURN_CODE_DECODER[returnVal.toString()]}`);
          creep.say(RETURN_CODE_DECODER[returnVal.toString()]);
          break;
        // 問題ない系
        case OK:
        case ERR_BUSY:
        // spawining
        case ERR_FULL:
        // 満タン
        default:
          break;
      }
    }
  }
};
var gatherer_default = behavior11;
function isGatherer(creep) {
  return creep.memory.role === "gatherer";
}

// src/roles/harvester.ts
var behavior12 = (creep) => {
  if (!isHarvester(creep)) {
    console.log(`${creep.name} is not harvester`);
    return ERR_INVALID_TARGET;
  }
  if (creep.room.name !== creep.memory.baseRoom) {
    const targetRoom = Game.rooms[creep.memory.baseRoom];
    creep.say(targetRoom ? "GOTO " + targetRoom.name : "invisible room");
    if (targetRoom) {
      const source2 = targetRoom.controller || _.first(targetRoom.find(FIND_SOURCES)) || new RoomPosition(25, 25, targetRoom.name);
      return customMove(creep, source2);
    } else {
      return moveRoom(creep, creep.room.name, creep.memory.baseRoom);
    }
  }
  const moveMeTo = (target, opt) => {
    const pos = "pos" in target ? target.pos : target;
    Game.rooms[pos.roomName]?.visual.text("x", pos, {
      color: toColor(creep)
    });
    PathFinder.use(true);
    const result = customMove(creep, target, {
      maxRooms: 1,
      ...opt
    });
    PathFinder.use(false);
    return result;
  };
  const { container = [], link = [] } = findMyStructures(creep.room);
  const source = Game.getObjectById(creep.memory.harvestTargetId);
  if (!source) {
    const spawn = getMainSpawn(creep.room);
    if (spawn) {
      if (spawn.pos.isNearTo(creep)) {
        spawn.recycleCreep(creep);
      } else {
        moveMeTo(spawn);
      }
    }
    return;
  }
  creep.memory.worked = creep.harvest(source);
  switch (creep.memory.worked) {
    case ERR_NOT_IN_RANGE:
      moveMeTo(source, {
        range: 1,
        maxRooms: 1
      });
      break;
    // 来ないはずのやつ
    case ERR_INVALID_TARGET:
    // 対象が変
    case ERR_NOT_OWNER:
    // 自creepじゃない
    case ERR_NOT_FOUND:
    // mineralは対象外
    case ERR_NO_BODYPART:
      console.log(`${creep.name} harvest returns ${RETURN_CODE_DECODER[creep.memory.worked.toString()]}`);
      creep.say(RETURN_CODE_DECODER[creep.memory.worked.toString()]);
      break;
    // 大丈夫なやつ
    case OK:
    // OK
    case ERR_NOT_ENOUGH_RESOURCES:
      break;
    case ERR_TIRED:
    // 疲れた
    case ERR_BUSY:
    // spawning
    default:
      creep.say(RETURN_CODE_DECODER[creep.memory.worked.toString()]);
      break;
  }
  if (creep.memory.worked === OK && source.pos.findInRange([...source.room.find(FIND_CONSTRUCTION_SITES, { filter: (s) => s.structureType === STRUCTURE_CONTAINER }), ...container, ...link], 2).length === 0 && creep.pos.roomName === creep.memory.baseRoom) {
    creep.pos.createConstructionSite(STRUCTURE_CONTAINER);
  }
  pickUpAll(creep);
  if (creep.store.getFreeCapacity(RESOURCE_ENERGY) < creep.getActiveBodyparts(WORK) * 2) {
    const site = creep.pos.findClosestByRange(FIND_CONSTRUCTION_SITES, {
      filter: (s) => s.structureType === STRUCTURE_CONTAINER || s.structureType === STRUCTURE_LINK || s.structureType === STRUCTURE_SPAWN || s.structureType === STRUCTURE_EXTENSION
    });
    if (site) {
      creep.build(site);
    }
  }
  const damaged = creep.pos.findClosestByRange(FIND_STRUCTURES, {
    filter: (s) => {
      return s.structureType !== STRUCTURE_ROAD && creep.pos.isNearTo(s) && s.hits < s.hitsMax && s.hits <= CONTAINER_DECAY;
    }
  });
  if (damaged) {
    creep.repair(damaged);
  }
  if (creep.store.getUsedCapacity(RESOURCE_ENERGY) >= creep.getActiveBodyparts(WORK) * BUILD_POWER) {
    const availableLink = link.find((l) => creep.pos.isNearTo(l) && l.store.energy < l.store.getCapacity(RESOURCE_ENERGY));
    if (availableLink) {
      const nearContainer = container.find((c) => c.store.energy > 0 && creep.pos.isNearTo(c));
      if (nearContainer) {
        creep.withdraw(nearContainer, RESOURCE_ENERGY);
      }
      creep.transfer(availableLink, RESOURCE_ENERGY);
    } else {
      const nearContainer = container.find((c) => c.store.getFreeCapacity(RESOURCE_ENERGY) > 0 && creep.pos.isNearTo(c));
      if (nearContainer) {
        creep.transfer(nearContainer, RESOURCE_ENERGY);
      }
    }
  }
};
var harvester_default = behavior12;
function isHarvester(c) {
  return "role" in c.memory && c.memory.role === "harvester";
}

// src/roles/hauler.ts
var behavior13 = (creep) => {
  if (!isTarget2(creep)) {
    console.log(`${creep.name} is not harvester`);
    return ERR_INVALID_TARGET;
  }
  const moveMeTo = (target, opt) => {
    const pos = "pos" in target ? target.pos : target;
    Game.rooms[pos.roomName]?.visual.text("x", pos, {
      color: toColor(creep)
    });
    return customMove(creep, target, {
      maxRooms: 1,
      ...opt
    });
  };
  if (creep.room.name !== creep.memory.baseRoom) {
    const targetRoom = Game.rooms[creep.memory.baseRoom];
    creep.say(targetRoom ? "GOTO " + targetRoom.name : "invisible room");
    if (targetRoom) {
      const source2 = targetRoom.controller || _.first(targetRoom.find(FIND_SOURCES)) || new RoomPosition(25, 25, targetRoom.name);
      return customMove(creep, source2);
    } else {
      return moveRoom(creep, creep.room.name, creep.memory.baseRoom);
    }
  }
  const memory = creep.memory;
  const mainSpawn = getMainSpawn(creep.room);
  const source = Game.getObjectById(memory.sourceId);
  if (!source) {
    creep.say("NO SOURCE");
    if (mainSpawn) {
      if (creep.pos.isNearTo(mainSpawn)) {
        return mainSpawn.recycleCreep(creep);
      } else {
        return moveMeTo(mainSpawn);
      }
    } else {
      return creep.suicide();
    }
  }
  const checkMode3 = () => {
    let newMode = creep.memory.mode;
    if (creep.store.getFreeCapacity(RESOURCE_ENERGY) === 0) {
      newMode = "D";
    } else if (creep.store.energy === 0) {
      newMode = "G";
    }
    if (creep.memory.mode !== newMode) {
      creep.say(newMode);
      creep.memory.mode = newMode;
      delete creep.memory.targetId;
      delete creep.memory.transferId;
    }
  };
  checkMode3();
  if (memory.mode === "D") {
    let storage = memory.transferId && Game.getObjectById(memory.transferId);
    if (!storage || storage.store.getFreeCapacity(RESOURCE_ENERGY) === 0) {
      if (creep.room.storage) {
        storage = creep.room.storage;
      } else {
        storage = findTransferTarget(creep.room);
      }
      creep.memory.transferId = storage?.id;
    }
    if (!storage) {
      creep.say("NO STORAGE");
      creep.memory.mode = "G";
      delete creep.memory.targetId;
      delete creep.memory.transferId;
      return ERR_NOT_FOUND;
    }
    const transfered = creep.transfer(storage, RESOURCE_ENERGY);
    switch (transfered) {
      case ERR_NOT_IN_RANGE:
        moveMeTo(storage);
        break;
      case OK:
      case ERR_FULL:
        break;
      default:
        creep.say(RETURN_CODE_DECODER[transfered.toString()]);
    }
  } else {
    let target = creep.memory.targetId && Game.getObjectById(creep.memory.targetId);
    if (!target || "store" in target && target.store.energy === 0) {
      const { container = [], link = [] } = findMyStructures(creep.room);
      target = mainSpawn?.pos.findClosestByRange(link, { filter: (l) => l.pos.inRangeTo(mainSpawn, 3) && l.store.energy > CARRY_CAPACITY }) || source.pos.findClosestByRange(FIND_DROPPED_RESOURCES, { filter: (s) => s.resourceType === RESOURCE_ENERGY }) || source.pos.findClosestByRange([...source.pos.findInRange(container, 3), ...source.room.find(FIND_TOMBSTONES), ...source.room.find(FIND_RUINS)], {
        filter: (s) => s.store.energy > 0
      });
      creep.memory.targetId = target?.id;
    }
    if (!target) {
      return moveMeTo(source, { range: 3 });
    }
    const worked = "resourceType" in target ? creep.pickup(target) : creep.withdraw(target, RESOURCE_ENERGY);
    switch (worked) {
      case ERR_NOT_IN_RANGE:
        moveMeTo(target);
        break;
      case OK:
        break;
      default:
        creep.say(RETURN_CODE_DECODER[worked.toString()]);
    }
  }
};
var hauler_default = behavior13;
function isTarget2(c) {
  return "role" in c.memory && c.memory.role === "hauler";
}

// src/structures/terminal.ts
function behaviors2(t) {
  logUsage(`terminal:${t.room.name}`, () => {
    if (!isTerminal(t)) {
      return console.log(`${t.id} is not terminal`);
    }
    const memory = (Memory.terminals = Memory.terminals || {})[t.id] = Memory.terminals[t.id] || {};
    if (memory.cache) {
      t.room.visual.text(memory.cache.toLocaleString(), t.pos.x, t.pos.y, { font: 0.25, color: "#ffff00" });
    }
    if (t.cooldown > 0) {
      return ERR_BUSY;
    }
    const me = assignTerminalMemory(t);
    const terminals = getTerminals();
    if (sharing(me, terminals) === OK) {
      return OK;
    }
    if (Game.cpu.bucket < 5e3) {
      return OK;
    }
    updateCache(me);
    if (monitorMarket(me) === OK) {
      return OK;
    }
  });
}
function isTerminal(s) {
  return s.structureType === STRUCTURE_TERMINAL;
}
function getRoomResource(room, r) {
  const labs = getLabs(room);
  const { labCarrier = [], mineralHarvester = [] } = getCreepsInRoom(room);
  const { storage, terminal, factory } = findMyStructures(room);
  return _([storage, terminal, factory, ...labs.value(), ...labCarrier, ...mineralHarvester]).compact().sum((s) => s.store[r]);
}
var priceCache = {};
function getAveragePrice(resourceType) {
  const cached = priceCache[resourceType];
  const currentDate = getHistoryDate();
  if (cached?.date === currentDate) {
    return cached.price;
  }
  const history = Game.market.getHistory(resourceType);
  const volume = _.sum(history, (h) => h.volume);
  const price = volume > 0 ? _.sum(history, (h) => h.avgPrice * h.volume) / volume : void 0;
  priceCache[resourceType] = { date: currentDate, price };
  return price;
}
var BUY_TARGET = [RESOURCE_CATALYST, RESOURCE_HYDROGEN, RESOURCE_OXYGEN, RESOURCE_LEMERGIUM, RESOURCE_UTRIUM, RESOURCE_KEANIUM, RESOURCE_ZYNTHIUM];
var SELL_TARGETS = [
  // factory生産物
  ..._(Object.entries(COMMODITIES)).filter(([_2, c]) => {
    return "level" in c;
  }).sortBy(([_2, c]) => {
    return -("level" in c ? c.level || 0 : 0);
  }).map(([key]) => {
    return key;
  }).run(),
  // xxx_bar
  RESOURCE_LEMERGIUM_BAR,
  RESOURCE_UTRIUM_BAR,
  RESOURCE_KEANIUM_BAR,
  RESOURCE_ZYNTHIUM_BAR,
  RESOURCE_OXIDANT,
  RESOURCE_REDUCTANT,
  RESOURCE_PURIFIER,
  ...BUY_TARGET
];
function assignTerminalMemory(terminal) {
  if (!Memory.terminals) {
    Memory.terminals = {};
  }
  if (!Memory.terminals[terminal.id]) {
    Memory.terminals[terminal.id] = {};
  }
  return Object.assign(terminal, {
    memory: Memory.terminals[terminal.id]
  });
}
function sharing(t, terminals) {
  const fullfilledResource = RESOURCES_ALL.find((r) => {
    return r !== RESOURCE_ENERGY && t.store[r] > getTerminalTarget(t.room, r);
  })?.[0];
  if (!fullfilledResource) {
    return ERR_NOT_ENOUGH_RESOURCES;
  }
  const shortageTerminal = terminals.find((t2) => t2.store[fullfilledResource] < TRANSFER_THRESHOLD);
  if (!shortageTerminal) {
    return ERR_NOT_FOUND;
  }
  return t.send(fullfilledResource, TRANSFER_THRESHOLD / 2, shortageTerminal.room.name);
}
function updateCache(terminal) {
  const memory = terminal.memory;
  if (memory.reserved) {
    const allOrderHistory = [...Game.market.outgoingTransactions, ...Game.market.incomingTransactions];
    if (memory.reserved.type === ORDER_SELL) {
      const executed = allOrderHistory.find((t) => {
        return t.time === memory.reserved?.time && t.order?.id === memory.reserved.orderId && t.from === terminal.room.name;
      });
      if (executed) {
        memory.cache = (memory.cache || 0) + executed.amount * (executed.order?.price || 0);
      }
    } else {
      const executed = allOrderHistory.find((t) => {
        return t.time === memory.reserved?.time && t.order?.id === memory.reserved.orderId && t.to === terminal.room.name;
      });
      if (executed) {
        memory.cache = (memory.cache || 0) - executed.amount * (executed.order?.price || 0);
      }
    }
    memory.lastReserve = memory.reserved;
    memory.reserved = void 0;
  }
}
function monitorMarket(terminal) {
  const memory = terminal.memory;
  if (memory.cache) {
    const shortage = BUY_TARGET.find((t) => {
      return getRoomResource(terminal.room, t) < TRANSFER_THRESHOLD;
    });
    if (!shortage) {
      return OK;
    }
    const avgPrice = getAveragePrice(shortage);
    if (avgPrice === void 0) {
      return ERR_NOT_FOUND;
    }
    const buyFactor = getFactor(terminal, shortage, ORDER_BUY);
    const sellOrderToBuy = _(
      Game.market.getAllOrders({
        resourceType: shortage,
        type: ORDER_SELL
      })
    ).filter((o) => o.remainingAmount > 0).filter((o) => o.price <= avgPrice * buyFactor).sortBy((o) => o.price).first();
    if (!sellOrderToBuy) {
      console.log(`terminal:${terminal.room.name} ${shortage}\u306E\u624B\u9803\u306A\u58F2\u308A\u6CE8\u6587\u306A\u3057(\u76F8\u5834:${_.round(avgPrice, 3)} * ${buyFactor})`);
      setFactor(terminal, shortage, buyFactor * 1.1, ORDER_BUY);
      return ERR_NOT_FOUND;
    }
    if (memory.cache < sellOrderToBuy.price) {
      memory.cache = void 0;
      return ERR_NOT_ENOUGH_RESOURCES;
    }
    const dealResult = Game.market.deal(
      sellOrderToBuy.id,
      Math.min(TRANSFER_THRESHOLD, Math.floor((memory.cache || 0) / sellOrderToBuy.price), sellOrderToBuy.remainingAmount),
      terminal.room.name
    );
    if (dealResult === OK) {
      setFactor(terminal, shortage, buyFactor * 0.5, ORDER_BUY);
      memory.reserved = {
        orderId: sellOrderToBuy.id,
        type: ORDER_BUY,
        time: Game.time
      };
    }
    return dealResult;
  } else {
    const target = _(SELL_TARGETS).filter((t) => terminal.store[t] >= TRANSFER_THRESHOLD * 2).sortBy((t) => {
      return -(getRoomResource(terminal.room, t) || 0);
    }).first();
    if (!target) {
      return ERR_NOT_ENOUGH_RESOURCES;
    }
    const avgPrice = getAveragePrice(target);
    if (avgPrice === void 0) {
      return ERR_NOT_FOUND;
    }
    const sellFactor = getFactor(terminal, target, ORDER_SELL);
    const buyOrderToSell = _(
      Game.market.getAllOrders({
        type: ORDER_BUY,
        resourceType: target
      })
    ).filter((o) => {
      return o.remainingAmount > 0;
    }).filter((o) => o.price >= avgPrice * sellFactor).sortBy((o) => {
      return -o.price;
    }).first();
    if (!buyOrderToSell) {
      console.log(`terminal:${terminal.room.name} ${target}\u306E\u624B\u9803\u306A\u8CB7\u3044\u6CE8\u6587\u306A\u3057(\u76F8\u5834:${_.round(avgPrice, 3)} * ${sellFactor})`);
      setFactor(terminal, target, sellFactor * 0.9, ORDER_SELL);
      return ERR_NOT_FOUND;
    }
    const dealResult = Game.market.deal(buyOrderToSell.id, Math.min(TRANSFER_THRESHOLD, buyOrderToSell.remainingAmount), terminal.room.name);
    if (dealResult === OK) {
      setFactor(terminal, target, sellFactor * 2, ORDER_SELL);
      memory.reserved = {
        time: Game.time,
        type: ORDER_SELL,
        orderId: buyOrderToSell.id
      };
    }
    return dealResult;
  }
}
function getHistoryDate() {
  const d = /* @__PURE__ */ new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}
function getTerminalTarget(room, type) {
  const roomMineral = room.find(FIND_MINERALS).at(0);
  return type === RESOURCE_ENERGY || roomMineral?.mineralType === type ? TRANSFER_THRESHOLD * 10 : TRANSFER_THRESHOLD * 2;
}
function getFactor(t, r, type) {
  return t.memory.factors?.[r]?.[type] || 1;
}
function setFactor(t, r, newFactor, type) {
  if (!t.memory.factors) {
    t.memory.factors = {};
  }
  if (!t.memory.factors[r]) {
    t.memory.factors[r] = {};
  }
  t.memory.factors[r][type] = newFactor;
  return t.memory.factors;
}

// src/utils/common.ts
function ObjectKeys(o) {
  return Object.keys(o || {});
}
function ObjectEntries(o) {
  return Object.entries(o);
}
var allResouces = {};
function getRoomResouces(room) {
  allResouces = allResouces || {};
  let roomResouces = allResouces[room.name];
  if (roomResouces && roomResouces.timestamp === Game.time) {
    return roomResouces;
  }
  roomResouces = allResouces[room.name] = {
    timestamp: Game.time
  };
  const { factory } = findMyStructures(room);
  for (const storage of _.compact([room.storage, room.terminal, factory, ...getLabs(room).run(), ...getCreepsInRoom(room).labCarrier || []])) {
    for (const resource of RESOURCES_ALL) {
      roomResouces[resource] = (roomResouces[resource] || 0) + (storage.store.getUsedCapacity(resource) ?? 0);
    }
  }
  return roomResouces;
}
var COMMODITY_INGREDIENTS = _(ObjectEntries(COMMODITIES)).map(([key, value]) => {
  return [key, ...ObjectKeys(value.components)];
}).flatten().uniq();
var ALL_REACTIONS = _(ObjectKeys(REVERSE_REACTIONS)).sortBy((r) => r === "G" ? 0 : r.length);

// src/roles/labCarrier.ts
var behavior14 = (creep) => {
  const { room } = creep;
  const { terminal, storage } = room;
  if (!terminal || !storage) {
    return ERR_NOT_FOUND;
  }
  const moveMeTo = (target, opt) => customMove(creep, target, {
    ...opt
  });
  if (!isTarget3(creep)) {
    return console.log(`${creep.name} is not LabCarrier`);
  }
  if (creep.store.getUsedCapacity() === 0) {
    const labs = getLabState(room);
    const nextMode = checkMode(creep, labs);
    if (creep.memory.mode !== nextMode.mode || creep.memory.mineralType !== nextMode.mineralType) {
      creep.say(`${nextMode.mode}:${nextMode.mineralType}`);
    }
    creep.memory.mode = nextMode.mode;
    creep.memory.mineralType = nextMode.mineralType;
    creep.memory.storeId = nextMode.storeId;
    creep.memory.transferId = nextMode.transferId;
  }
  if (creep.memory.mode !== "N" && !creep.memory.mineralType) {
    return ERR_NOT_FOUND;
  }
  const withdrawBy2 = (target, resource, amount) => {
    if (!target) {
      return ERR_NOT_FOUND;
    }
    const result = creep.withdraw(target, resource, amount);
    switch (result) {
      case ERR_NOT_IN_RANGE:
        return moveMeTo(target);
      default:
        return result;
    }
  };
  const transferTo = (target, resource, amount) => {
    if (!target) {
      return ERR_NOT_FOUND;
    }
    const result = creep.transfer(target, resource, amount);
    switch (result) {
      case ERR_NOT_IN_RANGE:
        return moveMeTo(target);
      case ERR_FULL:
      case ERR_INVALID_TARGET:
      case ERR_NOT_ENOUGH_RESOURCES:
        creep.memory.mode = "N";
        return result;
      default:
        return result;
    }
  };
  const modeN = () => {
    const type = Object.entries(creep.store).find(([_2, value]) => typeof value === "number" && value > 0)?.[0];
    if (!type) {
      return OK;
    }
    return transferTo(terminal.store[type] < getTerminalTarget(room, type) ? terminal : storage, type);
  };
  const modeLWorLC = () => {
    if (creep.store.getUsedCapacity() > 0) {
      const transferType = Object.entries(creep.store).find(([_2, value]) => typeof value === "number" && value > 0)?.at(0);
      return transferTo(creep.memory.transferId && Game.getObjectById(creep.memory.transferId), transferType);
    } else {
      const lab = creep.memory.storeId && Game.getObjectById(creep.memory.storeId);
      if (!lab || !("mineralType" in lab) || !lab.mineralType) {
        console.log("lab is " + (lab && lab.structureType));
        return ERR_INVALID_TARGET;
      }
      return withdrawBy2(lab, lab.mineralType);
    }
  };
  const modeLR = () => {
    if (!creep.memory.mineralType) {
      return ERR_INVALID_ARGS;
    }
    if (creep.store.getUsedCapacity() > 0) {
      return transferTo(creep.memory.transferId && Game.getObjectById(creep.memory.transferId), creep.memory.mineralType);
    } else {
      const storage2 = creep.memory.storeId && Game.getObjectById(creep.memory.storeId);
      if (!storage2) {
        return ERR_NOT_FOUND;
      }
      return withdrawBy2(storage2, creep.memory.mineralType);
    }
  };
  const factory = findMyStructures(creep.room).factory;
  const modeTO = () => {
    if (!creep.memory.mineralType) {
      return ERR_INVALID_ARGS;
    }
    if (creep.store.getUsedCapacity() === 0) {
      const amount = Math.min(
        terminal.store[creep.memory.mineralType] - getTerminalTarget(room, creep.memory.mineralType),
        creep.store.getFreeCapacity(creep.memory.mineralType)
      );
      if (amount <= 0) {
        return ERR_NOT_ENOUGH_RESOURCES;
      }
      return withdrawBy2(terminal, creep.memory.mineralType, amount);
    } else {
      const transferTarget = Object.entries(creep.store).find(([_2, value]) => typeof value === "number" && value > 0)?.[0];
      if (!transferTarget) {
        return ERR_INVALID_ARGS;
      }
      return transferTo(factory && factory.store[transferTarget] < TRANSFER_THRESHOLD ? factory : storage, transferTarget);
    }
  };
  const modeTI = () => {
    const store = creep.memory.storeId && Game.getObjectById(creep.memory.storeId);
    if (!creep.memory.mineralType || !store) {
      return ERR_INVALID_ARGS;
    }
    if (creep.store.getUsedCapacity() === 0) {
      const amount = Math.min(
        getTerminalTarget(room, creep.memory.mineralType) - terminal.store[creep.memory.mineralType],
        store.store[creep.memory.mineralType],
        creep.store.getFreeCapacity(creep.memory.mineralType)
      );
      if (amount <= 0) {
        return ERR_NOT_ENOUGH_RESOURCES;
      }
      return withdrawBy2(store, creep.memory.mineralType, amount);
    } else {
      const transferTarget = Object.entries(creep.store).find(([_2, value]) => typeof value === "number" && value > 0)?.[0];
      if (!transferTarget) {
        return ERR_INVALID_ARGS;
      }
      return transferTo(terminal, transferTarget);
    }
  };
  if (creep.memory.mode === "N") {
    return modeN();
  }
  if (creep.memory.mode === "LW" || creep.memory.mode === "LC" || creep.memory.mode === "LR") {
    if (creep.memory.mode === "LW" || creep.memory.mode === "LC") {
      return modeLWorLC();
    } else if (creep.memory.mode === "LR") {
      return modeLR();
    }
  } else {
    if (creep.memory.mode === "TO") {
      return modeTO();
    } else {
      return modeTI();
    }
  }
};
var labCarrier_default = behavior14;
function isTarget3(creep) {
  return creep.memory.role === "labCarrier";
}
function getLabState(room) {
  return getLabs(room).sortBy((l) => {
    if (l.memory.expectedType) {
      return l.store[l.memory.expectedType];
    } else {
      return Infinity;
    }
  }).reduce(
    (mapping, lab) => {
      if (!lab.memory.expectedType) {
        return mapping;
      }
      if (lab.mineralType) {
        if (lab.mineralType !== lab.memory.expectedType && lab.store[lab.mineralType] > 0) {
          mapping.wrong.push(lab);
        } else if (isCompound(lab.mineralType)) {
          if (lab.store[lab.mineralType] > TRANSFER_THRESHOLD * 2) {
            mapping.completed.push(lab);
          } else if (lab.store[lab.mineralType] <= TRANSFER_THRESHOLD) {
            mapping.requesting.push(lab);
          } else {
            mapping.noProblem.push(lab);
          }
        } else {
          if (lab.store.getFreeCapacity(lab.mineralType) > 1e3) {
            mapping.requesting.push(lab);
          } else {
            mapping.noProblem.push(lab);
          }
        }
      } else {
        if (lab.memory.expectedType) {
          mapping.requesting.push(lab);
        } else {
          mapping.completed.push(lab);
        }
      }
      return mapping;
    },
    {
      completed: [],
      noProblem: [],
      requesting: [],
      wrong: []
    }
  );
}
function checkMode(creep, { completed, requesting, wrong }) {
  const room = creep.room;
  const { terminal, storage } = room;
  const { factory } = findMyStructures(room);
  const request = _(requesting).map((lab) => {
    const type = lab.memory.expectedType;
    const from = type && _.compact([storage, terminal, factory]).sort((a, b) => b.store[type] - a.store[type])[0];
    return type && from && from.store[type] > 0 ? { lab, type, from } : void 0;
  }).compact().first();
  if (wrong.length) {
    const lab = wrong.at(0);
    return {
      mode: "LW",
      mineralType: lab.mineralType,
      storeId: lab.id,
      transferId: creep.pos.findClosestByRange(
        _.compact([creep.room.storage, creep.room.terminal]).filter((s) => s.store.getFreeCapacity() >= creep.store.getCapacity())
      )?.id
    };
  } else if (completed.length) {
    const lab = completed.at(0);
    return {
      mode: "LC",
      mineralType: lab.mineralType,
      storeId: completed.at(0)?.id,
      transferId: ((lab.mineralType && terminal?.store[lab.mineralType] || 0) <= TRANSFER_THRESHOLD * 2 ? terminal : storage)?.id
    };
  } else if (request) {
    return {
      mode: "LR",
      mineralType: request.type,
      storeId: request.from.id,
      transferId: request.lab.id
    };
  } else {
    if (!terminal) {
      return { mode: "N" };
    }
    const fulfilled = Object.entries(terminal.store).find(([type, value]) => {
      if (typeof value !== "number") {
        return false;
      }
      return value > getTerminalTarget(room, type) * 1.5;
    })?.[0];
    if (fulfilled) {
      return {
        mode: "TO",
        mineralType: fulfilled
      };
    }
    const shortage = _([factory, storage]).compact().map((s) => {
      return _(ObjectEntries(s.store)).filter(([key, v]) => {
        return key !== RESOURCE_ENERGY && typeof v === "number" && v > 0;
      }).map(([key, value]) => {
        return {
          store: s,
          resource: key,
          amount: value
        };
      }).run();
    }).flatten(true).find(({ resource }) => {
      return terminal.store[resource] < getTerminalTarget(room, resource) / 2;
    });
    if (shortage) {
      return {
        mode: "TI",
        mineralType: shortage.resource,
        storeId: shortage.store.id
      };
    }
    return { mode: "N" };
  }
}

// src/roles/mineralHarvester.ts
var behavior15 = (creep) => {
  if (!isM(creep)) {
    return console.log(`${creep.name} is not MineralHarvester`);
  }
  const storage = creep.room.storage;
  if (!storage) {
    return creep.say("NO STORAGE");
  }
  if (boost2(creep) !== OK) {
    return;
  }
  const mineral = Game.getObjectById(creep.memory.targetId);
  if (!mineral) {
    return creep.suicide();
  }
  const checkMode3 = () => {
    const newMode = ((c) => {
      if (c.memory.mode !== "D" && c.memory.mode !== "G") {
        return "G";
      }
      if (c.memory.mode === "D" && c.store.getUsedCapacity() === 0) {
        return "G";
      }
      if (c.memory.mode === "G" && creep.store.getFreeCapacity(mineral.mineralType) < creep.body.reduce((total, b) => {
        if (b.type === WORK) {
          return total + HARVEST_MINERAL_POWER * (b.boost && REVERSE_BOOSTS.harvest[b.boost] || 1);
        }
        return total;
      }, 0)) {
        return "D";
      }
      return c.memory.mode;
    })(creep);
    if (newMode !== creep.memory.mode) {
      creep.memory.mode = newMode;
      creep.memory.storeId = void 0;
      creep.memory.pickUpId = void 0;
      creep.say(creep.memory.mode);
    }
  };
  checkMode3();
  if (creep.memory.mode === "D") {
    delivery(creep);
  } else {
    work(creep);
  }
};
var mineralHarvester_default = behavior15;
function isM(c) {
  return c.memory.role === "mineralHarvester";
}
function work(creep) {
  creep.memory.pickUpId = creep.memory.pickUpId || creep.pos.findClosestByPath(creep.room.find(FIND_DROPPED_RESOURCES, { filter: (r) => r.resourceType !== RESOURCE_ENERGY }))?.id;
  if (creep.memory.pickUpId) {
    const resource = Game.getObjectById(creep.memory.pickUpId);
    if (resource) {
      const picked = creep.pickup(resource);
      switch (creep.pickup(resource)) {
        // 遠い
        case ERR_NOT_IN_RANGE:
          customMove(creep, resource);
          break;
        // 問題ない系
        case OK:
          break;
        // それ以外のよくわからないやつは初期化
        default:
          creep.memory.pickUpId = void 0;
      }
      return picked;
    } else {
      creep.memory.pickUpId = void 0;
    }
  }
  const mineral = Game.getObjectById(creep.memory.targetId);
  if (!mineral) {
    return creep.suicide();
  }
  creep.memory.worked = creep.harvest(mineral);
  switch (creep.memory.worked) {
    case ERR_NOT_IN_RANGE:
      customMove(creep, mineral, {
        range: 1
      });
      break;
    // 来ないはずのやつ
    case ERR_INVALID_TARGET:
    // 対象が変
    case ERR_NOT_OWNER:
    // 自creepじゃない
    case ERR_NOT_FOUND:
    // mineralは対象外
    case ERR_NO_BODYPART:
      console.log(`${creep.name} harvest returns ${RETURN_CODE_DECODER[creep.memory.worked.toString()]}`);
      creep.say(RETURN_CODE_DECODER[creep.memory.worked.toString()]);
      break;
    // 大丈夫なやつ
    case OK:
    // OK
    case ERR_NOT_ENOUGH_RESOURCES:
    // 空っぽ
    case ERR_TIRED:
      break;
    case ERR_BUSY:
    // spawning
    default:
      creep.say(RETURN_CODE_DECODER[creep.memory.worked.toString()]);
      break;
  }
}
function delivery(creep) {
  if (!creep.room.storage) {
    return ERR_NOT_FOUND;
  }
  const mineral = _.first(creep.room.find(FIND_MINERALS));
  if (!mineral) {
    return ERR_NOT_FOUND;
  }
  let storage = creep.room.storage;
  if (creep.room.terminal && creep.room.terminal.store[mineral.mineralType] < TRANSFER_THRESHOLD * 2) {
    storage = creep.room.terminal;
  }
  const { factory } = findMyStructures(creep.room);
  if (factory && factory.store[mineral.mineralType] < TRANSFER_THRESHOLD) {
    storage = factory;
  }
  if (!storage) {
    return creep.say("NO STORAGE");
  }
  const returns = RESOURCES_ALL.map((r) => creep.transfer(storage, r));
  if (RESOURCES_ALL.map((r) => creep.transfer(storage, r)).find((ret) => ret === ERR_NOT_IN_RANGE)) {
    return customMove(creep, storage, {
      range: 1
    });
  }
  return returns.find((r) => r !== OK) || OK;
}
var BOOSTS2 = [RESOURCE_CATALYZED_UTRIUM_ALKALIDE, RESOURCE_UTRIUM_ALKALIDE, RESOURCE_UTRIUM_OXIDE];
function boost2(creep) {
  if (creep.body.filter((b) => b.type === WORK && !b.boost).length === 0) {
    return OK;
  }
  const labs = getLabs(creep.room);
  const target = labs.filter((l) => {
    return l.memory.expectedType && // eslint-disable-next-line @typescript-eslint/no-explicit-any
    BOOSTS2.includes(l.memory.expectedType) && l.store.getUsedCapacity(l.memory.expectedType) >= LAB_BOOST_MINERAL * creep.body.filter((b) => b.type === WORK && !b.boost).length;
  }).sort((l) => {
    const idx = l.memory.expectedType && BOOSTS2.findIndex((b) => b === l.memory.expectedType) || -1;
    if (idx > 0) {
      return idx;
    } else {
      return Infinity;
    }
  }).run()?.[0];
  if (!target) {
    return OK;
  }
  const result = target.boostCreep(creep);
  if (result === ERR_NOT_IN_RANGE) {
    customMove(creep, target);
  }
  return result;
}

// src/roles/upgradeHauler.ts
var behavior16 = (creep) => {
  if (!isTarget4(creep)) {
    console.log(`${creep.name} is not harvester`);
    return ERR_INVALID_TARGET;
  }
  const moveMeTo = (target, opt) => {
    const pos = "pos" in target ? target.pos : target;
    Game.rooms[pos.roomName]?.visual.text("x", pos, {
      color: toColor(creep)
    });
    return customMove(creep, target, {
      maxRooms: 1,
      ...opt
    });
  };
  if (creep.room.name !== creep.memory.baseRoom) {
    const targetRoom = Game.rooms[creep.memory.baseRoom];
    creep.say(targetRoom ? "GOTO " + targetRoom.name : "invisible room");
    if (targetRoom) {
      const source = targetRoom.controller || _.first(targetRoom.find(FIND_SOURCES)) || new RoomPosition(25, 25, targetRoom.name);
      return customMove(creep, source);
    } else {
      return moveRoom(creep, creep.room.name, creep.memory.baseRoom);
    }
  }
  const memory = creep.memory;
  const controller = Game.getObjectById(creep.memory.controllerId);
  if (!controller) {
    return creep.say("NO CONTROLLER");
  }
  const { container, link } = findMyStructures(controller.room);
  const checkMode3 = () => {
    let newMode = creep.memory.mode;
    if (creep.store.getFreeCapacity(RESOURCE_ENERGY) === 0) {
      newMode = "D";
    } else if (creep.store.energy === 0) {
      newMode = "G";
    }
    if (creep.memory.mode !== newMode) {
      creep.say(newMode);
      creep.memory.mode = newMode;
      delete creep.memory.storeId;
      delete creep.memory.transferId;
    }
  };
  checkMode3();
  if (memory.mode === "D") {
    let storage = memory.transferId && Game.getObjectById(memory.transferId);
    if (!storage || storage.store.getFreeCapacity(RESOURCE_ENERGY) === 0) {
      storage = controller.pos.findClosestByPath([...container, ...link], {
        filter: (c) => {
          return c.store.getFreeCapacity(RESOURCE_ENERGY) > 0 && controller.pos.inRangeTo(c, 3);
        },
        ignoreCreeps: true
      });
      creep.memory.transferId = storage?.id;
    }
    if (!storage) {
      creep.say("NO STORAGE");
      creep.memory.mode = "G";
      delete creep.memory.storeId;
      delete creep.memory.transferId;
      return ERR_NOT_FOUND;
    }
    const transfered = creep.transfer(storage, RESOURCE_ENERGY);
    switch (transfered) {
      case ERR_NOT_IN_RANGE:
        moveMeTo(storage);
        break;
      case OK:
      case ERR_FULL:
        break;
      default:
        creep.say(RETURN_CODE_DECODER[transfered.toString()]);
    }
  } else {
    const mainSpawn = getMainSpawn(controller.room) || new RoomPosition(25, 25, controller.room.name);
    let target = creep.memory.storeId && Game.getObjectById(creep.memory.storeId);
    if (!target || "store" in target && target.store.energy === 0) {
      target = void 0;
    }
    if (!target && controller.room.storage) {
      target = controller.room.storage;
    }
    if (!target) {
      target = controller.pos.findClosestByPath([...container, ...link], {
        filter: (c) => {
          return c.store.energy > CARRY_CAPACITY && !c.pos.inRangeTo(controller, 3);
        }
      });
    }
    if (!target) {
      return moveMeTo(mainSpawn, { range: 3 });
    }
    const worked = creep.withdraw(target, RESOURCE_ENERGY);
    switch (worked) {
      case ERR_NOT_IN_RANGE:
        moveMeTo(target);
        break;
      case OK:
        break;
      default:
        creep.say(RETURN_CODE_DECODER[worked.toString()]);
    }
  }
};
var upgradeHauler_default = behavior16;
function isTarget4(c) {
  return "role" in c.memory && c.memory.role === "upgradeHauler";
}

// src/roles/upgrader.ts
var behavior17 = (creep) => {
  const moveMeTo = (target, opt) => customMove(creep, target, {
    ...opt
  });
  if (!isUpgrader(creep)) {
    return console.log(`${creep.name} is not Upgrader`);
  }
  const controller = Game.rooms[creep.memory.baseRoom]?.controller;
  if (!controller) {
    return creep.suicide();
  }
  if ((creep.ticksToLive || Infinity) > CREEP_LIFE_TIME * 2 / 3) {
    const boosted = boost3(creep);
    switch (boosted) {
      // そのまま続きの処理をする系
      case ERR_NOT_OWNER:
      // 自分のlabじゃない(ありえないはず)
      case ERR_NOT_FOUND:
      // 対象のbodyがない
      case ERR_NOT_ENOUGH_RESOURCES:
      // ミネラルが足らない(たぶんすぐにはたまらないのでスルー)
      case ERR_INVALID_TARGET:
      // 対象が変は無視
      case ERR_RCL_NOT_ENOUGH:
        break;
      // 待つ系
      case ERR_NOT_IN_RANGE:
        return;
      case OK:
      default:
        if (creep.body.filter((b) => b.type === WORK && !b.boost).length === 0) {
          creep.memory.baseRoom = Object.values(Game.rooms).find((room) => {
            return Game.map.getRoomLinearDistance(creep.memory.baseRoom, room.name) <= 3 && (room.controller?.level || Infinity) < 8 && getSitesInRoom(room).length === 0 && (getCreepsInRoom(room).upgrader || []).filter((u) => u.body.find((b) => b.boost)).length === 0;
          })?.name || creep.memory.baseRoom;
        }
        return;
    }
  }
  if (creep.store.getFreeCapacity(RESOURCE_ENERGY) === 0) {
    changeMode(creep, "W");
  } else if (creep.store.energy === 0) {
    changeMode(creep, "G");
  }
  const { source } = findMyStructures(creep.room);
  const mainSpawn = getMainSpawn(creep.room);
  if (controller.sign?.username !== MY_NAME || controller.sign?.text !== SIGN) {
    const signed = creep.signController(controller, SIGN);
    if (signed === ERR_NOT_IN_RANGE) {
      moveMeTo(controller);
    } else {
      console.log(`${creep.name}:${RETURN_CODE_DECODER[signed.toString()]}`);
    }
  }
  if (!creep.pos.isNearTo(controller)) {
    moveMeTo(controller);
  }
  if (creep.pos.inRangeTo(controller, 3)) {
    creep.memory.worked = creep.upgradeController(controller);
  }
  switch (creep.memory.worked) {
    // 資源不足
    case ERR_NOT_ENOUGH_RESOURCES:
      changeMode(creep, "G");
      break;
    // 有りえない系
    case ERR_NOT_IN_RANGE:
    case ERR_NOT_OWNER:
    case ERR_INVALID_TARGET:
    case ERR_NO_BODYPART:
      console.log(`${creep.name} upgradeController returns ${RETURN_CODE_DECODER[creep.memory.worked.toString()]}`);
      creep.say(RETURN_CODE_DECODER[creep.memory.worked.toString()]);
      break;
    // 問題ない系
    case OK:
    case ERR_BUSY:
    default:
      break;
  }
  const store = findStore(creep);
  creep.memory.storeId = store?.id;
  if (store) {
    creep.memory.collected = creep.withdraw(store, RESOURCE_ENERGY);
    switch (creep.memory.collected) {
      case ERR_INVALID_TARGET:
        creep.memory.storeId = void 0;
        break;
      case ERR_NO_PATH:
        creep.memory.storeId = findStore(creep, true)?.id;
        break;
      // 満タンまで取った
      case ERR_FULL:
        changeMode(creep, "W");
        break;
      case ERR_NOT_IN_RANGE:
        if (creep.memory.mode === "G") {
          const moved = moveMeTo(store);
          if (moved !== OK) {
            console.log(`${creep.name} ${RETURN_CODE_DECODER[moved.toString()]}`);
            creep.say(RETURN_CODE_DECODER[moved.toString()]);
          }
        }
        break;
      // 有りえない系
      case ERR_NOT_OWNER:
      case ERR_INVALID_ARGS:
        console.log(`${creep.name} build returns ${creep.memory.worked && RETURN_CODE_DECODER[creep.memory.worked.toString()]}`);
        if (creep.memory.worked) {
          creep.say(RETURN_CODE_DECODER[creep.memory.worked.toString()]);
        }
        break;
      // 問題ない系
      case OK:
      case ERR_BUSY:
      case ERR_NOT_ENOUGH_RESOURCES:
      // 空っぽ
      default:
        break;
    }
    pickUpAll(creep);
  } else if (store === void 0) {
    creep.say("EMPTY");
    const { upgrader = [] } = getCreepsInRoom(creep.room);
    const workLimit = source.length * 10;
    let works = 0;
    const excessiveUpgrader = _(upgrader).filter((u) => u.ticksToLive !== Infinity).sortBy((u) => -(u.ticksToLive || Infinity)).filter((u) => {
      const result = u.store.energy === 0 && works >= workLimit;
      works += u.getActiveBodyparts(WORK);
      return result;
    });
    if (excessiveUpgrader.include(creep)) {
      if (mainSpawn) {
        if (creep.pos.isNearTo(mainSpawn)) {
          mainSpawn.recycleCreep(creep);
        } else {
          moveMeTo(mainSpawn);
        }
      }
    }
  } else {
    const site = (creep.room.controller || creep).pos.findClosestByRange(FIND_CONSTRUCTION_SITES);
    if (site) {
      creep.build(site);
    }
  }
};
var upgrader_default = behavior17;
function isUpgrader(creep) {
  return creep.memory.role === "upgrader";
}
var changeMode = (creep, mode) => {
  if (mode !== creep.memory.mode) {
    creep.say(mode);
    creep.memory.storeId = void 0;
    creep.memory.mode = mode;
  }
};
var BOOSTS3 = [RESOURCE_CATALYZED_GHODIUM_ACID, RESOURCE_GHODIUM_ACID, RESOURCE_GHODIUM_HYDRIDE];
function boost3(creep) {
  const bodyCount = creep.body.filter((b) => b.type === WORK && !b.boost).length;
  if (bodyCount === 0) {
    return ERR_NOT_FOUND;
  }
  const labs = getLabs(creep.room).reduce(
    (labs2, l) => {
      if (l.mineralType) {
        labs2[l.mineralType] = l;
      }
      return labs2;
    },
    {}
  );
  const lab = _(BOOSTS3).map((m) => {
    return labs[m];
  }).compact().find((l) => {
    return l.mineralType && l.store.energy >= bodyCount * LAB_BOOST_ENERGY && l.store[l.mineralType] >= bodyCount * LAB_BOOST_MINERAL;
  });
  if (!lab) {
    return ERR_NOT_ENOUGH_RESOURCES;
  }
  const result = lab.boostCreep(creep);
  if (result === ERR_NOT_IN_RANGE) {
    customMove(creep, lab);
  }
  return result;
}
var SIGN = "Please see github nekane1117/screeps";
function findStore(u, byPath = false) {
  const { container = [], link: links = [] } = findMyStructures(u.room);
  const memory = u.memory;
  const storage = memory.storeId && Game.getObjectById(memory.storeId);
  if ((storage?.store.energy || 0) > CARRY_CAPACITY) {
    return storage;
  }
  const exists = [...links, ...container].filter((c) => c.pos.inRangeTo((u.room.controller || u).pos, 3));
  if (exists.length > 0) {
    const filled = exists.filter((c) => c.store.energy > CARRY_CAPACITY);
    if (filled.length > 0) {
      if (byPath) {
        return u.pos.findClosestByPath(filled);
      } else {
        return u.pos.findClosestByRange(filled);
      }
    } else {
      return void 0;
    }
  } else {
    return null;
  }
}

// src/roles/index.ts
var behaviors3 = {
  builder: builder_default,
  carrier: carrier_default,
  claimer: claimer_default,
  gatherer: gatherer_default,
  defender: defender_default,
  dismantler: dismantler_default,
  harvester: harvester_default,
  hauler: hauler_default,
  labCarrier: labCarrier_default,
  mineralHarvester: mineralHarvester_default,
  upgrader: upgrader_default,
  upgradeHauler: upgradeHauler_default
};

// src/structures/links.ts
function behavior18(links) {
  const room = _.first(links)?.room;
  const center = room && (room.storage || getMainSpawn(room));
  if (!center) {
    return;
  }
  const controllerLink = findMyStructures(room).link.find((l) => room.controller && l.pos.inRangeTo(room.controller.pos, 3) && !l.pos.inRangeTo(center, 3));
  const [centerLink, ...tail] = _(links).filter((l) => l.id !== controllerLink?.id).sortBy((l) => {
    return l.pos.getRangeTo(center);
  }).value();
  tail.reverse().forEach((l) => {
    if (l.cooldown === 0 && l.store.energy >= 100) {
      l.transferEnergy(centerLink, _.floor(Math.min(l.store.energy, centerLink.store.getFreeCapacity(RESOURCE_ENERGY)), -2));
    }
  });
  if (centerLink && (room.storage?.store.energy || 0) > TRANSFER_THRESHOLD * 2 && getCapacityRate(centerLink) > 0.5 && controllerLink) {
    centerLink.transferEnergy(controllerLink, _.floor(Math.min(centerLink.store.energy, controllerLink.store.getFreeCapacity(RESOURCE_ENERGY)), -2));
  }
}

// src/room/labManager.ts
function behavior19(labs, mineral) {
  const firstLab = _.first(labs);
  const room = firstLab?.room;
  if (!firstLab || !room) {
    return;
  }
  firstLab.room.memory.labs = firstLab.room.memory.labs || {};
  const labId = labs.map((lab) => lab.id);
  Object.keys(firstLab.room.memory.labs).forEach((id) => {
    if (!labId.includes(id) && mineral.room) {
      delete mineral.room.memory.labs?.[id];
    }
  });
  const { labCarrier = [] } = getCreepsInRoom(firstLab.room);
  if (firstLab.room.terminal && firstLab.room.terminal.store.energy > TRANSFER_THRESHOLD && firstLab.room.energyAvailable === firstLab.room.energyCapacityAvailable && labCarrier.length === 0) {
    const spawn = getSpawnsInRoom(firstLab.pos.roomName)?.find((s) => !s.spawning);
    if (spawn) {
      spawn.spawnCreep(getManagerBody(firstLab.room), `Lc_${firstLab.room.name}_${Game.time}`, {
        memory: {
          baseRoom: firstLab.room.name,
          mode: "LR",
          role: "labCarrier"
        }
      });
    }
  }
  const labWithMemory = labs.map((lab) => {
    lab.room.memory.labs = lab.room.memory.labs || {};
    const memory = lab.room.memory.labs?.[lab.id] || (lab.room.memory.labs[lab.id] = { expectedType: void 0 });
    return Object.assign(lab, { memory });
  });
  if (!room.memory.labMode || Game.time % (CREEP_LIFE_TIME / 3) === 0) {
    room.memory.labMode = checkMode2(room);
    const strategy = generateStrategy(room);
    console.log(`${room.name}'s new strategy is [${strategy.join(",")}]`);
    const roomResouces = getRoomResouces(room);
    labWithMemory.forEach((lab, i) => {
      lab.memory.expectedType = strategy[i] || _.min(strategy, (m) => roomResouces[m] || 0);
    });
  }
  labWithMemory.map((lab) => {
    if (lab.memory.expectedType) {
      lab.room.visual.text(lab.memory.expectedType, lab.pos.x, lab.pos.y, {
        color: "#ffff00",
        font: 0.75 / (lab.memory.expectedType || "d").length,
        strokeWidth: 2
      });
    }
    const ingredients = lab.memory.expectedType && REVERSE_REACTIONS[lab.memory.expectedType];
    if ((!lab.mineralType || lab.mineralType === lab.memory.expectedType) && ingredients) {
      const [l1, l2] = ingredients.map((type) => {
        return labWithMemory.find((l) => {
          return l.mineralType === type && l.store[type] >= LAB_REACTION_AMOUNT;
        });
      });
      if (l1 && l2) {
        lab.runReaction(l1, l2);
      }
    }
    return;
  });
}
function checkMode2(room) {
  const { builder = [], mineralHarvester = [], upgrader = [] } = getCreepsInRoom(room);
  const sites = getSitesInRoom(room);
  const strategy = [
    { resource: RESOURCE_CATALYZED_UTRIUM_ALKALIDE, role: "mineralHarvester" },
    { resource: RESOURCE_CATALYZED_LEMERGIUM_ACID, role: "builder" },
    { resource: RESOURCE_CATALYZED_GHODIUM_ACID, role: "upgrader" }
  ];
  if (!isBoosted2(mineralHarvester)) {
    return "mineralHarvester";
  } else if (!isBoosted2(builder) && sites.length > 0) {
    return "builder";
  } else if (!isBoosted2(upgrader)) {
    return "upgrader";
  } else {
    const allResources = getRoomResouces(room);
    return strategy.find(({ resource }) => {
      const [left, right] = REVERSE_REACTIONS[resource] || [];
      if (!left || !right) {
        return false;
      }
      return (allResources[resource] || 0) < TRANSFER_THRESHOLD && (allResources[left] || 0) >= TRANSFER_THRESHOLD / 10 && (allResources[right] || 0) >= TRANSFER_THRESHOLD / 10;
    })?.role || "upgrader";
  }
}
function isBoosted2(creeps) {
  return creeps.length === 0 || creeps.every(
    (c) => c.body.filter((b) => {
      return b.type === WORK;
    }).every((b) => !!b.boost)
  );
}
function generateStrategy(room) {
  const strategy = [...LAB_STRATEGY[room.memory.labMode] || LAB_STRATEGY.upgrader];
  const labs = getLabs(room);
  const roomResouces = getRoomResouces(room);
  let idx = strategy.length - 1;
  for (let i = labs.size() - 1; i < strategy.length; i++) {
    if ((roomResouces[strategy[i]] || 0) < TRANSFER_THRESHOLD) {
      idx = i;
      break;
    }
  }
  const set = /* @__PURE__ */ new Set();
  for (let i = idx; i >= 0; i--) {
    if (!set.has(strategy[i])) {
      set.add(strategy[i]);
    }
  }
  return [...set];
}
function getManagerBody(room) {
  const safetyFactor = 2;
  const bodyCycle = [MOVE, CARRY, CARRY];
  let costTotal = 0;
  const avgSize = room.memory.carrySize?.labCarrier || 100;
  return _.range(Math.ceil(avgSize / CARRY_CAPACITY) * safetyFactor * 3).slice(0, 50).map((i) => {
    const parts = bodyCycle[i % bodyCycle.length];
    costTotal += BODYPART_COST[parts];
    return { parts, costTotal };
  }).filter((p) => p.costTotal <= room.energyAvailable).map((p) => p.parts);
}

// src/room/index.ts
function roomBehavior(room) {
  const events = getPrevTickEvents(room);
  const tombstones = room.find(FIND_TOMBSTONES).reduce(
    (tombstones2, t) => {
      tombstones2[t.creep.id] = t;
      return tombstones2;
    },
    {}
  );
  const destroiedMyObjects = events[EVENT_OBJECT_DESTROYED].filter((o) => {
    const t = tombstones[o.objectId];
    return !t || t.creep.owner.username === MY_NAME;
  });
  if (room.find(FIND_HOSTILE_CREEPS).length && events[EVENT_ATTACK].length && destroiedMyObjects.length) {
    room.memory.attacked = Game.time - 1;
  }
  if (Game.time - (room.memory.attacked || 0) < CREEP_LIFE_TIME && !room.controller?.safeMode) {
    room.controller?.activateSafeMode();
  }
  if (events[EVENT_OBJECT_DESTROYED].length) {
    const ruinMap = room.find(FIND_RUINS).reduce(
      (hash, ruin) => {
        return {
          ...hash,
          [ruin.structure.id]: ruin
        };
      },
      {}
    );
    events[EVENT_OBJECT_DESTROYED].forEach((e) => {
      const ruin = ruinMap[e.objectId];
      if (ruin?.structure.structureType === STRUCTURE_WALL || ruin?.structure.structureType === STRUCTURE_RAMPART) {
        room.memory.destroied = room.memory.destroied || [];
        room.memory.destroied.push({
          time: ruin.destroyTime,
          type: ruin.structure.structureType,
          x: ruin.pos.x,
          y: ruin.pos.y
        });
      }
    });
  }
  if (!room.memory.carrySize) {
    room.memory.carrySize = {
      builder: 100,
      carrier: 100,
      claimer: 100,
      defender: 100,
      harvester: 100,
      labCarrier: 100,
      mineralHarvester: 100,
      upgrader: 100
    };
  }
  const { carrier: carriers = [], harvester = [], gatherer = [] } = getCreepsInRoom(room);
  const mainSpawn = getMainSpawn(room);
  if (mainSpawn) {
    room.visual.rect(mainSpawn.pos.x - 2.5, mainSpawn.pos.y - 1.5, 7, 5, {
      lineStyle: "dotted",
      fill: "",
      stroke: toColor(mainSpawn)
    });
  }
  if (room.storage) {
    room.visual.text(room.storage.store.energy.toString(), room.storage.pos.x, room.storage.pos.y, {
      font: 0.25
    });
  }
  logUsage("sourceBehavior", () => room.find(FIND_SOURCES).forEach(behaviors));
  logUsage("updateRoadMap", () => updateRoadMap(room));
  logUsage("labManager", () => {
    const { lab } = findMyStructures(room);
    const mineral = _(room.find(FIND_MINERALS)).first();
    if (mineral) {
      behavior19(lab, mineral);
    }
  });
  logUsage("createStructures", () => {
    if (room.name === "sim" || Game.time % 100 === 0) {
      createStructures(room);
    }
  });
  behavior18(findMyStructures(room).link);
  const carrierBodies = getCarrierBody(room, "carrier");
  if (harvester.length === 0) {
    return ERR_NOT_FOUND;
  }
  if (carriers.filter((g) => {
    return carrierBodies.length * CREEP_SPAWN_TIME < (g.ticksToLive || Infinity);
  }).length < 1) {
    const name = `C_${room.name}_${Game.time}`;
    const spawn = _(getSpawnsInRoom(room)).filter((s) => !s.spawning).first();
    if (spawn && !spawn.spawning && room.energyAvailable > 200) {
      spawn.spawnCreep(carrierBodies, name, {
        memory: {
          mode: "G",
          baseRoom: spawn.room.name,
          role: "carrier"
        }
      });
      return OK;
    }
  }
  if ((room.controller?.safeMode || 0) < CREEP_LIFE_TIME && room.energyAvailable >= room.energyCapacityAvailable * 0.9 && (getCreepsInRoom(room).defender?.length || 0) < 2 && room.find(FIND_HOSTILE_CREEPS, { filter: (c) => c.owner.username === "Invader" }).length > 0) {
    const spawn = _(getSpawnsInRoom(room)).filter((s) => !s.spawning).first();
    if (spawn) {
      return spawn.spawnCreep(filterBodiesByCost("defender", room.energyAvailable).bodies, `D_${room.name}_${Game.time}`, {
        memory: {
          baseRoom: room.name,
          role: "defender"
        }
      });
    } else {
      console.log("can't find spawn for defender");
    }
  }
  if (checkSpawnBuilder(room)) {
    const spawn = (() => {
      const spawns = getSpawnsInRoom(room);
      if ((room.controller?.level || 0) < 2 && spawns.length > 0) {
        return spawns.find((s) => !s.spawning && s.room.energyAvailable === s.room.energyCapacityAvailable);
      } else {
        return _(Object.values(Game.spawns)).map((spawn2) => {
          return {
            spawn: spawn2,
            cost: room.controller ? PathFinder.search(room.controller.pos, spawn2.pos).cost : Infinity
          };
        }).filter((v) => _.isFinite(v.cost)).min((v) => v.cost).spawn;
      }
    })();
    if (spawn && spawn.room.energyAvailable === spawn.room.energyCapacityAvailable) {
      spawn.spawnCreep(filterBodiesByCost("builder", Math.floor(spawn.room.energyCapacityAvailable / 250) * 250).bodies, `B_${room.name}_${Game.time}`, {
        memory: {
          mode: "G",
          baseRoom: room.name,
          role: "builder"
        }
      });
    }
  }
  if (gatherer.length === 0 && room.storage && room.storage.my && room.energyCapacityAvailable >= 300 && _.sum(
    [
      ...room.find(FIND_HOSTILE_STRUCTURES, { filter: (s) => !("store" in s) || s.store.getUsedCapacity() === 0 }),
      ...room.find(FIND_RUINS, { filter: (r) => r.store.getUsedCapacity() - r.store.energy > 0 }),
      ...room.find(FIND_TOMBSTONES, { filter: (r) => r.store.getUsedCapacity() - r.store.energy > 0 })
    ],
    (s) => "store" in s ? s.store.getUsedCapacity() || 0 : 0
  ) > 1e3) {
    const spawn = getSpawnsInRoom(room).find((s) => !s.spawning);
    if (spawn) {
      spawn.spawnCreep(filterBodiesByCost("gatherer", room.energyCapacityAvailable).bodies, `G_${room.name}_${Game.time}`, {
        memory: {
          role: "gatherer",
          baseRoom: room.name,
          mode: "G"
        }
      });
    }
  }
}
function createStructures(room) {
  const mainSpawn = getMainSpawn(room);
  if (!mainSpawn) {
    return;
  }
  const { extractor } = findMyStructures(room);
  const { extractor: extractorSite = [] } = _(getSitesInRoom(room)).groupBy((s) => s.structureType).value();
  if (!room.controller) {
    return;
  }
  if (CONTROLLER_STRUCTURES[STRUCTURE_EXTRACTOR][room.controller.level] && extractorSite.length === 0 && !extractor) {
    const mineral = _(room.find(FIND_MINERALS)).first();
    if (mineral) {
      mineral.pos.createConstructionSite(STRUCTURE_EXTRACTOR);
    }
  }
  const getDiffPosition = (dx, dy) => {
    return room.getPositionAt(mainSpawn.pos.x + dx, mainSpawn.pos.y + dy);
  };
  STATIC_STRUCTURES.forEach(({ dx, dy, structureType }) => {
    const pos = getDiffPosition(dx, dy);
    if (pos) {
      const built = pos.lookFor(LOOK_STRUCTURES);
      if (built.filter((s) => s.structureType !== STRUCTURE_ROAD && s.structureType !== structureType).length > 0) {
        built.forEach((b) => b.destroy());
      }
      if (structureType && !built.find((s) => s.structureType === structureType)) {
        pos.createConstructionSite(structureType);
      }
    }
  });
  for (const structureType of [STRUCTURE_OBSERVER, STRUCTURE_EXTENSION]) {
    const structures2 = _([findMyStructures(room)[structureType]]).flatten().value();
    const sites = getSitesInRoom(room).filter((s) => s.structureType === structureType);
    if (structures2.length + sites.length < CONTROLLER_STRUCTURES[structureType][room.controller.level]) {
      const plans = [];
      for (let x = 0; x < 50; x++) {
        const dx = x - mainSpawn.pos.x;
        for (let y = 0; y < 50; y++) {
          if (dx % 2 === 0 && (Math.abs(dx) + Math.abs(y - mainSpawn.pos.y)) % 4 === 0) {
            [
              [0, -1],
              [-1, 0],
              [0, 0],
              [1, 0],
              [0, 1]
            ].forEach(([cx, cy]) => {
              if (0 <= x + cx && x + cx < 50 && 0 <= y + cy && y + cy < 50) plans.push([x + cx, y + cy]);
            });
          }
        }
      }
      const minmax = STATIC_STRUCTURES.reduce(
        (m, { dy, dx }) => {
          if (dy < m.dym) {
            m.dym = dy;
          }
          if (dy > m.dyM) {
            m.dyM = dy;
          }
          if (dx < m.dxm) {
            m.dxm = dx;
          }
          if (dx > m.dxM) {
            m.dxM = dx;
          }
          return m;
        },
        {
          dyM: 0,
          dym: Infinity,
          dxM: 0,
          dxm: Infinity
        }
      );
      const pos = (room.storage || mainSpawn).pos.findClosestByPath(
        // 全部の場所
        _(plans).filter(([x, y]) => {
          const { dxM, dxm, dyM, dym } = minmax;
          const dy = y - mainSpawn.pos.y;
          const dx = x - mainSpawn.pos.x;
          return dy < dym || dyM < dy || dx < dxm || dxM < dx;
        }).map(([x, y]) => {
          return room.getPositionAt(x, y);
        }).compact().filter((p) => {
          return _(p.lookFor(LOOK_TERRAIN)).first() !== "wall" && ![...p.lookFor(LOOK_STRUCTURES), ...p.lookFor(LOOK_CONSTRUCTION_SITES)].find((s) => {
            return s.structureType !== STRUCTURE_ROAD;
          });
        }).value(),
        {
          plainCost: 1,
          swampCost: 1,
          avoid: room.find(FIND_STRUCTURES).filter((s) => s.structureType === STRUCTURE_RAMPART || s.structureType === STRUCTURE_WALL).map((r) => r.pos)
        }
      );
      PathFinder.use(false);
      pos?.createConstructionSite(structureType);
    }
  }
}
function updateRoadMap(room) {
  const { road: roads, spawn, source } = findMyStructures(room);
  if (!room.memory.roadMap || Array.isArray(room.memory.roadMap)) {
    room.memory.roadMap = {};
  }
  Object.keys(room.memory.roadMap || {}).forEach((key) => {
    const i = Number(key);
    const value = Math.round(Math.min(10, Math.max(-10, getRoadUsage(room, i) - 10 / 2e3)) * 1e3) / 1e3;
    room.memory.roadMap[i] = value;
    if (value === -10) {
      delete room.memory.roadMap[i];
    }
    const x = i % 50;
    const y = Math.floor(i / 50);
    if (value > 0) {
      room.visual.text(_.ceil(value, 0).toString(), x, y, {
        opacity: 0.55,
        font: 0.25
      });
    }
    if (Game.time % 600 === 0) {
      const pos = room.getPositionAt(x, y);
      if (pos) {
        const road = _([
          ...roads.filter((r) => r.pos.x === x && r.pos.y === y),
          ...Object.values(Game.constructionSites).filter(
            (s) => s.room?.name === room.name && s.structureType === STRUCTURE_ROAD && s.pos.x === x && s.pos.y === y
          )
        ]).compact().find((s) => s.structureType === STRUCTURE_ROAD);
        if (!road && Math.ceil(value) >= 10 && pos.findInRange([...source, ...roads, ...spawn, ...room.find(FIND_MY_STRUCTURES)], 3).length > 0) {
          if (pos.createConstructionSite(STRUCTURE_ROAD) === OK) {
            Object.keys(room.memory.roadMap).forEach((strKey) => {
              const key2 = Number(strKey);
              if (Number.isNaN(key2)) {
                return;
              }
              room.memory.roadMap[key2] = room.memory.roadMap[key2] && room.memory.roadMap[key2] * 0.9;
            });
          }
        }
      }
    }
    return value;
  });
  room.memory.staticRoad?.map((s) => {
    room.memory.roadMap[s.y * 50 + s.x] = 10;
  });
  const mainSpawn = getMainSpawn(room);
  if (mainSpawn) {
    STATIC_STRUCTURES.forEach(({ dy, dx, structureType }) => {
      const idx = (mainSpawn.pos.y + dy) * 50 + (mainSpawn.pos.x + dx);
      if (structureType) {
        delete room.memory.roadMap[idx];
      }
    });
  }
}
var STATIC_STRUCTURES = [
  { dy: -2, dx: 2, structureType: void 0 },
  { dy: -2, dx: 3, structureType: void 0 },
  { dy: -2, dx: 4, structureType: void 0 },
  { dy: -1, dx: -1, structureType: STRUCTURE_SPAWN },
  { dy: -1, dx: 1, structureType: void 0 },
  { dy: -1, dx: 2, structureType: STRUCTURE_LAB },
  { dy: -1, dx: 3, structureType: STRUCTURE_LAB },
  { dy: -1, dx: 4, structureType: STRUCTURE_LAB },
  { dy: -1, dx: 5, structureType: void 0 },
  { dy: 0, dx: -2, structureType: STRUCTURE_SPAWN },
  { dy: 0, dx: 1, structureType: void 0 },
  { dy: 0, dx: 2, structureType: STRUCTURE_LAB },
  { dy: 0, dx: 3, structureType: STRUCTURE_LAB },
  { dy: 0, dx: 4, structureType: STRUCTURE_LAB },
  { dy: 0, dx: 5, structureType: void 0 },
  { dy: 1, dx: -1, structureType: STRUCTURE_STORAGE },
  { dy: 1, dx: 1, structureType: STRUCTURE_TERMINAL },
  { dy: 1, dx: 3, structureType: STRUCTURE_LAB },
  { dy: 1, dx: 4, structureType: STRUCTURE_LAB },
  { dy: 1, dx: 5, structureType: void 0 },
  { dy: 2, dx: -2, structureType: STRUCTURE_POWER_SPAWN },
  { dy: 2, dx: -1, structureType: STRUCTURE_FACTORY },
  { dy: 2, dx: 0, structureType: STRUCTURE_LINK },
  { dy: 2, dx: 2, structureType: void 0 },
  { dy: 2, dx: 4, structureType: void 0 },
  { dy: 3, dx: 1, structureType: STRUCTURE_NUKER }
];
function checkSpawnBuilder(room) {
  const { builder = [], harvester = [] } = getCreepsInRoom(room);
  if (harvester.length === 0 || room.energyAvailable < room.energyCapacityAvailable) {
    return false;
  }
  const { bodies: builderBodies } = filterBodiesByCost("builder", room.energyCapacityAvailable);
  const requireWorkCount = getSitesInRoom(room).length === 0 ? 1 : Math.max(1, findMyStructures(room).source.length * 2 * 2);
  return _.sum(
    builder.filter((g) => {
      return builderBodies.length * CREEP_SPAWN_TIME < (g.ticksToLive || Infinity);
    }),
    (b) => {
      return b.getActiveBodyparts(WORK);
    }
  ) < requireWorkCount;
}
function getPrevTickEvents(room) {
  return room.getEventLog().reduce(
    (events, e) => {
      if (e.event === EVENT_ATTACK) {
        events[EVENT_ATTACK].push(e);
      } else if (e.event === EVENT_OBJECT_DESTROYED) {
        events[EVENT_OBJECT_DESTROYED].push(e);
      } else if (e.event === EVENT_ATTACK_CONTROLLER) {
        events[EVENT_ATTACK_CONTROLLER].push(e);
      } else if (e.event === EVENT_BUILD) {
        events[EVENT_BUILD].push(e);
      } else if (e.event === EVENT_HARVEST) {
        events[EVENT_HARVEST].push(e);
      } else if (e.event === EVENT_HEAL) {
        events[EVENT_HEAL].push(e);
      } else if (e.event === EVENT_REPAIR) {
        events[EVENT_REPAIR].push(e);
      } else if (e.event === EVENT_RESERVE_CONTROLLER) {
        events[EVENT_RESERVE_CONTROLLER].push(e);
      } else if (e.event === EVENT_UPGRADE_CONTROLLER) {
        events[EVENT_UPGRADE_CONTROLLER].push(e);
      } else if (e.event === EVENT_EXIT) {
        events[EVENT_EXIT].push(e);
      } else if (e.event === EVENT_POWER) {
        events[EVENT_POWER].push(e);
      } else if (e.event === EVENT_TRANSFER) {
        events[EVENT_TRANSFER].push(e);
      }
      return events;
    },
    {
      [EVENT_ATTACK]: [],
      [EVENT_OBJECT_DESTROYED]: [],
      [EVENT_ATTACK_CONTROLLER]: [],
      [EVENT_BUILD]: [],
      [EVENT_HARVEST]: [],
      [EVENT_HEAL]: [],
      [EVENT_REPAIR]: [],
      [EVENT_RESERVE_CONTROLLER]: [],
      [EVENT_UPGRADE_CONTROLLER]: [],
      [EVENT_EXIT]: [],
      [EVENT_POWER]: [],
      [EVENT_TRANSFER]: []
    }
  );
}

// src/structures/controller.ts
var behavior20 = (controller) => {
  if (!isC(controller)) {
    return console.log("type is invalid", controller);
  }
  const showSummary = (texts) => {
    const actual = _.compact(texts);
    actual.forEach((text, i) => {
      const center = getMainSpawn(controller.room) || controller;
      controller.room.visual.text(
        text,
        Math.max(Math.min(center.pos.x - 3, 50 - Math.max(...texts.map((t) => t?.length || 0)) / 3), 1),
        Math.max(1, center.pos.y - actual.length) + i,
        { align: "left" }
      );
    });
  };
  controller.room.visual.rect(controller.pos.x - 3.5, controller.pos.y - 3.5, 7, 7, {
    lineStyle: "dotted",
    fill: "",
    stroke: toColor(controller)
  });
  updateEventAnalysis(controller.room);
  const shortTick = (SHORT_UNIT - 1) * ANALYSIS_UNIT + Game.time % ANALYSIS_UNIT;
  const longTick = shortTick + 6e3;
  const longUpgradeActualRate = _.sum(controller.room.memory.analysis?.upgradeActualPerTick || []) / longTick;
  const longUpgradeSpentRate = _.sum(controller.room.memory.analysis?.upgradeSpentPerTick || []) / longTick;
  const longBuildRate = _.sum(controller.room.memory.analysis?.buildPerTick || []) / longTick;
  const income = findMyStructures(controller.room).source.length * (SOURCE_ENERGY_CAPACITY / ENERGY_REGEN_TIME);
  const upgradeRemain = controller.progressTotal - controller.progress;
  const sites = getSitesInRoom(controller.room);
  const buildRemain = _.sum(sites, (s) => s.progressTotal - s.progress);
  const eta = Math.round((longUpgradeActualRate > 0 ? upgradeRemain / longUpgradeActualRate * (Memory.msPerTick || 0) / 36e5 : 0) * 100) / 100;
  showSummary([
    `energy  : ${controller.room.energyAvailable} / ${controller.room.energyCapacityAvailable}`,
    `bucket  : ${Game.cpu.bucket?.toLocaleString()}`,
    `progress:${upgradeRemain.toLocaleString()} (${eta.toLocaleString()}h)`,
    `upgrade : ${longUpgradeActualRate.toFixed(2)}/t (${Math.round(longUpgradeActualRate / income * 100)}%) ${longUpgradeSpentRate.toFixed(2)}/t (${Math.round(longUpgradeSpentRate / income * 100)}%) (${(longUpgradeActualRate / longUpgradeSpentRate).toFixed(2)}\u500D)`,
    longBuildRate > 0 ? `build : ${longBuildRate.toFixed(2)}/t (${Math.round(longBuildRate / income * 100)}%) ETA ${longBuildRate > 0 ? `${Memory.msPerTick ? `${(buildRemain / longBuildRate * Memory.msPerTick / 36e5).toFixed(2)}h (${longBuildRate.toFixed(2)}/t)` : ""}` : "-"}` : void 0,
    `tick    : ${Memory.msPerTick ? `${(Memory.msPerTick / 1e3).toFixed(2)}s (${Math.round(36e5 / Memory.msPerTick).toLocaleString()}/h)` : "-"} : ${Game.time % 500}/500t`
  ]);
  const { harvester = [], carrier = [], upgradeHauler = [], upgrader = [] } = getCreepsInRoom(controller.room);
  const mainSpawn = getMainSpawn(controller.room);
  if (mainSpawn) {
    const myContainer = getContollerContainer(controller);
    const constructionSites = getSitesInRoom(controller.room);
    const upgraderBody = getUpgraderBody(controller.room);
    if (myContainer) {
      const upgraderLifeRate = _.sum(upgrader, (u) => u.ticksToLive || Infinity) / (CREEP_LIFE_TIME * Math.max(upgrader.length, 1));
      if ((!controller.room.storage || controller.room.storage.store.energy > STORAGE_ENERGY_RESERVE) && harvester.length > 0 && carrier.length > 0 && upgraderLifeRate < 0.5 && upgraderBody.length && constructionSites.length === 0 && controller.room.energyAvailable === controller.room.energyCapacityAvailable) {
        const spawn = _(getSpawnsInRoom(controller.room)).find((s) => !s.spawning);
        if (spawn) {
          spawn.spawnCreep(upgraderBody, `U_${controller.room.name}_${Game.time}`, {
            memory: {
              baseRoom: controller.room.name,
              mode: "G",
              role: "upgrader"
            }
          });
        }
      }
      if ((!controller.room.storage || controller.room.storage.store.energy > STORAGE_ENERGY_RESERVE) && upgradeHauler.length == 0 && constructionSites.length === 0 && controller.room.energyAvailable === controller.room.energyCapacityAvailable && "store" in myContainer && myContainer.store.energy / myContainer.store.getCapacity(RESOURCE_ENERGY) < 0.2) {
        const spawn = _(getSpawnsInRoom(controller.room)).find((s) => !s.spawning);
        const maxBody = [MOVE, WORK];
        for (let i = 1; i < controller.pos.getRangeTo(mainSpawn) * 2 * 1.5; i++) {
          maxBody.push(MOVE, CARRY);
        }
        let cost = 0;
        const body = maxBody.filter((b) => {
          cost += BODYPART_COST[b];
          return cost <= controller.room.energyAvailable;
        });
        if (spawn && body.length > 0) {
          spawn.spawnCreep(body, `Uh_${controller.room.name}_${Game.time}`, {
            memory: {
              baseRoom: controller.room.name,
              controllerId: controller.id,
              mode: "G",
              role: "upgradeHauler"
            }
          });
        }
      }
    } else {
      findControllerContainerPos(controller, mainSpawn)?.createConstructionSite(STRUCTURE_CONTAINER);
    }
  }
};
var controller_default = behavior20;
function findControllerContainerPos(controller, mainSpawn) {
  const room = controller.room;
  const terrain = room.getTerrain();
  const isWalkable = (x, y) => {
    return x > 0 && x < 49 && y > 0 && y < 49 && terrain.get(x, y) !== TERRAIN_MASK_WALL && !room.lookForAt(LOOK_STRUCTURES, x, y).some((s) => OBSTACLE_OBJECT_TYPES.includes(s.structureType));
  };
  const countSpace = (x, y) => {
    return _.sum(_.range(-1, 2), (dy) => _.range(-1, 2).filter((dx) => (dx !== 0 || dy !== 0) && isWalkable(x + dx, y + dy)).length);
  };
  return _(_.range(-2, 3)).map((dy) => _.range(-2, 3).map((dx) => ({ x: controller.pos.x + dx, y: controller.pos.y + dy }))).flatten().filter(({ x, y }) => isWalkable(x, y)).map(({ x, y }) => {
    const pos = new RoomPosition(x, y, room.name);
    return { pos, space: countSpace(x, y), range: pos.getRangeTo(mainSpawn) };
  }).sortBy((c) => -c.space * 100 + c.range).first()?.pos;
}
function isC(s) {
  return s.structureType === STRUCTURE_CONTROLLER;
}
function updateEventAnalysis(room) {
  const memory = room.memory;
  if (!memory.analysis) {
    memory.analysis = {};
  }
  if (!Array.isArray(memory.analysis.upgradeSpentPerTick)) {
    memory.analysis.upgradeSpentPerTick = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  }
  if (!Array.isArray(memory.analysis.upgradeActualPerTick)) {
    memory.analysis.upgradeActualPerTick = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  }
  if (!Array.isArray(memory.analysis.buildPerTick)) {
    memory.analysis.buildPerTick = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  }
  if (Game.time % ANALYSIS_UNIT === 0) {
    memory.analysis.upgradeSpentPerTick.shift();
    memory.analysis.upgradeSpentPerTick.push(0);
    memory.analysis.upgradeActualPerTick.shift();
    memory.analysis.upgradeActualPerTick.push(0);
    memory.analysis.buildPerTick.shift();
    memory.analysis.buildPerTick.push(0);
  }
  const spent = room.getEventLog().reduce(
    (a, c) => {
      switch (c.event) {
        case EVENT_BUILD:
          a[EVENT_BUILD] += c.data.amount;
          break;
        case EVENT_REPAIR:
          a[EVENT_REPAIR] += c.data.energySpent;
          break;
        case EVENT_UPGRADE_CONTROLLER:
          a[EVENT_UPGRADE_CONTROLLER].spent += c.data.energySpent;
          a[EVENT_UPGRADE_CONTROLLER].actual += c.data.amount;
          break;
        default:
          break;
      }
      return a;
    },
    {
      [EVENT_ATTACK]: 0,
      [EVENT_OBJECT_DESTROYED]: 0,
      [EVENT_ATTACK_CONTROLLER]: 0,
      [EVENT_BUILD]: 0,
      [EVENT_HARVEST]: 0,
      [EVENT_HEAL]: 0,
      [EVENT_REPAIR]: 0,
      [EVENT_RESERVE_CONTROLLER]: 0,
      [EVENT_UPGRADE_CONTROLLER]: {
        spent: 0,
        actual: 0
      },
      [EVENT_EXIT]: 0,
      [EVENT_POWER]: 0,
      [EVENT_TRANSFER]: 0
    }
  );
  memory.analysis.upgradeSpentPerTick[memory.analysis.upgradeSpentPerTick.length - 1] += spent[EVENT_UPGRADE_CONTROLLER].spent;
  memory.analysis.upgradeActualPerTick[memory.analysis.upgradeActualPerTick.length - 1] += spent[EVENT_UPGRADE_CONTROLLER].actual;
  memory.analysis.buildPerTick[memory.analysis.buildPerTick.length - 1] += spent[EVENT_REPAIR] + spent[EVENT_BUILD];
}
function getUpgraderBody(room) {
  const { upgrader = [] } = getCreepsInRoom(room);
  if (room.controller?.level === 8) {
    return upgrader.length === 0 ? [MOVE, WORK, CARRY] : [];
  }
  if (upgrader.length === 0) {
    return filterBodiesByCost("upgrader", room.energyAvailable).bodies;
  }
  if (getControllerStockRate(room.controller) < 0.8) {
    return [];
  }
  return filterBodiesByCost("upgrader", room.energyAvailable).bodies;
}
function getControllerStockRate(controller) {
  if (!controller) {
    return 0;
  }
  const contollerContainer = getContollerContainer(controller);
  const mainSpawn = getMainSpawn(controller.room);
  const controllerLinks = findMyStructures(controller.room).link.filter((l) => {
    return l.pos.inRangeTo(controller, 3) && !(mainSpawn && l.pos.inRangeTo(mainSpawn, 1));
  });
  const stores = _.compact([contollerContainer && !("progress" in contollerContainer) ? contollerContainer : void 0, ...controllerLinks]);
  return _.max([0, ...stores.map((s) => s.store.energy / s.store.getCapacity(RESOURCE_ENERGY))]);
}
function getContollerContainer(controller) {
  if (!controller) {
    return void 0;
  }
  const { container } = findMyStructures(controller.room);
  const containerSite = getSitesInRoom(controller.room).filter((s) => s.structureType === STRUCTURE_CONTAINER);
  const mainSpawn = getMainSpawn(controller.room);
  if (mainSpawn) {
    return controller.pos.findClosestByRange([...container, ...containerSite], {
      filter: (s) => controller.pos.inRangeTo(s, 3)
    });
  }
  return void 0;
}
var SHORT_UNIT = 3;

// src/structures/extractor.ts
function behavior21(extractor) {
  if (!isE(extractor)) {
    return console.log("type is invalid", JSON.stringify(extractor));
  }
  const mineral = _(extractor.pos.lookFor(LOOK_MINERALS)).first();
  if (!mineral || mineral.ticksToRegeneration || !extractor.room.terminal) {
    return ERR_NOT_FOUND;
  }
  const { mineralHarvester = [] } = getCreepsInRoom(mineral.room);
  if (mineral.mineralAmount > 0 && mineralHarvester.length < 1) {
    const spawn = getSpawnsOrderdByRange(extractor, 1).first();
    if (!spawn) {
      console.log(`source ${extractor.id} can't find spawn`);
      return ERR_NOT_FOUND;
    }
    if (spawn.room.energyAvailable > 200) {
      const name = `Mh_${extractor.room.name}_${Game.time}`;
      const bodies = filterBodiesByCost("mineralHarvester", spawn.room.energyAvailable).bodies;
      const spawned = spawn.spawnCreep(bodies, name, {
        memory: {
          role: "mineralHarvester",
          baseRoom: extractor.room.name,
          targetId: mineral.id
        }
      });
      if (spawned !== OK) {
        console.log(`MineralHarvester spawn is ${RETURN_CODE_DECODER[spawned]} : ${JSON.stringify(bodies)}`);
      }
      return spawned;
    }
  }
  return OK;
}
function isE(s) {
  return s.structureType === STRUCTURE_EXTRACTOR;
}

// src/structures/factory.ts
function behaviors4(factory) {
  logUsage(`factory:${factory.room.name}`, () => {
    if (!isFactory(factory)) {
      return console.log(`${factory.id} is not factory`);
    }
    const memory = (Memory.factories = Memory.factories || {})[factory.id] = Memory.factories[factory.id] || {};
    if (memory.lastProduced) {
      factory.room.visual.text(memory.lastProduced, factory.pos.x, factory.pos.y, {
        color: "white",
        font: 0.25
      });
    }
    if (factory.cooldown) {
      return;
    }
    const commodity = _(ObjectEntries(COMMODITIES)).filter(([type, commodity2]) => {
      return !INGREDIENTS.includes(type) && (commodity2.level || 0) <= (factory.level || 0) && factory.store[type] <= TRANSFER_THRESHOLD && ObjectEntries(commodity2.components).every(([resource, amount]) => factory.store[resource] >= amount);
    }).sortBy(([_type, commodity2]) => {
      return -(commodity2.level || 0) * FACTORY_CAPACITY;
    }).first();
    if (commodity) {
      factory.produce(commodity[0]);
      memory.lastProduced = commodity[0];
    }
  });
}
function isFactory(s) {
  return s.structureType === STRUCTURE_FACTORY;
}
var INGREDIENTS = [
  RESOURCE_ENERGY,
  RESOURCE_POWER,
  RESOURCE_METAL,
  RESOURCE_BIOMASS,
  RESOURCE_SILICON,
  RESOURCE_MIST,
  RESOURCE_OPS,
  RESOURCE_OXYGEN,
  RESOURCE_HYDROGEN,
  RESOURCE_ZYNTHIUM,
  RESOURCE_LEMERGIUM,
  RESOURCE_UTRIUM,
  RESOURCE_KEANIUM,
  RESOURCE_CATALYST,
  RESOURCE_GHODIUM
];

// src/structures/tower.ts
function behaviors5(tower) {
  if (!isTower(tower)) {
    return console.log(`${tower.id} is not tower`);
  }
  if ((tower.room.controller?.safeMode || 0) === 0) {
    const target = _(tower.room.find(FIND_HOSTILE_CREEPS)).filter((c) => c.owner.username === "Invader").sort((c) => c.getActiveBodyparts(HEAL)).reverse().first();
    if (target) {
      tower.attack(target);
    }
  }
  const decayStructures = _(
    tower.room.find(FIND_STRUCTURES, {
      filter: (s) => {
        if (s.structureType === STRUCTURE_RAMPART || s.structureType === STRUCTURE_WALL) {
          return s.hits < RAMPART_DECAY_AMOUNT * 10;
        } else if (s.structureType === STRUCTURE_ROAD) {
          if (getRoadUsage(tower.room, tower.pos) < 0) {
            return false;
          }
          switch (_.first(s.pos.lookFor(LOOK_TERRAIN))) {
            case "plain":
              return s.hits < ROAD_DECAY_AMOUNT * 10;
            case "swamp":
              return s.hits < ROAD_DECAY_AMOUNT_SWAMP * 10;
            case "wall":
              return s.hits < ROAD_DECAY_AMOUNT_WALL * 10;
            default:
              return false;
          }
        } else if (s.structureType === STRUCTURE_CONTAINER) {
          return s.hits < CONTAINER_DECAY * 10;
        } else {
          return false;
        }
      }
    })
  );
  if (decayStructures.size() > 0) {
    return tower.repair(
      decayStructures.min((s) => {
        return s.hits * ROAD_DECAY_TIME + ("ticksToDecay" in s ? s.ticksToDecay : ROAD_DECAY_TIME);
      })
    );
  }
  _(tower.room.find(FIND_MY_CREEPS, { filter: (s) => s.hits < s.hitsMax })).tap((damaged) => {
    const minHit = _(damaged).map((s) => s.hits).min();
    const minHits = _(damaged).filter((s) => s.hits === minHit).run() || [];
    const target = tower.pos.findClosestByRange(minHits);
    if (target) {
      tower.heal(target);
    }
  }).run();
}
function isTower(s) {
  return s.structureType === STRUCTURE_TOWER;
}

// src/structures/index.ts
var structures = {
  controller: controller_default,
  extractor: behavior21,
  factory: behaviors4,
  terminal: behaviors2,
  tower: behaviors5
};
var structures_default = structures;

// src/main.ts
module.exports.loop = function() {
  console.log(`start ${Game.time}`);
  updateTickRate();
  if (Game.cpu.bucket === void 0 || Game.cpu.bucket > 200) {
    Memory.do = true;
  } else if (Game.cpu.bucket < 100) {
    Memory.do = false;
  }
  if (!Memory.do) {
    console.log(`end bucket\u4E0D\u8DB3(${Game.cpu.bucket}) usage : ${Game.cpu.getUsed()}`);
    return;
  }
  logUsage("all", () => {
    if (Game.cpu.bucket < 100) {
      console.log(`bucket\u4E0D\u8DB3 :(${Game.cpu.bucket})`);
      return;
    }
    logUsage(
      "flags",
      () => {
        Object.values(Game.flags).forEach((flag) => {
          const result = flags_default[flag.color]?.(flag);
          if (result !== OK) {
            console.log(`${flag.name} ${flag.color} ${result && RETURN_CODE_DECODER[result?.toString()]}`);
          }
        });
      },
      0
    );
    const creeps = Object.values(Game.creeps).reduce(
      (mapping, creep) => {
        mapping[creep.memory.baseRoom] = (mapping[creep.memory.baseRoom] || []).concat(creep);
        return mapping;
      },
      {}
    );
    Object.values(Game.rooms).filter((room) => !isHighway(room) && room.controller?.my).forEach((room) => {
      logUsage(
        room.name,
        () => {
          logUsage("roomBehavior", () => roomBehavior(room));
          const { all, terminal } = findMyStructures(room);
          logUsage(
            "structures",
            () => {
              all.filter((s) => s.structureType !== STRUCTURE_TERMINAL).forEach((s) => {
                logUsage(s.structureType, () => {
                  structures_default[s.structureType]?.(s);
                });
              });
            },
            0.3 / all.length
          );
          if (terminal) {
            logUsage(`terminal with bucket ${Game.cpu.bucket}`, () => structures_default.terminal?.(terminal), 0);
          }
          logUsage(`creep(${creeps[room.name]?.length})`, () => {
            creeps[room.name]?.map((c) => {
              return logUsage(
                c.name,
                () => {
                  if (c.spawning) {
                    return;
                  }
                  c.memory.moved = void 0;
                  c.room.visual.text(c.name.split("_")[0], c.pos.x, c.pos.y, {
                    color: toColor(c)
                  });
                  behaviors3[c.memory.role]?.(c);
                  if (c.getActiveBodyparts(WORK)) {
                    c.pos.lookFor(LOOK_STRUCTURES).filter((s) => {
                      if (s.hits < s.hitsMax) {
                        if (s.structureType === STRUCTURE_CONTAINER) {
                          return true;
                        } else if (s.structureType === STRUCTURE_ROAD && getRoadUsage(c.room, c.pos) > 0) {
                          return true;
                        } else {
                          return false;
                        }
                      } else {
                        return false;
                      }
                    }).forEach((s) => c.repair(s));
                  }
                  if (c.memory.moved === OK) {
                    if (c.room.memory.roadMap) {
                      c.room.memory.roadMap[c.pos.y * 50 + c.pos.x] = getRoadUsage(c.room, c.pos) + 1;
                    }
                    c.memory.__avoidCreep = false;
                  }
                },
                0.5
              );
            });
          });
        },
        0
      );
    });
  });
  logUsage(
    "delete",
    () => {
      Object.keys(Memory.creeps).forEach((name) => {
        if (!Game.creeps[name]) {
          delete Memory.creeps[name];
          console.log("Clearing non-existing creep memory:", name);
        }
      });
      Object.keys(Memory.rooms).forEach((name) => {
        if (!Game.rooms[name]?.controller?.my) {
          delete Memory.rooms[name];
        }
      });
      Object.values(Memory.rooms).forEach((mem) => {
        delete mem.find;
        delete mem.creeps;
      });
      ObjectKeys(Memory.factories).forEach((id) => {
        if (!Game.getObjectById(id)) {
          delete Memory.factories[id];
        }
      });
      ObjectKeys(Memory.terminals).forEach((id) => {
        if (!Game.getObjectById(id)) {
          delete Memory.terminals[id];
        }
      });
    },
    0
  );
  console.log(`end ${Game.time} usage : ${Game.cpu.getUsed()}`, 0);
};
function updateTickRate() {
  const now = Date.now();
  if (Memory.lastTickAt) {
    const ms = now - Memory.lastTickAt;
    if (ms < 6e4) {
      Memory.msPerTick = Math.round(((Memory.msPerTick || ms) * 99 + ms) / 100);
    }
  }
  Memory.lastTickAt = now;
}
