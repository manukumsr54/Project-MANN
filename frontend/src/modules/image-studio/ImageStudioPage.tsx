import { ModuleWorkspace } from '../../components/common/ModuleWorkspace';
import { getUtilityModule } from '../../lib/navigation';

export function ImageStudioPage() {
  return <ModuleWorkspace module={getUtilityModule('image-studio')} />;
}
