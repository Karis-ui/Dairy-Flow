import { PERMISSIONS } from '../config/constants.js';

export function hasPermission(role, perm) {
  const granted = PERMISSIONS[role];
  if (!granted) return false;
  if (granted.includes('*') || granted.includes(perm)) return true;
  const [resource] = perm.split(':');
  return granted.includes(`${resource}:*`);
}

export const permissionsFor = (role) => PERMISSIONS[role] || [];
