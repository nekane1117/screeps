import flags from "./flags";
import { behaviors } from "./roles";
import { roomBehavior } from "./room";
import structures from "./structures";
import { findMyStructures, getRoadUsage, isHighway, logUsage } from "./utils";
import { ObjectKeys } from "./utils/common";
import { RETURN_CODE_DECODER, toColor } from "./utils/creep";

module.exports.loop = function () {
  console.log(`start ${Game.time}`);
  // bucket不足で止まってるtickも含めて測るので最初にやる
  updateTickRate();

  if (Game.cpu.bucket === undefined || Game.cpu.bucket > 200) {
    Memory.do = true;
  } else if (Game.cpu.bucket < 100) {
    Memory.do = false;
  }

  Game.cpu.generatePixel();

  if (!Memory.do) {
    console.log(`end bucket不足(${Game.cpu.bucket}) usage : ${Game.cpu.getUsed()}`);
    return;
  }

  logUsage("all", () => {
    if (Game.cpu.bucket < 100) {
      console.log(`bucket不足 :(${Game.cpu.bucket})`);
      return;
    }

    // Flag -> Room -> Spawn -> Container -> Creep
    logUsage(
      "flags",
      () => {
        Object.values(Game.flags).forEach((flag) => {
          const result = flags[flag.color]?.(flag);
          if (result !== OK) {
            console.log(`${flag.name} ${flag.color} ${result && RETURN_CODE_DECODER[result?.toString()]}`);
          }
        });
      },
      0,
    );

    const creeps = Object.values(Game.creeps).reduce(
      (mapping, creep) => {
        mapping[creep.memory.baseRoom] = (mapping[creep.memory.baseRoom] || []).concat(creep);
        return mapping;
      },
      {} as Partial<Record<string, Creep[]>>,
    );

    Object.values(Game.rooms)
      .filter((room) => !isHighway(room) && room.controller?.my)
      .forEach((room) => {
        logUsage(
          room.name,
          () => {
            logUsage("roomBehavior", () => roomBehavior(room));
            // 構造物の動き
            const { all, terminal } = findMyStructures(room);
            logUsage(
              "structures",
              () => {
                all
                  .filter((s) => s.structureType !== STRUCTURE_TERMINAL)
                  .forEach((s) => {
                    logUsage(s.structureType, () => {
                      structures[s.structureType]?.(s);
                    });
                  });
              },
              0.3 / all.length,
            );
            if (terminal) {
              logUsage(`terminal with bucket ${Game.cpu.bucket}`, () => structures.terminal?.(terminal), 0);
            }

            // Creepの動き
            logUsage(`creep(${creeps[room.name]?.length})`, () => {
              creeps[room.name]?.map((c) => {
                return logUsage(
                  c.name,
                  () => {
                    if (c.spawning) {
                      return;
                    }
                    c.memory.moved = undefined;
                    c.room.visual.text(c.name.split("_")[0], c.pos.x, c.pos.y, {
                      color: toColor(c),
                    });
                    behaviors[c.memory.role]?.(c);
                    // 通った場所はみんなで直す
                    if (c.getActiveBodyparts(WORK)) {
                      c.pos
                        .lookFor(LOOK_STRUCTURES)
                        .filter((s) => {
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
                        })
                        .forEach((s) => c.repair(s));
                    }
                    // 現在地の履歴を更新する
                    if (c.memory.moved === OK) {
                      if (c.room.memory.roadMap) {
                        // 無いところは-10としてカウントする
                        c.room.memory.roadMap[c.pos.y * 50 + c.pos.x] = getRoadUsage(c.room, c.pos) + 1;
                      }
                      c.memory.__avoidCreep = false;
                    }
                  },
                  0.5,
                );
              });
            });
          },
          0,
        );
      });
  });
  //死んだcreepは削除する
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
      ObjectKeys(Memory.factories).forEach((id: Id<StructureFactory>) => {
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
    0,
  );
  console.log(`end ${Game.time} usage : ${Game.cpu.getUsed()}`, 0);
};

/**
 * 1tickあたりの実時間を測る(shardや負荷で変わるので固定値は無い)
 * 直近100tickくらいの移動平均
 */
function updateTickRate() {
  const now = Date.now();
  if (Memory.lastTickAt) {
    const ms = now - Memory.lastTickAt;
    // コード更新直後などで大きく空いたtickは捨てる
    if (ms < 60000) {
      Memory.msPerTick = Math.round(((Memory.msPerTick || ms) * 99 + ms) / 100);
    }
  }
  Memory.lastTickAt = now;
}
