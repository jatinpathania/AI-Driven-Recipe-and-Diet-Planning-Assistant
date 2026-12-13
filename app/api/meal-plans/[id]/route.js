import MealPlan from '@/lib/models/MealPlan';
import { fail, getUser, isId, notAuthorized, ok, ownsRecipes, serverError } from '@/lib/server/apiRoute';

/**
 * PUT    /api/meal-plans/:id  body: { meals }   replace the plan's meals
 * DELETE /api/meal-plans/:id
 *
 * Only the plan's owner can touch it; anyone else gets 404.
 */

export async function PUT(request, { params }) {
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
        const { meals } = body || {};
        if (meals !== undefined && !Array.isArray(meals)) return fail('meals must be an array', 400);

        const mealPlan = await MealPlan.findOne({ _id: id, userId: user._id });
        if (!mealPlan) return fail('Meal plan not found', 404);

        if (meals) {
            if (!(await ownsRecipes(user._id, meals.map((m) => m?.recipeId)))) {
                return fail('Recipe not found', 404);
            }
            mealPlan.meals = meals;
        }

        await mealPlan.save();
        const updatedPlan = await MealPlan.findById(mealPlan._id).populate('meals.recipeId');

        return ok(updatedPlan);
    } catch (error) {
        return serverError(error, 'Update meal plan');
    }
}

export async function DELETE(request, { params }) {
    const { id } = await params;
    try {
        const user = await getUser(request);
        if (!user) return notAuthorized();
        if (!isId(id)) return fail('Meal plan not found', 404);

        const deleted = await MealPlan.findOneAndDelete({ _id: id, userId: user._id });
        if (!deleted) return fail('Meal plan not found', 404);

        return ok(null, 200, 'Meal plan deleted successfully');
    } catch (error) {
        return serverError(error, 'Delete meal plan');
    }
}
