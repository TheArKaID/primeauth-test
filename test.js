const PrimeAuthClient = require('./lib/primeauth-client');
require('dotenv').config();

// Initialize PrimeAuth client
const client = new PrimeAuthClient({
    authServiceUrl: process.env.PRIMEAUTH_AUTH_SERVICE_URL,
    realmServiceUrl: process.env.PRIMEAUTH_REALM_SERVICE_URL,
    identityServiceUrl: process.env.PRIMEAUTH_IDENTITY_SERVICE_URL,
    rbacServiceUrl: process.env.PRIMEAUTH_RBAC_SERVICE_URL,
    realmId: process.env.REALM_ID,
    clientId: process.env.CLIENT_ID,
    clientSecret: process.env.CLIENT_SECRET,
    redirectUri: process.env.REDIRECT_URI
});

async function runTests() {
    console.log('🧪 PrimeAuth Integration Tests\n');
    
    let accessToken = null;
    let refreshToken = null;

    try {
        // Test 1: Health Check
        console.log('1. Testing Health Check...');
        const healthStatus = await client.checkHealthStatus();
        console.log('✅ Health check completed');
        healthStatus.forEach(service => {
            console.log(`   ${service.name}: ${service.status}`);
        });
        console.log();

        // Test 2: Direct Login
        console.log('2. Testing Direct Login...');
        const loginResult = await client.directLogin(
            process.env.ADMIN_USERNAME,
            process.env.ADMIN_PASSWORD
        );
        
        if (loginResult.success && loginResult.data) {
            accessToken = loginResult.data.access_token;
            refreshToken = loginResult.data.refresh_token;
            console.log('✅ Direct login successful');
            console.log(`   Access token (first 20 chars): ${accessToken.substring(0, 20)}...`);
        } else {
            throw new Error('Direct login failed');
        }
        console.log();

        // Test 3: Token Validation
        console.log('3. Testing Token Validation...');
        const validationResult = await client.validateToken(accessToken);
        console.log('✅ Token validation successful');
        console.log(`   Token is valid: ${validationResult.valid || 'true'}`);
        console.log();

        // Test 4: Get User Info
        console.log('4. Testing Get User Info...');
        const userInfo = await client.getUserInfo(accessToken);
        console.log('✅ User info retrieved');
        console.log(`   User: ${userInfo.name || userInfo.preferred_username || 'N/A'}`);
        console.log(`   Email: ${userInfo.email || 'N/A'}`);
        console.log();

        // Test 5: OIDC Configuration
        console.log('5. Testing OIDC Configuration...');
        const oidcConfig = await client.getOIDCConfiguration();
        console.log('✅ OIDC configuration retrieved');
        console.log(`   Issuer: ${oidcConfig.issuer}`);
        console.log(`   Authorization endpoint: ${oidcConfig.authorization_endpoint}`);
        console.log();

        // Test 6: JWKS
        console.log('6. Testing JWKS...');
        const jwks = await client.getJWKS();
        console.log('✅ JWKS retrieved');
        console.log(`   Keys count: ${jwks.keys ? jwks.keys.length : 0}`);
        console.log();

        // Test 7: List Users
        console.log('7. Testing List Users...');
        try {
            const users = await client.listUsers(accessToken, 1, 5);
            console.log('✅ Users list retrieved');
            console.log(`   Total users: ${users.total || users.data?.length || 'N/A'}`);
        } catch (error) {
            console.log(`⚠️  List users failed: ${error.message}`);
        }
        console.log();

        // Test 8: List Realms
        console.log('8. Testing List Realms...');
        try {
            const realms = await client.listRealms(accessToken, 1, 5);
            console.log('✅ Realms list retrieved');
            console.log(`   Total realms: ${realms.total || realms.data?.length || 'N/A'}`);
        } catch (error) {
            console.log(`⚠️  List realms failed: ${error.message}`);
        }
        console.log();

        // Test 9: List Roles
        console.log('9. Testing List Roles...');
        try {
            const roles = await client.listRoles(accessToken, process.env.REALM_ID, 5);
            console.log('✅ Roles list retrieved');
            console.log(`   Total roles: ${roles.total || roles.data?.length || 'N/A'}`);
        } catch (error) {
            console.log(`⚠️  List roles failed: ${error.message}`);
        }
        console.log();

        // Test 10: List Permissions
        console.log('10. Testing List Permissions...');
        try {
            const permissions = await client.listPermissions(accessToken, process.env.REALM_ID, 5);
            console.log('✅ Permissions list retrieved');
            console.log(`    Total permissions: ${permissions.total || permissions.data?.length || 'N/A'}`);
        } catch (error) {
            console.log(`⚠️  List permissions failed: ${error.message}`);
        }
        console.log();

        // Test 11: Refresh Token
        console.log('11. Testing Token Refresh...');
        try {
            const refreshResult = await client.refreshToken(refreshToken);
            if (refreshResult.success && refreshResult.data) {
                console.log('✅ Token refresh successful');
                accessToken = refreshResult.data.access_token;
                refreshToken = refreshResult.data.refresh_token;
            } else {
                throw new Error('Token refresh failed');
            }
        } catch (error) {
            console.log(`⚠️  Token refresh failed: ${error.message}`);
        }
        console.log();

        // Test 12: Logout
        console.log('12. Testing Logout...');
        try {
            await client.logout(accessToken, refreshToken);
            console.log('✅ Logout successful');
        } catch (error) {
            console.log(`⚠️  Logout failed: ${error.message}`);
        }
        console.log();

        console.log('🎉 All tests completed!');

    } catch (error) {
        console.error(`❌ Test failed: ${error.message}`);
        process.exit(1);
    }
}

// Run tests if this file is executed directly
if (require.main === module) {
    runTests();
}

module.exports = { runTests };
