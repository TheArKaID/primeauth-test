const express = require('express');
const session = require('express-session');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
require('dotenv').config();

const PrimeAuthClient = require('./lib/primeauth-client');
const { access } = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

// Initialize PrimeAuth client
const primeAuthClient = new PrimeAuthClient({
    authServiceUrl: process.env.PRIMEAUTH_AUTH_SERVICE_URL,
    realmServiceUrl: process.env.PRIMEAUTH_REALM_SERVICE_URL,
    identityServiceUrl: process.env.PRIMEAUTH_IDENTITY_SERVICE_URL,
    rbacServiceUrl: process.env.PRIMEAUTH_RBAC_SERVICE_URL,
    realmId: process.env.REALM_ID,
    clientId: process.env.CLIENT_ID,
    clientSecret: process.env.CLIENT_SECRET,
    redirectUri: process.env.REDIRECT_URI
});

// Security middleware
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'", "https://cdnjs.cloudflare.com"],
            scriptSrc: ["'self'", "'unsafe-inline'"],
            imgSrc: ["'self'", "data:", "https:"],
        },
    },
}));

// Rate limiting
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // limit each IP to 100 requests per windowMs
    message: 'Too many requests from this IP, please try again later.'
});
app.use(limiter);

// CORS configuration
app.use(cors({
    origin: process.env.NODE_ENV === 'production' ? false : true,
    credentials: true
}));

// Body parsing middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Session configuration
app.use(session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: process.env.NODE_ENV === 'production',
        httpOnly: true,
        maxAge: 24 * 60 * 60 * 1000 // 24 hours
    }
}));

// Set view engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Static files
app.use(express.static(path.join(__dirname, 'public')));

// Authentication middleware
const requireAuth = (req, res, next) => {
    if (!req.session.user) {
        return res.redirect('/login');
    }
    next();
};

// Routes

// Home page
app.get('/', (req, res) => {
    res.render('index', { 
        title: 'PrimeAuth Node.js Demo',
        user: req.session.user 
    });
});

// Health check endpoint
app.get('/api/health', async (req, res) => {
    try {
        const healthStatus = await primeAuthClient.checkHealthStatus();
        res.json({
            status: 'ok',
            timestamp: new Date().toISOString(),
            services: healthStatus
        });
    } catch (error) {
        res.status(500).json({
            status: 'error',
            message: error.message
        });
    }
});

// Login page
app.get('/login', (req, res) => {
    if (req.session.user) {
        return res.redirect('/dashboard');
    }
    res.render('login', { 
        title: 'Login - PrimeAuth Demo',
        error: req.query.error 
    });
});

// Direct login (username/password)
app.post('/auth/login', async (req, res) => {
    try {
        const { username, password } = req.body;
        console.log('Direct login attempt:', { username });
        if (!username || !password) {
            return res.redirect('/login?error=Missing username or password');
        }

        const loginResult = await primeAuthClient.directLogin(username, password);
        console.log('Login result:', loginResult);
        if (loginResult.data?.access_token) {
            req.session.user = {
                accessToken: loginResult.data.access_token,
                refreshToken: loginResult.data.refresh_token,
                tokenType: loginResult.data.token_type,
                expiresIn: loginResult.data.expires_in,
                loginTime: Date.now()
            };
            
            res.redirect('/dashboard');
        } else {
            res.redirect('/login?error=Invalid credentials');
        }
    } catch (error) {
        console.error('Login error:', error);
        res.redirect('/login?error=Login failed');
    }
});

// OAuth2/OIDC login
app.get('/auth/oauth2', (req, res) => {
    const state = uuidv4();
    req.session.oauthState = state;
    
    const authUrl = primeAuthClient.getAuthorizationUrl(state);
    res.redirect(authUrl);
});

// OAuth2 callback
app.get('/auth/callback', async (req, res) => {
    try {
        const { code, state } = req.query;
        console.log('OAuth callback received:', req.query);
        if (!code) {
            return res.redirect('/login?error=Authorization code not received');
        }
        
        if (state !== req.session.oauthState) {
            return res.redirect('/login?error=Invalid state parameter');
        }
        
        const tokenResult = await primeAuthClient.exchangeCodeForToken(code, state);
        
        req.session.user = {
            accessToken: tokenResult.access_token,
            refreshToken: tokenResult.refresh_token,
            tokenType: tokenResult.token_type,
            expiresIn: tokenResult.expires_in,
            idToken: tokenResult.id_token,
            loginTime: Date.now()
        };
        
        delete req.session.oauthState;
        res.redirect('/dashboard');
    } catch (error) {
        console.error('OAuth callback error:', error);
        res.redirect('/login?error=OAuth authentication failed');
    }
});

// Dashboard (protected route)
app.get('/dashboard', requireAuth, async (req, res) => {
    try {
        // Get user info
        const userInfo = await primeAuthClient.getUserInfo(req.session.user.accessToken);
        
        res.render('dashboard', {
            title: 'Dashboard - PrimeAuth Demo',
            user: req.session.user,
            userInfo: userInfo
        });
    } catch (error) {
        console.error('Dashboard error:', error);
        res.render('dashboard', {
            title: 'Dashboard - PrimeAuth Demo',
            user: req.session.user,
            userInfo: null,
            error: 'Failed to load user information'
        });
    }
});

// API endpoints for dashboard
app.get('/api/user-info', requireAuth, async (req, res) => {
    try {
        const userInfo = await primeAuthClient.getUserInfo(req.session.user.accessToken);
        res.json(userInfo);
    } catch (error) {
        res.status(401).json({ error: error.message });
    }
});

app.get('/api/oidc-config', async (req, res) => {
    try {
        const config = await primeAuthClient.getOIDCConfiguration();
        res.json(config);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/jwks', async (req, res) => {
    try {
        const jwks = await primeAuthClient.getJWKS();
        res.json(jwks);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/users', requireAuth, async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        
        const users = await primeAuthClient.listUsers(req.session.user.accessToken, page, limit);
        res.json(users);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/realms', requireAuth, async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        
        const realms = await primeAuthClient.listRealms(req.session.user.accessToken, page, limit);
        res.json(realms);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/roles', requireAuth, async (req, res) => {
    try {
        const limit = parseInt(req.query.limit) || 10;
        const realmId = req.query.realm_id || process.env.REALM_ID;
        
        const roles = await primeAuthClient.listRoles(req.session.user.accessToken, realmId, limit);
        res.json(roles);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/permissions', requireAuth, async (req, res) => {
    try {
        const limit = parseInt(req.query.limit) || 10;
        const realmId = req.query.realm_id || process.env.REALM_ID;
        
        const permissions = await primeAuthClient.listPermissions(req.session.user.accessToken, realmId, limit);
        res.json(permissions);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Token validation endpoint
app.post('/api/validate-token', requireAuth, async (req, res) => {
    try {
        const validation = await primeAuthClient.validateToken(req.session.user.accessToken);
        res.json(validation);
    } catch (error) {
        res.status(401).json({ error: error.message });
    }
});

// Token refresh endpoint
app.post('/api/refresh-token', requireAuth, async (req, res) => {
    try {
        const refreshResult = await primeAuthClient.refreshToken(req.session.user.refreshToken);
        
        if (refreshResult.success && refreshResult.data) {
            req.session.user.accessToken = refreshResult.data.access_token;
            req.session.user.refreshToken = refreshResult.data.refresh_token;
            req.session.user.expiresIn = refreshResult.data.expires_in;
            req.session.user.loginTime = Date.now();
            
            res.json({ success: true, message: 'Token refreshed successfully' });
        } else {
            res.status(401).json({ error: 'Token refresh failed' });
        }
    } catch (error) {
        res.status(401).json({ error: error.message });
    }
});

// Logout
app.post('/logout', requireAuth, async (req, res) => {
    try {
        await primeAuthClient.logout(req.session.user.accessToken, req.session.user.refreshToken);
    } catch (error) {
        console.error('Logout error:', error);
        // Continue with session cleanup even if server logout fails
    }
    
    req.session.destroy((err) => {
        if (err) {
            console.error('Session destroy error:', err);
        }
        res.redirect('/');
    });
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).render('error', {
        title: 'Error - PrimeAuth Demo',
        message: 'Something went wrong!',
        error: process.env.NODE_ENV === 'development' ? err : {}
    });
});

// 404 handler
app.use((req, res) => {
    res.status(404).render('error', {
        title: '404 - Page Not Found',
        message: 'Page not found',
        error: {}
    });
});

// Start server
app.listen(PORT, () => {
    console.log(`🚀 PrimeAuth Node.js Demo running on port ${PORT}`);
    console.log(`📱 Open http://localhost:${PORT} in your browser`);
    console.log(`🔧 Environment: ${process.env.NODE_ENV}`);
});

module.exports = app;
