import { useCallback, useEffect, useMemo, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { MovieProvider } from './context/MovieContext';
import Navbar from './components/Navbar';
import HomePage from './pages/HomePage';
import PersonPage from './pages/PersonPage';
import WatchlistPage from './pages/WatchlistPage';
import WatchedPage from './pages/WatchedPage';
import ListsPage from './pages/ListsPage';
import ListPage from './pages/ListPage';
import YearPage from './pages/YearPage';
import RankingPage from './pages/RankingPage';
import DashboardPage from './pages/DashboardPage';
import TimelinePage from './pages/TimelinePage';
import ImportPage from './pages/ImportPage';
import RandomPage from './pages/RandomPage';
import LandingPage from './pages/LandingPage';
import ProfileSetupPage from './pages/ProfileSetupPage';
import LoadingScreen from './components/LoadingScreen';
import DotsBackground from './components/DotsBackground';
import PublicProfilePage from './pages/PublicProfilePage';
import PublicListPage from './pages/PublicListPage';
import { NavContext } from './lib/nav';

const PAGES = {
  home: HomePage,
  watchlist: WatchlistPage,
  watched: WatchedPage,
  lists: ListsPage,
  ranking: RankingPage,
  dashboard: DashboardPage,
  timeline: TimelinePage,
  import: ImportPage,
  random: RandomPage
};

// Pages about one thing: /person/123, /lists/<id>, /year/2026
const DETAIL_PAGES = [
  [/^person\/(\d+)$/, PersonPage],
  [/^lists\/([0-9a-f]{24})$/, ListPage],
  [/^year\/((?:19|20)\d\d)$/, YearPage]
];

function findPage(name) {
  if (Object.hasOwn(PAGES, name)) return { Page: PAGES[name] };
  for (const [pattern, Page] of DETAIL_PAGES) {
    const match = name.match(pattern);
    if (match) return { Page, id: match[1] };
  }
  return null;
}

// Each page lives at its own path (/watched, /ranking, ...) so refresh and the back button work
const pageFromPath = () => {
  const name = window.location.pathname.slice(1);
  return findPage(name) ? name : 'home';
};

function AppInner() {
  const { user, authLoading } = useAuth();
  const [page, setPageState] = useState(pageFromPath);

  // Check if redirected back from Google with ?setup=1
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('setup') === '1') {
      window.history.replaceState({}, '', '/');
    }
  }, []);

  useEffect(() => {
    const onPop = () => setPageState(pageFromPath());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const setPage = useCallback((name) => {
    if (name !== pageFromPath()) window.history.pushState({}, '', name === 'home' ? '/' : `/${name}`);
    setPageState(name);
    window.scrollTo(0, 0);
  }, []);
  const nav = useMemo(() => ({ openPage: setPage, openPerson: (id) => setPage(`person/${id}`) }), [setPage]);

  const path = window.location.pathname;
  if (/^\/(u|list)\//.test(path)) {
    const [, kind, name] = path.split('/');
    return (
      <>
        <DotsBackground />
        {kind === 'u' ? <PublicProfilePage username={name} /> : <PublicListPage shareId={name} />}
      </>
    );
  }

  if (authLoading) return <LoadingScreen />;

  if (!user) return <LandingPage />;

  if (!user.profileComplete) return <ProfileSetupPage />;

  const { Page, id } = findPage(page);

  return (
    <NavContext.Provider value={nav}>
    <MovieProvider>
      <DotsBackground />
      <Navbar page={page} setPage={setPage} />
      <main style={{ maxWidth: 1200, margin: '0 auto', padding: '24px 16px' }}>
        {/* The key gives every person, list and year a fresh page, also when going from one to another */}
        <Page key={page} id={id} />
      </main>
    </MovieProvider>
    </NavContext.Provider>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppInner />
    </AuthProvider>
  );
}
