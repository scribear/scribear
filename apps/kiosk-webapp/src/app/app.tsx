import { AppProvider } from './app-provider';
import { AppRouter } from './router';

/**
 * Root application component for the kiosk webapp. `/` is the classic kiosk.
 * `/touchscreen`, `/display`, and `/wall-panel` are the room surfaces.
 */
export const App = () => {
  return (
    <AppProvider>
      <AppRouter />
    </AppProvider>
  );
};
