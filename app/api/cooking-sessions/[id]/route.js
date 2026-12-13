import CookingSession from '@/lib/models/CookingSession';
import { fail, getUser, isId, notAuthorized, ok, serverError } from '@/lib/server/apiRoute';

/**
 * GET    /api/cooking-sessions/:id
 * PUT    /api/cooking-sessions/:id  body: { status?, remainingTime? }
 * DELETE /api/cooking-sessions/:id
 *
 * Only the session's owner can touch it; anyone else gets 404.
 */

const NOT_FOUND = 'Session not found';

export async function GET(request, { params }) {
    const { id } = await params;
    try {
        const user = await getUser(request);
        if (!user) return notAuthorized();
        if (!isId(id)) return fail(NOT_FOUND, 404);

        const session = await CookingSession.findOne({ _id: id, userId: user._id }).populate('recipeId');
        if (!session) return fail(NOT_FOUND, 404);

        return ok(session);
    } catch (error) {
        return serverError(error, 'Get cooking session');
    }
}

export async function PUT(request, { params }) {
    const { id } = await params;
    try {
        const user = await getUser(request);
        if (!user) return notAuthorized();
        if (!isId(id)) return fail(NOT_FOUND, 404);

        let body;
        try {
            body = await request.json();
        } catch {
            return fail('Invalid JSON body', 400);
        }
        const { status, remainingTime } = body || {};

        const session = await CookingSession.findOne({ _id: id, userId: user._id });
        if (!session) return fail(NOT_FOUND, 404);

        if (status) {
            session.status = status;
            if (status === 'in_progress' && !session.startedAt) {
                session.startedAt = new Date();
            }
            if (status === 'completed') {
                session.completedAt = new Date();
            }
        }

        if (remainingTime !== undefined) {
            session.remainingTime = remainingTime;
        }

        await session.save();
        const updatedSession = await CookingSession.findById(session._id).populate('recipeId');

        return ok(updatedSession);
    } catch (error) {
        return serverError(error, 'Update cooking session');
    }
}

export async function DELETE(request, { params }) {
    const { id } = await params;
    try {
        const user = await getUser(request);
        if (!user) return notAuthorized();
        if (!isId(id)) return fail(NOT_FOUND, 404);

        const deleted = await CookingSession.findOneAndDelete({ _id: id, userId: user._id });
        if (!deleted) return fail(NOT_FOUND, 404);

        return ok(null, 200, 'Session deleted successfully');
    } catch (error) {
        return serverError(error, 'Delete cooking session');
    }
}
