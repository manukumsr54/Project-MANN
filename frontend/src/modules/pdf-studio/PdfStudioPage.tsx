import { ModuleWorkspace } from '../../components/common/ModuleWorkspace';
import { getUtilityModule } from '../../lib/navigation';

export function PdfStudioPage() {
  return <ModuleWorkspace module={getUtilityModule('pdf-studio')} />;
}
