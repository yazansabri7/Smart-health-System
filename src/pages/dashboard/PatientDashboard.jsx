import { useState } from 'react';
import { Alert, Avatar, Box, Button, Chip, Skeleton, Stack, Typography, useMediaQuery, useTheme } from '@mui/material';
import { ChartsReferenceLine, LineChart, PieChart, useDrawingArea, useYScale } from '@mui/x-charts';
import { Link } from 'react-router-dom';
import MaterialIcon from '../../components/layout/MaterialIcon';
import usePatientProfile from '../../hooks/usePatientProfile.js';
import useDashboardReadings from '../../hooks/useDashboardReadings.js';
import useGetMedications from '../../hooks/useGetMedications.js';
import useMyAnalysisHistory from '../../hooks/useMyAnalysisHistory.js';
import { RiskChip } from '../readings/AnalysisCard.jsx';
import { formatAnalysisDate } from '../../services/analysisFormat.js';
import useChats, { useUnreadMessagesCount } from '../../hooks/useChats.js';
import DashboardCard from './DashboardCard.jsx';
import StatCard from './StatCard.jsx';
import { parseBackendTimestamp } from '../../services/backendTimestamps.js';

const DAY = 24 * 60 * 60 * 1000;
const dateFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const shortDateFormatter = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
const todayFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'full' });

// Blood pressure status; the checks go from the most serious to the normal one.
function bloodPressureStatus(systolic, diastolic) {
  if (systolic >= 180 || diastolic >= 120) return { label: 'Crisis', color: 'error', bold: true };
  if (systolic >= 140 || diastolic >= 90) return { label: 'Stage 2', color: 'error' };
  if (systolic >= 130 || diastolic >= 80) return { label: 'Stage 1', color: 'warning' };
  if (systolic >= 120) return { label: 'Elevated', color: 'info' };
  return { label: 'Normal', color: 'success' };
}

const PRESSURE_STATUSES = [
  { label: 'Normal', color: 'success' },
  { label: 'Elevated', color: 'info' },
  { label: 'Stage 1', color: 'warning' },
  { label: 'Stage 2', color: 'error' },
  { label: 'Crisis', color: 'error' },
];

function glucoseStatus(level) {
  if (level < 70) return { label: 'Low', color: 'warning' };
  if (level <= 140) return { label: 'Normal', color: 'success' };
  if (level <= 250) return { label: 'High', color: 'warning' };
  return { label: 'Very high', color: 'error' };
}

function getGreeting(hour) {
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

// Light green band behind the glucose line for the normal range.
function NormalRangeBand({ low, high, color }) {
  const { left, width } = useDrawingArea();
  const yScale = useYScale();
  const top = yScale(high);
  return <rect x={left} y={top} width={width} height={yScale(low) - top} fill={color} fillOpacity={0.15} pointerEvents="none" />;
}

function EmptyReadings({ text }) {
  return (
    <Stack alignItems="flex-start" spacing={2} sx={{ py: 2 }}>
      <Typography color="text.secondary">{text}</Typography>
      <Button component={Link} to="/patient/readings" variant="contained" startIcon={<MaterialIcon name="add" />} sx={{ borderRadius: 3 }}>
        Add reading
      </Button>
    </Stack>
  );
}

export default function PatientDashboard() {
  const theme = useTheme();
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  // Read the clock once, so the page does not change while it is open.
  const [now] = useState(() => Date.now());
  const profile = usePatientProfile();
  const readings = useDashboardReadings();
  const medications = useGetMedications();
  const analyses = useMyAnalysisHistory(1);
  const chats = useChats('Patient');
  const unreadMessages = useUnreadMessagesCount('Patient');

  const firstName = profile.data?.fullName?.trim().split(/\s+/)[0] || '';
  const asOf = readings.data?.asOf ?? now;
  const allReadings = (readings.data?.readings || []).filter(reading => {
    const timestamp = parseBackendTimestamp(reading.timestamp)?.getTime();
    return Number.isFinite(timestamp) && timestamp <= asOf && timestamp >= asOf - 30 * DAY;
  });
  const latestPressure = allReadings.find(reading => reading.bloodPressure)?.bloodPressure;
  const latestGlucose = allReadings.find(reading => reading.glucoseReading)?.glucoseReading?.glucoseLevel;
  const readingsThisWeek = allReadings.filter(reading => asOf - parseBackendTimestamp(reading.timestamp).getTime() <= 7 * DAY).length;
  const connectedDoctors = new Set((chats.data || []).filter(chat =>
    chat?.isActive === true && Number.isSafeInteger(chat.doctorId) && chat.doctorId > 0).map(chat => chat.doctorId)).size;

  // Charts use the last 30 days, oldest first.
  const lastMonth = [...allReadings].reverse();
  const pressurePoints = lastMonth.filter(reading => reading.bloodPressure);
  const glucosePoints = lastMonth.filter(reading => reading.glucoseReading);
  const statusColor = status => (status.label === 'Crisis' ? theme.palette.error.dark : theme.palette[status.color].main);
  const pressureStatuses = PRESSURE_STATUSES.map(status => ({
    id: status.label, label: status.label, color: statusColor(status),
    value: pressurePoints.filter(reading => bloodPressureStatus(reading.bloodPressure.systolic, reading.bloodPressure.diastolic).label === status.label).length,
  })).filter(item => item.value > 0);
  const highestPressure = Math.max(200, ...pressurePoints.map(reading => reading.bloodPressure.systolic + 10));
  const highestGlucose = Math.max(300, ...glucosePoints.map(reading => reading.glucoseReading.glucoseLevel + 20));

  const emptyText = 'No readings in the last 30 days. Add a reading to see your health trends.';
  const readingsState = { isPending: readings.isPending, isError: readings.isError, isFetching: readings.isFetching, onRetry: () => readings.refetch() };

  return (
    <Box>
      <Typography variant="overline" color="text.secondary">Patient workspace</Typography>
      {profile.isPending ? <Skeleton variant="text" width={280} sx={{ fontSize: 32 }} /> : (
        <Typography component="h2" variant="h4" sx={{ fontWeight: 750, mt: 0.5, fontSize: { xs: 24, sm: 32 } }}>
          {getGreeting(new Date(now).getHours())}{firstName && `, ${firstName}`} 👋
        </Typography>
      )}
      <Typography color="text.secondary" sx={{ mb: 3 }}>{todayFormatter.format(now)}</Typography>

      <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap sx={{ mb: 3 }}>
        <Button component={Link} to="/patient/readings" variant="contained" startIcon={<MaterialIcon name="add" />} sx={{ borderRadius: 3 }}>Add reading</Button>
        <Button component={Link} to="/patient/messages" variant="outlined" startIcon={<MaterialIcon name="chat" />} sx={{ borderRadius: 3 }}>Message my doctor</Button>
        <Button component={Link} to="/patient/available-doctors" variant="outlined" startIcon={<MaterialIcon name="person_search" />} sx={{ borderRadius: 3 }}>Find a doctor</Button>
      </Stack>

      {!readings.isPending && !readings.isError && (
        <Alert severity="info" sx={{ mb: 3 }}>
          Reading statistics and charts cover the last 30 days.
        </Alert>
      )}

      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: 2, mb: 3 }}>
        <StatCard index={0} icon="monitor_heart" label="Blood pressure (30 days)" values={latestPressure ? [latestPressure.systolic, latestPressure.diastolic] : null}
          separator="/" unit="mmHg" status={latestPressure && bloodPressureStatus(latestPressure.systolic, latestPressure.diastolic)} {...readingsState} />
        <StatCard index={1} icon="glucose" label="Blood glucose (30 days)" values={latestGlucose != null ? [latestGlucose] : null}
          unit="mg/dL" status={latestGlucose != null && glucoseStatus(latestGlucose)} {...readingsState} />
        <StatCard index={2} icon="calendar_month" label="Readings (last 7 days)" values={[readingsThisWeek]} {...readingsState} />
        <StatCard index={3} icon="medication" label="Active medications" values={[(medications.data || []).length]}
          isPending={medications.isPending} isError={medications.isError} isFetching={medications.isFetching} onRetry={() => medications.refetch()} />
        <StatCard index={4} icon="medical_services" label="Connected doctors" values={[connectedDoctors]}
          isPending={chats.isPending} isError={chats.isError} isFetching={chats.isFetching} onRetry={() => chats.refetch()} />
        <StatCard index={5} icon="mark_email_unread" label="Unread messages" values={[unreadMessages]}
          isPending={chats.isPending} isError={chats.isError} isFetching={chats.isFetching} onRetry={() => chats.refetch()} />
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'repeat(2, minmax(0, 1fr))' }, gap: 2, mb: 3 }}>
        <DashboardCard index={6} title="Blood pressure (last 30 days)" {...readingsState}
          isEmpty={pressurePoints.length === 0} empty={<EmptyReadings text={emptyText} />}>
          <LineChart height={280} skipAnimation={reduced}
            series={[
              { data: pressurePoints.map(reading => reading.bloodPressure.systolic), label: 'Systolic', color: theme.palette.error.main },
              { data: pressurePoints.map(reading => reading.bloodPressure.diastolic), label: 'Diastolic', color: theme.palette.primary.main },
            ]}
            xAxis={[{ scaleType: 'time', data: pressurePoints.map(reading => parseBackendTimestamp(reading.timestamp)), valueFormatter: date => shortDateFormatter.format(date) }]}
            yAxis={[{ min: 40, max: highestPressure }]}>
            <ChartsReferenceLine y={120} label="120" lineStyle={{ strokeDasharray: '6 4', stroke: theme.palette.success.main }} labelStyle={{ fontSize: 11, fill: theme.palette.text.secondary }} />
            <ChartsReferenceLine y={80} label="80" lineStyle={{ strokeDasharray: '6 4', stroke: theme.palette.success.main }} labelStyle={{ fontSize: 11, fill: theme.palette.text.secondary }} />
            <ChartsReferenceLine y={140} label="140" lineStyle={{ strokeDasharray: '6 4', stroke: theme.palette.warning.main }} labelStyle={{ fontSize: 11, fill: theme.palette.text.secondary }} />
            <ChartsReferenceLine y={90} label="90" lineStyle={{ strokeDasharray: '6 4', stroke: theme.palette.warning.main }} labelStyle={{ fontSize: 11, fill: theme.palette.text.secondary }} />
          </LineChart>
        </DashboardCard>

        <DashboardCard index={7} title="Blood glucose (last 30 days)" {...readingsState}
          isEmpty={glucosePoints.length === 0} empty={<EmptyReadings text={emptyText} />}>
          <LineChart height={280} hideLegend skipAnimation={reduced}
            series={[{ data: glucosePoints.map(reading => reading.glucoseReading.glucoseLevel), label: 'Glucose (mg/dL)', area: true, color: theme.palette.primary.main }]}
            xAxis={[{ scaleType: 'time', data: glucosePoints.map(reading => parseBackendTimestamp(reading.timestamp)), valueFormatter: date => shortDateFormatter.format(date) }]}
            yAxis={[{ min: 0, max: highestGlucose }]}>
            <NormalRangeBand low={70} high={140} color={theme.palette.success.main} />
          </LineChart>
          <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 1 }}>
            <Box sx={{ width: 14, height: 14, borderRadius: 0.5, bgcolor: 'success.main', opacity: 0.4 }} />
            <Typography variant="caption" color="text.secondary">Normal range 70–140 mg/dL</Typography>
          </Stack>
        </DashboardCard>
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))', xl: 'repeat(3, minmax(0, 1fr))' }, gap: 2 }}>
        <DashboardCard index={8} title="Blood pressure status" {...readingsState}
          isEmpty={pressureStatuses.length === 0} empty={<EmptyReadings text={emptyText} />}>
          <PieChart height={260} skipAnimation={reduced} series={[{ data: pressureStatuses, innerRadius: 55, outerRadius: 100, paddingAngle: 2, cornerRadius: 4 }]} />
        </DashboardCard>

        <DashboardCard index={9} title="Latest readings" {...readingsState} skeleton="list"
          action={<Button component={Link} to="/patient/readings" size="small" endIcon={<MaterialIcon name="arrow_forward" />}>View all</Button>}
          isEmpty={allReadings.length === 0} empty={<EmptyReadings text={emptyText} />}>
          <Stack spacing={2}>
            {allReadings.slice(0, 5).map(reading => {
              const pressure = reading.bloodPressure;
              const glucose = reading.glucoseReading?.glucoseLevel;
              const pressureChip = pressure && bloodPressureStatus(pressure.systolic, pressure.diastolic);
              const glucoseChip = glucose != null && glucoseStatus(glucose);
              return (
                <Stack key={reading.id} direction="row" spacing={1.5} alignItems="center" justifyContent="space-between" flexWrap="wrap" useFlexGap>
                  <Box sx={{ minWidth: 0 }}>
                    {pressure && <Typography sx={{ fontWeight: 600 }}>{pressure.systolic}/{pressure.diastolic} mmHg</Typography>}
                    {glucose != null && <Typography sx={{ fontWeight: 600 }}>{glucose} mg/dL</Typography>}
                    <Typography variant="caption" color="text.secondary">{dateFormatter.format(parseBackendTimestamp(reading.timestamp))}</Typography>
                  </Box>
                  <Stack spacing={0.5} alignItems="flex-end">
                    {pressureChip && <Chip size="small" color={pressureChip.color} label={pressureChip.label} sx={{ fontWeight: pressureChip.bold ? 800 : 600 }} />}
                    {glucoseChip && <Chip size="small" color={glucoseChip.color} label={glucoseChip.label} />}
                  </Stack>
                </Stack>
              );
            })}
          </Stack>
        </DashboardCard>

        <DashboardCard index={11} title="Latest AI analysis" skeleton="list" isPending={analyses.isPending} isError={analyses.isError}
          isFetching={analyses.isFetching} onRetry={() => analyses.refetch()}
          action={(analyses.data || []).length > 0 && <Button component={Link} to="/patient/predictions" size="small" endIcon={<MaterialIcon name="arrow_forward" />}>View</Button>}
          isEmpty={(analyses.data || []).length === 0}
          empty={
            <Stack alignItems="flex-start" spacing={2} sx={{ py: 2 }}>
              <Typography color="text.secondary">No analyses yet. Get insights from your readings.</Typography>
              <Button component={Link} to="/patient/predictions" variant="contained" startIcon={<MaterialIcon name="psychology" />} sx={{ borderRadius: 3 }}>Run your first analysis</Button>
            </Stack>
          }>
          {(analyses.data || [])[0] && (
            <Stack spacing={1.5}>
              <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between">
                <RiskChip riskLevel={analyses.data[0].riskLevel} />
                <Typography variant="caption" color="text.secondary">{formatAnalysisDate(analyses.data[0].createdAt)}</Typography>
              </Stack>
              <Box sx={{ overflowWrap: 'anywhere', display: '-webkit-box', WebkitLineClamp: 4, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                <Typography>{analyses.data[0].summary}</Typography>
              </Box>
            </Stack>
          )}
        </DashboardCard>

        <DashboardCard index={10} title="My medications" skeleton="list" isPending={medications.isPending} isError={medications.isError}
          isFetching={medications.isFetching} onRetry={() => medications.refetch()}
          action={<Button component={Link} to="/patient/medications" size="small" endIcon={<MaterialIcon name="arrow_forward" />}>Manage</Button>}
          isEmpty={(medications.data || []).length === 0}
          empty={
            <Stack alignItems="flex-start" spacing={2} sx={{ py: 2 }}>
              <Typography color="text.secondary">No medications yet. Add them to keep track of your treatment.</Typography>
              <Button component={Link} to="/patient/medications" variant="contained" startIcon={<MaterialIcon name="add" />} sx={{ borderRadius: 3 }}>Add medication</Button>
            </Stack>
          }>
          <Stack spacing={2}>
            {(medications.data || []).slice(0, 5).map(medication => (
              <Stack key={medication.id} direction="row" spacing={1.5} alignItems="center">
                <Avatar sx={{ bgcolor: 'action.selected', color: 'primary.main' }}><MaterialIcon name="medication" /></Avatar>
                <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                  <Typography sx={{ fontWeight: 600 }}>{medication.name}</Typography>
                  <Typography variant="body2" color="text.secondary">{medication.dosage} · {medication.frequency}</Typography>
                </Box>
              </Stack>
            ))}
          </Stack>
        </DashboardCard>
      </Box>
    </Box>
  );
}
