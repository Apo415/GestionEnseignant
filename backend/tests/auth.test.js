const request = require('supertest');
const { app } = require('../server');
const { run: resetDb } = require('../config/resetDb');

describe('Auth API', () => {
  let validToken = null;

  beforeAll(async () => {
    await resetDb();
  });

  test('POST /api/v1/auth/login avec bons identifiants -> 200 + token', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({
        login: 'admin',
        mot_de_passe: 'password123',
      });

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(typeof res.body.token).toBe('string');
    expect(res.body.token.length).toBeGreaterThan(10);
    expect(res.body.user).toBeDefined();

    validToken = res.body.token;
  });

  test('POST /api/v1/auth/login avec mauvais identifiants -> 401', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({
        login: 'admin',
        mot_de_passe: 'mauvais-mot-de-passe',
      });

    expect(res.statusCode).toBe(401);
    expect(res.body.success).toBe(false);
  });

  test('GET /api/v1/auth/me sans token -> 401', async () => {
    const res = await request(app).get('/api/v1/auth/me');

    expect(res.statusCode).toBe(401);
    expect(res.body.success).toBe(false);
  });

  test('GET /api/v1/auth/me avec token valide -> 200 + donnees user', async () => {
    if (!validToken) {
      const loginRes = await request(app)
        .post('/api/v1/auth/login')
        .send({
          login: 'admin',
          mot_de_passe: 'password123',
        });
      validToken = loginRes.body.token;
    }

    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${validToken}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.user).toBeDefined();
    expect(res.body.user.login).toBe('admin');
    expect(res.body.user.role).toBe('admin');
  });
});
