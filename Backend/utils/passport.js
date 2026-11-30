import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import User from '../models/User.model.js';

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;

export const isIitkEmail = email =>
  typeof email === 'string' && /^[^\s@]+@iitk\.ac\.in$/i.test(email);

passport.use(
  new GoogleStrategy(
    {
      clientID: GOOGLE_CLIENT_ID,
      clientSecret: GOOGLE_CLIENT_SECRET,
      callbackURL: `${process.env.BACKEND_URL}/auth/google/callback`,
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        const email = profile.emails?.[0]?.value || '';
        if (!isIitkEmail(email)) {
          return done(null, false, { message: 'Use your IITK email address' });
        }

        // ✅ Check if user exists
        let user = await User.findOne({ email });

        if (user) {
          // Prevent cross-authentication: if user has a password but no googleId, they are a manual user
          if (user.password && !user.googleId) {
            return done(null, false, { message: 'You registered manually. Please use Email/Password login.' });
          }
        } else {
          // ✅ If not, create user
          user = await User.create({
            googleId: profile.id,
            name: profile.displayName,
            email,
            AvatarUrl: profile.photos?.[0]?.value || '',
          });
        }

        return done(null, user);
      } catch (err) {
        console.error("❌ Error in Google Strategy", err);
        return done(err, null);
      }
    }
  )
);

passport.serializeUser((user, done) => {
  done(null, user._id); // serialize user ID only
});

passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id);
    done(null, user); // this is attached to req.user
  } catch (err) {
    done(err, null);
  }
});
export default passport;
