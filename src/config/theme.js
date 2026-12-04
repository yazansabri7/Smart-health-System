import { alpha, createTheme, Grow } from '@mui/material';
export function createDashboardTheme(mode = 'light') {
 const dark = mode === 'dark';
 const primary = dark ? '#2dd4bf' : '#0f766e';
 return createTheme({
 palette: { mode, primary: { main: primary, contrastText: dark ? '#082f2b' : '#ffffff' }, secondary: { main: dark ? '#60a5fa' : '#2563eb' }, background: { default: dark ? '#0b1220' : '#f8fafc', paper: dark ? '#111c2e' : '#ffffff' }, text: { primary: dark ? '#f1f5f9' : '#0f172a', secondary: dark ? '#a6b5c9' : '#475569' }, divider: dark ? '#29384c' : '#e2e8f0', action: { selected: alpha(primary, 0.1), hover: alpha(primary, 0.05) }, error: { main: dark ? '#f87171' : '#dc2626' } },
 typography: { fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif", h4: { fontWeight: 750, letterSpacing: '-0.035em' }, h5: { fontWeight: 700, letterSpacing: '-0.025em' }, h6: { fontSize: '1.05rem', fontWeight: 700 }, body1: { fontSize: '0.95rem', lineHeight: 1.7 }, overline: { letterSpacing: '0.13em', fontSize: '0.65rem', fontWeight: 700 }, button: { textTransform: 'none', fontWeight: 650 } },
 shape: { borderRadius: 6 },
 components: {
 MuiPaper: { styleOverrides: { root: ({ theme }) => ({ backgroundImage: 'none', transition: theme.transitions.create(['box-shadow', 'border-color', 'background-color'], { duration: theme.transitions.duration.short, easing: theme.transitions.easing.easeOut }) }), outlined: { boxShadow: dark ? 'none' : '0 2px 8px rgba(15,23,42,0.025)' } } },
 MuiButton: { defaultProps: { disableElevation: true }, styleOverrides: { root: ({ theme }) => ({
 minHeight: 42, paddingInline: 18,
 transition: theme.transitions.create(['background-color', 'box-shadow', 'border-color', 'color', 'transform'], { duration: theme.transitions.duration.shorter, easing: theme.transitions.easing.easeOut }),
 '&.MuiButton-contained:not(.Mui-disabled):hover': { transform: 'translateY(-1px)', boxShadow: '0 4px 12px rgba(15,23,42,0.18)' },
 '&:not(.Mui-disabled):active': { transform: 'scale(0.98)' },
 '&.Mui-focusVisible': { outline: '3px solid '+alpha(primary,0.4), outlineOffset: 3 },
 '@media (prefers-reduced-motion: reduce)': { transition: 'none', '&.MuiButton-contained:not(.Mui-disabled):hover, &:not(.Mui-disabled):active': { transform: 'none' } },
 }) } },
 MuiIconButton: { styleOverrides: { root: ({ theme }) => ({ minWidth: 40, minHeight: 40, transition: theme.transitions.create(['background-color', 'color'], { duration: theme.transitions.duration.shorter, easing: theme.transitions.easing.easeOut }) }) } },
 MuiListItemButton: { styleOverrides: { root: ({ theme }) => ({ transition: theme.transitions.create(['background-color', 'color'], { duration: theme.transitions.duration.shorter, easing: theme.transitions.easing.easeOut }) }) } },
 MuiOutlinedInput: { styleOverrides: { root: { '&.Mui-focused': { boxShadow: '0 0 0 3px '+alpha(primary,0.1) } } } },
 MuiDialog: { defaultProps: { slots: { transition: Grow } }, styleOverrides: { paper: { boxShadow: '0 24px 80px rgba(0,0,0,0.22)' } } },
 MuiMenu: { styleOverrides: { paper: { border: '1px solid '+(dark ? '#29384c' : '#e2e8f0'), boxShadow: '0 12px 40px rgba(15,23,42,0.12)' } } },
 MuiMenuItem: { styleOverrides: { root: { minHeight: 44, borderRadius: 6, margin: '2px 6px' } } },
 MuiSkeleton: { defaultProps: { animation: 'wave' } },
 MuiChip: { styleOverrides: { root: ({ theme }) => ({ fontWeight: 600, borderRadius: 6, transition: theme.transitions.create(['background-color', 'color', 'border-color', 'box-shadow'], { duration: theme.transitions.duration.shorter, easing: theme.transitions.easing.easeOut }) }) } },
 MuiAlert: { styleOverrides: { root: { borderRadius: 12 } } },
 MuiTypography: { styleOverrides: { root: { fontVariantNumeric: 'tabular-nums' } } }
 }
 });
}
