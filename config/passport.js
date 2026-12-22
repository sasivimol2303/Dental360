const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const FacebookStrategy = require('passport-facebook').Strategy;
const LineStrategy = require('passport-line').Strategy;
const { findOrCreateUserFromOAuthProfile, findUserById } = require('../routes/userUtils');

module.exports = function() {
  // Google OAuth Strategy
  passport.use(new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: process.env.GOOGLE_CALLBACK_URL
  }, async (accessToken, refreshToken, profile, done) => {
    try {
      console.log('Google Profile:', profile);
      const user = await findOrCreateUserFromOAuthProfile(profile, 'google');
      return done(null, user);
    } catch (error) {
      console.error('Error in Google authentication:', error);
      return done(error, null);
    }
  }));

  // LINE OAuth Strategy
  try {
    const lineConfig = {
      channelID: process.env.LINE_CLIENT_ID,
      channelSecret: process.env.LINE_CLIENT_SECRET,
      callbackURL: process.env.LINE_CALLBACK_URL,
      scope: ['profile', 'openid', 'email']
    };
    
    // Validate LINE configuration
    console.log('LINE Config:', lineConfig);
    
    if (!lineConfig.channelID) {
      throw new Error('Missing LINE_CLIENT_ID in environment variables');
    }
    
    passport.use(new LineStrategy(lineConfig, async (accessToken, refreshToken, profile, done) => {
      try {
        console.log('LINE Profile:', profile);
        const user = await findOrCreateUserFromOAuthProfile(profile, 'line');
        return done(null, user);
      } catch (error) {
        console.error('Error in LINE authentication:', error);
        return done(error, null);
      }
    }));
  } catch (error) {
    console.error('Error initializing LINE strategy:', error);
  }

  // User serialization and deserialization
  passport.serializeUser((user, done) => {
    console.log('Serializing user:', user);
    done(null, user.id);
  });

  passport.deserializeUser(async (id, done) => {
    try {
      console.log('Deserializing user ID:', id);
      const user = await findUserById(id);
      done(null, user);
    } catch (error) {
      done(error, null);
    }
  });
};

