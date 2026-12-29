import { TRANSFER_THRESHOLD } from "../constants";
import { getTerminalTarget } from "../structures/terminal";
import { findMyStructures, getLabs, isCompound } from "../utils";
import { ObjectEntries } from "../utils/common";
import { customMove } from "../utils/creep";

/**
 * # LabCarrier
 * - ラボの整理とついでにターミナルの整理を行う
 *
 * ## 処理
 * 1. 諸々初期化
 * 1. ラボの状況確認
 * 1. モード判定
 *     1. ラボモード
 *     1. ターミナル整理モード
 * 1. ラボモード
 *     1. 正しくないラボを戻す
 *     1. 出来てるものを回収する
 *     1. 要求しているラボに送る
 * 1. ターミナル整理モード
 *     1. ターミナルにTRANSFER_THRESHOLD * 2よりあるものをストレージに戻す
 *     1. ストレージに在ってターミナルにTRANSFER_THRESHOLD * 2よりないものをターミナル送る
 *         - 部屋のミネラルに関してはTRANSFER_THRESHOLD * 10まで送る
 */
const behavior: CreepBehavior = (creep: Creeps) => {
  // 1. 諸々初期化
  const { room } = creep;
  const { terminal, storage } = room;

  if (!terminal || !storage) {
    // ターミナルがないことは無いはず
    return ERR_NOT_FOUND;
  }

  const moveMeTo = (target: RoomPosition | _HasRoomPosition, opt?: MoveToOpts) =>
    customMove(creep, target, {
      ...opt,
    });

  if (!isTarget(creep)) {
    return console.log(`${creep.name} is not LabCarrier`);
  }

  // 何か持っている間は運び途中なので、決めたモードのまま届けに行く
  // 何も持っていないときだけ判定し直す
  if (creep.store.getUsedCapacity() === 0) {
    // 1. ラボの状況確認
    const labs = getLabState(room);
    // 1. モード判定
    const nextMode = checkMode(creep, labs);
    if (creep.memory.mode !== nextMode.mode || creep.memory.mineralType !== nextMode.mineralType) {
      creep.say(`${nextMode.mode}:${nextMode.mineralType}`);
    }
    creep.memory.mode = nextMode.mode;
    creep.memory.mineralType = nextMode.mineralType;
    creep.memory.storeId = nextMode.storeId;
    creep.memory.transferId = nextMode.transferId;
  }
  // 対象が見つからないときは無視
  if (creep.memory.mode !== "N" && !creep.memory.mineralType) {
    return ERR_NOT_FOUND;
  }

  const withdrawBy = (target: AnyStoreStructure | undefined | null, resource: ResourceConstant, amount?: number) => {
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

  const transferTo = (target: AnyStoreStructure | undefined | null, resource: ResourceConstant, amount?: number) => {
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
        // 渡せなくなったら持っているものはしまう
        creep.memory.mode = "N";
        return result;
      default:
        return result;
    }
  };

  /**
   * N:やることが無いモード
   * 持っているものがあればターミナル(置いておきたい量まで)かストレージにしまう
   */
  const modeN = () => {
    const type = Object.entries(creep.store).find(([_, value]) => typeof value === "number" && value > 0)?.[0] as ResourceConstant | undefined;
    if (!type) {
      return OK;
    }
    return transferTo(terminal.store[type] < getTerminalTarget(room, type) ? terminal : storage, type);
  };

  /**
   * LWorLC
   * 正しくないものを戻す または 完成品を戻す
   * 今のところ挙動は同じ
   * @returns
   */
  const modeLWorLC = () => {
    if (creep.store.getUsedCapacity() > 0) {
      // 持ってるときは送る
      // 何故かいろいろ持っちゃっててもいいようにstoreに持ってるいずれかを送る
      const transferType = Object.entries(creep.store)
        .find(([_, value]) => typeof value === "number" && value > 0)
        ?.at(0);
      return transferTo(creep.memory.transferId && Game.getObjectById(creep.memory.transferId), transferType);
    } else {
      const lab = creep.memory.storeId && Game.getObjectById(creep.memory.storeId);
      // ラボじゃない
      if (!lab || !("mineralType" in lab) || !lab.mineralType) {
        console.log("lab is " + (lab && lab.structureType));
        return ERR_INVALID_TARGET;
      }
      return withdrawBy(lab, lab.mineralType);
    }
  };

  /**
   * LR
   * ラボが要求しているものを持っていく
   */
  const modeLR = () => {
    // ミネラルの指定がない
    if (!creep.memory.mineralType) {
      return ERR_INVALID_ARGS;
    }

    if (creep.store.getUsedCapacity() > 0) {
      // 持ってるときはラボに送る
      return transferTo(creep.memory.transferId && Game.getObjectById(creep.memory.transferId), creep.memory.mineralType);
    } else {
      const storage = creep.memory.storeId && Game.getObjectById(creep.memory.storeId);
      // 見つからない
      if (!storage) {
        return ERR_NOT_FOUND;
      }
      // 指定のミネラルを取り出す
      return withdrawBy(storage, creep.memory.mineralType);
    }
  };

  const factory = findMyStructures(creep.room).factory;
  /**
   * TO:ターミナルから戻すモード
   * */
  const modeTO = () => {
    if (!creep.memory.mineralType) {
      return ERR_INVALID_ARGS;
    }

    if (creep.store.getUsedCapacity() === 0) {
      // 超過分だけ取り出す(持てる分まで)
      const amount = Math.min(
        terminal.store[creep.memory.mineralType] - getTerminalTarget(room, creep.memory.mineralType),
        creep.store.getFreeCapacity(creep.memory.mineralType),
      );
      if (amount <= 0) {
        // もう超過していない
        return ERR_NOT_ENOUGH_RESOURCES;
      }
      return withdrawBy(terminal, creep.memory.mineralType, amount);
    } else {
      // ストレージに入れる時は全部入れる
      const transferTarget = Object.entries(creep.store).find(([_, value]) => typeof value === "number" && value > 0)?.[0] as ResourceConstant;
      if (!transferTarget) {
        return ERR_INVALID_ARGS;
      }

      // factoryに無ければfactoryに持っていく
      return transferTo(factory && factory.store[transferTarget] < TRANSFER_THRESHOLD ? factory : storage, transferTarget);
    }
  };
  /**
   * TI:ターミナルに配達モード
   * */
  const modeTI = () => {
    const store = creep.memory.storeId && Game.getObjectById(creep.memory.storeId);

    if (!creep.memory.mineralType || !store) {
      return ERR_INVALID_ARGS;
    }

    if (creep.store.getUsedCapacity() === 0) {
      // 置いておきたい量までの不足分を取り出す(ストレージにある分、持てる分まで)
      const amount = Math.min(
        getTerminalTarget(room, creep.memory.mineralType) - terminal.store[creep.memory.mineralType],
        store.store[creep.memory.mineralType],
        creep.store.getFreeCapacity(creep.memory.mineralType),
      );
      if (amount <= 0) {
        // もう不足していないかストレージに無い
        return ERR_NOT_ENOUGH_RESOURCES;
      }

      // factoryにあればfactoryから持ってくる
      return withdrawBy(store, creep.memory.mineralType, amount);
    } else {
      // ストレージに入れる時は全部入れる
      const transferTarget = Object.entries(creep.store).find(([_, value]) => typeof value === "number" && value > 0)?.[0] as ResourceConstant;
      if (!transferTarget) {
        return ERR_INVALID_ARGS;
      }
      return transferTo(terminal, transferTarget);
    }
  };
  // やることが無い
  if (creep.memory.mode === "N") {
    return modeN();
  }
  // ラボかターミナルか
  if (creep.memory.mode === "LW" || creep.memory.mode === "LC" || creep.memory.mode === "LR") {
    // 1. ラボモード
    if (creep.memory.mode === "LW" || creep.memory.mode === "LC") {
      return modeLWorLC();
    } else if (creep.memory.mode === "LR") {
      //     1. 要求しているラボに送る
      return modeLR();
    }
  } else {
    // 1. ターミナル整理モード
    if (creep.memory.mode === "TO") {
      // TO:ターミナルから戻すモード
      return modeTO();
    } else {
      // TI:ターミナルへ配達モード
      return modeTI();
    }
  }
};

export default behavior;

function isTarget(creep: Creeps): creep is LabCarrier {
  return creep.memory.role === "labCarrier";
}

function getLabState(room: Room) {
  return getLabs(room)
    .sortBy((l) => {
      if (l.memory.expectedType) {
        return l.store[l.memory.expectedType];
      } else {
        return Infinity;
      }
    })
    .reduce(
      (mapping, lab) => {
        if (!lab.memory.expectedType) {
          return mapping;
        }
        if (lab.mineralType) {
          if (lab.mineralType !== lab.memory.expectedType && lab.store[lab.mineralType] > 0) {
            // 期待値と異なる
            mapping.wrong.push(lab);
          } else if (isCompound(lab.mineralType)) {
            // 化合物の時

            if (lab.store[lab.mineralType] > TRANSFER_THRESHOLD * 2) {
              // 完成
              mapping.completed.push(lab);
            } else if (lab.store[lab.mineralType] <= TRANSFER_THRESHOLD) {
              // ターミナルにあってたらなくなってきたときは要求する
              mapping.requesting.push(lab);
            } else {
              // 処理中のはず
              mapping.noProblem.push(lab);
            }
          } else {
            // 原料の時
            if (lab.store.getFreeCapacity(lab.mineralType) > 1000) {
              // 空きがあるときは要求中
              mapping.requesting.push(lab);
            } else {
              // 処理待ち
              mapping.noProblem.push(lab);
            }
          }
        } else {
          // mineralTypeがないやつは空のはずなので要求中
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
        wrong: [],
      } as Record<"wrong" | "completed" | "requesting" | "noProblem", (StructureLab & { memory: LabMemory })[]>,
    );
}

type Mode = {
  mode: LabCarrierMemory["mode"];
  mineralType?: LabCarrierMemory["mineralType"];
  storeId?: LabCarrierMemory["storeId"];
  transferId?: LabCarrierMemory["transferId"];
};

function checkMode(creep: LabCarrier, { completed, requesting, wrong }: ReturnType<typeof getLabState>): Mode {
  const room = creep.room;
  const { terminal, storage } = room;

  const { factory } = findMyStructures(room);

  // 要求しているラボのうち、材料がストレージかターミナルにあるもの
  // (材料が無いラボを選ぶとwithdrawが失敗し続けて、後ろのラボやターミナル整理に進めない)
  const request = _(requesting)
    .map((lab) => {
      const type = lab.memory.expectedType;
      const from = type && _.compact([storage, terminal, factory]).sort((a, b) => b.store[type] - a.store[type])[0];
      return type && from && from.store[type] > 0 ? { lab, type, from } : undefined;
    })
    .compact()
    .first();

  if (wrong.length) {
    const lab = wrong.at(0)!;
    // 誤りモード
    return {
      mode: "LW",
      mineralType: lab.mineralType!,
      storeId: lab.id,
      transferId: creep.pos.findClosestByRange(
        _.compact([creep.room.storage, creep.room.terminal]).filter((s) => s.store.getFreeCapacity() >= creep.store.getCapacity()),
      )?.id,
    };
  } else if (completed.length) {
    const lab = completed.at(0)!;
    // 完了モード
    return {
      mode: "LC",
      mineralType: lab.mineralType!,
      storeId: completed.at(0)?.id,
      transferId: (((lab.mineralType && terminal?.store[lab.mineralType]) || 0) <= TRANSFER_THRESHOLD * 2 ? terminal : storage)?.id,
    };
  } else if (request) {
    // リクエストモード
    // 材料の一番多いところから取って送る
    return {
      mode: "LR",
      mineralType: request.type,
      storeId: request.from.id,
      transferId: request.lab.id,
    };
  } else {
    // ラボは問題ないのでターミナルを調整する
    if (!terminal) {
      // ありえないのでとりあえず何もしない
      return { mode: "N" };
    }
    // 置いておきたい量を超えているいずれかの要素
    const fulfilled = Object.entries(terminal.store).find(([type, value]) => {
      if (typeof value !== "number") {
        return false;
      }
      // 行ったり来たりしないように、置いておきたい量の1.5倍を超えたら戻す
      return value > getTerminalTarget(room, type as ResourceConstant) * 1.5;
    })?.[0] as MineralConstant | MineralCompoundConstant | undefined;

    // 超えているものがある場合戻す
    if (fulfilled) {
      return {
        mode: "TO",
        mineralType: fulfilled,
      };
    }
    // ストレージかファクトリーにあって、ターミナルに置いておきたい量に足りないいずれかの要素
    // (ターミナルに1つも無いものも拾えるようにストレージ側から探す)
    const shortage = _([factory, storage])
      .compact()
      .map((s) => {
        return _(ObjectEntries(s.store))
          .filter(([key, v]) => {
            return key !== RESOURCE_ENERGY && typeof v === "number" && v > 0;
          })
          .map(([key, value]) => {
            return {
              store: s,
              resource: key,
              amount: value,
            };
          })
          .run();
      })
      .flatten<{
        store: StructureStorage | StructureFactory;
        resource: ResourceConstant;
        amount: number;
      }>(true)
      .find(({ resource }) => {
        // 行ったり来たりしないように、置いておきたい量の半分を切ったら補充する
        return terminal.store[resource] < getTerminalTarget(room, resource) / 2;
      });
    if (shortage) {
      return {
        mode: "TI",
        mineralType: shortage.resource,
        storeId: shortage.store.id,
      };
    }
    // どれでもなければ何もしない(前の仕事は続けない)
    return { mode: "N" };
  }
}
