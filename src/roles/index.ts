import builder from "./builder";
import carrier from "./carrier";
import claimer from "./claimer";
import defender from "./defender";
import dismantler from "./dismantler";
import gatherer from "./gatherer";
import harvester from "./harvester";
import hauler from "./hauler";
import labCarrier from "./labCarrier";
import mineralHarvester from "./mineralHarvester";
import upgradeHauler from "./upgradeHauler";
import upgrader from "./upgrader";

export const behaviors: Record<ROLES, CreepBehavior> = {
  builder,
  carrier,
  claimer,
  gatherer,
  defender,
  dismantler,
  harvester,
  hauler,
  labCarrier,
  mineralHarvester,
  upgrader,
  upgradeHauler,
};
