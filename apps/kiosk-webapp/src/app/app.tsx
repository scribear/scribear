import { AppProvider } from './app-provider';
import { AppRouter } from './router';

/**
 * Root application component for the kiosk webapp. `/` is the classic kiosk.
 * `/touchscreen` and `/display` are the room surfaces.
 */
export const App = () => {
  return (
    <AppProvider>
      <AppRouter />
    </AppProvider>
  );
};
