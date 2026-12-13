import CookingSession from '@/lib/models/CookingSession';
import { fail, getUser, isId, notAuthorized, ok, serverError } from '@/lib/server/apiRoute';

/**
 * PUT /api/cooking-sessions/:id/steps/:stepNumber   mark a step done
 *
 * Only the session's owner can; anyone else gets 404. Finishing the last step
 * completes the session.
 */

export async function PUT(request, { params }) {
    const { id, stepNumber } = await params;
    try {
        const user = await getUser(request);
        if (!user) return notAuthorized();
        if (!isId(id)) return fail('Session not found', 404);

        const session = await CookingSession.findOne({ _id: id, userId: user._id });
        if (!session) return fail('Session not found', 404);

        const step = session.steps.find((s) => s.stepNumber === parseInt(stepNumber, 10));
        if (!step) return fail('Step not found', 404);

        step.completed = true;
        step.completedAt = new Date();

        if (session.steps.every((s) => s.completed)) {
            session.status = 'completed';
            session.completedAt = new Date();
        }

        await session.save();
        const updatedSession = await CookingSession.findById(session._id).populate('recipeId');

        return ok(updatedSession);
    } catch (error) {
        return serverError(error, 'Complete cooking step');
    }
}
