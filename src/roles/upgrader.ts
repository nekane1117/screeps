import { MY_NAME } from "../constants";
import { findMyStructures, getLabs, getSitesInRoom } from "../utils";
import { RETURN_CODE_DECODER, customMove, getCreepsInRoom, getMainSpawn, pickUpAll } from "../utils/creep";

const behavior: CreepBehavior = (creep: Creeps) => {
  const moveMeTo = (target: RoomPosition | _HasRoomPosition, opt?: MoveToOpts) =>
    customMove(creep, target, {
      ...opt,
    });

  if (!isUpgrader(creep)) {
    return console.log(`${creep.name} is not Upgrader`);
  }

  const controller = Game.rooms[creep.memory.baseRoom]?.controller;
  if (!controller) {
    return creep.suicide();
  }

  // 寿命判定
  if ((creep.ticksToLive || Infinity) > (CREEP_LIFE_TIME * 2) / 3) {
    // ブーストしてみる
    const boosted = boost(creep);
    switch (boosted) {
      // そのまま続きの処理をする系
      case ERR_NOT_OWNER: // 自分のlabじゃない(ありえないはず)
      case ERR_NOT_FOUND: // 対象のbodyがない
      case ERR_NOT_ENOUGH_RESOURCES: // ミネラルが足らない(たぶんすぐにはたまらないのでスルー)
      case ERR_INVALID_TARGET: // 対象が変は無視
      case ERR_RCL_NOT_ENOUGH: // 部屋のレベルが足らない(ダウングレードした？)
        break;
      // 待つ系
      case ERR_NOT_IN_RANGE: // 内部的に処理されるはずなので何もしないで待つ
        return;
      case OK:
      default:
        // 完全にブーストされたとき
        if (creep.body.filter((b) => b.type === WORK && !b.boost).length === 0) {
          creep.memory.baseRoom =
            Object.values(Game.rooms).find((room) => {
              // 距離が3以内で
              // レベルが8未満で
              // ブーストされてるアップグレーダーが居ない
              return (
                Game.map.getRoomLinearDistance(creep.memory.baseRoom, room.name) <= 3 &&
                (room.controller?.level || Infinity) < 8 &&
                getSitesInRoom(room).length === 0 &&
                (getCreepsInRoom(room).upgrader || []).filter((u) => u.body.find((b) => b.boost)).length === 0
              );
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

  // https://docs.screeps.com/simultaneous-actions.html

  // signController
  if (controller.sign?.username !== MY_NAME || controller.sign?.text !== SIGN) {
    const signed = creep.signController(controller, SIGN);
    if (signed === ERR_NOT_IN_RANGE) {
      moveMeTo(controller);
    } else {
      console.log(`${creep.name}:${RETURN_CODE_DECODER[signed.toString()]}`);
    }
  }
  // upgradeController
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

  // withdraw
  const store = findStore(creep);
  // 取得したstoreのidを保存
  creep.memory.storeId = store?.id;
  if (store) {
    creep.memory.collected = creep.withdraw(store, RESOURCE_ENERGY);
    switch (creep.memory.collected) {
      case ERR_INVALID_TARGET: // 対象が変
        creep.memory.storeId = undefined;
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
      case ERR_NOT_ENOUGH_RESOURCES: // 空っぽ
      default:
        break;
    }
    // withdraw
    // 落っこちてるものを拾う
    pickUpAll(creep);
  } else if (store === undefined) {
    // 空なので余剰
    creep.say("EMPTY");
    const { upgrader = [] } = getCreepsInRoom(creep.room);
    const workLimit = source.length * 10;
    let works = 0;
    // 余剰なupgrader
    const excessiveUpgrader = _(upgrader)
      .filter((u) => u.ticksToLive !== Infinity)
      .sortBy((u) => -(u.ticksToLive || Infinity))
      .filter((u) => {
        // エネルギー切れかつworkの上限workの合計が上限以上は余剰
        // 端数分は生きててほしいので判定してから足しこむ
        const result = u.store.energy === 0 && works >= workLimit;
        works += u.getActiveBodyparts(WORK);
        return result;
      });
    // 余剰なupgraderを捨てる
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
    // そう毎度起こるはずじゃないので手当たり次第に建築する
    const site = (creep.room.controller || creep).pos.findClosestByRange(FIND_CONSTRUCTION_SITES);
    if (site) {
      creep.build(site);
    }
  }
};

export default behavior;

function isUpgrader(creep: Creep): creep is Upgrader {
  return creep.memory.role === "upgrader";
}
const changeMode = (creep: Upgrader, mode: UpgraderMemory["mode"]) => {
  if (mode !== creep.memory.mode) {
    creep.say(mode);
    creep.memory.storeId = undefined;
    creep.memory.mode = mode;
  }
};

// ブースト優先度順
const BOOSTS = [RESOURCE_CATALYZED_GHODIUM_ACID, RESOURCE_GHODIUM_ACID, RESOURCE_GHODIUM_HYDRIDE];

function boost(creep: Upgrader) {
  const bodyCount = creep.body.filter((b) => b.type === WORK && !b.boost).length;

  if (bodyCount === 0) {
    return ERR_NOT_FOUND;
  }

  const labs = getLabs(creep.room).reduce(
    (labs, l) => {
      if (l.mineralType) {
        labs[l.mineralType] = l;
      }
      return labs;
    },
    {} as Partial<
      Record<
        MineralConstant | MineralCompoundConstant,
        StructureLab & {
          memory: LabMemory;
        }
      >
    >,
  );
  // 使えるミネラルが足りてるとき
  const lab = _(BOOSTS)
    .map((m) => {
      return labs[m];
    })
    .compact()
    .find((l) => {
      return l.mineralType && l.store.energy >= bodyCount * LAB_BOOST_ENERGY && l.store[l.mineralType] >= bodyCount * LAB_BOOST_MINERAL;
    });

  // 足らない
  if (!lab) {
    return ERR_NOT_ENOUGH_RESOURCES;
  }

  const result = lab.boostCreep(creep);
  if (result === ERR_NOT_IN_RANGE) {
    customMove(creep, lab);
  }
  return result;
}

const SIGN = "Please see github nekane1117/screeps";

/**
 * 取得先を探す処理  
 * - 正しいときはそのまま返す
 * - 無いか空だと探す(コントローラー(一応フォールバックで自分)を起点に３マス以内)
 * - 周囲にコンテナが存在しないときはnull
 * - 存在するが空の時はundefined
 */
function findStore(u: Upgrader, byPath = false) {
  const { container = [], link: links = [] } = findMyStructures(u.room);
  const memory: Readonly<UpgraderMemory> = u.memory;

  // いったん指定のものを見る
  const storage = memory.storeId && Game.getObjectById(memory.storeId);

  // まだ中身があるならそれで
  if ((storage?.store.energy || 0) > CARRY_CAPACITY) {
    return storage;
  }

  // 書き換えが要るとき

  // そもそも存在するか(コントローラーから射程３以内)
  const exists = [...links, ...container].filter((c) => c.pos.inRangeTo((u.room.controller || u).pos, 3));
  if (exists.length > 0) {
    // 存在はするが中身はあるか
    const filled = exists.filter((c) => c.store.energy > CARRY_CAPACITY);
    if (filled.length > 0) {
      // リンクを優先的に取る
      if (byPath) {
        return u.pos.findClosestByPath(filled);
      } else {
        return u.pos.findClosestByRange(filled);
      }
    } else {
      // 空のときはundefinedを返す
      return undefined;
    }
  } else {
    // そもそもないときはnullを返す
    return null;
  }
}
