import { findTransferTarget } from "./carrier";
import { RETURN_CODE_DECODER, customMove, getCreepsInRoom, getMainSpawn, getRepairPower, pickUpAll, toColor, withdrawBy } from "../utils/creep";
import { findMyStructures, getDecayAmount, getLabs, getRoadUsage, getSitesInRoom } from "../utils";
// import { findMyStructures } from "../utils";

const behavior: CreepBehavior = (creep: Creeps) => {
  if (!isBuilder(creep)) {
    return console.log(`${creep.name} is not Builder`);
  }

  const mySite = _(Game.constructionSites)
    .values<ConstructionSite>()
    .filter((c) => c.room?.name === creep.memory.baseRoom)
    .run();

  // 自室の建設があるときはすぐ行く
  if (creep.pos.roomName !== creep.memory.baseRoom && mySite.length > 0) {
    return customMove(
      creep,
      _.min(mySite, (s) => s.progressTotal - s.progress),
    );
  }

  const moveMeTo = (target: RoomPosition | _HasRoomPosition, opt?: MoveToOpts) => {
    const pos = "pos" in target ? target.pos : target;
    Game.rooms[pos.roomName]?.visual.text("x", pos, {
      color: toColor(creep),
    });
    return customMove(creep, target, {
      maxRooms: 0,
      ...opt,
    });
  };

  const checkMode = () => {
    const newMode: BuilderMemory["mode"] = ((c: Builder) => {
      if (c.memory.mode === "W" && c.store.energy === 0) {
        // 作業モードで空になったら収集モードにする
        return "G";
      }

      if (c.memory.mode === "G" && creep.store.energy >= CARRY_CAPACITY) {
        // 収集モードで50超えたら作業モードにする
        return "W";
      }

      // そのまま
      return c.memory.mode;
    })(creep);
    if (newMode !== creep.memory.mode) {
      creep.memory.mode = newMode;
      creep.memory.firstAidId = undefined;
      creep.memory.buildingId = undefined;
      creep.memory.storeId = undefined;
      creep.memory.transferId = undefined;
      creep.say(creep.memory.mode);
    }
  };
  checkMode();

  const { road, rampart, container, link } = findMyStructures(creep.room);

  // https://docs.screeps.com/simultaneous-actions.html
  if (creep.memory.mode === "W") {
    // 作業モードの時

    // #region 応急処置###########################################################################################
    // 不正な対象の時は初期化する
    if (creep.memory.firstAidId) {
      const target = Game.getObjectById(creep.memory.firstAidId);
      // 取れない or 満タンの時は初期化する
      if (!target || target.hits > getDecayAmount(target) * 10) {
        creep.memory.firstAidId = undefined;
      }
    }

    // 応急修理が要るものを探す
    if (!creep.memory.firstAidId) {
      creep.memory.firstAidId = _([...road, ...rampart, ...container])
        .filter((s: Structure) => {
          if (s.structureType === STRUCTURE_ROAD && getRoadUsage(s.room, s.pos) < 0) {
            return false;
          }

          return s.hits <= getDecayAmount(s) * 10;
        })
        .sortBy((s) => s.hits / (getDecayAmount(s) * 10))
        .first()?.id;
    }

    // 応急修理する
    if (creep.memory.firstAidId) {
      const target = Game.getObjectById(creep.memory.firstAidId);
      if (target) {
        return _(creep.repair(target))
          .tap((code) => {
            if (code === ERR_NOT_IN_RANGE) {
              // 作業モードの時は近寄る
              if (creep.memory.mode === "W") {
                moveMeTo(target);
              }
            }
          })
          .run();
      }
    }
    // #endregion

    //#endregion ###########################################################################################

    // #region boost ###########################################################################################

    // boostされてない場合
    if (!isBoosted(creep) && boost(creep) !== null) {
      return;
    }

    //#endregion ###########################################################################################

    // #region エネルギー残量チェック ###########################################################################################

    const { carrier = [] } = getCreepsInRoom(creep.room);

    // 建設以降の処理はエネルギーが十分溜まってるときだけやる
    if (
      creep.room.find(FIND_HOSTILE_CREEPS).length > 0 ||
      (creep.room.storage
        ? _([creep.room.storage.store.energy, ...carrier.map((c) => c.store.energy)])
            .compact()
            .sum()
        : creep.room.energyAvailable) >= creep.room.energyCapacityAvailable
    ) {
      // #region 建設 ###########################################################################################
      // 不正な対象の時は初期化する
      if (creep.memory.buildingId) {
        const target = Game.getObjectById(creep.memory.buildingId);
        // 取れない or 満タンの時は初期化する
        if (!target) {
          creep.memory.buildingId = undefined;
        }
      }

      if (
        creep.memory.buildingId ||
        // 可読性悪いので条件は関数化
        (creep.memory.buildingId = findBuildTarget(creep))
      ) {
        const site = Game.getObjectById(creep.memory.buildingId);
        if (site) {
          return _((creep.memory.built = creep.build(site)))
            .tap((built) => {
              switch (built) {
                // 対象が変な時はクリアする
                case ERR_INVALID_TARGET:
                  creep.memory.buildingId = undefined;
                  break;
                // 建築モードで離れてるときは近寄る
                case ERR_NOT_IN_RANGE:
                  moveMeTo(site, { range: 3 });
                  break;

                // 有りえない系
                case ERR_NOT_OWNER: // 自creepじゃない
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
            })
            .run();
        }
      }

      // #endregion
      // #region 修理 ###########################################################################################
      // 不正なものを初期化する
      if (creep.memory.repairId) {
        const target = creep.memory.repairId && Game.getObjectById(creep.memory.repairId);

        // 見つからない or 直ってる
        if (!target || target.hits === target.hitsMax) {
          creep.memory.repairId = undefined;
        }
      }

      // 対象を探す
      if (creep.memory.repairId || (creep.memory.repairId = findRepairTarget(creep))) {
        const target = creep.memory.repairId && Game.getObjectById(creep.memory.repairId);
        if (target) {
          // boostされてない場合
          if (!isBoosted(creep) && boost(creep) !== null) {
            return;
          }

          target.room.visual.text("x", target.pos, {
            opacity: 1 - _.ceil(target.hits / target.hitsMax, 1),
          });
          return _(creep.repair(target))
            .tap((repaired) => {
              switch (repaired) {
                case ERR_NOT_IN_RANGE:
                  return moveMeTo(target, { range: 3 });
                case OK:
                  // 成功したら同じ種類で近くの一番壊れてるやつにリタゲする
                  creep.memory.repairId = _(
                    creep.pos.findInRange(FIND_STRUCTURES, 4, {
                      filter: (s) => {
                        return (
                          s.pos.lookFor(LOOK_FLAGS).filter((f) => f.color === COLOR_BROWN).length === 0 &&
                          s.structureType === target.structureType &&
                          s.hits < s.hitsMax
                        );
                      },
                    }),
                  ).min((s) => s.hits)?.id;
                  return moveMeTo(target, { range: 3 });
                default:
                  return;
              }
            })
            .run();
        }
      }
      // #endregion
    } else {
      const preTarget = creep.memory.transferId && Game.getObjectById(creep.memory.transferId);
      if (!preTarget || preTarget.store.getFreeCapacity(RESOURCE_ENERGY) === 0) {
        creep.memory.transferId = undefined;
      }

      const transferTarget = creep.memory.transferId ? Game.getObjectById(creep.memory.transferId) : findTransferTarget(creep.room);
      if (transferTarget) {
        // 離れていれば近寄る
        if (!creep.pos.isNearTo(transferTarget)) {
          moveMeTo(transferTarget, {
            ignoreCreeps: !creep.pos.inRangeTo(transferTarget, 2),
          });
        }
        if ("structureType" in transferTarget && transferTarget.structureType !== STRUCTURE_STORAGE) {
          creep.memory.transferId = transferTarget.id;
          creep.transfer(transferTarget, RESOURCE_ENERGY);
        }
      }
    }
    //#endregion ###########################################################################################
  } else {
    // 収集モードの時

    // #region エネルギー回収###########################################################################################
    const capacityThreshold = creep.room.controller ? EXTENSION_ENERGY_CAPACITY[creep.room.controller.level] : CARRY_CAPACITY;

    // 空のやつ初期化
    if (creep.memory.storeId && (Game.getObjectById(creep.memory.storeId)?.store.energy || 0) < capacityThreshold) {
      creep.memory.storeId = undefined;
    }

    // withdraw
    if (!creep.memory.storeId) {
      creep.memory.storeId = creep.pos.findClosestByRange(
        _.compact([
          ...container,
          ...link.filter((l) => {
            const main = getMainSpawn(l.room);
            return main && l.pos.inRangeTo(main, 3);
          }),
          ...[creep.room.terminal, creep.room.storage].filter(
            (t) => t && t.store.energy > t.room.energyCapacityAvailable + creep.store.getCapacity(RESOURCE_ENERGY),
          ),
          ...creep.room.find(FIND_RUINS, { filter: (r) => r.store.energy >= capacityThreshold }),
        ]),
        {
          filter: (s: StructureContainer | StructureLink | StructureStorage | StructureTerminal | Ruin) => {
            // いっぱいあるやつからだけ出す
            return s.store.energy >= capacityThreshold;
          },
        },
      )?.id;
    }

    creep.memory.storeId = creep.memory.storeId || creep.room.storage?.id;
    const { harvester = [] } = getCreepsInRoom(creep.room);

    if (harvester.length === 0 && !creep.memory.storeId && container.filter((c) => c.store.energy > 0).length === 0) {
      const source = creep.pos.findClosestByRange(FIND_SOURCES_ACTIVE, {
        filter: (s) => s.room.name === creep.memory.baseRoom,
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
        case ERR_NOT_ENOUGH_RESOURCES: // 空っぽ
        case ERR_INVALID_TARGET: // 対象が変
          creep.memory.storeId = undefined;
          break;
        case ERR_NOT_IN_RANGE:
          _(moveMeTo(store))
            .tap((moved) => {
              if (moved !== OK) {
                console.log(`${creep.name} ${RETURN_CODE_DECODER[moved.toString()]}`);
                creep.say(RETURN_CODE_DECODER[moved.toString()]);
              }
            })
            .run();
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
            creep.memory.storeId = undefined;
          }
          break;
      }
    }
    // #endregion
  }
  // withdraw
  withdrawBy(creep, ["harvester", "upgrader", "hauler", "dismantler"]);

  // 落っこちてるものを拾う
  pickUpAll(creep);
};

export default behavior;

function isBuilder(creep: Creep): creep is Builder {
  return creep.memory.role === "builder";
}

const boosts: ResourceConstant[] = [RESOURCE_CATALYZED_LEMERGIUM_ACID, RESOURCE_LEMERGIUM_ACID, RESOURCE_LEMERGIUM_HYDRIDE];

function isBoosted(creep: Builder) {
  // いずれかがboots無しでない
  return creep.body.filter((b) => b.type === WORK).every((b) => b.boost !== undefined);
}

function boost(creep: Builder) {
  const moveMeTo = (target: RoomPosition | _HasRoomPosition, opt?: MoveToOpts) =>
    customMove(creep, target, {
      ...opt,
    });

  const labs = getLabs(creep.room);
  const unBoostedBodies = creep.body.filter((b) => b.type === WORK && !b.boost);

  // 優先順でマッピングを作る
  const lab = boosts
    .map((mineralType) => {
      return {
        lab: labs.find(
          (l) =>
            l.mineralType === mineralType &&
            l.store[l.mineralType] >= LAB_BOOST_MINERAL * unBoostedBodies.length &&
            l.store.energy >= LAB_BOOST_ENERGY * unBoostedBodies.length,
        ),
        mineralType,
      };
    })
    // labが見つかった最初のやつを取り出す
    .find((l) => l.lab)?.lab;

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

//#region findBuildTarget
function findBuildTarget(creep: Builder) {
  //最優先旗
  const orangeFlags = Object.values(Game.flags).filter((f) => f.color === COLOR_ORANGE && f.pos.roomName === creep.memory.baseRoom);

  if (orangeFlags.length > 0) {
    const site = creep.pos.findClosestByPath([
      // 最優先があっても自分が大きくなれる場合はそっちを優先したい
      ...Object.values(Game.constructionSites).filter((s) => s.structureType === STRUCTURE_SPAWN || s.structureType === STRUCTURE_EXTENSION),
      ...orangeFlags.map((f) => f.pos.lookFor(LOOK_CONSTRUCTION_SITES)).flat(),
    ]);
    if (site) {
      return site.id;
    }
  }

  return _(getSitesInRoom(Game.rooms[creep.memory.baseRoom]))
    .sortBy((s) => {
      // 最大サイズharvesterが確保できてるとき

      // 優先順位
      const getPriority = (): number => {
        if (creep.room.energyCapacityAvailable > 600) {
          const priority: StructureConstant[] = [
            // 壁は急ぐ
            STRUCTURE_RAMPART,
            STRUCTURE_WALL,
            // とりあえず輸送
            STRUCTURE_ROAD,
            // 仮倉庫
            STRUCTURE_CONTAINER,
            // 仮倉庫
            STRUCTURE_SPAWN,
            // 輸送
            STRUCTURE_LINK,
            // extension
            STRUCTURE_EXTENSION,
            // 防衛
            STRUCTURE_TOWER,
            // 貯蔵
            STRUCTURE_STORAGE,
            // LAB
            STRUCTURE_TERMINAL,
            STRUCTURE_LAB,
          ];

          const idx = priority.findIndex((c) => c === s.structureType);
          // 残作業量に(距離+1)をかけたやつを優先
          if (idx >= 0) {
            return idx;
          } else {
            return priority.length;
          }
        } else {
          const { spawn } = findMyStructures(creep.room);
          if (spawn.length === 0) {
            if (s.structureType === STRUCTURE_SPAWN) {
              return 1;
            } else if (s.structureType === STRUCTURE_EXTENSION) {
              return 2;
            } else {
              return 3;
            }
          } else {
            return 0;
          }
        }
      };
      return getPriority() * 1000000 + (s.progressTotal - s.progress) * (s.pos.getRangeTo(getMainSpawn(creep.room) || creep) + 1);
    })
    .first()?.id;
}
//#endregion

const WALL_ROAD_DECAY = 15000;
function findRepairTarget(creep: Builder) {
  const terrain = creep.room.getTerrain();
  const { all, road } = findMyStructures(creep.room);

  // トンネルはdacayが15000とめちゃくちゃデカいので優先する
  const damagedTonnel = road.filter((r) => terrain.get(r.pos.x, r.pos.y) === TERRAIN_MASK_WALL && r.hits < WALL_ROAD_DECAY * 2);
  if (damagedTonnel.length) {
    return _(damagedTonnel).min((t) => t.hits).id;
  }

  return _(
    all.filter((s) => {
      // 解体旗があるマスは無視
      const dismantleFlags = s.pos.lookFor(LOOK_FLAGS).filter((f) => f.color === COLOR_BROWN);
      if (dismantleFlags.length) {
        return false;
      }

      // 閾値
      if (s.structureType === STRUCTURE_ROAD && terrain.get(s.pos.x, s.pos.y) !== TERRAIN_MASK_WALL && getRoadUsage(s.room, s.pos) < 0) {
        return false;
      }
      return s.hits < Math.min(s.hitsMax, 3000000) - getRepairPower(creep);
    }),
  )
    .sortBy((s) => s.hits * ROAD_DECAY_TIME + ("ticksToDecay" in s ? s.ticksToDecay || 0 : ROAD_DECAY_TIME))
    .first()?.id;
}
