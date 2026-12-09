"use client"

import React, { useState, useEffect } from 'react';
import { X, Save, Shield, Eye, Edit, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ASSIGNABLE_PAGES, canDeletePage, canEditPage, canViewPage } from '@/lib/permissions';

interface PagePermission {
  page: string;
  canView: boolean;
  canEdit: boolean;
  canDelete: boolean;
}

interface User {
  id: string;
  name: string;
  email: string;
  role: 'superadmin' | 'admin' | 'manager' | 'repairs' | 'user';
  isActive?: boolean;
  approved?: boolean;
  pagePermissions?: PagePermission[];
}

interface UserPermissionsModalProps {
  user: User | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (userId: string, permissions: PagePermission[], repairsAccess: 'none' | 'also' | 'only') => Promise<void>;
}

const PAGE_LABELS: { [key: string]: string } = {
  dashboard: 'Dashboard',
  orders: 'Orders',
  pos: 'POS System',
  customers: 'Customers',
  services: 'Services',
  reports: 'Reports',
  users: 'User Management',
  expenses: 'Expenses',
  gallery: 'Gallery',
  testimonials: 'Testimonials',
  promotions: 'Promotions',
  'mpesa-transactions': 'M-Pesa Transactions',
  settings: 'Settings',
  sms: 'SMS Settings',
  'social-media': 'Social Media',
  inventory: 'Inventory',
  'inventory-management': 'Inventory Management',
  stations: 'Stations',
  'ai-command-center': 'OMOTECH AI',
  repairs: 'Repairs'
};

const PAGE_DESCRIPTIONS: { [key: string]: string } = {
  dashboard: 'View dashboard statistics and overview',
  orders: 'Manage customer orders and track status',
  pos: 'Point of sale system for creating orders',
  customers: 'Manage customer information and data',
  services: 'Configure laundry services and pricing',
  reports: 'View business reports and analytics',
  users: 'Manage user accounts and permissions',
  expenses: 'Track business expenses',
  gallery: 'Manage image gallery',
  testimonials: 'Manage customer testimonials',
  promotions: 'Configure promotional offers',
  'mpesa-transactions': 'Manage M-Pesa payment transactions',
  settings: 'System configuration and settings',
  sms: 'Configure TXTLINK SMS API key and sender ID (superadmin only)',
  'social-media': 'Manage social media links for website footer',
  inventory: 'View and manage stock',
  'inventory-management': 'Inventory reports and stock movement',
  stations: 'Manage shop stations',
  'ai-command-center': 'OMOTECH AI command center',
  repairs: 'Log devices, repair type, customer, and price'
};

const PERMISSION_PAGES = ASSIGNABLE_PAGES.filter((page) => page !== 'repairs');

export default function UserPermissionsModal({ user, isOpen, onClose, onSave }: UserPermissionsModalProps) {
  const [permissions, setPermissions] = useState<PagePermission[]>([]);
  const [repairsAccess, setRepairsAccess] = useState<'none' | 'also' | 'only'>('none');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (user && isOpen) {
      // Merge user's permissions with all possible pages
      const userPermMap = new Map<string, PagePermission>();
      if (user.pagePermissions && Array.isArray(user.pagePermissions)) {
        for (const perm of user.pagePermissions) {
          userPermMap.set(perm.page, perm);
        }
      }
      const permissionUser = {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive !== false,
        approved: user.approved !== false,
        pagePermissions: user.pagePermissions || [],
      };
      const userPermissions = PERMISSION_PAGES.map((page) => {
        const stored = userPermMap.get(page);
        if (stored) {
          return {
            page,
            canView: Boolean(stored.canView),
            canEdit: Boolean(stored.canEdit),
            canDelete: Boolean(stored.canDelete),
          };
        }
        return {
          page,
          canView: canViewPage(permissionUser, page),
          canEdit: canEditPage(permissionUser, page),
          canDelete: canDeletePage(permissionUser, page),
        };
      });
      setPermissions(userPermissions);
      const repairsView = userPermMap.get('repairs')?.canView;
      if (user.role === 'repairs') setRepairsAccess('only');
      else if (repairsView) setRepairsAccess('also');
      else setRepairsAccess('none');
      setMessage('');
      setError('');
    }
  }, [user, isOpen]);

  const handlePermissionChange = (page: string, permission: 'canView' | 'canEdit' | 'canDelete', value: boolean) => {
    setPermissions(prev => prev.map(p => {
      if (p.page !== page) return p;
      const next = { ...p, [permission]: value };
      if (permission === 'canView' && !value) {
        next.canEdit = false;
        next.canDelete = false;
      }
      if (permission === 'canEdit') {
        if (value) next.canView = true;
        else next.canDelete = false;
      }
      if (permission === 'canDelete' && value) {
        next.canView = true;
        next.canEdit = true;
      }
      return next;
    }));
  };

  const handleSave = async () => {
    if (!user) return;
    
    setLoading(true);
    setError('');
    
    try {
      const nextPermissions = permissions.map((permission) => {
        if (permission.page !== 'repairs') return permission;
        if (repairsAccess === 'none') {
          return { ...permission, canView: false, canEdit: false, canDelete: false };
        }
        return { ...permission, canView: true, canEdit: true };
      });
      await onSave(user.id, nextPermissions, repairsAccess);
      setMessage(
        repairsAccess === 'only'
          ? 'Repairs portal saved. Ask them to log out and log in again.'
          : 'Permissions saved. They apply the next time this person opens admin.'
      );
      setTimeout(() => {
        onClose();
        setMessage('');
      }, 2000);
    } catch (error) {
      setError('Failed to update permissions');
    } finally {
      setLoading(false);
    }
  };

  const getPermissionIcon = (permission: 'canView' | 'canEdit' | 'canDelete') => {
    switch (permission) {
      case 'canView': return <Eye className="h-4 w-4" />;
      case 'canEdit': return <Edit className="h-4 w-4" />;
      case 'canDelete': return <Trash2 className="h-4 w-4" />;
      default: return null;
    }
  };

  const getPermissionLabel = (permission: 'canView' | 'canEdit' | 'canDelete') => {
    switch (permission) {
      case 'canView': return 'View';
      case 'canEdit': return 'Edit';
      case 'canDelete': return 'Delete';
      default: return '';
    }
  };

  if (!isOpen || !user) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[min(90dvh,calc(100dvh-2rem))] overflow-hidden flex flex-col">
        <div className="flex items-center justify-between p-6 border-b shrink-0">
          <div className="flex items-center space-x-3">
            <Shield className="h-6 w-6 text-blue-600" />
            <div>
              <h2 className="text-xl font-semibold">Manage Permissions</h2>
              <p className="text-sm text-gray-600">
                Configure page access for {user.name} ({user.email})
              </p>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose}>
            <X className="h-5 w-5" />
          </Button>
        </div>

        <div className="p-6 overflow-y-auto flex-1 min-h-0">
          {message && (
            <Alert className="mb-6 border-green-200 bg-green-50">
              <AlertDescription className="text-green-600">
                {message}
              </AlertDescription>
            </Alert>
          )}

          {error && (
            <Alert className="mb-6 border-red-200 bg-red-50">
              <AlertDescription className="text-red-600">
                {error}
              </AlertDescription>
            </Alert>
          )}

          {user.role !== 'superadmin' && (
            <Card className="mb-6 border-blue-200 bg-blue-50">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Repairs role</CardTitle>
                <p className="text-sm text-gray-600">
                  Choose how this person uses the repair desk. A repairs-only portal hides the rest of admin.
                </p>
              </CardHeader>
              <CardContent className="space-y-2">
                {([
                  ['none', 'No repairs access'],
                  ['also', 'Can log repairs and keep their other admin pages'],
                  ['only', 'Repairs portal only — they see just their own jobs'],
                ] as const).map(([value, label]) => (
                  <label key={value} className="flex items-center gap-2 text-sm">
                    <input
                      type="radio"
                      name="repairs-access"
                      checked={repairsAccess === value}
                      onChange={() => setRepairsAccess(value)}
                      disabled={loading}
                    />
                    {label}
                  </label>
                ))}
              </CardContent>
            </Card>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {permissions.filter((permission) => permission.page !== 'sms' && permission.page !== 'repairs').map((permission) => (
              <Card key={permission.page} className="border-2">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium flex items-center space-x-2">
                    <span>{PAGE_LABELS[permission.page]}</span>
                    <Badge variant="outline" className="text-xs">
                      {permission.page}
                    </Badge>
                  </CardTitle>
                  <p className="text-xs text-gray-500">
                    {PAGE_DESCRIPTIONS[permission.page]}
                  </p>
                </CardHeader>
                <CardContent className="space-y-3">
                  {(['canView', 'canEdit', 'canDelete'] as const).map((perm) => (
                    <div key={perm} className="flex items-center space-x-3">
                      <Checkbox
                        id={`${permission.page}-${perm}`}
                        checked={permission[perm]}
                        onCheckedChange={(checked) => 
                          handlePermissionChange(permission.page, perm, checked as boolean)
                        }
                        disabled={loading}
                      />
                      <label 
                        htmlFor={`${permission.page}-${perm}`}
                        className="flex items-center space-x-2 text-sm cursor-pointer"
                      >
                        {getPermissionIcon(perm)}
                        <span>{getPermissionLabel(perm)}</span>
                      </label>
                    </div>
                  ))}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 p-4 sm:p-6 border-t bg-gray-50 shrink-0">
          <div className="text-sm text-gray-600">
            <strong>Role:</strong> {user.role}
          </div>
          <div className="flex space-x-3">
            <Button variant="outline" onClick={onClose} disabled={loading}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={loading}>
              <Save className="h-4 w-4 mr-2" />
              {loading ? 'Saving...' : 'Save Permissions'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
} 