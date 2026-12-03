import { Chip } from '@mui/material';

const roleColors = { Patient: 'default', Doctor: 'primary', Admin: 'secondary' };

export function RoleChip({ role }) {
  return <Chip size="small" variant="outlined" color={roleColors[role] || 'default'} label={role} />;
}

export function StatusChip({ user }) {
  if (user.isDeleted) return <Chip size="small" color="error" label="Deleted" />;
  if (user.isBlocked) return <Chip size="small" color="warning" label="Blocked" />;
  return <Chip size="small" color="success" label="Active" />;
}
