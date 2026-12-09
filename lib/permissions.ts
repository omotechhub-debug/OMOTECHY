interface IPagePermission {
  page: string;
  canView: boolean;
  canEdit: boolean;
  canDelete: boolean;
}

interface IUser {
  id: string;
  name: string;
  email: string;
  role: 'superadmin' | 'admin' | 'manager' | 'repairs' | 'user';
  isActive: boolean;
  approved: boolean;
  pagePermissions: IPagePermission[];
}

export const SUPERADMIN_ONLY_PAGES = ['sms'] as const;
export const MANAGER_PAGES = ['dashboard', 'orders', 'pos', 'expenses'] as const;
export const ADMIN_CORE_PAGES = ['dashboard', 'orders', 'pos', 'customers', 'services', 'expenses', 'stations'] as const;
export const ASSIGNABLE_PAGES = [
  'dashboard',
  'orders',
  'pos',
  'customers',
  'services',
  'reports',
  'users',
  'expenses',
  'gallery',
  'testimonials',
  'promotions',
  'mpesa-transactions',
  'settings',
  'social-media',
  'inventory',
  'inventory-management',
  'stations',
  'ai-command-center',
  'repairs',
] as const;

function explicitPermission(user: IUser, page: string) {
  if (!user.pagePermissions || !Array.isArray(user.pagePermissions)) return undefined;
  return user.pagePermissions.find((permission) => permission.page === page);
}

function hasGrantedPagePermission(user: IUser, page: string) {
  return Boolean(explicitPermission(user, page)?.canView);
}

/**
 * Check if user has permission to view a specific page
 */
export function canViewPage(user: IUser | null, page: string): boolean {
  if (!user || !user.isActive || !user.approved) {
    return false;
  }

  if (!page) {
    return true;
  }

  // Superadmin has access to all pages
  if (user.role === 'superadmin') {
    return true;
  }

  if (SUPERADMIN_ONLY_PAGES.includes(page as typeof SUPERADMIN_ONLY_PAGES[number])) {
    return false;
  }

  if (user.role === 'user') {
    return false;
  }

  if (user.role === 'repairs') {
    return page === 'repairs';
  }

  const explicit = explicitPermission(user, page);
  if (explicit) return Boolean(explicit.canView);

  if (user.role === 'manager') {
    return MANAGER_PAGES.includes(page as typeof MANAGER_PAGES[number]);
  }

  if (user.role === 'admin') {
    return ADMIN_CORE_PAGES.includes(page as typeof ADMIN_CORE_PAGES[number]);
  }

  return false;
}

/**
 * Check if user has permission to edit on a specific page
 */
export function canEditPage(user: IUser | null, page: string): boolean {
  if (!user || !user.isActive || !user.approved) {
    return false;
  }

  // Superadmin has view-only access (no editing)
  if (user.role === 'superadmin') {
    return false;
  }

  if (user.role === 'user') {
    return false;
  }

  if (user.role === 'repairs') {
    return page === 'repairs';
  }

  const explicit = explicitPermission(user, page);
  return explicit ? Boolean(explicit.canEdit) : false;
}

/**
 * Check if user has permission to delete on a specific page
 */
export function canDeletePage(user: IUser | null, page: string): boolean {
  if (!user || !user.isActive || !user.approved) {
    return false;
  }

  // Superadmin has view-only access (no deleting)
  if (user.role === 'superadmin') {
    return false;
  }

  if (user.role === 'user') {
    return false;
  }

  if (user.role === 'repairs') {
    return false;
  }

  const explicit = explicitPermission(user, page);
  return explicit ? Boolean(explicit.canDelete) : false;
}

/**
 * Get all pages that user has view access to
 */
export function getAccessiblePages(user: IUser | null): string[] {
  return Object.keys(ADMIN_PAGES).filter((page) => canViewPage(user, page));
}

/**
 * Check if user is admin or superadmin
 */
export function isAdminUser(user: IUser | null): boolean {
  if (!user || !user.isActive || !user.approved) {
    return false;
  }
  
  return user.role === 'admin' || user.role === 'superadmin';
}

/**
 * Check if user is superadmin
 */
export function isSuperAdminUser(user: IUser | null): boolean {
  if (!user || !user.isActive || !user.approved) {
    return false;
  }
  
  return user.role === 'superadmin';
}

/**
 * Check if user is manager
 */
export function isManagerUser(user: IUser | null): boolean {
  if (!user || !user.isActive || !user.approved) {
    return false;
  }
  
  return user.role === 'manager';
}

/**
 * Check if user is admin, manager, or superadmin
 */
export function isAdminOrManagerUser(user: IUser | null): boolean {
  if (!user || !user.isActive || !user.approved) {
    return false;
  }
  
  return ['admin', 'manager', 'superadmin'].includes(user.role);
}

/**
 * Check if user can add orders (POS functionality)
 */
export function canAddOrders(user: IUser | null): boolean {
  if (!user || !user.isActive || !user.approved) {
    return false;
  }

  // Superadmin can add orders (with station selection)
  if (user.role === 'superadmin') {
    return true;
  }

  // Managers can add orders
  if (user.role === 'manager') {
    return true;
  }

  // Regular admins can add orders
  if (user.role === 'admin') {
    return true;
  }

  return false;
}

/**
 * Check if user can add expenses
 */
export function canAddExpenses(user: IUser | null): boolean {
  if (!user || !user.isActive || !user.approved) {
    return false;
  }

  // Superadmin has view-only access (cannot add expenses)
  if (user.role === 'superadmin') {
    return false;
  }

  // Managers can add expenses
  if (user.role === 'manager') {
    return true;
  }

  // Regular admins cannot add expenses (view only)
  if (user.role === 'admin') {
    return false;
  }

  return false;
}

/**
 * Check if user can add inventory (based on superadmin permission)
 */
export function canAddInventory(user: IUser | null): boolean {
  if (!user || !user.isActive || !user.approved) {
    return false;
  }

  // Superadmin can add inventory
  if (user.role === 'superadmin') {
    return true;
  }

  // Check if admin has inventory add permission
  if (user.role === 'admin') {
    if (user.pagePermissions && Array.isArray(user.pagePermissions)) {
      const inventoryPermission = user.pagePermissions.find(p => p.page === 'inventory');
      return inventoryPermission ? inventoryPermission.canEdit : false;
    }
    return false;
  }

  // Managers cannot add inventory
  if (user.role === 'manager') {
    return false;
  }

  return false;
}

/**
 * Check if user can view all orders from different stations
 */
export function canViewAllOrders(user: IUser | null): boolean {
  if (!user || !user.isActive || !user.approved) {
    return false;
  }

  // Superadmin and admin can view all orders
  if (user.role === 'superadmin' || user.role === 'admin') {
    return true;
  }

  // Managers can only view their station's orders
  if (user.role === 'manager') {
    return false;
  }

  return false;
}

/**
 * Check if user can view all expenses from different stations
 */
export function canViewAllExpenses(user: IUser | null): boolean {
  if (!user || !user.isActive || !user.approved) {
    return false;
  }

  // Superadmin and admin can view all expenses
  if (user.role === 'superadmin' || user.role === 'admin') {
    return true;
  }

  // Managers can only view their station's expenses
  if (user.role === 'manager') {
    return false;
  }

  return false;
}

/**
 * Page metadata for admin navigation
 */
export const ADMIN_PAGES = {
  dashboard: { label: 'Dashboard', icon: 'LayoutDashboard', path: '/admin' },
  orders: { label: 'Orders', icon: 'ShoppingBag', path: '/admin/orders' },
  pos: { label: 'POS', icon: 'CreditCard', path: '/admin/pos' },
  customers: { label: 'Customers', icon: 'Users', path: '/admin/clients' },
  services: { label: 'Services', icon: 'Settings', path: '/admin/services' },
  reports: { label: 'Reports', icon: 'BarChart', path: '/admin/reports' },
  'mpesa-transactions': { label: 'M-Pesa Transactions', icon: 'Smartphone', path: '/admin/mpesa-transactions' },
  users: { label: 'User Management', icon: 'UserCog', path: '/admin/users' },
  expenses: { label: 'Expenses', icon: 'Receipt', path: '/admin/expenses' },
  gallery: { label: 'Gallery', icon: 'Image', path: '/admin/gallery' },
  testimonials: { label: 'Testimonials', icon: 'MessageSquare', path: '/admin/testimonials' },
  promotions: { label: 'Promotions', icon: 'Tag', path: '/admin/promotions' },
  inventory: { label: 'Inventory', icon: 'Package', path: '/admin/inventory' },
  'inventory-management': { label: 'Inventory Management', icon: 'BarChart3', path: '/admin/inventory-management' },
  stations: { label: 'Stations', icon: 'Building', path: '/admin/stations' },
  'social-media': { label: 'Social Media', icon: 'MessageSquare', path: '/admin/social-media' },
  sms: { label: 'SMS Settings', icon: 'MessageSquare', path: '/admin/sms' },
  repairs: { label: 'Repairs', icon: 'Wrench', path: '/admin/repairs' },
  'ai-command-center': { label: 'OMOTECH AI', icon: 'Sparkles', path: '/admin/ai-command-center' },
} as const;

/**
 * Get navigation items that user has access to
 */
export function getAccessibleNavigation(user: IUser | null) {
  return Object.entries(ADMIN_PAGES)
    .filter(([pageKey]) => canViewPage(user, pageKey))
    .map(([pageKey, pageData]) => ({
      key: pageKey,
      ...pageData
    }));
} 