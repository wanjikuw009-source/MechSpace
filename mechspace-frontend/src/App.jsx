import { lazy, Suspense, useEffect, useState } from 'react';
import {
  BrowserRouter,
  Routes,
  Route,
  NavLink,
  Navigate,
  Outlet,
  useLocation,
  useNavigate,
} from 'react-router-dom';

import Dashboard from './pages/Dashboard';
import Projects from './pages/Projects';
import ProjectWorkspace from './pages/ProjectWorkspace';
import Calculators from './pages/Calculators';
import DesignWorkspace from './pages/DesignWorkspace';
import Files from './pages/Files';
import Login from './pages/Login';
import Register from './pages/Register';
import PublicHome from './pages/PublicHome';
import About from './pages/About';
import Services from './pages/Services';
import EngineeringProjects from './pages/EngineeringProjects';
import Resources from './pages/Resources';
import News from './pages/News';
import Contact from './pages/Contact';
import EngineerProfile from './pages/EngineerProfile';
import ProfileSettings from './pages/ProfileSettings';
import Payments from './pages/Payments';
import PublicLayout from './components/public/PublicLayout';
import Questions from './pages/questions/Questions';
import QuestionDetails from './pages/questions/QuestionDetails';
import AskQuestion from './pages/questions/AskQuestion';

const ProjectLibrary = lazy(() => import('./pages/ProjectLibrary'));
const PublicProjectDetails = lazy(() => import('./pages/PublicProjectDetails'));
const Challenges = lazy(() => import('./pages/challenges/Challenges'));
const ChallengeDetails = lazy(() => import('./pages/challenges/ChallengeDetails'));
const CADLibrary = lazy(() => import('./pages/cad-library/CADLibrary'));
const CADModelDetails = lazy(() => import('./pages/cad-library/CADModelDetails'));
const CADModelUpload = lazy(() => import('./pages/cad-library/CADModelUpload'));
const CommunityDashboard = lazy(() => import('./pages/community/CommunityDashboard'));
const EngineerDirectory = lazy(() => import('./pages/community/EngineerDirectory'));
const GroupsDirectory = lazy(() => import('./pages/community/GroupsDirectory'));
const GroupDetails = lazy(() => import('./pages/community/GroupDetails'));
const TutorialLibrary = lazy(() => import('./pages/community/TutorialLibrary'));
const TutorialDetails = lazy(() => import('./pages/community/TutorialDetails'));
const TutorialEditor = lazy(() => import('./pages/community/TutorialEditor'));
const Notifications = lazy(() => import('./pages/community/Notifications'));

import {
  getCurrentUser,
  logoutUser,
} from './api/axios';

import './App.css';

function RequireAuth({ checkingAuth, user }) {
  if (checkingAuth) {
    return (
      <div className="card">
        Checking your MechSpace session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}

function PrivateLayout({ user, onLogout, authError }) {
  const location = useLocation();

  useEffect(() => {
    const routeTitles = {
      '/dashboard': 'Dashboard',
      '/projects': 'Projects',
      '/profile': 'My Profile',
      '/calculators': 'Calculators',
      '/workspace': 'Design Workspace',
      '/files': 'Files',
      '/payments': 'Payments',
    };
    const pageTitle = location.pathname.startsWith('/projects/')
      ? 'Project Workspace'
      : routeTitles[location.pathname] || 'Engineering Workspace';

    document.title = `${pageTitle} | MechSpace`;
  }, [location.pathname]);

  return (
    <div className="app-container">
      <aside className="sidebar">
        <div className="logo">
          <h2>MechSpace</h2>
          <span>Your Engineering Workspace</span>
        </div>

        <nav className="sidebar-nav">
          <NavLink to="/dashboard" end>
            Dashboard
          </NavLink>

          <NavLink to="/projects">
            My Projects
          </NavLink>

          <NavLink to="/profile">
            My Profile
          </NavLink>

          <NavLink to="/calculators">
            Calculators
          </NavLink>

          <NavLink to="/workspace">
            Design Workspace
          </NavLink>

          <NavLink to="/files">
            My Files
          </NavLink>

          <NavLink to="/payments">
            Payments
          </NavLink>

          <NavLink className="sidebar-explore-link" end to="/">
            <span>Explore MechSpace</span>
            <span aria-hidden="true">↗</span>
          </NavLink>
        </nav>

        <div className="sidebar-bottom">
          <p>MechSpace v1.0</p>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <h3>Engineering Workspace</h3>

          <div className="user-profile">
            <span>Welcome, {user.username}</span>

            <button type="button" onClick={onLogout}>
              Logout
            </button>
          </div>
        </header>

        {authError && (
          <p className="login-error" role="alert">
            {authError}
          </p>
        )}

        <div className="page-content">
          <Outlet />
        </div>
      </main>
    </div>
  );
}

function AppContent() {
  const [user, setUser] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [authError, setAuthError] = useState('');

  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;

    async function checkAuthentication() {
      try {
        const response = await getCurrentUser();

        if (active) {
          setUser(
            response.authenticated ? response : null
          );
        }
      } catch {
        if (active) {
          setAuthError(
            'Could not connect to the server. Check that Django is running.'
          );
        }
      } finally {
        if (active) {
          setCheckingAuth(false);
        }
      }
    }

    checkAuthentication();

    return () => {
      active = false;
    };
  }, []);

  const handleLogout = async () => {
    try {
      await logoutUser();
      setUser(null);
      navigate('/');
    } catch {
      setAuthError('Could not log out. Please try again.');
    }
  };

  return (
    <>
      <Routes>
        <Route element={<PublicLayout checkingAuth={checkingAuth} user={user} />}>
          <Route path="/" element={<PublicHome />} />
          <Route path="/about" element={<About />} />
          <Route path="/services" element={<Services />} />
          <Route path="/engineering-projects" element={<EngineeringProjects />} />
          <Route path="/resources" element={<Resources />} />
          <Route path="/news" element={<News />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/questions" element={<Questions currentUser={user} />} />
          <Route
            path="/challenges"
            element={(
              <Suspense fallback={<main className="public-project-state public-container">Loading engineering challenges…</main>}>
                <Challenges />
              </Suspense>
            )}
          />
          <Route
            path="/challenges/:challengeId"
            element={(
              <Suspense fallback={<main className="public-project-state public-container">Loading challenge…</main>}>
                <ChallengeDetails checkingAuth={checkingAuth} currentUser={user} />
              </Suspense>
            )}
          />
          <Route
            path="/community"
            element={(
              <Suspense fallback={<main className="public-project-state public-container">Loading community activity…</main>}>
                <CommunityDashboard />
              </Suspense>
            )}
          />
          <Route
            path="/community/engineers"
            element={(
              <Suspense fallback={<main className="public-project-state public-container">Loading engineer directory…</main>}>
                <EngineerDirectory />
              </Suspense>
            )}
          />
          <Route
            path="/groups"
            element={(
              <Suspense fallback={<main className="public-project-state public-container">Loading engineering groups…</main>}>
                <GroupsDirectory currentUser={user} />
              </Suspense>
            )}
          />
          <Route
            path="/groups/:groupId"
            element={(
              <Suspense fallback={<main className="public-project-state public-container">Loading group…</main>}>
                <GroupDetails currentUser={user} />
              </Suspense>
            )}
          />
          <Route
            path="/tutorials"
            element={(
              <Suspense fallback={<main className="public-project-state public-container">Loading tutorials…</main>}>
                <TutorialLibrary currentUser={user} />
              </Suspense>
            )}
          />
          <Route
            path="/tutorials/create"
            element={(
              <Suspense fallback={<main className="public-project-state public-container">Loading tutorial editor…</main>}>
                <TutorialEditor currentUser={user} />
              </Suspense>
            )}
          />
          <Route
            path="/tutorials/:tutorialId/edit"
            element={(
              <Suspense fallback={<main className="public-project-state public-container">Loading tutorial editor…</main>}>
                <TutorialEditor currentUser={user} />
              </Suspense>
            )}
          />
          <Route
            path="/tutorials/:tutorialId"
            element={(
              <Suspense fallback={<main className="public-project-state public-container">Loading tutorial…</main>}>
                <TutorialDetails checkingAuth={checkingAuth} currentUser={user} />
              </Suspense>
            )}
          />
          <Route
            path="/notifications"
            element={(
              <Suspense fallback={<main className="public-project-state public-container">Loading notifications…</main>}>
                <Notifications currentUser={user} />
              </Suspense>
            )}
          />
          <Route
            path="/cad-library"
            element={(
              <Suspense fallback={<main className="cad-library-state public-container">Loading the CAD library…</main>}>
                <CADLibrary currentUser={user} />
              </Suspense>
            )}
          />
          <Route
            path="/cad-library/upload"
            element={(
              <Suspense fallback={<main className="cad-library-state public-container">Loading the upload form…</main>}>
                <CADModelUpload checkingAuth={checkingAuth} currentUser={user} />
              </Suspense>
            )}
          />
          <Route
            path="/cad-library/:modelId"
            element={(
              <Suspense fallback={<main className="cad-library-state public-container">Loading model details…</main>}>
                <CADModelDetails checkingAuth={checkingAuth} currentUser={user} />
              </Suspense>
            )}
          />
          <Route
            path="/questions/ask"
            element={<AskQuestion checkingAuth={checkingAuth} currentUser={user} />}
          />
          <Route
            path="/questions/:questionId"
            element={<QuestionDetails checkingAuth={checkingAuth} currentUser={user} />}
          />
          <Route path="/login" element={<Login onLogin={setUser} />} />
          <Route path="/register" element={<Register />} />
          <Route
            path="/engineers/:username"
            element={<EngineerProfile currentUser={user} />}
          />
          <Route
            path="/explore"
            element={(
              <Suspense fallback={(
                <main className="public-project-state public-container" aria-live="polite">
                  Loading project library…
                </main>
              )}>
                <ProjectLibrary />
              </Suspense>
            )}
          />
          <Route
            path="/explore/:projectId"
            element={(
              <Suspense fallback={(
                <main className="public-project-state public-container" aria-live="polite">
                  Loading public project…
                </main>
              )}>
                <PublicProjectDetails />
              </Suspense>
            )}
          />
        </Route>

        <Route
          element={
            <RequireAuth
              checkingAuth={checkingAuth}
              user={user}
            />
          }
        >
          <Route
            element={
              <PrivateLayout
                user={user}
                onLogout={handleLogout}
                authError={authError}
              />
            }
          >
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/profile" element={<ProfileSettings user={user} />} />
            <Route path="/projects" element={<Projects />} />
            <Route
              path="/projects/:projectId"
              element={<ProjectWorkspace />}
            />
            <Route path="/calculators" element={<Calculators />} />
            <Route path="/workspace" element={<DesignWorkspace />} />
            <Route path="/files" element={<Files />} />
            <Route path="/payments" element={<Payments />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      {authError && !user && location.pathname === '/login' && (
        <p className="login-error" role="alert">
          {authError}
        </p>
      )}
    </>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}

export default App;