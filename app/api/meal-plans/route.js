import MealPlan from '@/lib/models/MealPlan';
import { fail, getUser, notAuthorized, ok, serverError } from '@/lib/server/apiRoute';

/**
 * GET  /api/meal-plans?weekOf=YYYY-MM-DD   the signed-in user's plan for that week
 *      (an empty template with isNew: true if there is none yet)
 * POST /api/meal-plans  body: { weekOf? }  the plan for that week, created if missing
 *
 * Signed-in users only; the owner comes from the token, never from the request.
 */

// Monday 00:00 of the week containing `value`. The time is cleared so the
// same week always maps to the same key (it used to keep the current time,
// so a saved plan was never found again).
const startOfWeek = (value) => {
    const d = new Date(value || Date.now());
    if (Number.isNaN(d.getTime())) return null;
    const day = d.getDay();
    d.setDate(d.getDate() - day + (day === 0 ? -6 : 1));
    d.setHours(0, 0, 0, 0);
    return d;
};

export async function POST(request) {
    try {
        const user = await getUser(request);
        if (!user) return notAuthorized();

        let body = {};
        try {
            body = await request.json();
        } catch {
            // an empty body means "this week"
        }

        const weekOf = startOfWeek(body?.weekOf);
        if (!weekOf) return fail('Invalid weekOf date', 400);

        const existing = await MealPlan.findOne({ userId: user._id, weekOf }).populate('meals.recipeId');
        if (existing) return ok(existing);

        const mealPlan = await MealPlan.create({ userId: user._id, weekOf, meals: [] });
        return ok(mealPlan, 201);
    } catch (error) {
        return serverError(error, 'Create meal plan');
    }
}

export async function GET(request) {
    try {
        const user = await getUser(request);
        if (!user) return notAuthorized();

        const weekOf = startOfWeek(new URL(request.url).searchParams.get('weekOf'));
        if (!weekOf) return fail('Invalid weekOf date', 400);

        const mealPlan = await MealPlan.findOne({ userId: user._id, weekOf }).populate('meals.recipeId');

        // An empty template instead of a 404, so a new user's first week isn't an error.
        return ok(mealPlan || { weekOf, meals: [], isNew: true });
    } catch (error) {
        return serverError(error, 'Get meal plan');
    }
}
