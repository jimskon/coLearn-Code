import React from 'react';
import { Route, Routes } from 'react-router-dom';
import AppNavbar from './components/AppNavbar';
import RequireAuth from './components/RequireAuth';
import LoginPage from './pages/LoginPage';
import StudiesPage from './pages/StudiesPage';
import StudyHomePage from './pages/StudyHomePage';
import CodebookPage from './pages/CodebookPage';
import DatasetsPage from './pages/DatasetsPage';
import CodingQueuePage from './pages/CodingQueuePage';
import CodingPage from './pages/CodingPage';
import ExportPage from './pages/ExportPage';
import UsersPage from './pages/UsersPage';
import AccountPage from './pages/AccountPage';
import NotFoundPage from './pages/NotFoundPage';

const signedIn = (page, opts) => <RequireAuth {...opts}>{page}</RequireAuth>;

export default function App() {
  return (
    <>
      <AppNavbar />
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/" element={signedIn(<StudiesPage />)} />
        <Route path="/studies/:studyId" element={signedIn(<StudyHomePage />)} />
        <Route path="/studies/:studyId/datasets" element={signedIn(<DatasetsPage />)} />
        <Route path="/studies/:studyId/export" element={signedIn(<ExportPage />)} />
        <Route path="/codebooks/:codebookId" element={signedIn(<CodebookPage />)} />
        <Route path="/datasets/:datasetId" element={signedIn(<CodingQueuePage />)} />
        <Route path="/units/:unitId" element={signedIn(<CodingPage />)} />
        <Route path="/users" element={signedIn(<UsersPage />, { admin: true })} />
        <Route path="/account" element={signedIn(<AccountPage />)} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </>
  );
}
