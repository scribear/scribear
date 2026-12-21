import { useState } from 'react';

import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import { RoomServiceStatus } from '#src/features/room-provider/services/room-service-status';
import { selectDeviceName } from '#src/features/room-provider/stores/room-config-slice';
import {
  selectActiveSessionId,
  selectRoomServiceStatus,
  selectUpcomingSessions,
} from '#src/features/room-provider/stores/room-service-slice';
import { useAppSelector } from '#src/store/use-redux';

import { ActiveSessionControls } from './active-session-controls';
import { DisplaySettingsPanel } from './display-settings-panel';
import { UpcomingSessionsList } from './upcoming-sessions-list';

export const HomeDisplay = () => {
  const deviceName = useAppSelector(selectDeviceName);
  const status = useAppSelector(selectRoomServiceStatus);
  const activeSessionId = useAppSelector(selectActiveSessionId);
  const upcomingSessions = useAppSelector(selectUpcomingSessions);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const activeSession = activeSessionId
    ? (upcomingSessions.find((s) => s.sessionId === activeSessionId) ?? null)
    : null;

  const isInSession =
    status === RoomServiceStatus.SESSION_CONNECTING ||
    status === RoomServiceStatus.ACTIVE ||
    status === RoomServiceStatus.ACTIVE_MUTE ||
    status === RoomServiceStatus.SESSION_ERROR;

  return (
    <Box
      sx={{
        height: '100dvh',
        display: 'flex',
        bgcolor: 'background.default',
        overflow: 'hidden',
      }}
    >
      <ButtonBase
        aria-label={settingsOpen ? 'Close settings' : 'Open settings'}
        aria-expanded={settingsOpen}
        onClick={() => {
          setSettingsOpen((open) => !open);
        }}
        sx={{
          width: 72,
          flexShrink: 0,
          bgcolor: 'primary.main',
          color: 'primary.contrastText',
          writingMode: 'vertical-rl',
          transform: 'rotate(180deg)',
          fontSize: '1.25rem',
          letterSpacing: '0.12em',
          textTransform: 'uppercase',
        }}
      >
        {settingsOpen ? 'Close' : 'Settings'}
      </ButtonBase>

      <Box sx={{ flex: 1, minWidth: 0, position: 'relative' }}>
        {settingsOpen ? (
          <Box sx={{ height: '100%', overflow: 'auto', p: 2 }}>
            <DisplaySettingsPanel />
          </Box>
        ) : (
          <Box
            sx={{
              height: '100%',
              boxSizing: 'border-box',
              display: 'flex',
              gap: 2,
              p: 2,
              overflow: 'hidden',
            }}
          >
            <Paper
              sx={{
                flex: 1,
                minWidth: 0,
                padding: 2,
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <Stack spacing={2} sx={{ height: '100%' }}>
                <Typography variant="h5" component="p">
                  Device: {deviceName ?? 'Room'}
                </Typography>
                {isInSession && !activeSessionId ? (
                  <Typography color="text.secondary">
                    Connecting to session…
                  </Typography>
                ) : isInSession && activeSessionId ? (
                  <ActiveSessionControls
                    sessionId={activeSessionId}
                    startTime={activeSession?.startTime ?? null}
                    endTime={activeSession?.endTime ?? null}
                    hasTimingInfo={activeSession !== null}
                  />
                ) : (
                  <Typography color="text.secondary">
                    Inactive, waiting for a session to start.
                  </Typography>
                )}
              </Stack>
            </Paper>

            <Paper
              sx={{
                flex: 1,
                minWidth: 0,
                padding: 2,
                display: 'flex',
                flexDirection: 'column',
                overflow: 'auto',
              }}
            >
              <Typography sx={{ mb: 1 }}>Upcoming sessions</Typography>
              <UpcomingSessionsList />
            </Paper>
          </Box>
        )}
      </Box>
    </Box>
  );
};
