import Typography from '@mui/material/Typography';

import { ROOM_CLIENT_WEBAPP_URL } from '#src/config/client-webapp-url';

/**
 * Tells someone who would rather type the join code where to open the client.
 * The QR already encodes that code; this is the address to visit by hand.
 */
export const ManualJoinHint = () => {
  return (
    <Typography
      component="p"
      sx={{
        textAlign: 'center',
        overflowWrap: 'anywhere',
        flexShrink: 0,
        fontSize: { xs: '0.95rem', md: '1.15rem' },
        lineHeight: 1.35,
      }}
    >
      Or open{' '}
      <Typography
        component="span"
        sx={{ fontWeight: 700, fontFamily: 'monospace' }}
      >
        {ROOM_CLIENT_WEBAPP_URL}
      </Typography>{' '}
      and enter the code
    </Typography>
  );
};
