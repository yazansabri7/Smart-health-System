import { useState } from 'react';
import { Avatar, Box, Button, Skeleton, Stack, Typography, useMediaQuery, useTheme } from '@mui/material';
import { BarChart, PieChart } from '@mui/x-charts';
import { Link } from 'react-router-dom';
import MaterialIcon from '../../components/layout/MaterialIcon';
import useAdminProfile from '../../hooks/useAdminProfile.js';
import useAdminStats from '../../hooks/useAdminStats.js';
import useAdminDoctors from '../../hooks/useAdminDoctors.js';
import DashboardCard from './DashboardCard.jsx';
import StatCard from './StatCard.jsx';

const dateFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const todayFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'full' });

function getGreeting(hour) {
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function getInitials(name) {
  return (name || '').split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase();
}

export default function AdminDashboard() {
  const theme = useTheme();
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  // Read the clock once, so the page does not change while it is open.
  const [now] = useState(() => Date.now());
  const profile = useAdminProfile();
  const stats = useAdminStats();
  const pending = useAdminDoctors('Pending');

  const name = profile.data?.fullName?.trim() || '';
  const data = stats.data;
  const statsState = { isPending: stats.isPending, isError: stats.isError, isFetching: stats.isFetching, onRetry: () => stats.refetch() };
  const pendingDoctors = pending.data || [];

  const doctorStatuses = data ? [
    { id: 'Approved', label: 'Approved', value: data.doctorsApproved, color: theme.palette.success.main },
    { id: 'Pending', label: 'Pending', value: data.doctorsPending, color: theme.palette.warning.main },
    { id: 'Rejected', label: 'Rejected', value: data.doctorsRejected, color: theme.palette.error.main },
  ].filter(item => item.value > 0) : [];
  const overviewLabels = ['Patients', 'Doctors', 'Blocked', 'Deleted'];
  const overviewValues = data ? [data.totalPatients, data.totalDoctors, data.blockedUsers, data.deletedUsers] : [];

  return (
    <Box>
      <Typography variant="overline" color="text.secondary">Admin workspace</Typography>
      {profile.isPending ? <Skeleton variant="text" width={280} sx={{ fontSize: 32 }} /> : (
        <Typography component="h2" variant="h4" sx={{ fontWeight: 750, mt: 0.5, fontSize: { xs: 24, sm: 32 } }}>
          {getGreeting(new Date(now).getHours())}{name && `, ${name}`} 👋
        </Typography>
      )}
      <Typography color="text.secondary" sx={{ mb: 3 }}>{todayFormatter.format(now)}</Typography>

      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: 2, mb: 3 }}>
        <StatCard index={0} icon="personal_injury" label="Patients" values={[data?.totalPatients]} {...statsState} />
        <StatCard index={1} icon="stethoscope" label="Doctors" values={[data?.totalDoctors]} {...statsState} />
        <StatCard index={2} icon="pending_actions" label="Pending approvals" values={[data?.doctorsPending]} to="/admin/doctors"
          highlight={data?.doctorsPending > 0} {...statsState} />
        <StatCard index={3} icon="link" label="Active connections" values={[data?.activeLinks]} {...statsState} />
        <StatCard index={4} icon="chat" label="Messages today" values={[data?.messagesToday]} {...statsState} />
        <StatCard index={5} icon="emergency" label="High-risk analyses (7 days)" values={[data?.highRiskAnalysesLast7Days]} {...statsState} />
        <StatCard index={6} icon="block" label="Blocked users" values={[data?.blockedUsers]} {...statsState} />
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))', xl: 'repeat(3, minmax(0, 1fr))' }, gap: 2 }}>
        <DashboardCard index={7} title="Doctors by status" {...statsState} isEmpty={doctorStatuses.length === 0}
          empty={<Typography color="text.secondary">No doctors yet.</Typography>}>
          <PieChart height={260} skipAnimation={reduced} series={[{ data: doctorStatuses, innerRadius: 55, outerRadius: 100, paddingAngle: 2, cornerRadius: 4 }]} />
        </DashboardCard>

        <DashboardCard index={8} title="Users overview" {...statsState} isEmpty={overviewValues.every(value => !value)}
          empty={<Typography color="text.secondary">No users yet.</Typography>}>
          <BarChart height={260} hideLegend skipAnimation={reduced}
            xAxis={[{ scaleType: 'band', data: overviewLabels,
              colorMap: { type: 'ordinal', values: overviewLabels, colors: [theme.palette.primary.main, theme.palette.secondary.main, theme.palette.warning.main, theme.palette.error.main] } }]}
            yAxis={[{ tickMinStep: 1, min: 0 }]}
            series={[{ data: overviewValues, label: 'Users' }]} />
        </DashboardCard>

        <DashboardCard index={9} title="Pending approvals" skeleton="list" isPending={pending.isPending} isError={pending.isError}
          isFetching={pending.isFetching} onRetry={() => pending.refetch()}
          action={<Button component={Link} to="/admin/doctors" size="small" endIcon={<MaterialIcon name="arrow_forward" />}>Review</Button>}
          isEmpty={pendingDoctors.length === 0} empty={<Typography color="text.secondary">No doctors waiting for approval 🎉</Typography>}>
          <Stack spacing={2}>
            {pendingDoctors.slice(0, 5).map(doctor => (
              <Stack key={doctor.doctorId} direction="row" spacing={1.5} alignItems="center">
                <Avatar src={doctor.profilePicture || undefined} alt={doctor.fullName || 'Doctor'} sx={{ bgcolor: 'action.selected', color: 'primary.main' }}>
                  {getInitials(doctor.fullName)}
                </Avatar>
                <Box sx={{ minWidth: 0 }}>
                  <Typography noWrap sx={{ fontWeight: 600 }}>{doctor.fullName}</Typography>
                  <Typography variant="body2" color="text.secondary" noWrap>{doctor.specialization}</Typography>
                  <Typography variant="caption" color="text.secondary">{dateFormatter.format(new Date(doctor.registeredAt))}</Typography>
                </Box>
              </Stack>
            ))}
          </Stack>
        </DashboardCard>
      </Box>
    </Box>
  );
}
