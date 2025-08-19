# PrimeAuth Node.js Demo Application

## Quick Start

### Prerequisites

- Node.js 16+ 
- Running PrimeAuth services (auth-svc, realm-svc, identity-svc, rbac-svc)

### Installation

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment:**
   ```bash
   cp .env.example .env
   # Edit .env with your PrimeAuth service URLs and credentials
   ```

3. **Start the application:**
   ```bash
   npm run dev
   ```

4. **Open your browser:**
   ```
   http://localhost:3000
   ```

## Testing

Run the integration test suite:

```bash
npm test
```

Tests include:
- Service health checks
- Direct login flow
- Token validation and refresh
- User info retrieval
- OIDC configuration
- API endpoint testing

## Project Structure

```
nodejs-demo/
├── app.js                 # Main application
├── lib/
│   └── primeauth-client.js # PrimeAuth API client
├── views/
│   ├── index.ejs          # Home page
│   ├── login.ejs          # Login page
│   ├── dashboard.ejs      # Dashboard
│   └── error.ejs          # Error page
├── test.js                # Integration tests
├── package.json           # Dependencies
├── .env                   # Configuration
└── README.md             # This file
```

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | Application port | 3000 |
| `NODE_ENV` | Environment mode | development |
| `SESSION_SECRET` | Session encryption key | - |
| `PRIMEAUTH_AUTH_SERVICE_URL` | Auth service endpoint | http://localhost:8085 |
| `PRIMEAUTH_REALM_SERVICE_URL` | Realm service endpoint | http://localhost:8082 |
| `PRIMEAUTH_IDENTITY_SERVICE_URL` | Identity service endpoint | http://localhost:8083 |
| `PRIMEAUTH_RBAC_SERVICE_URL` | RBAC service endpoint | http://localhost:8084 |
| `REALM_ID` | Target realm ID | admin |
| `CLIENT_ID` | OAuth2 client ID | admin-client |
| `CLIENT_SECRET` | OAuth2 client secret | - |
| `REDIRECT_URI` | OAuth2 redirect URI | http://localhost:3000/auth/callback |

## Troubleshooting

### Common Issues

1. **Service Connection Errors**
   - Verify PrimeAuth services are running
   - Check service URLs in `.env`
   - Ensure network connectivity

2. **Authentication Failures**
   - Verify credentials in `.env`
   - Check realm configuration
   - Validate client ID/secret

3. **Token Issues**
   - Check token expiration
   - Verify JWKS endpoint
   - Validate issuer/audience claims

### Debug Mode

Enable detailed logging:
```bash
NODE_ENV=development npm run dev
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

## License

MIT License - see LICENSE file for details.
