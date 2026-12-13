import MealPlan from '@/lib/models/MealPlan';
import { fail, getUser, isId, notAuthorized, ok, ownsRecipes, serverError } from '@/lib/server/apiRoute';

/**
 * POST /api/meal-plans/:id/meals  body: { day, mealType, recipeId?, recipeName?, calories? }
 *
 * Adds one meal to the plan. Only the plan's owner can, and recipeId must be
 * one of their own recipes.
 */

export async function POST(request, { params }) {
    const { id } = await params;
    try {
        const user = await getUser(request);
        if (!user) return notAuthorized();
        if (!isId(id)) return fail('Meal plan not found', 404);

        let body;
        try {
            body = await request.json();
        } catch {
            return fail('Invalid JSON body', 400);
        }
        const { day, mealType, recipeId, recipeName, calories } = body || {};

        const mealPlan = await MealPlan.findOne({ _id: id, userId: user._id });
        if (!mealPlan) return fail('Meal plan not found', 404);

        if (!(await ownsRecipes(user._id, [recipeId]))) return fail('Recipe not found', 404);

        mealPlan.meals.push({
            day,
            mealType,
            recipeId: recipeId || null,
            recipeName: recipeName || '',
            calories: calories || 0,
            completed: false,
        });
        await mealPlan.save();

        const updatedPlan = await MealPlan.findById(mealPlan._id).populate('meals.recipeId');

        return ok(updatedPlan);
    } catch (error) {
        return serverError(error, 'Add meal');
    }
}
