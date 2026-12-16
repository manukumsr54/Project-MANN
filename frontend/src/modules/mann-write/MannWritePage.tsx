import { ModuleWorkspace } from '../../components/common/ModuleWorkspace';
import { getUtilityModule } from '../../lib/navigation';

export function MannWritePage() {
  return <ModuleWorkspace module={getUtilityModule('mann-write')} />;
}
