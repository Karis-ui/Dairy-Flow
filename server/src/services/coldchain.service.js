import { Tank } from '../models/Tank.js';
import { TankReading } from '../models/TankReading.js';
import { Alert } from '../models/Trace.js';
import { getSettings } from '../models/Settings.js';

export function tankHealth(tempC, c) {
  if (tempC > c.criticalMaxC) return 'critical';
  if (tempC > c.alertMaxC) return 'warning';
  return 'ok';
}

/** Store a reading, update the tank's state, and open / escalate / resolve its cold-chain alert. */
export async function recordReading(tank, { tempC, at = new Date(), source = 'manual' }, actorId) {
  const { coldChain } = await getSettings();
  const health = tankHealth(tempC, coldChain);
  const reading = await TankReading.create({ tank: tank._id, tempC, at, source, recordedBy: actorId });

  // Only the newest reading may change the tank's current state (late sensor uploads must not overwrite it).
  await Tank.updateOne(
    { _id: tank._id, $or: [{ 'lastReading.at': { $exists: false } }, { 'lastReading.at': { $lte: at } }] },
    { health, lastReading: { tempC, at } },
  );

  const open = await Alert.findOne({ tank: tank._id, type: 'cold_chain', status: { $in: ['open', 'acknowledged'] } });
  if (health === 'ok') {
    if (open) { open.status = 'resolved'; open.resolvedAt = new Date(); await open.save(); }
  } else if (open) {
    open.lastSeenAt = at;
    open.peakTempC = Math.max(open.peakTempC ?? tempC, tempC);
    if (health === 'critical') open.severity = 'critical';
    await open.save();
  } else {
    await Alert.create({
      type: 'cold_chain', severity: health, tank: tank._id, facility: tank.facility, peakTempC: tempC,
      title: `${tank.name} is at ${tempC}°C`,
      message: `Above the ${coldChain.alertMaxC}°C limit. Check the cooling unit and move milk if it stays warm.`,
      firstSeenAt: at, lastSeenAt: at,
    });
  }
  return { reading, health };
}
