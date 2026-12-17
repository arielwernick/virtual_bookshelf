import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/session';
import { getShelfById, getItemsByShelfId, updateShelf, deleteShelf } from '@/lib/db/queries';
import type { Shelf } from '@/lib/types/shelf';
import { createLogger } from '@/lib/utils/logger';
import { redactItemForPublic } from '@/lib/shelf/publicShelf';
import { revalidateSharedShelf } from '@/lib/utils/revalidateShelf';
import { notifyIndexNowForShelfInBackground } from '@/lib/utils/indexNow';

const logger = createLogger('ShelfById');
type ShelfUpdateData = Partial<Pick<Shelf, 'name' | 'description' | 'is_public'>>;

/**
 * GET: Fetch a specific shelf and its items
 * Requires: user must own the shelf
 */
export async function GET(
    request: Request,
    { params }: { params: Promise<{ shelfId: string }> }
) {
    try {
        const { shelfId } = await params;
        const session = await getCurrentUser();

        // Get shelf
        const shelf = await getShelfById(shelfId);
        if (!shelf) {
            return NextResponse.json(
                { success: false, error: 'Shelf not found' },
                { status: 404 }
            );
        }

        // Check if user owns shelf or shelf is public
        if (shelf.user_id !== session?.userId && !shelf.is_public) {
            return NextResponse.json(
                { success: false, error: 'Unauthorized' },
                { status: 403 }
            );
        }

        // Get shelf's items
        const items = await getItemsByShelfId(shelf.id);

        // A public shelf can be read here by people who don't own it. They
        // get the same shelf, without the owner's internal id on the shelf
        // or on its items. `is_owner` is decided here, on the server, so the
        // page doesn't need an id to compare against.
        const isOwner = Boolean(session?.userId) && shelf.user_id === session?.userId;

        return NextResponse.json({
            success: true,
            data: {
                id: shelf.id,
                ...(isOwner ? { user_id: shelf.user_id } : {}),
                is_owner: isOwner,
                name: shelf.name,
                description: shelf.description,
                is_public: shelf.is_public,
                share_token: shelf.share_token,
                items: isOwner ? items : items.map(redactItemForPublic),
                created_at: shelf.created_at,
            },
        });
    } catch (error) {
        logger.errorWithException('Failed to fetch shelf', error);
        return NextResponse.json(
            { success: false, error: 'Failed to fetch shelf' },
            { status: 500 }
        );
    }
}

/**
 * PATCH: Update shelf metadata (name, description, is_public)
 * Requires: user must own the shelf
 */
export async function PATCH(
    request: Request,
    { params }: { params: Promise<{ shelfId: string }> }
) {
    try {
        const session = await getCurrentUser();
        if (!session || !session.userId) {
            return NextResponse.json(
                { success: false, error: 'Not authenticated' },
                { status: 401 }
            );
        }

        const { shelfId } = await params;
        const body = await request.json();

        // Get shelf
        const shelf = await getShelfById(shelfId);
        if (!shelf) {
            return NextResponse.json(
                { success: false, error: 'Shelf not found' },
                { status: 404 }
            );
        }

        // Check ownership
        if (shelf.user_id !== session.userId) {
            return NextResponse.json(
                { success: false, error: 'Unauthorized' },
                { status: 403 }
            );
        }

        const updateData: ShelfUpdateData = {};

        // Validate name if provided
        if (body.name !== undefined) {
            if (!body.name || typeof body.name !== 'string' || body.name.trim().length === 0) {
                return NextResponse.json(
                    { success: false, error: 'Shelf name is required' },
                    { status: 400 }
                );
            }
            if (body.name.length > 100) {
                return NextResponse.json(
                    { success: false, error: 'Shelf name must be 100 characters or less' },
                    { status: 400 }
                );
            }
            updateData.name = body.name.trim();
        }

        // Validate description if provided
        if (body.description !== undefined) {
            if (body.description && typeof body.description !== 'string') {
                return NextResponse.json(
                    { success: false, error: 'Description must be a string' },
                    { status: 400 }
                );
            }
            if (body.description && body.description.length > 1000) {
                return NextResponse.json(
                    { success: false, error: 'Description must be 1000 characters or less' },
                    { status: 400 }
                );
            }
            updateData.description = body.description?.trim() || null;
        }

        // Validate is_public if provided
        if (body.is_public !== undefined) {
            if (typeof body.is_public !== 'boolean') {
                return NextResponse.json(
                    { success: false, error: 'is_public must be a boolean' },
                    { status: 400 }
                );
            }
            updateData.is_public = body.is_public;
        }

        if (Object.keys(updateData).length === 0) {
            return NextResponse.json(
                { success: false, error: 'No fields to update' },
                { status: 400 }
            );
        }

        // Update shelf
        const updatedShelf = await updateShelf(shelfId, updateData);
        // Pass both names: a rename moves the canonical slugged path
        revalidateSharedShelf(shelf.share_token, shelf.name, updatedShelf.name);
        if (updatedShelf.is_public) {
            void notifyIndexNowForShelfInBackground(updatedShelf);
        }

        return NextResponse.json({
            success: true,
            data: {
                id: updatedShelf.id,
                name: updatedShelf.name,
                description: updatedShelf.description,
                is_public: updatedShelf.is_public,
                updated_at: updatedShelf.updated_at,
            },
        });
    } catch (error) {
        logger.errorWithException('Failed to update shelf', error);
        return NextResponse.json(
            { success: false, error: 'Failed to update shelf' },
            { status: 500 }
        );
    }
}

/**
 * DELETE: Delete a shelf and all its items
 * Requires: user must own the shelf
 */
export async function DELETE(
    request: Request,
    { params }: { params: Promise<{ shelfId: string }> }
) {
    try {
        const session = await getCurrentUser();
        if (!session || !session.userId) {
            return NextResponse.json(
                { success: false, error: 'Not authenticated' },
                { status: 401 }
            );
        }

        const { shelfId } = await params;

        // Get shelf
        const shelf = await getShelfById(shelfId);
        if (!shelf) {
            return NextResponse.json(
                { success: false, error: 'Shelf not found' },
                { status: 404 }
            );
        }

        // Check ownership
        if (shelf.user_id !== session.userId) {
            return NextResponse.json(
                { success: false, error: 'Unauthorized' },
                { status: 403 }
            );
        }

        // Delete the shelf and its items
        await deleteShelf(shelfId);
        revalidateSharedShelf(shelf.share_token, shelf.name);

        return NextResponse.json({
            success: true,
            message: 'Shelf deleted successfully',
        });
    } catch (error) {
        logger.errorWithException('Failed to delete shelf', error);
        return NextResponse.json(
            { success: false, error: 'Failed to delete shelf' },
            { status: 500 }
        );
    }
}
