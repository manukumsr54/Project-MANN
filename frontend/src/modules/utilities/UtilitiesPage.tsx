import { ModuleWorkspace } from '../../components/common/ModuleWorkspace';
import { getUtilityModule } from '../../lib/navigation';

export function UtilitiesPage() {
  return <ModuleWorkspace module={getUtilityModule('utilities')} />;
}
