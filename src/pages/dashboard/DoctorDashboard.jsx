import { useState } from 'react';
import { Avatar, Badge, Box, Button, Chip, ButtonBase, Skeleton, Stack, Typography, useMediaQuery, useTheme } from '@mui/material';
import { BarChart, Gauge, gaugeClasses, PieChart } from '@mui/x-charts';
import { Link, useNavigate } from 'react-router-dom';
import MaterialIcon from '../../components/layout/MaterialIcon';
import useDoctorProfile from '../../hooks/useDoctorProfile.js';
import useMyPatients from '../../hooks/useMyPatients.js';
import useChats, { useUnreadMessagesCount } from '../../hooks/useChats.js';
import useNotifications, { getNotificationTarget } from '../../hooks/useNotifications.js';
import useUnreadCount from '../../hooks/useUnreadCount.js';
import useMarkNotificationRead from '../../hooks/useMarkNotificationRead.js';
import DashboardCard from './DashboardCard.jsx';
import StatCard from './StatCard.jsx';
import { compareBackendTimestamps, parseBackendTimestamp } from '../../services/backendTimestamps.js';

const dateFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const todayFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'full' });
const timeFormatter = new Intl.DateTimeFormat(undefined, { timeStyle: 'short' });
const dayFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
const ageGroups = ['0-17', '18-30', '31-45', '46-60', '60+'];

function getGreeting(hour) {
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function getInitials(name) {
  return (name || '').split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase();
}

// MyPatients may send the age or the date of birth.
function getAge(patient, now) {
  if (Number.isFinite(patient.age)) return patient.age;
  const birth = Date.parse(patient.dateOfBirth);
  return Number.isNaN(birth) ? null : Math.floor((now - birth) / (365.25 * 24 * 60 * 60 * 1000));
}

function getAgeGroup(age) {
  if (age <= 17) return 0;
  if (age <= 30) return 1;
  if (age <= 45) return 2;
  if (age <= 60) return 3;
  return 4;
}

function getBmiGroup(patient) {
  if (!(patient.height > 0) || !(patient.weight > 0)) return null;
  const bmi = patient.weight / (patient.height / 100) ** 2;
  if (bmi < 18.5) return 'Underweight';
  if (bmi < 25) return 'Normal';
  if (bmi < 30) return 'Overweight';
  return 'Obese';
}

// Today shows the time, any other day shows the date (in local time).
function formatChatTime(value, now) {
  const date = parseBackendTimestamp(value);
  if (!date || Number.isNaN(date.getTime())) return '';
  return date.toDateString() === new Date(now).toDateString() ? timeFormatter.format(date) : dayFormatter.format(date);
}

export default function DoctorDashboard() {
  const theme = useTheme();
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const navigate = useNavigate();
  // Read the clock once, so the page does not change while it is open.
  const [now] = useState(() => Date.now());
  const profile = useDoctorProfile();
  const patients = useMyPatients();
  const chats = useChats('Doctor');
  const unreadMessages = useUnreadMessagesCount('Doctor');
  const notifications = useNotifications(true);
  const unreadNotifications = useUnreadCount();
  const markRead = useMarkNotificationRead();

  const name = profile.data?.fullName?.trim().replace(/^dr\.?\s+/i, '') || '';
  const patientList = patients.data || [];
  const alerts = [...(notifications.data?.items || [])]
    .sort((a, b) => (b.type === 2) - (a.type === 2) || compareBackendTimestamps(b.createdAt, a.createdAt) || b.id - a.id)
    .slice(0, 5);
  const highRiskAlerts = (notifications.data?.items || []).filter(item => item.type === 2 && item.isRead === false).length;

  // Capacity: green while there is room, amber when almost full, red when full.
  const active = profile.data?.activePatientsCount;
  const maximum = profile.data?.maxPatients;
  const hasCapacity = Number.isFinite(active) && Number.isFinite(maximum) && maximum > 0;
  const fill = hasCapacity ? active / maximum : 0;
  const capacityColor = fill >= 0.9 ? theme.palette.error.main : fill >= 0.7 ? theme.palette.warning.main : theme.palette.success.main;

  const ageCounts = ageGroups.map(() => 0);
  const bmiCounts = { Underweight: 0, Normal: 0, Overweight: 0, Obese: 0 };
  for (const patient of patientList) {
    const age = getAge(patient, now);
    if (age != null && age >= 0) ageCounts[getAgeGroup(age)]++;
    const bmiGroup = getBmiGroup(patient);
    if (bmiGroup) bmiCounts[bmiGroup]++;
  }
  const bmiColors = { Underweight: theme.palette.info.main, Normal: theme.palette.success.main, Overweight: theme.palette.warning.main, Obese: theme.palette.error.main };
  const bmiData = Object.entries(bmiCounts).filter(([, count]) => count > 0)
    .map(([label, count]) => ({ id: label, label, value: count, color: bmiColors[label] }));

  async function handleAlertClick(notification) {
    if (notification.isRead === false) {
      try {
        await markRead.mutateAsync(notification.id);
      } catch {
        // The user can still open the page when marking as read fails.
      }
    }
    const target = getNotificationTarget(notification, 'Doctor');
    if (target) navigate(target.path, { state: target.state });
  }

  const patientsState = { isPending: patients.isPending, isError: patients.isError, isFetching: patients.isFetching, onRetry: () => patients.refetch() };
  const chatsState = { isPending: chats.isPending, isError: chats.isError, isFetching: chats.isFetching, onRetry: () => chats.refetch() };
  const notificationsState = { isPending: notifications.isPending, isError: notifications.isError, isFetching: notifications.isFetching, onRetry: () => notifications.refetch() };

  return (
    <Box>
      <Typography variant="overline" color="text.secondary">Doctor workspace</Typography>
      {profile.isPending ? <Skeleton variant="text" width={280} sx={{ fontSize: 32 }} /> : (
        <Typography component="h2" variant="h4" sx={{ fontWeight: 750, mt: 0.5, fontSize: { xs: 24, sm: 32 } }}>
          {getGreeting(new Date(now).getHours())}{name && `, Dr. ${name}`} 👋
        </Typography>
      )}
      <Typography color="text.secondary" sx={{ mb: 3 }}>{todayFormatter.format(now)}</Typography>

      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: 2, mb: 3 }}>
        <StatCard index={0} icon="groups" label="Total patients" values={[patientList.length]} {...patientsState} />
        <StatCard index={1} icon="mark_email_unread" label="Unread messages" values={[unreadMessages]} {...chatsState} />
        <StatCard index={2} icon="notifications" label="Unread notifications" values={unreadNotifications.data != null ? [unreadNotifications.data] : null}
          isPending={unreadNotifications.isPending} isError={unreadNotifications.isError} isFetching={unreadNotifications.isFetching} onRetry={() => unreadNotifications.refetch()} />
        <StatCard index={3} icon="emergency" label="High-risk alerts" values={[highRiskAlerts]} {...notificationsState} />
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))', xl: 'repeat(3, minmax(0, 1fr))' }, gap: 2, mb: 3 }}>
        <DashboardCard index={4} title="Patient capacity" isPending={profile.isPending} isError={profile.isError} isFetching={profile.isFetching}
          onRetry={() => profile.refetch()} isEmpty={!hasCapacity} empty={<Typography color="text.secondary">Capacity information is not available.</Typography>}>
          <Stack alignItems="center" spacing={1}>
            <Gauge height={200} value={active} valueMin={0} valueMax={maximum} text={() => `${active}/${maximum}`}
              sx={{ [`& .${gaugeClasses.valueArc}`]: { fill: capacityColor }, [`& .${gaugeClasses.valueText}`]: { fontSize: 28, fontWeight: 700 } }} />
            <Typography sx={{ fontWeight: 600 }}>{active} of {maximum} patients</Typography>
            {typeof profile.data?.isAvailable === 'boolean' && (
              <Chip size="small" color={profile.data.isAvailable ? 'success' : 'default'} label={profile.data.isAvailable ? 'Available' : 'Unavailable'} />
            )}
          </Stack>
        </DashboardCard>

        <DashboardCard index={5} title="Patients by age" {...patientsState} isEmpty={ageCounts.every(count => count === 0)}
          empty={<Typography color="text.secondary">No age information yet.</Typography>}>
          <BarChart height={260} hideLegend skipAnimation={reduced}
            xAxis={[{ scaleType: 'band', data: ageGroups }]} yAxis={[{ tickMinStep: 1, min: 0 }]}
            series={[{ data: ageCounts, label: 'Patients', color: theme.palette.primary.main }]} />
        </DashboardCard>

        <DashboardCard index={6} title="Patients by BMI" {...patientsState} isEmpty={bmiData.length === 0}
          empty={<Typography color="text.secondary">No height and weight information yet.</Typography>}>
          <PieChart height={260} skipAnimation={reduced} series={[{ data: bmiData, innerRadius: 55, outerRadius: 100, paddingAngle: 2, cornerRadius: 4 }]} />
        </DashboardCard>
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' }, gap: 2 }}>
        <DashboardCard index={7} title="Recent alerts" skeleton="list" {...notificationsState}
          isEmpty={alerts.length === 0} empty={<Typography color="text.secondary">No notifications yet.</Typography>}>
          <Stack spacing={1}>
            {alerts.map(notification => (
              <ButtonBase key={notification.id} onClick={() => handleAlertClick(notification)} disabled={markRead.isPending}
                aria-label={`${notification.isRead === false ? 'Unread: ' : ''}${notification.title}`}
                sx={{ display: 'flex', justifyContent: 'flex-start', textAlign: 'left', gap: 1.5, p: 1, borderRadius: 2, width: '100%', '&:hover': { bgcolor: 'action.hover' } }}>
                <Avatar src={notification.actorProfilePicture || undefined} alt={notification.actorName || ''}
                  sx={{ bgcolor: 'action.selected', color: 'primary.main' }}>{getInitials(notification.actorName)}</Avatar>
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Typography noWrap sx={{ fontWeight: notification.isRead === false ? 700 : 500 }}>{notification.title}</Typography>
                    {notification.type === 2 && <Chip size="small" color="error" label="Critical" />}
                  </Stack>
                  <Typography variant="body2" color="text.secondary" noWrap>{notification.message}</Typography>
                  {parseBackendTimestamp(notification.createdAt) && <Typography variant="caption" color="text.secondary">{dateFormatter.format(parseBackendTimestamp(notification.createdAt))}</Typography>}
                </Box>
              </ButtonBase>
            ))}
          </Stack>
        </DashboardCard>

        <DashboardCard index={8} title="Recent conversations" skeleton="list" {...chatsState}
          action={<Button component={Link} to="/doctor/messages" size="small" endIcon={<MaterialIcon name="arrow_forward" />}>View all</Button>}
          isEmpty={(chats.data || []).length === 0} empty={<Typography color="text.secondary">No conversations yet.</Typography>}>
          <Stack spacing={1}>
            {(chats.data || []).slice(0, 5).map(chat => (
              <ButtonBase key={chat.id} onClick={() => navigate('/doctor/messages', { state: { chatId: chat.id } })} aria-label={`Open conversation with ${chat.fullName || 'patient'}`}
                sx={{ display: 'flex', justifyContent: 'flex-start', textAlign: 'left', gap: 1.5, p: 1, borderRadius: 2, width: '100%', '&:hover': { bgcolor: 'action.hover' } }}>
                <Avatar src={chat.otherPartyProfilePicture || undefined} sx={{ bgcolor: 'action.selected', color: 'primary.main' }}>{getInitials(chat.fullName)}</Avatar>
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Stack direction="row" spacing={1} justifyContent="space-between">
                    <Typography noWrap sx={{ fontWeight: 600 }}>{chat.fullName || 'Patient'}</Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0 }}>{formatChatTime(chat.lastMessageAt, now)}</Typography>
                  </Stack>
                  <Typography variant="body2" color="text.secondary" noWrap>{chat.lastMessage || 'No messages yet.'}</Typography>
                </Box>
                {chat.unreadMessagesCount > 0 && <Badge badgeContent={chat.unreadMessagesCount} color="primary" aria-label={`${chat.unreadMessagesCount} unread messages`}
                  sx={{ flexShrink: 0, mr: 1.5, '& .MuiBadge-badge': { position: 'static', transform: 'none' } }} />}
              </ButtonBase>
            ))}
          </Stack>
        </DashboardCard>
      </Box>

      <Box sx={{ mt: 2 }}>
        <DashboardCard index={9} title="My patients" skeleton="list" {...patientsState}
          action={<Button component={Link} to="/doctor/patients" size="small" endIcon={<MaterialIcon name="arrow_forward" />}>View all</Button>}
          isEmpty={patientList.length === 0} empty={<Typography color="text.secondary">No patients yet. Patients can find you in Available Doctors.</Typography>}>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 220px), 1fr))', gap: 2 }}>
            {patientList.slice(0, 6).map(patient => {
              const age = getAge(patient, now);
              return (
                <ButtonBase key={patient.patientId} component={Link} to={`/doctor/patients/${patient.patientId}`}
                  aria-label={`View details for ${patient.fullName || 'patient'}`}
                  sx={{ display: 'flex', justifyContent: 'flex-start', textAlign: 'left', gap: 1.5, p: 1.5, borderRadius: 3, border: 1, borderColor: 'divider',
                    '&:hover': { bgcolor: 'action.hover', borderColor: 'primary.main' } }}>
                  <Avatar src={patient.profilePicture || undefined} sx={{ bgcolor: 'action.selected', color: 'primary.main' }}>{getInitials(patient.fullName)}</Avatar>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography noWrap sx={{ fontWeight: 600 }}>{patient.fullName || 'Patient'}</Typography>
                    {age != null && age >= 0 && <Typography variant="body2" color="text.secondary">{age} years</Typography>}
                  </Box>
                </ButtonBase>
              );
            })}
          </Box>
        </DashboardCard>
      </Box>
    </Box>
  );
}
