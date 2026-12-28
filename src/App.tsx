import { useEffect } from 'react';
import { Route, Switch, useLocation } from 'wouter';
import { Toast } from './components/Toast';
import { Home } from './pages/Home';
import { NewRoom } from './pages/NewRoom';
import { NotFound } from './pages/NotFound';
import { RoomPage } from './pages/RoomPage';

export function App() {
  const [path] = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [path]);

  return (
    <>
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/nova" component={NewRoom} />
        <Route path="/s/:code/*?">
          {({ code }) => <RoomPage key={code} code={code} />}
        </Route>
        <Route>
          <NotFound message="Essa página não existe." />
        </Route>
      </Switch>
      <Toast />
    </>
  );
}
