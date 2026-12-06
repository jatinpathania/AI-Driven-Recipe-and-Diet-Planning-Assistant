import connectDB from '@/lib/db/connectDB';
import { verifyAuth } from '@/lib/middleware/auth';
import User from '@/lib/models/User';
import { NextResponse } from 'next/server';

/**
 * PUT /api/users/profile  body: { fullName?, bio? }
 *
 * Only the full name and bio can be edited. The username is fixed once the
 * account exists: a request that tries to change it is refused, one that
 * sends the current username unchanged is fine.
 */

const FULL_NAME_MAX = 60;
const BIO_MAX = 300;

const bad = (message) => NextResponse.json({ success: false, message }, { status: 400 });

export async function PUT(request) {
    try {
        await connectDB();

        const user = await verifyAuth(request);
        if (!user) {
            return NextResponse.json(
                { success: false, message: 'Not authorized' },
                { status: 401 }
            );
        }

        let body;
        try {
            body = await request.json();
        } catch {
            return bad('Invalid JSON body');
        }
        const { username, fullName, bio } = body || {};

        if (username !== undefined && String(username).trim() !== user.username) {
            return bad("Username can't be changed");
        }

        if (fullName !== undefined) {
            if (typeof fullName !== 'string') return bad('Full name must be text');
            if (fullName.trim().length > FULL_NAME_MAX) return bad(`Full name can be at most ${FULL_NAME_MAX} characters`);
            user.fullName = fullName.trim();
        }

        if (bio !== undefined) {
            if (typeof bio !== 'string') return bad('Bio must be text');
            if (bio.trim().length > BIO_MAX) return bad(`Bio can be at most ${BIO_MAX} characters`);
            user.bio = bio.trim();
        }

        await user.save();

        return NextResponse.json(
            {
                success: true,
                message: 'Profile updated successfully',
                data: {
                    _id: user._id,
                    username: user.username,
                    email: user.email,
                    fullName: user.fullName,
                    bio: user.bio,
                    profileImage: user.profileImage
                }
            },
            { status: 200 }
        );
    } catch (error) {
        console.error('Update profile error:', error);
        return NextResponse.json(
            { success: false, message: 'Server error updating profile' },
            { status: 500 }
        );
    }
}
