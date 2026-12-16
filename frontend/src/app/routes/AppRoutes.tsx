import { Route, Routes } from 'react-router';
import { AppShell } from '../../components/layout/AppShell';
import { DashboardPage } from '../../modules/dashboard/DashboardPage';
import { ImageStudioPage } from '../../modules/image-studio/ImageStudioPage';
import { KnowledgeVaultPage } from '../../modules/knowledge-vault/KnowledgeVaultPage';
import { MannWritePage } from '../../modules/mann-write/MannWritePage';
import { MusicPage } from '../../modules/music/MusicPage';
import { PdfStudioPage } from '../../modules/pdf-studio/PdfStudioPage';
import { SettingsPage } from '../../modules/settings/SettingsPage';
import { UtilitiesPage } from '../../modules/utilities/UtilitiesPage';
import { NotFoundPage } from './NotFoundPage';

/**
 * Declarative React Router configuration sharing AppShell across every workspace.
 */
export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/music" element={<MusicPage />} />
        <Route path="/pdf-studio" element={<PdfStudioPage />} />
        <Route path="/image-studio" element={<ImageStudioPage />} />
        <Route path="/knowledge-vault" element={<KnowledgeVaultPage />} />
        <Route path="/write" element={<MannWritePage />} />
        <Route path="/utilities" element={<UtilitiesPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
