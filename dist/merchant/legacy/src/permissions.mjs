// Workspace membership is authoritative. Platform operations have no permission here.
const permissions = {
  owner: ['workspace.admin', 'feedback.read', 'feedback.review', 'usage.read', 'workspace.access'],
  admin: ['workspace.admin', 'feedback.read', 'feedback.review', 'usage.read'],
  developer: ['workspace.admin', 'usage.read'],
  moderator: ['workspace.admin', 'feedback.read', 'feedback.review'],
};
export function permissionsFor(role) { return [...(permissions[role] || [])]; }
export function permits(role, permission) { return permissionsFor(role).includes(permission); }
