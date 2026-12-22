import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';

// Fake Supabase: no network needed. Tokens "user-token" / "admin-token" are valid, anything else is not.
const state = { admins: new Set(['admin-id']) };

function table(name) {
  const chain = {
    select: () => chain, eq: () => chain, neq: () => chain, order: () => chain, limit: () => chain, insert: () => chain,
    maybeSingle: async () => {
      if (name === 'profiles') return { data: { id: chain._uid, status: 'active', display_name: 'T', email: 't@x.io' }, error: null };
      if (name === 'platform_admins') return { data: state.admins.has(chain._uid) ? { user_id: chain._uid } : null, error: null };
      return { data: null, error: null };
    },
  };
  const origEq = chain.eq;
  chain.eq = (col, val) => { if (col === 'id' || col === 'user_id') chain._uid = val; return origEq(); };
  return chain;
}

vi.mock('../src/config/supabase.js', () => ({
  adminClient: {
    from: (name) => table(name),
    rpc: async () => ({ data: null, error: null }),
    auth: {
      getUser: async (token) => {
        if (token === 'user-token') return { data: { user: { id: 'user-id' } }, error: null };
        if (token === 'admin-token') return { data: { user: { id: 'admin-id' } }, error: null };
        return { data: null, error: { message: 'bad jwt' } };
      },
    },
  },
  userClient: () => ({
    rpc: async (fn) => {
      if (fn === 'create_invitation') return { data: '11111111-1111-4111-8111-111111111111', error: null };
      return { data: null, error: { message: 'forbidden' } };
    },
  }),
}));

const { createApp } = await import('../src/app.js');
const app = createApp();
const WS = '22222222-2222-4222-8222-222222222222';

describe('health', () => {
  it('GET /api/health is public and returns ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });
  it('sets security headers and hides x-powered-by', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });
});

describe('authentication middleware', () => {
  it('rejects requests without a token (401)', async () => {
    const res = await request(app).get('/api/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('unauthenticated');
  });
  it('rejects an invalid token (401)', async () => {
    const res = await request(app).get('/api/me').set('Authorization', 'Bearer nope');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('invalid_token');
  });
  it('accepts a valid token and reports platform flag false for normal users', async () => {
    const res = await request(app).get('/api/me').set('Authorization', 'Bearer user-token');
    expect(res.status).toBe(200);
    expect(res.body.isPlatformAdmin).toBe(false);
  });
});

describe('platform authorization', () => {
  it('denies a normal user (403)', async () => {
    const res = await request(app).get('/api/platform/customers').set('Authorization', 'Bearer user-token');
    expect(res.status).toBe(403);
  });
  it('denies unauthenticated access (401)', async () => {
    const res = await request(app).get('/api/platform/overview');
    expect(res.status).toBe(401);
  });
});

describe('request validation', () => {
  const auth = { Authorization: 'Bearer user-token' };
  it('rejects an invalid e-mail (400)', async () => {
    const res = await request(app).post(`/api/workspaces/${WS}/invitations`).set(auth).send({ email: 'not-an-email', role: 'member' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('validation_error');
  });
  it('rejects an unknown role (400)', async () => {
    const res = await request(app).post(`/api/workspaces/${WS}/invitations`).set(auth).send({ email: 'a@b.co', role: 'owner' });
    expect(res.status).toBe(400);
  });
  it('rejects a non-UUID workspace id (400)', async () => {
    const res = await request(app).post('/api/workspaces/abc/invitations').set(auth).send({ email: 'a@b.co' });
    expect(res.status).toBe(400);
  });
  it('creates an invitation through the user-scoped client (201)', async () => {
    const res = await request(app).post(`/api/workspaces/${WS}/invitations`).set(auth).send({ email: 'New@Acme.com', role: 'member' });
    expect(res.status).toBe(201);
    expect(res.body.email).toBe('new@acme.com');
  });
  it('requires literal DELETE to delete an account (400)', async () => {
    const res = await request(app).post('/api/account/delete').set(auth).send({ confirm: 'yes' });
    expect(res.status).toBe(400);
  });
});

describe('error handling', () => {
  it('returns JSON 404 for unknown routes without internals', async () => {
    const res = await request(app).get('/api/nothing');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('not_found');
  });
  it('returns 400 for malformed JSON', async () => {
    const res = await request(app).post('/api/support').set('Authorization', 'Bearer user-token').set('Content-Type', 'application/json').send('{bad');
    expect(res.status).toBe(400);
  });
});
