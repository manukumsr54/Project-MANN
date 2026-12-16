import { ModuleWorkspace } from '../../components/common/ModuleWorkspace';
import { getUtilityModule } from '../../lib/navigation';

export function KnowledgeVaultPage() {
  return <ModuleWorkspace module={getUtilityModule('knowledge-vault')} />;
}
