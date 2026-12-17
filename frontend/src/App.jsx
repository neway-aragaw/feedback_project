import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import './App.css';

import Header from './components/Header';
import Footer from './components/Footer';
import SubmitPage from './pages/SubmitPage';
import ViewPage from './pages/ViewPage';

export default function App() {
  return (
    <Router>
      <div className="app-container">
        <Header />
        <main>
          <Routes>
            <Route path="/" element={<SubmitPage />} />
            <Route path="/view" element={<ViewPage />} />
            <Route path="*" element={<p className="empty-list">Page not found.</p>} />
          </Routes>
        </main>
        <Footer />
      </div>
    </Router>
  );
}
