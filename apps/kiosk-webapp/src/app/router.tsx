import {
  Navigate,
  RouterProvider,
  createBrowserRouter,
} from 'react-router-dom';

import { routerBasename } from '#src/app/room-route';
import { Root } from '#src/app/root';
import { DisplayPage } from '#src/features/display/components/display-page';
import { TouchscreenPage } from '#src/features/touchscreen/components/touchscreen-page';
import { WallPanelPage } from '#src/features/wall-panel/components/wall-panel-page';

const basename = routerBasename();
const home =
  basename === '/room' ? <Navigate to="/touchscreen" replace /> : <Root />;

const router = createBrowserRouter(
  [
    { path: '/', element: home },
    { path: '/touchscreen', element: <TouchscreenPage /> },
    { path: '/display', element: <DisplayPage /> },
    { path: '/wall-panel', element: <WallPanelPage /> },
    { path: '*', element: <Navigate to="/" replace /> },
  ],
  basename === undefined ? undefined : { basename },
);

export const AppRouter = () => <RouterProvider router={router} />;
