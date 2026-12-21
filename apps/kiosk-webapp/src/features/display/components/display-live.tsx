import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import { QRCodeSVG } from 'qrcode.react';

import { buildRoomClientJoinUrl } from '#src/config/client-webapp-url';
import { RoomCaptionView } from '#src/features/cross-screen/components/room-caption-view';
import { selectShowJoinCode } from '#src/features/cross-screen/stores/display-settings-slice';
import { selectDeviceName } from '#src/features/room-provider/stores/room-config-slice';
import { selectJoinCode } from '#src/features/room-provider/stores/room-service-slice';
import { useAppSelector } from '#src/store/use-redux';

import { ManualJoinHint } from './manual-join-hint';

/**
 * Audience display during a live session. Same split as the kiosk: captions
 * fill the remaining space, and device / join status sits in a paper panel.
 */
export const DisplayLive = () => {
  const deviceName = useAppSelector(selectDeviceName);
  const joinCode = useAppSelector(selectJoinCode);
  const showJoinCode = useAppSelector(selectShowJoinCode);

  return (
    <Box
      sx={{
        height: '100vh',
        display: 'flex',
        bgcolor: 'background.default',
        overflow: 'hidden',
      }}
    >
      <Box sx={{ flex: 1, minWidth: 0, overflow: 'hidden' }}>
        <RoomCaptionView surface="display" />
      </Box>

      <Stack
        direction="row"
        sx={{
          width: '28%',
          minWidth: 280,
          maxWidth: 420,
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <Paper sx={{ width: '90%', minHeight: '40%', padding: 2 }}>
          <Stack spacing={2}>
            <Typography variant="h5" component="p">
              Device: {deviceName ?? 'Room Display'}
            </Typography>
            <Typography>Session in progress</Typography>
            {showJoinCode && joinCode && (
              <>
                <Typography
                  variant="h4"
                  component="p"
                  sx={{ fontFamily: 'monospace' }}
                >
                  Join Code: {joinCode}
                </Typography>
                <Box sx={{ display: 'flex', justifyContent: 'center', mt: 2 }}>
                  <QRCodeSVG
                    value={buildRoomClientJoinUrl(joinCode)}
                    size={200}
                    title={`QR code to join session, code ${joinCode}`}
                    style={{ width: '100%', height: 'auto', maxWidth: 200 }}
                  />
                </Box>
                <ManualJoinHint />
              </>
            )}
          </Stack>
        </Paper>
      </Stack>
    </Box>
  );
};
