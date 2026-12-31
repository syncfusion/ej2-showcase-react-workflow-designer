import { useEffect } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import './App.css';
import Header from './components/Header/Header';
import Gallery from './components/Home/Gallery';
import Studio from './components/Studio/Studio';
import Monitor from './components/Monitor/Monitor';
import ToastHost from './components/Feedback/ToastHost';
import ConfirmHost from './components/Feedback/ConfirmHost';

import { findTemplate } from './templates';
import { isGeneratedId, loadDraft, loadWorkflow, newScratchId } from './services/store';

type Mode = 'home' | 'build' | 'monitor';

/** The route decides the page mode; the styles use it to show the gallery, the designer or the monitor. */
const ModeClass = ({ mode }: { mode: Mode }) => {
  useEffect(() => {
    document.body.classList.remove('mode-home', 'mode-build', 'mode-monitor');
    document.body.classList.add('mode-' + mode);
    return () => document.body.classList.remove('mode-' + mode);
  }, [mode]);
  return null;
};

/** A workflow view. An unknown template, or a generated workflow that does not exist, goes back home. */
const Build = () => {
  const { templateId } = useParams();
  // "Create from scratch" always opens a fresh project instance.
  if (templateId === 'scratch') {
    return <Navigate to={'/build/' + newScratchId()} replace />;
  }
  const template = templateId ? findTemplate(templateId) : undefined;
  const missingGenerated = !!templateId && isGeneratedId(templateId) && !(loadDraft(templateId) || loadWorkflow(templateId));
  if (!template || missingGenerated) {
    return <Navigate to="/" replace />;
  }
  return (
    <>
      <ModeClass mode="build" />
      <Studio key={template.id} templateId={template.id} />
    </>
  );
};

/** Home keeps a designer with a hidden surface, only for AI Assist. It is recreated on every visit. */
const Home = () => {
  const location = useLocation();
  return (
    <>
      <ModeClass mode="home" />
      <main id="app" className="app-main" tabIndex={-1}><Gallery /></main>
      <Studio key={'home:' + location.key} templateId={null} />
    </>
  );
};

const MonitorPage = () => (
  <>
    <ModeClass mode="monitor" />
    <main id="app" className="app-main" tabIndex={-1}><Monitor /></main>
  </>
);

const App = () => (
  <HashRouter>
    <Header />
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/build/:templateId" element={<Build />} />
      <Route path="/monitor" element={<MonitorPage />} />
      <Route path="/monitor/:runId" element={<MonitorPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    <ToastHost />
    <ConfirmHost />
  </HashRouter>
);

export default App;
