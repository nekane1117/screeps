import { TRANSFER_THRESHOLD } from "../constants";
import { findMyStructures, getLabs, getTerminals, logUsage, TerminalWithMemory } from "../utils";
import { getCreepsInRoom } from "../utils/creep";

export default function behaviors(t: Structure) {
  logUsage(`terminal:${t.room.name}`, () => {
    if (!isTerminal(t)) {
      return console.log(`${t.id} is not terminal`);
    }

    const memory = ((Memory.terminals = Memory.terminals || {})[t.id] = Memory.terminals[t.id] || {});
    if (memory.cache) {
      t.room.visual.text(memory.cache.toLocaleString(), t.pos.x, t.pos.y, { font: 0.25, color: "#ffff00" });
    }

    if (t.cooldown > 0) {
      return ERR_BUSY;
    }
    const me = assignTerminalMemory(t);

    // #region 共有 ####################################################################################
    // とにかくリソースを共有する
    const terminals = getTerminals();

    if (sharing(me, terminals) === OK) {
      // 共有に成功したらそのtickは終わり
      return OK;
    }
    // #endregion 共有 #################################################################################

    // bucketが500を切ってるときは何もしない
    if (Game.cpu.bucket < 5000) {
      return OK;
    }

    // #region    キャッシュ更新 ##########################################################################
    updateCache(me);
    // #endregion キャッシュ更新 #################################################################################

    // #region    マーケット監視 ##########################################################################
    if (monitorMarket(me) === OK) {
      return OK;
    }
    // #endregion マーケット監視 ##########################################################################
    // #region    売却 ##########################################################################
    // #endregion 売却 ##########################################################################
  });
}

function isTerminal(s: Structure): s is StructureTerminal {
  return s.structureType === STRUCTURE_TERMINAL;
}

/**
 * 部屋内のリソースの合計を返す
 *
 * storage,terminal,factory,labCarrier,mineralHarvesterを対象としている
 */
function getRoomResource(room: Room, r: ResourceConstant) {
  const labs = getLabs(room);
  const { labCarrier = [], mineralHarvester = [] } = getCreepsInRoom(room);
  const { storage, terminal, factory } = findMyStructures(room);

  return _([storage, terminal, factory, ...labs.value(), ...labCarrier, ...mineralHarvester])
    .compact()
    .sum((s) => s.store[r]);
}

// ヒープに置くキャッシュ(グローバルリセットで消えても再計算するだけ)
const priceCache: Partial<Record<MarketResourceConstant, { date: string; price: number | undefined }>> = {};

/**
 * 直近の取引履歴から出来高加重の平均価格を返す
 * 履歴が無いときはundefined
 */
function getAveragePrice(resourceType: MarketResourceConstant): number | undefined {
  const cached = priceCache[resourceType];
  const currentDate = getHistoryDate();
  if (cached?.date === currentDate) {
    return cached.price;
  }
  const history = Game.market.getHistory(resourceType);
  const volume = _.sum(history, (h) => h.volume);
  const price = volume > 0 ? _.sum(history, (h) => h.avgPrice * h.volume) / volume : undefined;
  priceCache[resourceType] = { date: currentDate, price };
  return price;
}

/**
 * 1単位あたりの輸送エネルギーをクレジット換算したもの
 */
function getEnergyCostPerUnit(order: Order, roomName: string) {
  if (!order.roomName) {
    return 0;
  }
  const energyPrice = getAveragePrice(RESOURCE_ENERGY) || 0;
  return (Game.market.calcTransactionCost(TRANSFER_THRESHOLD, roomName, order.roomName) / TRANSFER_THRESHOLD) * energyPrice;
}

const BUY_TARGET = [RESOURCE_CATALYST, RESOURCE_HYDROGEN, RESOURCE_OXYGEN, RESOURCE_LEMERGIUM, RESOURCE_UTRIUM, RESOURCE_KEANIUM, RESOURCE_ZYNTHIUM];

const SELL_TARGETS = [
  ...BUY_TARGET,
  RESOURCE_CATALYST,
  // xxx_bar
  RESOURCE_LEMERGIUM_BAR,
  RESOURCE_UTRIUM_BAR,
  RESOURCE_KEANIUM_BAR,
  RESOURCE_ZYNTHIUM_BAR,
  // factory生産物
  ...(Object.entries(COMMODITIES)
    .filter(([_, c]) => {
      return "level" in c;
    })
    .map(([key]) => {
      return key;
    }) as CommodityConstant[]),
];

function assignTerminalMemory(terminal: StructureTerminal): TerminalWithMemory {
  if (!Memory.terminals) {
    Memory.terminals = {};
  }
  if (!Memory.terminals[terminal.id]) {
    Memory.terminals[terminal.id] = {};
  }
  return Object.assign(terminal, {
    memory: Memory.terminals[terminal.id],
  });
}

/**
 * 閾値の1.5倍よりあるリソースを閾値の半分だけ分ける
 */
function sharing(t: StructureTerminal, terminals: TerminalWithMemory[]) {
  const fullfilledResource = RESOURCES_ALL.find((r) => {
    // ミネラルで溜めておく量よりあるもの
    return r !== RESOURCE_ENERGY && t.store[r] > getTerminalTarget(t.room, r);
  })?.[0] as ResourceConstant | undefined;

  // 余剰は無い
  if (!fullfilledResource) {
    return ERR_NOT_ENOUGH_RESOURCES;
  }

  // 自分除外してないけど当たるわけないのでヨシ
  const shortageTerminal = terminals.find((t) => t.store[fullfilledResource] < TRANSFER_THRESHOLD);
  // 不足してない
  if (!shortageTerminal) {
    return ERR_NOT_FOUND;
  }

  return t.send(fullfilledResource, TRANSFER_THRESHOLD / 2, shortageTerminal.room.name);
}

/**
 * キャッシュの更新
 */
function updateCache(terminal: TerminalWithMemory) {
  const memory = terminal.memory;

  if (memory.reserved) {
    const allOrderHistory = [...Game.market.outgoingTransactions, ...Game.market.incomingTransactions];
    // 売った予約の時
    if (memory.reserved.type === ORDER_SELL) {
      const executed = allOrderHistory.find((t) => {
        return t.time === memory.reserved?.time && t.order?.id === memory.reserved.orderId && t.from === terminal.room.name;
      });
      // 見つかった時はキャッシュに足す
      if (executed) {
        memory.cache = (memory.cache || 0) + executed.amount * (executed.order?.price || 0);
      }
    } else {
      // 買った予約の時
      const executed = allOrderHistory.find((t) => {
        return t.time === memory.reserved?.time && t.order?.id === memory.reserved.orderId && t.to === terminal.room.name;
      });
      // 見つかった時はキャッシュから引く
      if (executed) {
        memory.cache = (memory.cache || 0) - executed.amount * (executed.order?.price || 0);
      }
    }
    memory.lastReserve = memory.reserved;
    memory.reserved = undefined;
  }
}

/**
 * マーケットを監視して売買する
 */
function monitorMarket(terminal: TerminalWithMemory) {
  const memory = terminal.memory;

  // キャッシュがあるかないか
  if (memory.cache) {
    // キャッシュがあるとき
    const shortage = BUY_TARGET.find((t) => {
      return getRoomResource(terminal.room, t) < TRANSFER_THRESHOLD;
    });
    // 不足がないときはOK
    if (!shortage) {
      return OK;
    }
    const avgPrice = getAveragePrice(shortage);
    // 相場がわからないときは買わない
    if (avgPrice === undefined) {
      return ERR_NOT_FOUND;
    }

    // 購入倍率
    const buyFactor = getFactor(terminal, shortage, ORDER_BUY);

    const sellOrderToBuy = _(
      Game.market.getAllOrders({
        resourceType: shortage,
        type: ORDER_SELL,
      }),
    )
      .filter((o) => o.remainingAmount > 0)
      .map((o) => ({ order: o, effectivePrice: o.price + getEnergyCostPerUnit(o, terminal.room.name) }))
      // 輸送費込みで購入倍率より高いものは買わない
      .filter((o) => o.effectivePrice <= avgPrice * buyFactor)
      .sortBy((o) => o.effectivePrice)
      .first()?.order;

    if (!sellOrderToBuy) {
      console.log(`terminal:${terminal.room.name} ${shortage}の手頃な売り注文なし(相場:${_.round(avgPrice, 3)} * ${buyFactor})`);
      // もう少し高いものも買うようにするいったん上限なし
      setFactor(terminal, shortage, Math.round(buyFactor * 1.1 * 100) / 100, ORDER_BUY);
      return ERR_NOT_FOUND;
    }

    if (memory.cache < sellOrderToBuy.price) {
      memory.cache = undefined;
      return ERR_NOT_ENOUGH_RESOURCES;
    }

    const dealResult = Game.market.deal(
      sellOrderToBuy.id,
      Math.min(TRANSFER_THRESHOLD, Math.floor((memory.cache || 0) / sellOrderToBuy.price), sellOrderToBuy.remainingAmount),
      terminal.room.name,
    );
    if (dealResult === OK) {
      // 買えたらいったんちょっと下げる
      setFactor(terminal, shortage, Math.round(Math.max(1, buyFactor * 0.5) * 100) / 100, ORDER_BUY);
      memory.reserved = {
        orderId: sellOrderToBuy.id,
        type: ORDER_BUY,
        time: Game.time,
      };
    }
    return dealResult;
  } else {
    // キャッシュがないときは売ってキャッシュを作る
    const target = _(SELL_TARGETS)
      .filter((t) => terminal.store[t] >= TRANSFER_THRESHOLD * 2)
      .sortBy((t) => {
        // 部屋に一番あるやつ
        return -(getRoomResource(terminal.room, t) || 0);
      })
      .first();
    // 売れるものがない
    if (!target) {
      return ERR_NOT_ENOUGH_RESOURCES;
    }

    const avgPrice = getAveragePrice(target);
    // 相場がわからないときは売らない
    if (avgPrice === undefined) {
      return ERR_NOT_FOUND;
    }

    // 売却倍率
    const sellFactor = getFactor(terminal, target, ORDER_SELL);
    const buyOrderToSell = _(
      Game.market.getAllOrders({
        type: ORDER_BUY,
        resourceType: target,
      }),
    )
      .filter((o) => {
        return o.remainingAmount > 0;
      })
      .map((o) => ({ order: o, effectivePrice: o.price - getEnergyCostPerUnit(o, terminal.room.name) }))
      // 輸送費を引いて売却倍率より安すぎるものには売らない
      .filter((o) => o.effectivePrice >= avgPrice * sellFactor)
      .sortBy((o) => {
        // 一番高く売れるやつ
        return -o.effectivePrice;
      })
      .first()?.order;

    if (!buyOrderToSell) {
      console.log(`terminal:${terminal.room.name} ${target}の手頃な買い注文なし(相場:${_.round(avgPrice, 3)} * ${sellFactor})`);
      // 見つからなければもう少し安くても売るようにする
      setFactor(terminal, target, Math.round(sellFactor * 0.9 * 100) / 100, ORDER_SELL);
      return ERR_NOT_FOUND;
    }
    // 処理前のクレジット
    const dealResult = Game.market.deal(buyOrderToSell.id, Math.min(TRANSFER_THRESHOLD, buyOrderToSell.remainingAmount), terminal.room.name);
    if (dealResult === OK) {
      // 売れたらまたちょっと高いものも探す
      setFactor(terminal, target, Math.round(Math.min(1, sellFactor * 2) * 100) / 100, ORDER_SELL);
      // 購入予約に登録
      memory.reserved = {
        time: Game.time,
        type: ORDER_SELL,
        orderId: buyOrderToSell.id,
      };
    }
    return dealResult;
  }
}
function getHistoryDate() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * ターミナルに置いておきたい量
 * 部屋のミネラルとエネルギーは閾値の10倍、それ以外は2倍
 * この1.5倍を超えたら戻し、半分を切ったら補充して、どちらもこの量にそろえる
 * (2倍の場合 1000未満で補充、3000超で返却 → terminal.tsの融通(2000超)・要求(1000未満)と合う)
 */
export function getTerminalTarget(room: Room, type: ResourceConstant) {
  const roomMineral = room.find(FIND_MINERALS).at(0);
  return type === RESOURCE_ENERGY || roomMineral?.mineralType === type ? TRANSFER_THRESHOLD * 10 : TRANSFER_THRESHOLD * 2;
}

function getFactor(t: TerminalWithMemory, r: ResourceConstant, type: ORDER_SELL | ORDER_BUY) {
  return t.memory.factors?.[r]?.[type] || 1;
}

function setFactor(t: TerminalWithMemory, r: ResourceConstant, newFactor: number, type: ORDER_SELL | ORDER_BUY) {
  if (!t.memory.factors) {
    t.memory.factors = {};
  }
  if (!t.memory.factors[r]) {
    t.memory.factors[r] = {};
  }
  t.memory.factors[r][type] = newFactor;
  return t.memory.factors;
}
