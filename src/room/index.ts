import { MY_NAME } from "../constants";
import linkBehavior from "../structures/links";
import { findMyStructures, getRoadUsage, getSitesInRoom, getSpawnsInRoom, logUsage } from "../utils";
import { filterBodiesByCost, getCarrierBody, getCreepsInRoom, getMainSpawn, toColor } from "../utils/creep";
import labManager from "./labManager";
import sourceBehavior from "./source";

export function roomBehavior(room: Room) {
  // Roomとしてやっておくこと

  const events = getPrevTickEvents(room);

  const tombstones = room.find(FIND_TOMBSTONES).reduce(
    (tombstones, t) => {
      tombstones[t.creep.id] = t;
      return tombstones;
    },
    {} as Partial<Record<string, Tombstone>>,
  );

  /** 破壊されたオブジェクトから自分のものだけを取り出した奴 */
  const destroiedMyObjects = events[EVENT_OBJECT_DESTROYED].filter((o) => {
    const t = tombstones[o.objectId];

    // 墓がない = 建物なので入れる
    // creepの場合は自分のだけ
    return !t || t.creep.owner.username === MY_NAME;
  });

  // 敵がいて何か壊された時刻
  if (room.find(FIND_HOSTILE_CREEPS).length && events[EVENT_ATTACK].length && destroiedMyObjects.length) {
    // １個前なので -1
    room.memory.attacked = Game.time - 1;
  }

  // 最後に攻撃された時間からCREEP_LIFE_TIMEより短い
  // セーフモードじゃない
  // エネルギーが足りてる
  if (Game.time - (room.memory.attacked || 0) < CREEP_LIFE_TIME && !room.controller?.safeMode) {
    room.controller?.activateSafeMode();
  }

  if (events[EVENT_OBJECT_DESTROYED].length) {
    const ruinMap = room.find(FIND_RUINS).reduce(
      (hash, ruin) => {
        return {
          ...hash,
          [ruin.structure.id]: ruin,
        };
      },
      {} as Partial<Record<string, Ruin>>,
    );
    events[EVENT_OBJECT_DESTROYED].forEach((e) => {
      const ruin = ruinMap[e.objectId];
      // 壊れた壁を自動修復用リストに積む
      if (ruin?.structure.structureType === STRUCTURE_WALL || ruin?.structure.structureType === STRUCTURE_RAMPART) {
        room.memory.destroied = room.memory.destroied || [];
        room.memory.destroied.push({
          time: ruin.destroyTime,
          type: ruin.structure.structureType,
          x: ruin.pos.x,
          y: ruin.pos.y,
        });
      }
    });
  }

  // 初回用初期化処理
  if (!room.memory.carrySize) {
    room.memory.carrySize = {
      builder: 100,
      carrier: 100,
      claimer: 100,
      defender: 100,
      harvester: 100,
      labCarrier: 100,
      mineralHarvester: 100,
      upgrader: 100,
    };
  }

  const { carrier: carriers = [], harvester = [], gatherer = [] } = getCreepsInRoom(room);

  const mainSpawn = getMainSpawn(room);
  if (mainSpawn) {
    room.visual.rect(mainSpawn.pos.x - 2.5, mainSpawn.pos.y - 1.5, 7, 5, {
      lineStyle: "dotted",
      fill: "",
      stroke: toColor(mainSpawn),
    });
  }

  if (room.storage) {
    room.visual.text(room.storage.store.energy.toString(), room.storage.pos.x, room.storage.pos.y, {
      font: 0.25,
    });
  }

  // sourceがあるとき
  logUsage("sourceBehavior", () => room.find(FIND_SOURCES).forEach(sourceBehavior));

  //#region updateRoadMap
  logUsage("updateRoadMap", () => updateRoadMap(room));
  //#endregion

  //#region labManager
  logUsage("labManager", () => {
    const { lab } = findMyStructures(room);
    const mineral = _(room.find(FIND_MINERALS)).first();
    if (mineral) {
      labManager(lab, mineral);
    }
  });
  //#endregion

  //#region createStructures
  logUsage("createStructures", () => {
    // 部屋ごとの色々を建てる
    if (room.name === "sim" || Game.time % 100 === 0) {
      createStructures(room);
    }
  });
  //#endregion

  // linkの挙動
  linkBehavior(findMyStructures(room).link);

  //spawn
  const carrierBodies = getCarrierBody(room, "carrier");
  if (harvester.length === 0) {
    return ERR_NOT_FOUND;
  }
  if (
    carriers.filter((g) => {
      return carrierBodies.length * CREEP_SPAWN_TIME < (g.ticksToLive || Infinity);
    }).length < 1
  ) {
    const name = `C_${room.name}_${Game.time}`;

    const spawn = _(getSpawnsInRoom(room))
      .filter((s) => !s.spawning)
      .first();
    if (spawn && !spawn.spawning && room.energyAvailable > 200) {
      spawn.spawnCreep(carrierBodies, name, {
        memory: {
          mode: "G",
          baseRoom: spawn.room.name,
          role: "carrier",
        } as CarrierMemory,
      });
      return OK;
    }
  }

  // defender
  if (
    (room.controller?.safeMode || 0) < CREEP_LIFE_TIME &&
    room.energyAvailable >= room.energyCapacityAvailable * 0.9 &&
    (getCreepsInRoom(room).defender?.length || 0) < 2 &&
    room.find(FIND_HOSTILE_CREEPS, { filter: (c) => c.owner.username === "Invader" }).length > 0
  ) {
    const spawn = _(getSpawnsInRoom(room))
      .filter((s) => !s.spawning)
      .first();
    if (spawn) {
      return spawn.spawnCreep(filterBodiesByCost("defender", room.energyAvailable).bodies, `D_${room.name}_${Game.time}`, {
        memory: {
          baseRoom: room.name,
          role: "defender",
        } as DefenderMemory,
      });
    } else {
      console.log("can't find spawn for defender");
    }
  }
  if (checkSpawnBuilder(room)) {
    const spawn = (() => {
      const spawns = getSpawnsInRoom(room);
      if ((room.controller?.level || 0) < 2 && spawns.length > 0) {
        // 自室の時は使えるやつを返す
        return spawns.find((s) => !s.spawning && s.room.energyAvailable === s.room.energyCapacityAvailable);
      } else {
        // 他の部屋も含むときはとにかく一番近いやつを返す
        return _(Object.values(Game.spawns))
          .map((spawn) => {
            return {
              spawn,
              cost: room.controller ? PathFinder.search(room.controller.pos, spawn.pos).cost : Infinity,
            };
          })
          .filter((v) => _.isFinite(v.cost))
          .min((v) => v.cost).spawn;
      }
    })();
    if (spawn && spawn.room.energyAvailable === spawn.room.energyCapacityAvailable) {
      spawn.spawnCreep(filterBodiesByCost("builder", Math.floor(spawn.room.energyCapacityAvailable / 250) * 250).bodies, `B_${room.name}_${Game.time}`, {
        memory: {
          mode: "G",
          baseRoom: room.name,
          role: "builder",
        } as BuilderMemory,
      });
    }
  }

  //#region gatherer
  // 容量のある廃墟がある時
  if (
    gatherer.length === 0 &&
    room.storage &&
    room.storage.my &&
    room.energyCapacityAvailable >= 300 &&
    _.sum(
      [
        ...room.find(FIND_HOSTILE_STRUCTURES, { filter: (s) => !("store" in s) || s.store.getUsedCapacity() === 0 }),
        ...room.find(FIND_RUINS, { filter: (r) => r.store.getUsedCapacity() - r.store.energy > 0 }),
        ...room.find(FIND_TOMBSTONES, { filter: (r) => r.store.getUsedCapacity() - r.store.energy > 0 }),
      ],
      (s) => ("store" in s ? s.store.getUsedCapacity() || 0 : 0),
    ) > 1000
  ) {
    const spawn = getSpawnsInRoom(room).find((s) => !s.spawning);
    if (spawn) {
      spawn.spawnCreep(filterBodiesByCost("gatherer", room.energyCapacityAvailable).bodies, `G_${room.name}_${Game.time}`, {
        memory: {
          role: "gatherer",
          baseRoom: room.name,
          mode: "G",
        } as GathererMemory,
      });
    }
  }

  //#endregion
}

/** 部屋ごとの色々を建てる */
function createStructures(room: Room) {
  // 多分最初のspawn
  const mainSpawn = getMainSpawn(room);
  if (!mainSpawn) {
    return;
  }

  const { extractor } = findMyStructures(room);
  const { extractor: extractorSite = [] } = _(getSitesInRoom(room))
    .groupBy((s) => s.structureType)
    .value() as Partial<{
    [k in BuildableStructureConstant]: ConstructionSite<k>[];
  }>;

  if (!room.controller) {
    return;
  }
  // extractor扱えるレベルで建設中含め存在しないとき
  if (CONTROLLER_STRUCTURES[STRUCTURE_EXTRACTOR][room.controller.level] && extractorSite.length === 0 && !extractor) {
    const mineral = _(room.find(FIND_MINERALS)).first();

    if (mineral) {
      mineral.pos.createConstructionSite(STRUCTURE_EXTRACTOR);
    }
  }

  const getDiffPosition = (dx: number, dy: number) => {
    return room.getPositionAt(mainSpawn.pos.x + dx, mainSpawn.pos.y + dy);
  };

  // 固定位置オブジェクトたち
  STATIC_STRUCTURES.forEach(({ dx, dy, structureType }) => {
    const pos = getDiffPosition(dx, dy);
    if (pos) {
      const built = pos.lookFor(LOOK_STRUCTURES);

      // 違うものがあるときは壊す
      if (built.filter((s) => s.structureType !== STRUCTURE_ROAD && s.structureType !== structureType).length > 0) {
        built.forEach((b) => b.destroy());
      }

      // 指定のものが無いときは作る
      if (structureType && !built.find((s) => s.structureType === structureType)) {
        pos.createConstructionSite(structureType);
      }
    }
  });

  for (const structureType of [STRUCTURE_OBSERVER, STRUCTURE_EXTENSION]) {
    const structures = _([findMyStructures(room)[structureType]])
      .flatten()
      .value();
    const sites = getSitesInRoom(room).filter((s) => s.structureType === structureType);
    if (structures.length + sites.length < CONTROLLER_STRUCTURES[structureType][room.controller.level]) {
      // main spawnの位置が奇数か偶数か
      const plans: [number, number][] = [];

      for (let x = 0; x < 50; x++) {
        const dx = x - mainSpawn.pos.x;
        for (let y = 0; y < 50; y++) {
          // 差分の絶対値の合計が4の倍数のところが基点
          if (dx % 2 === 0 && (Math.abs(dx) + Math.abs(y - mainSpawn.pos.y)) % 4 === 0) {
            // 基点+上下左右を足す
            [
              [0, -1],
              [-1, 0],
              [0, 0],
              [1, 0],
              [0, 1],
            ].forEach(([cx, cy]) => {
              if (0 <= x + cx && x + cx < 50 && 0 <= y + cy && y + cy < 50) plans.push([x + cx, y + cy]);
            });
          }
        }
      }

      // 固定物の範囲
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
          dxm: Infinity,
        },
      );
      const pos = (room.storage || mainSpawn).pos.findClosestByPath(
        // 全部の場所
        _(plans)
          .filter(([x, y]) => {
            // 固定物の予定地を除外する
            const { dxM, dxm, dyM, dym } = minmax;

            const dy = y - mainSpawn.pos.y;
            const dx = x - mainSpawn.pos.x;

            // 外側なら良い
            return dy < dym || dyM < dy || dx < dxm || dxM < dx;
          })
          .map(([x, y]) => {
            // 座標取得
            return room.getPositionAt(x, y);
          })
          .compact()
          .filter((p) => {
            // 建設可能な場所
            // 壁以外、建物は道だけ許可
            return (
              _(p.lookFor(LOOK_TERRAIN)).first() !== "wall" &&
              ![...p.lookFor(LOOK_STRUCTURES), ...p.lookFor(LOOK_CONSTRUCTION_SITES)].find((s) => {
                return s.structureType !== STRUCTURE_ROAD;
              })
            );
          })
          .value(),
        {
          plainCost: 1,
          swampCost: 1,
          avoid: room
            .find(FIND_STRUCTURES)
            .filter((s) => s.structureType === STRUCTURE_RAMPART || s.structureType === STRUCTURE_WALL)
            .map((r) => r.pos),
        },
      );
      PathFinder.use(false);
      pos?.createConstructionSite(structureType);
    }
  }
}

function updateRoadMap(room: Room) {
  const { road: roads, spawn, source } = findMyStructures(room);

  // 旧型との変換
  if (!room.memory.roadMap || Array.isArray(room.memory.roadMap)) {
    room.memory.roadMap = {};
  }

  Object.keys(room.memory.roadMap || {}).forEach((key) => {
    // numberに戻す
    const i = Number(key);
    // 今の値を取る
    const value = Math.round(Math.min(10, Math.max(-10, getRoadUsage(room, i) - 10 / 2000)) * 1000) / 1000;
    room.memory.roadMap[i] = value;
    // -10になったら消す
    if (value === -10) {
      delete room.memory.roadMap[i];
    }
    const x = i % 50;
    const y = Math.floor(i / 50);
    if (value > 0) {
      room.visual.text(_.ceil(value, 0).toString(), x, y, {
        opacity: 0.55,
        font: 0.25,
      });
    }

    // 適当な間隔を開ける
    if (Game.time % 600 === 0) {
      const pos = room.getPositionAt(x, y);
      if (pos) {
        const road = _([
          ...roads.filter((r) => r.pos.x === x && r.pos.y === y),
          ...Object.values(Game.constructionSites).filter(
            (s) => s.room?.name === room.name && s.structureType === STRUCTURE_ROAD && s.pos.x === x && s.pos.y === y,
          ),
        ])
          .compact()
          .find((s) => s.structureType === STRUCTURE_ROAD);
        if (!road && Math.ceil(value) >= 10 && pos.findInRange([...source, ...roads, ...spawn, ...room.find(FIND_MY_STRUCTURES)], 3).length > 0) {
          // 通るのに道がなくて、道かspawnにつながってるとき
          if (pos.createConstructionSite(STRUCTURE_ROAD) === OK) {
            Object.keys(room.memory.roadMap).forEach((strKey) => {
              const key = Number(strKey);
              if (Number.isNaN(key)) {
                return;
              }
              room.memory.roadMap[key] = room.memory.roadMap[key] && room.memory.roadMap[key] * 0.9;
            });
          }
        }
      }
    }
    return value;
  });

  // 固定で道を引くところは10固定
  room.memory.staticRoad?.map((s) => {
    room.memory.roadMap[s.y * 50 + s.x] = 10;
  });

  const mainSpawn = getMainSpawn(room);
  if (mainSpawn) {
    STATIC_STRUCTURES.forEach(({ dy, dx, structureType }) => {
      const idx = (mainSpawn.pos.y + dy) * 50 + (mainSpawn.pos.x + dx);

      if (structureType) {
        // 建物を建てるところには道を敷かない
        delete room.memory.roadMap[idx];
      }
    });
  }
}

const STATIC_STRUCTURES = [
  { dy: -2, dx: 2, structureType: undefined },
  { dy: -2, dx: 3, structureType: undefined },
  { dy: -2, dx: 4, structureType: undefined },
  { dy: -1, dx: -1, structureType: STRUCTURE_SPAWN },
  { dy: -1, dx: 1, structureType: undefined },
  { dy: -1, dx: 2, structureType: STRUCTURE_LAB },
  { dy: -1, dx: 3, structureType: STRUCTURE_LAB },
  { dy: -1, dx: 4, structureType: STRUCTURE_LAB },
  { dy: -1, dx: 5, structureType: undefined },
  { dy: 0, dx: -2, structureType: STRUCTURE_SPAWN },
  { dy: 0, dx: 1, structureType: undefined },
  { dy: 0, dx: 2, structureType: STRUCTURE_LAB },
  { dy: 0, dx: 3, structureType: STRUCTURE_LAB },
  { dy: 0, dx: 4, structureType: STRUCTURE_LAB },
  { dy: 0, dx: 5, structureType: undefined },
  { dy: 1, dx: -1, structureType: STRUCTURE_STORAGE },
  { dy: 1, dx: 1, structureType: STRUCTURE_TERMINAL },
  { dy: 1, dx: 3, structureType: STRUCTURE_LAB },
  { dy: 1, dx: 4, structureType: STRUCTURE_LAB },
  { dy: 1, dx: 5, structureType: undefined },
  { dy: 2, dx: -2, structureType: STRUCTURE_POWER_SPAWN },
  { dy: 2, dx: -1, structureType: STRUCTURE_FACTORY },
  { dy: 2, dx: 0, structureType: STRUCTURE_LINK },
  { dy: 2, dx: 2, structureType: undefined },
  { dy: 2, dx: 4, structureType: undefined },
  { dy: 3, dx: 1, structureType: STRUCTURE_NUKER },
];

function checkSpawnBuilder(room: Room) {
  const { builder = [], harvester = [] } = getCreepsInRoom(room);
  // harvesterいないとき or 満タンじゃないときはfalse
  if (harvester.length === 0 || room.energyAvailable < room.energyCapacityAvailable) {
    return false;
  }
  const { bodies: builderBodies } = filterBodiesByCost("builder", room.energyCapacityAvailable);

  // 要求WORK数
  // 建設地がないときは1(たぶん維持するのにいる)
  // 建設地があるときは最大(ソース当たり２個 * バッファ2倍)
  // 0になっちゃわないように１を維持
  const requireWorkCount = getSitesInRoom(room).length === 0 ? 1 : Math.max(1, findMyStructures(room).source.length * 2 * 2);

  /**
   * ビルダーの数が要求WORK数未満
   */
  return (
    _.sum(
      builder.filter((g) => {
        return builderBodies.length * CREEP_SPAWN_TIME < (g.ticksToLive || Infinity);
      }),
      (b) => {
        return b.getActiveBodyparts(WORK);
      },
    ) < requireWorkCount
  );
}

function getPrevTickEvents(room: Room) {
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
      [EVENT_TRANSFER]: [],
    } as {
      [EVENT_ATTACK]: EventAttack[];
      [EVENT_OBJECT_DESTROYED]: EventObjectDestroyed[];
      [EVENT_ATTACK_CONTROLLER]: EventAttackController[];
      [EVENT_BUILD]: EventBuild[];
      [EVENT_HARVEST]: EventHarvest[];
      [EVENT_HEAL]: EventHeal[];
      [EVENT_REPAIR]: EventRepair[];
      [EVENT_RESERVE_CONTROLLER]: EventReserveController[];
      [EVENT_UPGRADE_CONTROLLER]: EventUpgradeController[];
      [EVENT_EXIT]: EventExit[];
      [EVENT_POWER]: EventPower[];
      [EVENT_TRANSFER]: EventTransfer[];
    },
  );
}
