import { AuditLog } from '../models/Trace.js';
import { logger } from '../config/logger.js';

/** Fire-and-forget: an audit write must never fail the user's request, but failures are logged. */
export function audit(req, action, entity, entityId, meta) {
  AuditLog.create({
    actor: req.user?.id,
    actorName: req.user?.name,
    role: req.user?.role,
    action,
    entity,
    entityId: entityId ? String(entityId) : undefined,
    meta,
    ip: req.ip,
    requestId: req.id,
  }).catch((err) => logger.error({ err }, 'audit write failed'));
}
