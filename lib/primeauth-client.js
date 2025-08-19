const axios = require('axios');

class PrimeAuthClient {
    constructor(config) {
        this.authServiceUrl = config.authServiceUrl;
        this.realmServiceUrl = config.realmServiceUrl;
        this.identityServiceUrl = config.identityServiceUrl;
        this.rbacServiceUrl = config.rbacServiceUrl;
        this.realmId = config.realmId;
        this.clientId = config.clientId;
        this.clientSecret = config.clientSecret;
        this.redirectUri = config.redirectUri;
    }

    // Health Check Methods
    async checkHealthStatus() {
        const services = [
            { name: 'Auth Service', url: `${this.authServiceUrl}/health` },
            { name: 'Realm Service', url: `${this.realmServiceUrl}/health` },
            { name: 'Identity Service', url: `${this.identityServiceUrl}/health` },
            { name: 'RBAC Service', url: `${this.rbacServiceUrl}/health` }
        ];

        const results = await Promise.allSettled(
            services.map(async (service) => {
                try {
                    const response = await axios.get(service.url, { timeout: 5000 });
                    return {
                        name: service.name,
                        status: 'healthy',
                        response: response.data
                    };
                } catch (error) {
                    return {
                        name: service.name,
                        status: 'unhealthy',
                        error: error.message
                    };
                }
            })
        );

        return results.map((result, index) => ({
            ...services[index],
            ...result.value
        }));
    }

    // Authentication Methods
    async directLogin(username, password, realmId = null) {
        try {
            console.log(`${this.authServiceUrl}/api/v1/auth/login`)
            const response = await axios.post(`${this.authServiceUrl}/api/v1/auth/login`, {
                identifier: username,
                password,
                realm_id: realmId || this.realmId
            });
            return response.data;
        } catch (error) {
            console.error('Login error:', error);
            throw new Error(`Login failed: ${error.response?.data?.message || error.message}`);
        }
    }

    async refreshToken(refreshToken) {
        try {
            const response = await axios.post(`${this.authServiceUrl}/api/v1/auth/refresh`, {
                refresh_token: refreshToken
            });
            return response.data;
        } catch (error) {
            throw new Error(`Token refresh failed: ${error.response?.data?.message || error.message}`);
        }
    }

    async validateToken(token) {
        try {
            const response = await axios.post(`${this.authServiceUrl}/api/v1/auth/validate`, {
                token
            });
            return response.data;
        } catch (error) {
            throw new Error(`Token validation failed: ${error.response?.data?.message || error.message}`);
        }
    }

    async logout(accessToken, refreshToken) {
        try {
            const response = await axios.post(
                `${this.authServiceUrl}/api/v1/auth/logout`,
                { 
                    refresh_token: refreshToken,
                    realm_id: this.realmId
                },
                {
                    headers: {
                        'Authorization': `Bearer ${accessToken}`,
                        'Content-Type': 'application/json'
                    }
                }
            );
            return response.data;
        } catch (error) {
            throw new Error(`Logout failed: ${error.response?.data?.message || error.message}`);
        }
    }

    // OAuth2/OIDC Methods
    getAuthorizationUrl(state, scope = 'openid profile email') {
        const params = new URLSearchParams({
            response_type: 'code',
            client_id: this.clientId,
            redirect_uri: this.redirectUri,
            scope: scope,
            state: state
        });

        return `${this.authServiceUrl}/realms/${this.realmId}/protocol/openid-connect/auth?${params.toString()}`;
    }

    async exchangeCodeForToken(code, state) {
        try {
            const response = await axios.post(
                `${this.authServiceUrl}/realms/${this.realmId}/protocol/openid-connect/token`,
                new URLSearchParams({
                    grant_type: 'authorization_code',
                    code: code,
                    client_id: this.clientId,
                    client_secret: this.clientSecret,
                    redirect_uri: this.redirectUri
                }),
                {
                    headers: {
                        'Content-Type': 'application/x-www-form-urlencoded'
                    }
                }
            );
            return response.data;
        } catch (error) {
            throw new Error(`Token exchange failed: ${error.response?.data?.message || error.message}`);
        }
    }

    async getUserInfo(accessToken) {
        try {
            const response = await axios.get(
                `${this.authServiceUrl}/realms/${this.realmId}/protocol/openid-connect/userinfo`,
                {
                    headers: {
                        'Authorization': `Bearer ${accessToken}`
                    }
                }
            );
            return response.data;
        } catch (error) {
            throw new Error(`Get user info failed: ${error.response?.data?.message || error.message}`);
        }
    }

    async getOIDCConfiguration() {
        try {
            const response = await axios.get(
                `${this.authServiceUrl}/realms/${this.realmId}/.well-known/openid_configuration`
            );
            return response.data;
        } catch (error) {
            throw new Error(`Get OIDC configuration failed: ${error.response?.data?.message || error.message}`);
        }
    }

    async getJWKS() {
        try {
            const response = await axios.get(
                `${this.authServiceUrl}/realms/${this.realmId}/protocol/openid-connect/certs`
            );
            return response.data;
        } catch (error) {
            throw new Error(`Get JWKS failed: ${error.response?.data?.message || error.message}`);
        }
    }

    // User Management Methods
    async createUser(userData, accessToken) {
        try {
            const response = await axios.post(
                `${this.identityServiceUrl}/api/v1/users`,
                userData,
                {
                    headers: {
                        'Authorization': `Bearer ${accessToken}`,
                        'Content-Type': 'application/json'
                    }
                }
            );
            return response.data;
        } catch (error) {
            throw new Error(`Create user failed: ${error.response?.data?.message || error.message}`);
        }
    }

    async getUser(userId, accessToken) {
        try {
            const response = await axios.get(
                `${this.identityServiceUrl}/api/v1/users/${userId}`,
                {
                    headers: {
                        'Authorization': `Bearer ${accessToken}`
                    }
                }
            );
            return response.data;
        } catch (error) {
            throw new Error(`Get user failed: ${error.response?.data?.message || error.message}`);
        }
    }

    async listUsers(accessToken, page = 1, limit = 10) {
        try {
            const response = await axios.get(
                `${this.identityServiceUrl}/api/v1/users?page=${page}&limit=${limit}`,
                {
                    headers: {
                        'Authorization': `Bearer ${accessToken}`
                    }
                }
            );
            return response.data;
        } catch (error) {
            throw new Error(`List users failed: ${error.response?.data?.message || error.message}`);
        }
    }

    // Realm Management Methods
    async getRealm(realmId, accessToken) {
        try {
            const response = await axios.get(
                `${this.realmServiceUrl}/v1/realms/${realmId}`,
                {
                    headers: {
                        'Authorization': `Bearer ${accessToken}`
                    }
                }
            );
            return response.data;
        } catch (error) {
            throw new Error(`Get realm failed: ${error.response?.data?.message || error.message}`);
        }
    }

    async listRealms(accessToken, page = 1, limit = 10) {
        try {
            const response = await axios.get(
                `${this.realmServiceUrl}/v1/realms?page=${page}&limit=${limit}`,
                {
                    headers: {
                        'Authorization': `Bearer ${accessToken}`
                    }
                }
            );
            return response.data;
        } catch (error) {
            throw new Error(`List realms failed: ${error.response?.data?.message || error.message}`);
        }
    }

    // Role and Permission Methods
    async listRoles(accessToken, realmId = null, limit = 10) {
        try {
            const params = new URLSearchParams({
                limit: limit.toString()
            });
            
            if (realmId) {
                params.append('realm_id', realmId);
            }

            const response = await axios.get(
                `${this.rbacServiceUrl}/api/v1/roles?${params.toString()}`,
                {
                    headers: {
                        'Authorization': `Bearer ${accessToken}`
                    }
                }
            );
            return response.data;
        } catch (error) {
            throw new Error(`List roles failed: ${error.response?.data?.message || error.message}`);
        }
    }

    async listPermissions(accessToken, realmId = null, limit = 10) {
        try {
            const params = new URLSearchParams({
                limit: limit.toString(),
                offset: '0'
            });
            
            if (realmId) {
                params.append('realm_id', realmId);
            }

            const response = await axios.get(
                `${this.rbacServiceUrl}/api/v1/permissions?${params.toString()}`,
                {
                    headers: {
                        'Authorization': `Bearer ${accessToken}`
                    }
                }
            );
            return response.data;
        } catch (error) {
            throw new Error(`List permissions failed: ${error.response?.data?.message || error.message}`);
        }
    }
}

module.exports = PrimeAuthClient;
