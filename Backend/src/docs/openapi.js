function buildBaseSpec() {
  const errorSchema = {
    type: 'object',
    required: ['success', 'message', 'errors'],
    properties: {
      success: { type: 'boolean', enum: [false] },
      message: { type: 'string' },
      errors: {
        type: 'array',
        items: {
          type: 'object',
          required: ['field', 'message'],
          properties: {
            field: { type: 'string' },
            message: { type: 'string' },
          },
        },
      },
    },
  };

  return {
    openapi: '3.0.3',
    info: {
      title: 'HemoGrid Emergency Resource Locator API',
      version: '0.1.0',
      description:
        'Implemented foundation endpoints only. Business modules are not part of this document yet.',
    },
    servers: [{ url: '/api/v1' }],
    paths: {
      '/health': {
        get: {
          tags: ['Foundation'],
          summary: 'Liveness probe',
          description: 'Reports that the process is running. Does not check MongoDB. Public.',
          security: [],
          responses: {
            200: {
              description: 'Process is up',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    required: ['success', 'message', 'data'],
                    properties: {
                      success: { type: 'boolean', enum: [true] },
                      message: { type: 'string' },
                      data: {
                        type: 'object',
                        required: ['status', 'uptime', 'timestamp'],
                        properties: {
                          status: { type: 'string', enum: ['ok'] },
                          uptime: { type: 'number' },
                          timestamp: { type: 'string', format: 'date-time' },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
      '/ready': {
        get: {
          tags: ['Foundation'],
          summary: 'Readiness probe',
          description:
            'Reports whether MongoDB is connected. When REDIS_URL is configured, Redis is required too. Public. Does not expose connection strings.',
          security: [],
          responses: {
            200: {
              description: 'Dependencies required to serve traffic are available',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    required: ['success', 'message', 'data'],
                    properties: {
                      success: { type: 'boolean', enum: [true] },
                      message: { type: 'string' },
                      data: {
                        type: 'object',
                        required: ['status', 'database', 'timestamp'],
                        properties: {
                          status: { type: 'string', enum: ['ready'] },
                          database: {
                            type: 'object',
                            properties: {
                              status: { type: 'string' },
                            },
                          },
                          timestamp: { type: 'string', format: 'date-time' },
                        },
                      },
                    },
                  },
                },
              },
            },
            503: {
              description: 'MongoDB is not connected',
              content: {
                'application/json': {
                  schema: errorSchema,
                },
              },
            },
          },
        },
      },
    },
    components: {
      securitySchemes: {
        bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      },
      schemas: {
        ErrorResponse: errorSchema,
      },
    },
  };
}

function operation({ tag, summary, description, authenticated = true, responses }) {
  return {
    tags: [tag],
    summary,
    description,
    security: authenticated ? [{ bearerAuth: [] }] : [],
    responses: Object.fromEntries(responses.map((code) => [code, { description: `HTTP ${code}` }])),
  };
}

const businessPaths = {
  '/auth/otp/request': {
    post: operation({
      tag: 'Auth',
      summary: 'Request an OTP',
      description:
        'Public. REGISTER or LOGIN. The OTP is never returned. OTP_DELIVERY=sms sends it with a Fast2SMS GET request. Development can write the code to the local outbox when OTP_DELIVERY=file. Returns 503 when delivery is disabled and 502 when the SMS provider rejects the send.',
      authenticated: false,
      responses: ['202', '400', '409', '429', '502', '503'],
    }),
  },
  '/auth/otp/verify': {
    post: operation({
      tag: 'Auth',
      summary: 'Verify an OTP and issue tokens',
      description: 'Public. Name is required for REGISTER. Returns access and refresh tokens.',
      authenticated: false,
      responses: ['200', '400', '401', '409'],
    }),
  },
  '/auth/refresh': {
    post: operation({
      tag: 'Auth',
      summary: 'Rotate a refresh token',
      description: 'Public. Reuse of a rotated token revokes the session family.',
      authenticated: false,
      responses: ['200', '401'],
    }),
  },
  '/auth/logout': {
    post: operation({
      tag: 'Auth',
      summary: 'Revoke a refresh token',
      description: 'Public. The refresh token is hashed before lookup.',
      authenticated: false,
      responses: ['200'],
    }),
  },
  '/auth/sessions/{sessionId}': {
    delete: operation({
      tag: 'Auth',
      summary: 'Revoke one session',
      description: 'Authenticated. Users can revoke only their own session.',
      responses: ['200', '401', '404'],
    }),
  },
  '/users/me': {
    get: operation({
      tag: 'Users',
      summary: 'Get the current profile',
      description: 'Authenticated.',
      responses: ['200', '401'],
    }),
    patch: operation({
      tag: 'Users',
      summary: 'Update the profile name',
      description: 'Authenticated.',
      responses: ['200', '400', '401'],
    }),
  },
  '/users/me/status': {
    get: operation({
      tag: 'Users',
      summary: 'View account status',
      description: 'Authenticated.',
      responses: ['200', '401'],
    }),
  },
  '/users/me/contact/otp': {
    post: operation({
      tag: 'Users',
      summary: 'Request a phone-change OTP',
      description:
        'Authenticated. Sends a phone-change OTP through the configured delivery channel. The code is not returned.',
      responses: ['202', '400', '401', '409', '502', '503'],
    }),
  },
  '/users/me/contact': {
    patch: operation({
      tag: 'Users',
      summary: 'Update email or phone',
      description: 'Authenticated. Phone changes require a consumed OTP.',
      responses: ['200', '400', '401'],
    }),
  },
  '/users/me/location': {
    patch: operation({
      tag: 'Users',
      summary: 'Update location',
      description: 'Authenticated. Coordinates are stored as GeoJSON [longitude, latitude].',
      responses: ['200', '400', '401'],
    }),
  },
  '/users/me/privacy': {
    patch: operation({
      tag: 'Users',
      summary: 'Update privacy preferences',
      description: 'Authenticated.',
      responses: ['200', '401'],
    }),
  },
  '/users/me/deactivate': {
    post: operation({
      tag: 'Users',
      summary: 'Deactivate the account',
      description: 'Authenticated. Revokes active sessions.',
      responses: ['200', '401'],
    }),
  },
  '/users/me/sessions': {
    get: operation({
      tag: 'Users',
      summary: 'List active sessions',
      description: 'Authenticated. Token hashes are not returned.',
      responses: ['200', '401'],
    }),
  },
  '/users/me/sessions/{sessionId}': {
    delete: operation({
      tag: 'Users',
      summary: 'Revoke one of the current user sessions',
      description: 'Authenticated.',
      responses: ['200', '401', '404'],
    }),
  },
  '/donors': {
    post: operation({
      tag: 'Donors',
      summary: 'Register as a donor',
      description: 'Authenticated USER. Sets role DONOR.',
      responses: ['201', '401', '409'],
    }),
  },
  '/donors/me': {
    get: operation({
      tag: 'Donors',
      summary: 'Get the donor profile',
      description: 'Authenticated donor.',
      responses: ['200', '401', '404'],
    }),
    patch: operation({
      tag: 'Donors',
      summary: 'Update the donor profile',
      description: 'Authenticated donor.',
      responses: ['200', '401', '404'],
    }),
  },
  '/donors/me/availability': {
    patch: operation({
      tag: 'Donors',
      summary: 'Update donor availability',
      description: 'Authenticated donor.',
      responses: ['200', '401', '409'],
    }),
  },
  '/donors/me/verification-documents': {
    post: operation({
      tag: 'Donors',
      summary: 'Submit verification document metadata',
      description: 'Authenticated donor. Stores metadata only. Binary storage is not implemented.',
      responses: ['201', '401', '404'],
    }),
  },
  '/donors/me/eligibility': {
    get: operation({
      tag: 'Donors',
      summary: 'View donor eligibility',
      description:
        'Authenticated donor. Clinical eligibility stays UNCONFIGURED until approved rules exist. Verification does not imply medical eligibility.',
      responses: ['200', '401', '404'],
    }),
  },
  '/providers': {
    post: operation({
      tag: 'Providers',
      summary: 'Register a provider',
      description: 'Authenticated USER. Sets role PROVIDER.',
      responses: ['201', '401', '409'],
    }),
  },
  '/providers/me': {
    get: operation({
      tag: 'Providers',
      summary: 'Get the provider profile and inventory',
      description: 'Authenticated provider.',
      responses: ['200', '401', '404'],
    }),
    patch: operation({
      tag: 'Providers',
      summary: 'Update the provider profile',
      description: 'Authenticated provider.',
      responses: ['200', '401', '404'],
    }),
  },
  '/providers/me/verification-documents': {
    post: operation({
      tag: 'Providers',
      summary: 'Submit provider document metadata',
      description: 'Authenticated provider. Metadata only.',
      responses: ['201', '401'],
    }),
  },
  '/providers/me/resources/blood': {
    post: operation({
      tag: 'Providers',
      summary: 'Add blood inventory',
      description:
        'HOSPITAL or BLOOD_BANK. Units and expiry are stored separately from other resources.',
      responses: ['201', '401', '409'],
    }),
  },
  '/providers/me/resources/blood/{resourceId}': {
    patch: operation({
      tag: 'Providers',
      summary: 'Update blood inventory',
      description: 'Owner provider.',
      responses: ['200', '401', '404'],
    }),
  },
  '/providers/me/resources/oxygen': {
    post: operation({
      tag: 'Providers',
      summary: 'Add oxygen inventory',
      description:
        'OXYGEN_SUPPLIER. Supply type, unit, quantity, and capacity are separate fields.',
      responses: ['201', '401', '409'],
    }),
  },
  '/providers/me/resources/oxygen/{resourceId}': {
    patch: operation({
      tag: 'Providers',
      summary: 'Update oxygen inventory',
      description: 'Owner provider.',
      responses: ['200', '401', '404'],
    }),
  },
  '/providers/me/resources/icu': {
    post: operation({
      tag: 'Providers',
      summary: 'Add ICU inventory',
      description:
        'HOSPITAL. Beds and facility capabilities are separate from quantity fields used by blood or oxygen.',
      responses: ['201', '401', '409'],
    }),
  },
  '/providers/me/resources/icu/{resourceId}': {
    patch: operation({
      tag: 'Providers',
      summary: 'Update ICU inventory',
      description: 'Owner provider.',
      responses: ['200', '401', '404'],
    }),
  },
  '/emergency-requests': {
    post: operation({
      tag: 'Emergency requests',
      summary: 'Create an emergency request',
      description:
        'Authenticated. Rate limited. Status starts at PENDING. Clients cannot set status.',
      responses: ['201', '400', '401', '429'],
    }),
    get: operation({
      tag: 'Emergency requests',
      summary: 'List the caller requests',
      description: 'Authenticated. Paginated and filterable.',
      responses: ['200', '401'],
    }),
  },
  '/emergency-requests/open': {
    get: operation({
      tag: 'Emergency requests',
      summary: 'List nearby open requests for a verified provider',
      description: 'Verified PROVIDER. Requester phone is omitted.',
      responses: ['200', '403'],
    }),
  },
  '/emergency-requests/{requestId}': {
    get: operation({
      tag: 'Emergency requests',
      summary: 'Get one request',
      description: 'Owner, admin, or provider. Non-owners do not receive the requester id.',
      responses: ['200', '401', '404'],
    }),
    patch: operation({
      tag: 'Emergency requests',
      summary: 'Update permitted request fields',
      description: 'Owner. Status is not writable.',
      responses: ['200', '401', '404', '409'],
    }),
  },
  '/emergency-requests/{requestId}/cancel': {
    post: operation({
      tag: 'Emergency requests',
      summary: 'Cancel a request',
      description: 'Owner. Releases reservations.',
      responses: ['200', '404', '409'],
    }),
  },
  '/emergency-requests/{requestId}/matches': {
    get: operation({
      tag: 'Matching',
      summary: 'Find nearby compatible providers and donors',
      description:
        'Owner or admin. Exact blood group only. Donor coordinates and phone numbers are omitted. Clinical compatibility is not applied.',
      responses: ['200', '401', '404'],
    }),
  },
  '/emergency-requests/{requestId}/fulfillment': {
    get: operation({
      tag: 'Allocations',
      summary: 'View fulfillment progress',
      description: 'Owner or admin.',
      responses: ['200', '404'],
    }),
  },
  '/emergency-requests/{requestId}/responses': {
    post: operation({
      tag: 'Allocations',
      summary: 'Provider accepts or declines',
      description: 'Verified provider. Accept reserves inventory in a transaction.',
      responses: ['200', '403', '409'],
    }),
  },
  '/emergency-requests/{requestId}/donor-responses': {
    post: operation({
      tag: 'Allocations',
      summary: 'Donor accepts or declines',
      description:
        'Verified donor. This does not allocate inventory because clinical eligibility rules are not configured.',
      responses: ['200', '403', '409'],
    }),
  },
  '/admin/users': {
    get: operation({
      tag: 'Admin',
      summary: 'List users',
      description: 'ADMIN or SUPER_ADMIN.',
      responses: ['200', '403'],
    }),
  },
  '/admin/users/{userId}/role': {
    patch: operation({
      tag: 'Admin',
      summary: 'Change a user role',
      description: 'SUPER_ADMIN. Audited.',
      responses: ['200', '403', '409'],
    }),
  },
  '/admin/users/{userId}/deactivate': {
    post: operation({
      tag: 'Admin',
      summary: 'Deactivate a user',
      description: 'ADMIN or SUPER_ADMIN. Audited.',
      responses: ['200', '403', '409'],
    }),
  },
  '/admin/donors/{donorId}/verification': {
    post: operation({
      tag: 'Admin',
      summary: 'Approve, reject, or suspend a donor',
      description: 'ADMIN or SUPER_ADMIN. Audited.',
      responses: ['200', '403', '404'],
    }),
  },
  '/admin/providers/{providerId}/verification': {
    post: operation({
      tag: 'Admin',
      summary: 'Approve, reject, or suspend a provider',
      description: 'ADMIN or SUPER_ADMIN. Audited.',
      responses: ['200', '403', '404'],
    }),
  },
  '/admin/providers/{providerId}/suspend': {
    post: operation({
      tag: 'Admin',
      summary: 'Suspend a provider',
      description: 'ADMIN or SUPER_ADMIN. Audited.',
      responses: ['200', '403', '404'],
    }),
  },
  '/admin/requests/{requestId}/cancel': {
    post: operation({
      tag: 'Admin',
      summary: 'Cancel a request',
      description: 'ADMIN or SUPER_ADMIN. Audited. Releases reservations.',
      responses: ['200', '403', '409'],
    }),
  },
  '/admin/resources': {
    get: operation({
      tag: 'Admin',
      summary: 'Resource monitoring summary',
      description: 'ADMIN or SUPER_ADMIN. Aggregated quantities only.',
      responses: ['200', '403'],
    }),
  },
  '/hospitals/availability': {
    get: operation({
      tag: 'Hospitals',
      summary: 'List hospital ICU, ward, and oxygen availability',
      description:
        'Authenticated. Hospitals publish these counts. This is not an open emergency-request search.',
      responses: ['200', '401'],
    }),
  },
  '/hospitals/me/availability': {
    get: operation({
      tag: 'Hospitals',
      summary: 'Read the caller hospital availability',
      description: 'HOSPITAL provider.',
      responses: ['200', '401', '403', '404'],
    }),
    put: operation({
      tag: 'Hospitals',
      summary: 'Publish ICU, general ward, and oxygen counts',
      description: 'HOSPITAL provider. Replaces the published snapshot.',
      responses: ['200', '400', '401', '403'],
    }),
  },
  '/hospitals/requests': {
    get: operation({
      tag: 'Hospitals',
      summary: 'List hospital requests created by the caller',
      description: 'Authenticated.',
      responses: ['200', '401'],
    }),
    post: operation({
      tag: 'Hospitals',
      summary: 'Request ICU, a general ward bed, or oxygen from one hospital',
      description: 'Authenticated. The hospital must already have enough published availability.',
      responses: ['201', '400', '401', '404', '409'],
    }),
  },
  '/hospitals/requests/incoming': {
    get: operation({
      tag: 'Hospitals',
      summary: 'List requests sent to the caller hospital',
      description: 'HOSPITAL provider.',
      responses: ['200', '401', '403'],
    }),
  },
  '/hospitals/requests/{requestId}/decision': {
    post: operation({
      tag: 'Hospitals',
      summary: 'Accept or reject a hospital request',
      description: 'Owning HOSPITAL. Accept reduces the published available count.',
      responses: ['200', '401', '403', '404', '409'],
    }),
  },
  '/hospitals/requests/{requestId}/cancel': {
    post: operation({
      tag: 'Hospitals',
      summary: 'Cancel the caller pending hospital request',
      description: 'Requester. Pending requests only.',
      responses: ['200', '401', '404'],
    }),
  },
  '/admin/audit-logs': {
    get: operation({
      tag: 'Admin',
      summary: 'Read the audit log',
      description: 'ADMIN or SUPER_ADMIN.',
      responses: ['200', '403'],
    }),
  },
};

export function createOpenApiSpec() {
  const base = buildBaseSpec();
  return { ...base, paths: { ...base.paths, ...businessPaths } };
}
