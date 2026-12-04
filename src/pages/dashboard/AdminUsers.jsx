import { useEffect, useState } from 'react';
import { Alert, Avatar, Box, Button, Drawer, MenuItem, Pagination, Paper, Skeleton, Stack, Tab, Table, TableBody, TableCell, TableHead, TableRow, Tabs, TextField, Typography } from '@mui/material';
import { Link } from 'react-router-dom';
import CareIllustration from '../../components/layout/CareIllustration.jsx';
import MaterialIcon from '../../components/layout/MaterialIcon';
import useAdminUsers from '../../hooks/useAdminUsers.js';
import useAuth from '../../auth/useAuth.js';
import AdminUserDetails from './AdminUserDetails.jsx';
import { RoleChip, StatusChip } from './UserChips.jsx';

const dateFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
const statuses = ['active', 'blocked', 'deleted'];
const pageSize = 20;

function getInitials(name) {
  return (name || '').split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase();
}

function UserAvatar({ user }) {
  return (
    <Avatar src={user.profilePicture || undefined} alt={user.fullName || 'User'} sx={{ bgcolor: 'action.selected', color: 'primary.main' }}>
      {getInitials(user.fullName) || <MaterialIcon name="person" />}
    </Avatar>
  );
}

function AdminUsersContent() {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('active');
  const [page, setPage] = useState(1);
  const [selectedUserId, setSelectedUserId] = useState(null);
  const users = useAdminUsers({ role, search: debouncedSearch.trim(), status, page, pageSize });

  // Wait 400 ms after the last key before searching.
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [search]);

  const items = users.data?.items || [];
  const pageCount = Math.max(1, Math.ceil((users.data?.totalCount || 0) / pageSize));

  return (
    <Box>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} justifyContent="space-between" alignItems={{ sm: 'flex-end' }} sx={{ mb: 3 }}>
        <Box>
          <Typography variant="overline" color="text.secondary">Admin workspace</Typography>
          <Typography component="h2" variant="h4" sx={{ fontWeight: 750, mt: 0.5, fontSize: { xs: 24, sm: 28 } }}>Users</Typography>
          <Typography color="text.secondary">Search, review and manage every account.</Typography>
        </Box>
        <Button component={Link} to="/admin/doctors/new" variant="contained" startIcon={<MaterialIcon name="person_add" />} sx={{ borderRadius: 3, alignSelf: { xs: 'flex-start', sm: 'auto' } }}>
          Add doctor
        </Button>
      </Stack>

      <Stack spacing={3}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <TextField label="Search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Name, email or phone" fullWidth
            sx={{ '& .MuiOutlinedInput-root': { borderRadius: 3 } }} />
          <TextField select label="Role" value={role} onChange={event => { setRole(event.target.value); setPage(1); }}
            sx={{ minWidth: 160, '& .MuiOutlinedInput-root': { borderRadius: 3 } }}>
            <MenuItem value="">All</MenuItem>
            <MenuItem value="Patient">Patient</MenuItem>
            <MenuItem value="Doctor">Doctor</MenuItem>
            <MenuItem value="Admin">Admin</MenuItem>
          </TextField>
        </Stack>
        <Tabs value={status} onChange={(_event, value) => { setStatus(value); setPage(1); }} variant="scrollable" scrollButtons="auto" aria-label="User status">
          {statuses.map(item => <Tab key={item} value={item} label={item[0].toUpperCase() + item.slice(1)} />)}
        </Tabs>

        {users.isPending ? (
          <Stack spacing={1} aria-label="Loading users">
            {[1, 2, 3, 4, 5].map(row => <Skeleton key={row} variant="rounded" height={56} />)}
          </Stack>
        ) : users.isError ? (
          <Alert severity="error" action={<Button color="inherit" disabled={users.isFetching} onClick={() => users.refetch()}>Try again</Button>}>
            {users.error?.response?.data?.message || users.error?.message || 'Unable to load the users. Please try again.'}
          </Alert>
        ) : items.length === 0 ? (
          <Stack alignItems="center" sx={{ py: 4, color: 'primary.main' }}>
            <CareIllustration sx={{ maxWidth: 240 }} />
            <Typography color="text.secondary">No users found.</Typography>
          </Stack>
        ) : (
          <Box sx={{ opacity: users.isPlaceholderData ? 0.6 : 1, transition: 'opacity 150ms' }}>
            {/* Table on large screens */}
            <Paper variant="outlined" sx={{ display: { xs: 'none', md: 'block' }, borderRadius: 3, overflowX: 'auto' }}>
              <Table aria-label="Users">
                <TableHead>
                  <TableRow>
                    <TableCell>User</TableCell>
                    <TableCell>Role</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>Created</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {items.map((user, index) => (
                    <TableRow key={user.userId} hover tabIndex={0} className="stagger-item" style={{ '--stagger-index': index }} onClick={() => setSelectedUserId(user.userId)}
                      onKeyDown={event => { if (event.key === 'Enter') setSelectedUserId(user.userId); }} sx={{ cursor: 'pointer' }}>
                      <TableCell>
                        <Stack direction="row" spacing={1.5} alignItems="center">
                          <UserAvatar user={user} />
                          <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                            <Typography sx={{ fontWeight: 600 }}>{user.fullName}</Typography>
                            <Typography variant="body2" color="text.secondary">{user.email}</Typography>
                          </Box>
                        </Stack>
                      </TableCell>
                      <TableCell><RoleChip role={user.role} /></TableCell>
                      <TableCell><StatusChip user={user} /></TableCell>
                      <TableCell>{dateFormatter.format(new Date(user.createdAt))}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Paper>

            {/* Cards on small screens */}
            <Stack spacing={2} sx={{ display: { xs: 'flex', md: 'none' } }}>
              {items.map((user, index) => (
                <Paper key={user.userId} variant="outlined" component="button" type="button" className="stagger-item" style={{ '--stagger-index': index }} onClick={() => setSelectedUserId(user.userId)}
                  sx={{ p: 2, borderRadius: 3, textAlign: 'left', font: 'inherit', color: 'inherit', cursor: 'pointer', width: '100%' }}>
                  <Stack direction="row" spacing={1.5} alignItems="center">
                    <UserAvatar user={user} />
                    <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                      <Typography sx={{ fontWeight: 600 }}>{user.fullName}</Typography>
                      <Typography variant="body2" color="text.secondary">{user.email}</Typography>
                    </Box>
                  </Stack>
                  <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mt: 1.5 }}>
                    <RoleChip role={user.role} />
                    <StatusChip user={user} />
                    <Typography variant="caption" color="text.secondary">{dateFormatter.format(new Date(user.createdAt))}</Typography>
                  </Stack>
                </Paper>
              ))}
            </Stack>

            {pageCount > 1 && (
              <Stack alignItems="center" sx={{ mt: 3 }}>
                <Pagination count={pageCount} page={page} onChange={(_event, value) => setPage(value)} color="primary" />
              </Stack>
            )}
          </Box>
        )}
      </Stack>

      <Drawer anchor="right" open={selectedUserId !== null} onClose={() => setSelectedUserId(null)}
        slotProps={{ paper: { sx: { width: { xs: '100%', sm: 480 }, maxWidth: '100%' } } }}>
        {selectedUserId !== null && <AdminUserDetails userId={selectedUserId} onClose={() => setSelectedUserId(null)} />}
      </Drawer>
    </Box>
  );
}

export default function AdminUsers() {
  const { version } = useAuth();
  return <AdminUsersContent key={version} />;
}
