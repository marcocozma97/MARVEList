import { lazy, Suspense, useCallback, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import type { RootState } from './store/store';
import Navbar from './components/Navbar';
import { HIDDEN_NAVBAR_PATHS } from './utils/navigation';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import VerifyEmail from './pages/VerifyEmail';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import FAQ from './pages/Faq';
import Privacy from './pages/Privacy';
import News from './pages/News';
import Timeline from './pages/Timeline';
import RoadTo from './pages/RoadTo';
import CommunityPage from './pages/CommunityPage';
import Top100 from './pages/Top100';
const Comics = lazy(() => import('./pages/Comics'));
import Profile from './pages/Profile';
import ScrollTopButton from './components/ScrollTopButton';
import SlowLoader from './components/SlowLoader';
import Jairvis from './pages/Jairvis';
import MediaDetail from './pages/MediaDetail';
import EpisodeDetail from './pages/EpisodeDetail';
import MarathonForm from './pages/MarathonForm';
import MarathonDetail from './pages/MarathonDetail';
import UserProfile from './pages/UserProfile';
import Notifications from './pages/Notifications';
import InfinityIntro from './components/InfinityIntro';
import { markIntroSeen, shouldShowIntro } from './utils/intro';
import NicknameOnboarding from './components/NicknameOnboarding';
import PrivacyGate from './components/PrivacyGate';
import SessionGate from './components/SessionGate';
import InstallPrompt from './components/InstallPrompt';

const Shell = () => {
  const location = useLocation();
  const isAuthenticated = useSelector((state: RootState) => state.auth.isAuthenticated);
  const profile = useSelector((state: RootState) => state.auth.profile);
  const sessionExpired = useSelector((state: RootState) => state.auth.sessionExpired);
  const hasNavbar = !HIDDEN_NAVBAR_PATHS.includes(location.pathname);

  // Intro delle Gemme: decide sessionStorage, lo stato serve solo a ridisegnare quando finisce
  const [, setIntroFinished] = useState(0);
  const isAuthPage = ['/login', '/register', '/verify', '/forgot-password', '/reset-password'].includes(location.pathname);
  const showGate = sessionExpired && !isAuthPage;
  const showIntro = !isAuthPage && !showGate && shouldShowIntro(location.pathname);
  const finishIntro = useCallback(() => {
    markIntroSeen();
    setIntroFinished(n => n + 1);
  }, []);

  return (
    <>
      <Navbar />

      <main className={`app-main ${hasNavbar ? 'with-navbar' : ''}`}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/verify" element={<VerifyEmail />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/timeline" element={<Timeline />} />
          <Route path="/road-to" element={<RoadTo />} />
          <Route path="/community" element={<CommunityPage />} />
          <Route path="/community/top-100/:kind" element={<Top100 />} />
          <Route path="/fumetti" element={<Suspense fallback={<SlowLoader />}><Comics /></Suspense>} />
          <Route path="/faq" element={<FAQ />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/news" element={<News />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/users/:id" element={<UserProfile />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/media/:id" element={<MediaDetail />} />
          <Route path="/media/:id/episodes/:episode" element={<EpisodeDetail />} />
          <Route path="/jairvis" element={<Jairvis />} />
          <Route path="/marathons/new" element={<MarathonForm />} />
          <Route path="/marathons/:id" element={<MarathonDetail />} />
          <Route path="/marathons/:id/edit" element={<MarathonForm />} />
        </Routes>
      </main>

      {!showIntro && <ScrollTopButton />}

      {/* Invito a installare l'app sul telefono (non sopra intro, minigioco e pagine di accesso) */}
      {!showIntro && !showGate && !isAuthPage && <InstallPrompt />}

      {/* Informativa sulla privacy da accettare dopo l'accesso (nella sua pagina la si legge e si accetta lì) */}
      {isAuthenticated && !showIntro && !showGate && !isAuthPage && profile?.privacyAccepted === false && location.pathname !== '/privacy' && <PrivacyGate />}

      {isAuthenticated && hasNavbar && !showIntro && !showGate && profile?.privacyAccepted !== false && profile?.nicknameChosen === false && <NicknameOnboarding key={profile.id} />}

      {/* Intro iniziale: copre tutto, la Timeline intanto si carica sotto */}
      {showIntro && <InfinityIntro onDone={finishIntro} />}

      {/* Token scaduto: minigioco per riattivare la sessione */}
      {showGate && <SessionGate />}
    </>
  );
};

function App() {
  return (
    <Router>
      <Shell />
    </Router>
  );
}

export default App;
