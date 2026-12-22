const mongoose = require('mongoose');
const userSchema = mongoose.Schema(
    {
        username: {
            type: String,
            required: true,
            unique: true,
            trim: true
        },
        fullName: {
            type: String,
            default: ''
        },
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true
        },
        password: {
            type: String,
            default: null
        },
        // Set when the password is reset; app tokens issued before it stop working.
        passwordChangedAt: {
            type: Date,
            default: null
        },
        authMethods: [{
            type: String,
            enum: ['email', 'google']
        }],
        profileImage: {
            type: String,
            default: ''
        },
        age: {
            type: Number,
            default: null
        },
        bio: {
            type: String,
            default: ''
        },
        moodChoice: {
            type: String,
            default: 'balanced'
        },
        personality: {
            type: String,
            default: ''
        },
        totalRecipes: {
            type: Number,
            default: 0
        },
        favoriteRecipes: [{
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Recipe'
        }],
        cookedRecipes: [{
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Recipe'
        }],
        topRecipeIds: [{
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Recipe'
        }],
        suggestedRecipeIds: [{
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Recipe'
        }],
        // 'pro' raises the daily AI allowance (lib/server/aiLimit.js) until planExpiresAt.
        plan: {
            type: String,
            enum: ['free', 'pro'],
            default: 'free'
        },
        planExpiresAt: {
            type: Date,
            default: null
        },
        // Kitchen preferences that follow the account to every device
        // (app/api/users/preferences). Null until the user first saves them.
        preferences: {
            type: new mongoose.Schema(
                {
                    diet: { type: String, default: 'none' },
                    avoid: { type: [String], default: [] },
                    skill: { type: String, default: 'intermediate' },
                    units: { type: String, default: 'metric' },
                    maxCookTime: { type: Number, default: 60 },
                    dailyCalorieGoal: { type: Number, default: 2000 },
                    // Who the kitchen cooks for (lib/kitchen/family.js).
                    family: {
                        type: [new mongoose.Schema(
                            { id: String, name: String, age: Number, sex: String, activity: String },
                            { _id: false }
                        )],
                        default: []
                    },
                    updatedAt: { type: Date, default: null }
                },
                { _id: false }
            ),
            default: null
        }
    },
    {
        timestamps: true,
    }
);

module.exports = mongoose.models.User || mongoose.model('User', userSchema);
