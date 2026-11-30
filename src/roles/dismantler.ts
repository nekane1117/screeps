import { customMove, randomWalk, RETURN_CODE_DECODER } from "../utils/creep";

const behavior: CreepBehavior = (creep: Creeps) => {
  if (!isTarget(creep)) {
    return console.log(`${creep.name} is not Dismantler`);
  }

  /** モードチェック */
  const checkMode = () => {
    const workUnit = creep.getActiveBodyparts(WORK) / 4;
    let nextMode = creep.memory.mode;
    if (creep.store.energy < workUnit) {
      // 少なければ作業モード
      nextMode = "W";
    } else if (creep.store.getFreeCapacity(RESOURCE_ENERGY) < workUnit) {
      // 空きがなければ分配モード
      nextMode = "D";
    }

    // 変わってたら反映して消す
    if (nextMode !== creep.memory.mode) {
      creep.memory.mode = nextMode;
      creep.memory.targetId = undefined;
      creep.memory.transferId = undefined;
    }
  };
  checkMode();

  if (creep.memory.mode === "D") {
    // #region 配送モード ################################################################################
    let storage = creep.memory.transferId && Game.getObjectById(creep.memory.transferId);

    if (!storage || storage.store.getFreeCapacity(RESOURCE_ENERGY) === 0) {
      // 一番手近な空きのある建物
      storage = creep.pos.findClosestByRange(FIND_STRUCTURES, { filter: (s) => "store" in s && s.store.getFreeCapacity(RESOURCE_ENERGY) > 0 });
      if (!storage) {
        // 引っかからないようにうろうろする
        return randomWalk(creep);
      }
      creep.memory.transferId = storage?.id;
    }

    const transfer = creep.transfer(storage, RESOURCE_ENERGY);
    switch (transfer) {
      case ERR_NOT_IN_RANGE:
        return customMove(creep, storage);
      case ERR_NO_PATH:
        creep.memory.transferId = (
          creep.pos.findClosestByPath(FIND_STRUCTURES, {
            filter: (s) => "store" in s && s.store.getFreeCapacity(RESOURCE_ENERGY) > 0,
          }) as unknown as AnyStoreStructure
        )?.id;
        return ERR_NO_PATH;
      default:
        creep.say(RETURN_CODE_DECODER[transfer]);
    }

    // #endregion 配送モード ################################################################################
  } else {
    // #region 解体モード ################################################################################
    let target = creep.memory.targetId && Game.getObjectById(creep.memory.targetId);
    // 無ければ探す
    if (!target) {
      // 旗の下にあるものを選ぶ
      target = creep.pos.findClosestByPath(FIND_STRUCTURES, {
        filter: (s) => {
          return s.pos.lookFor(LOOK_FLAGS).filter((f) => f.color === COLOR_BROWN).length;
        },
      });
      creep.memory.targetId = target?.id;
    }
    // それすらなければリサイクル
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
      creep.memory.targetId = undefined;
      console.log(`dismantle ${RETURN_CODE_DECODER[dismantle]} ${target.structureType} ${target.id}`);
      creep.say(RETURN_CODE_DECODER[dismantle]);
    }
    // #endregion 解体モード ################################################################################
  }
};
export default behavior;
const isTarget = (c: Creeps): c is Dismantler => {
  return c.memory.role === "dismantler";
};
