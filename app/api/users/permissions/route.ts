import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import connectDB from '@/lib/mongodb';
import User from '@/lib/models/User';
import { ASSIGNABLE_PAGES } from '@/lib/permissions';

async function updateUserPermissions(request: NextRequest) {
  try {
    await connectDB();
    
    const { userId, pagePermissions, repairsAccess } = await request.json();

    if (!userId) {
      return NextResponse.json(
        { error: 'User ID is required' },
        { status: 400 }
      );
    }

    if (!pagePermissions || !Array.isArray(pagePermissions)) {
      return NextResponse.json(
        { error: 'Page permissions array is required' },
        { status: 400 }
      );
    }

    // Validate page permissions structure
    for (const permission of pagePermissions) {
      if (!permission.page || typeof permission.canView !== 'boolean' || 
          typeof permission.canEdit !== 'boolean' || typeof permission.canDelete !== 'boolean') {
        return NextResponse.json(
          { error: 'Invalid page permission structure' },
          { status: 400 }
        );
      }
    }

    const existing = await User.findById(userId).select('role pagePermissions');
    if (!existing) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    const allowed = new Set<string>(ASSIGNABLE_PAGES);
    const savedPermissions = pagePermissions
      .filter((permission: { page: string }) => allowed.has(permission.page))
      .map((permission: { page: string; canView: boolean; canEdit: boolean; canDelete: boolean }) => ({
        page: permission.page,
        canView: Boolean(permission.canView),
        canEdit: Boolean(permission.canEdit) && Boolean(permission.canView),
        canDelete: Boolean(permission.canDelete) && Boolean(permission.canEdit) && Boolean(permission.canView),
      }));

    const repairsIndex = savedPermissions.findIndex((permission) => permission.page === 'repairs');
    const repairsPermission = repairsAccess === 'none'
      ? { page: 'repairs', canView: false, canEdit: false, canDelete: false }
      : { page: 'repairs', canView: true, canEdit: true, canDelete: false };
    if (repairsIndex >= 0) savedPermissions[repairsIndex] = repairsPermission;
    else savedPermissions.push(repairsPermission);

    const update: { pagePermissions: unknown; role?: string; approved?: boolean } = { pagePermissions: savedPermissions };
    if (existing.role !== 'superadmin') {
      if (repairsAccess === 'only') {
        update.role = 'repairs';
        update.approved = true;
      } else if (repairsAccess === 'also' && existing.role === 'repairs') {
        update.role = 'admin';
        update.approved = true;
      } else if (repairsAccess === 'none' && existing.role === 'repairs') {
        update.role = 'admin';
        update.approved = true;
      }
    }

    const user = await User.findByIdAndUpdate(
      userId,
      update,
      { new: true }
    ).select('-password');

    if (!user) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
        approved: user.approved,
        pagePermissions: user.pagePermissions,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt
      },
      message: 'User permissions updated successfully'
    });

  } catch (error) {
    console.error('Update user permissions error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export const PATCH = requireAdmin(updateUserPermissions); 