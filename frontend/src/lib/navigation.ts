import {
  Boxes,
  FileText,
  Headphones,
  Home,
  Image,
  Library,
  PenLine,
  Settings,
  type LucideIcon,
} from 'lucide-react';

export type UtilityModuleId =
  | 'music'
  | 'pdf-studio'
  | 'image-studio'
  | 'knowledge-vault'
  | 'mann-write'
  | 'utilities';

export interface NavigationItem {
  id: string;
  name: string;
  path: string;
  icon: LucideIcon;
  description: string;
}

export interface UtilityModuleDefinition extends NavigationItem {
  id: UtilityModuleId;
  category: string;
  plannedCapabilities: readonly string[];
}

export const HOME_NAV_ITEM: NavigationItem = {
  id: 'home',
  name: 'Home',
  path: '/',
  icon: Home,
  description: 'Workspace overview and quick entry to every MANN module.',
};

export const SETTINGS_NAV_ITEM: NavigationItem = {
  id: 'settings',
  name: 'Settings',
  path: '/settings',
  icon: Settings,
  description: 'Workspace diagnostics, visual tokens, and system status.',
};

/**
 * Core Milestone 0.1 utility modules displayed in both navigation and the dashboard.
 */
export const UTILITY_MODULES: readonly UtilityModuleDefinition[] = [
  {
    id: 'music',
    name: 'MANN Music',
    path: '/music',
    icon: Headphones,
    category: 'Audio',
    description:
      'Personal local music library and persistent playback experience across the workspace.',
    plannedCapabilities: [
      'Local audio library indexing and metadata browsing',
      'Playlists, queue management, and lossless playback controls',
      'Persistent mini-player dock active across every MANN module',
    ],
  },
  {
    id: 'pdf-studio',
    name: 'PDF Studio',
    path: '/pdf-studio',
    icon: FileText,
    category: 'Documents',
    description:
      'Inspect, organize, split, merge, and extract pages from personal PDF documents.',
    plannedCapabilities: [
      'Clean page previewing and document metadata inspection',
      'Split, merge, reorder, and selective page extraction workflows',
      'Local export to your workspace documents directory',
    ],
  },
  {
    id: 'image-studio',
    name: 'Image Studio',
    path: '/image-studio',
    icon: Image,
    category: 'Visuals',
    description:
      'Focused image workspace for resizing, format conversion, and lightweight adjustments.',
    plannedCapabilities: [
      'Format conversion across PNG, JPEG, WebP, and AVIF',
      'Batch resizing, compression presets, and aspect cropping',
      'EXIF inspection and clean metadata stripping',
    ],
  },
  {
    id: 'knowledge-vault',
    name: 'Knowledge Vault',
    path: '/knowledge-vault',
    icon: Library,
    category: 'Memory',
    description:
      'Structured personal knowledge base for references, notes, and searchable insights.',
    plannedCapabilities: [
      'Tagged entries, cross-links, and structured collections',
      'PostgreSQL-backed full-text search and fast filtering',
      'Foundation for future personal memory and growth tracking',
    ],
  },
  {
    id: 'mann-write',
    name: 'MANN Write',
    path: '/write',
    icon: PenLine,
    category: 'Writing',
    description:
      'Calm document editor built for long-form writing, drafts, and structured notes.',
    plannedCapabilities: [
      'Distraction-free Markdown and rich document authoring',
      'Revision history, folder organization, and clean exports',
      'Direct linking with Knowledge Vault entries',
    ],
  },
  {
    id: 'utilities',
    name: 'Utility Shelf',
    path: '/utilities',
    icon: Boxes,
    category: 'Toolkit',
    description:
      'Compact everyday helpers such as formatters, timers, converters, and quick scratchpads.',
    plannedCapabilities: [
      'Focused micro-tools without opening separate browser tabs',
      'JSON, text, unit, and timestamp conversion helpers',
      'Composable tools that integrate cleanly with other modules',
    ],
  },
];

export const PRIMARY_NAV_ITEMS: readonly NavigationItem[] = [
  HOME_NAV_ITEM,
  ...UTILITY_MODULES,
];

export const ALL_NAV_ITEMS: readonly NavigationItem[] = [
  ...PRIMARY_NAV_ITEMS,
  SETTINGS_NAV_ITEM,
];

export function getUtilityModule(id: UtilityModuleId): UtilityModuleDefinition {
  const found = UTILITY_MODULES.find((item) => item.id === id);
  if (!found) {
    throw new Error(`Unknown utility module id: ${id}`);
  }
  return found;
}
