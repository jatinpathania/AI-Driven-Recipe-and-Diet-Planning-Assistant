import CalorieLog from '@/lib/models/CalorieLog';
import { fail, getUser, notAuthorized, ok, serverError } from '@/lib/server/apiRoute';

/**
 * GET  /api/calories?date=YYYY-MM-DD   the signed-in user's log for that day (default today)
 * POST /api/calories  body: { date?, food }   add a food entry to that day's log
 *
 * → { success, data: CalorieLog }. Signed-in users only; the owner comes from
 * the token, never from the request.
 */

const startOfDay = (value) => {
    const d = new Date(value || Date.now());
    if (Number.isNaN(d.getTime())) return null;
    d.setHours(0, 0, 0, 0);
    return d;
};

// One log per user per day, created the first time it's read or written.
const logFor = (userId, date) =>
    CalorieLog.findOneAndUpdate(
        { userId, date },
        { $setOnInsert: { foods: [], dailyGoal: 2000 } },
        { upsert: true, new: true }
    );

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

        const date = startOfDay(body?.date);
        if (!date) return fail('Invalid date', 400);
        if (!body?.food || typeof body.food !== 'object') return fail('Food entry is required', 400);

        const calorieLog = await logFor(user._id, date);
        calorieLog.foods.push(body.food);
        await calorieLog.save();

        return ok(calorieLog);
    } catch (error) {
        return serverError(error, 'Add calorie entry');
    }
}

export async function GET(request) {
    try {
        const user = await getUser(request);
        if (!user) return notAuthorized();

        const date = startOfDay(new URL(request.url).searchParams.get('date'));
        if (!date) return fail('Invalid date', 400);

        return ok(await logFor(user._id, date));
    } catch (error) {
        return serverError(error, 'Get calorie log');
    }
}
