import { Box } from '@mui/material';

export default function CareIllustration({ sx }) {
  return (
    <Box component="svg" viewBox="0 0 520 400" aria-hidden="true" sx={{ width: '100%', height: 'auto', ...sx }}>
      <defs>
        <linearGradient id="care-heart" x2="1" y2="1"><stop stopColor="#99f6e4" /><stop offset="1" stopColor="#14b8a6" /></linearGradient>
      </defs>
      <g fill="none" stroke="currentColor" opacity="0.15">
        <circle cx="260" cy="205" r="162" /><circle cx="260" cy="205" r="123" />
        <path d="M25 205h470M260 15v380M70 60l380 290M70 350L450 60" />
      </g>
      <path d="M260 306C108 209 152 104 219 135c18 8 30 23 41 39 11-16 23-31 41-39 67-31 111 74-41 171Z" fill="url(#care-heart)" />
      <path d="M169 212h46l18-30 25 65 22-41 15 15h58" fill="none" stroke="#092e32" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <g fill="#123f43" stroke="#5eead4" strokeWidth="1.5">
        <rect x="44" y="72" width="104" height="108" rx="20" />
        <rect x="374" y="238" width="104" height="108" rx="20" />
      </g>
      <g fill="#ccfbf1">
        <circle cx="96" cy="109" r="13" /><path d="M69 153c0-32 54-32 54 0Z" />
        <circle cx="426" cy="275" r="13" /><path d="M399 319c0-32 54-32 54 0Z" />
        <rect x="397" y="70" width="12" height="44" rx="3" /><rect x="381" y="86" width="44" height="12" rx="3" />
      </g>
      <g stroke="#5eead4" fill="none" strokeDasharray="4 7"><path d="M147 130q80-80 177-22" /><path d="M374 292q-110 80-200 0" /></g>
      <g fill="#99f6e4"><circle cx="170" cy="292" r="5" /><circle cx="326" cy="108" r="5" /><circle cx="96" cy="262" r="4" /></g>
    </Box>
  );
}
