import { getSpawnsInRoom } from "../utils";
import { getCreepsInRoom } from "../utils/creep";

/**
 * ブラウンの旗
 * 解体用目印
 * 旗を作ったら勝手にdismantlerを作るように旗がcreepを要求する
 * @param flag
 */
export default function behavior(flag: Flag) {
  // 型チェック用
  if (!flag.room) {
    return flag.remove();
  }

  // 全部壊れてたら消す
  if (flag.pos.lookFor(LOOK_STRUCTURES).length === 0) {
    return flag.remove();
  }

  const { dismantler = [] } = getCreepsInRoom(flag.room);

  // 居るなら良しとする
  if (dismantler.length) {
    return OK;
  }

  const unitCost = _.sum(DISMANTLER_BODY_UNIT, (b) => BODYPART_COST[b]);

  // 最低限WORK,WORK,WORK,WORK,MOVE,CARRYを確保できない
  // エネルギー満タンじゃなければ何もしない
  if (flag.room.energyCapacityAvailable < unitCost || flag.room.energyAvailable !== flag.room.energyCapacityAvailable) {
    return ERR_NOT_ENOUGH_ENERGY;
  }
  // 手ごろなSpawn
  const spawn = getSpawnsInRoom(flag.room).find((s) => !s.spawning);

  if (!spawn) {
    return ERR_NOT_FOUND;
  }

  // 端数が切り捨てられるっポイのでWORK４個単位で足す
  const body = _.range(Math.floor(flag.room.energyAvailable / unitCost))
    .map(() => DISMANTLER_BODY_UNIT)
    .flat();

  return spawn.spawnCreep(body, `Di_${flag.room.name}_${Game.time}`, {
    memory: {
      role: "dismantler",
      baseRoom: flag.room.name,
      mode: "W",
    } as DismantlerMemory,
  });
}

const DISMANTLER_BODY_UNIT = [WORK, MOVE, WORK, MOVE, WORK, MOVE, WORK, MOVE, CARRY, MOVE];
