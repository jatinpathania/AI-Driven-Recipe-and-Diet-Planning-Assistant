import CookingSession from '@/lib/models/CookingSession';
import Recipe from '@/lib/models/Recipe';
import { fail, getUser, isId, notAuthorized, ok, serverError } from '@/lib/server/apiRoute';

/**
 * POST /api/cooking-sessions  body: { recipeId }   start cooking one of your recipes
 * GET  /api/cooking-sessions                       your sessions that aren't finished, newest first
 *
 * Signed-in users only; the owner comes from the token, never from the request.
 */

export async function POST(request) {
    try {
        const user = await getUser(request);
        if (!user) return notAuthorized();

        let body;
        try {
            body = await request.json();
        } catch {
            return fail('Invalid JSON body', 400);
        }
        const recipeId = body?.recipeId;

        // Only the user's own recipes: the session returns the full recipe.
        const recipe = isId(recipeId) ? await Recipe.findOne({ _id: recipeId, userId: user._id }) : null;
        if (!recipe) return fail('Recipe not found', 404);

        const steps = recipe.instructions.map((instruction, index) => ({
            stepNumber: index + 1,
            description: typeof instruction === 'string' ? instruction : instruction.step || instruction.instruction || instruction.text || 'Unknown step',
            duration: (typeof instruction !== 'string' && instruction.timeInMinutes) ? instruction.timeInMinutes * 60 : 0,
            completed: false,
        }));

        const session = await CookingSession.create({
            userId: user._id,
            recipeId: recipe._id,
            steps,
            totalDuration: recipe.time ? recipe.time * 60 : 0,
            remainingTime: recipe.time ? recipe.time * 60 : 0,
        });
        const populatedSession = await CookingSession.findById(session._id).populate('recipeId');

        return ok(populatedSession, 201);
    } catch (error) {
        return serverError(error, 'Start cooking session');
    }
}

export async function GET(request) {
    try {
        const user = await getUser(request);
        if (!user) return notAuthorized();

        const sessions = await CookingSession.find({ userId: user._id, status: { $ne: 'completed' } })
            .populate('recipeId')
            .sort({ createdAt: -1 });

        return ok(sessions);
    } catch (error) {
        return serverError(error, 'List cooking sessions');
    }
}
