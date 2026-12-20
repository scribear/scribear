import MicIcon from '@mui/icons-material/Mic';
import MicOffIcon from '@mui/icons-material/MicOff';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import { RoomServiceStatus } from '#src/features/room-provider/services/room-service-status';
import {
  muteToggle,
  selectIsMuted,
  selectRoomServiceStatus,
} from '#src/features/room-provider/stores/room-service-slice';
import { useAppDispatch, useAppSelector } from '#src/store/use-redux';

interface ActiveSessionControlsProps {
  sessionId: string;
  startTime: number | null;
  endTime: number | null;
  hasTimingInfo: boolean;
}

export const ActiveSessionControls = ({
  endTime,
  hasTimingInfo,
}: ActiveSessionControlsProps) => {
  const dispatch = useAppDispatch();
  const status = useAppSelector(selectRoomServiceStatus);
  const isMuted = useAppSelector(selectIsMuted);

  const isConnected =
    status === RoomServiceStatus.ACTIVE ||
    status === RoomServiceStatus.ACTIVE_MUTE;

  const endTimeLabel = !hasTimingInfo
    ? 'Loading…'
    : endTime
      ? new Date(endTime).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        })
      : 'Open-ended';

  return (
    <Stack sx={{ height: '100%' }} spacing={2}>
      <Typography>Session in progress</Typography>
      <Box>
        <Typography color="text.secondary">Ends at</Typography>
        <Typography variant="h4" component="p">
          {endTimeLabel}
        </Typography>
      </Box>
      <Box sx={{ flex: 1 }} />
      <Button
        variant="contained"
        color={isMuted ? 'error' : 'primary'}
        startIcon={isMuted ? <MicOffIcon /> : <MicIcon />}
        onClick={() => dispatch(muteToggle(!isMuted))}
        disabled={!isConnected}
        size="large"
        fullWidth
      >
        {isMuted ? 'Unmute Microphone' : 'Mute Microphone'}
      </Button>
    </Stack>
  );
};
