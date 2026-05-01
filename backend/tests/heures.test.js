const request = require('supertest');
const { app } = require('../server');
const { run: resetDb } = require('../config/resetDb');
const { query } = require('../config/db');

describe('Heures API', () => {
  let rhToken;
  let enseignantToken;

  beforeAll(async () => {
    await resetDb();

    const rhLogin = await request(app).post('/api/v1/auth/login').send({
      login: 'rh.konan',
      mot_de_passe: 'password123',
    });
    rhToken = rhLogin.body.token;

    const enseignantLogin = await request(app).post('/api/v1/auth/login').send({
      login: 'ens.yao',
      mot_de_passe: 'password123',
    });
    enseignantToken = enseignantLogin.body.token;
  });

  test('POST /api/v1/heures avec token RH -> 201', async () => {
    const res = await request(app)
      .post('/api/v1/heures')
      .set('Authorization', `Bearer ${rhToken}`)
      .send({
        date_cours: '2026-01-15',
        type_heure: 'TD',
        duree: 1.5,
        salle: 'Salle Test RH',
        observations: 'Test integration RH',
        id_enseignant: 1,
        id_matiere: 1,
      });

    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toBeDefined();
    expect(res.body.data.type_heure).toBe('TD');
  });

  test('POST /api/v1/heures avec token enseignant -> 403', async () => {
    const res = await request(app)
      .post('/api/v1/heures')
      .set('Authorization', `Bearer ${enseignantToken}`)
      .send({
        date_cours: '2026-01-16',
        type_heure: 'CM',
        duree: 2,
        id_enseignant: 1,
        id_matiere: 1,
      });

    expect(res.statusCode).toBe(403);
    expect(res.body.success).toBe(false);
  });

  test('GET /api/v1/heures sans token -> 401', async () => {
    const res = await request(app).get('/api/v1/heures');

    expect(res.statusCode).toBe(401);
    expect(res.body.success).toBe(false);
  });

  test('Verification calcul des heures equivalentes correct', async () => {
    const beforeRows = await query(
      `SELECT total_heures_equiv
       FROM vue_heures_enseignant
       WHERE id_enseignant = ? AND id_annee = ?
       LIMIT 1`,
      [1, 1]
    );
    const before = Number(beforeRows[0]?.total_heures_equiv || 0);

    const res = await request(app)
      .post('/api/v1/heures')
      .set('Authorization', `Bearer ${rhToken}`)
      .send({
        date_cours: '2026-02-02',
        type_heure: 'CM',
        duree: 2,
        salle: 'Amphi Test',
        observations: 'Test calcul equivalence',
        id_enseignant: 1,
        id_matiere: 1,
      });

    expect(res.statusCode).toBe(201);

    const afterRows = await query(
      `SELECT total_heures_equiv
       FROM vue_heures_enseignant
       WHERE id_enseignant = ? AND id_annee = ?
       LIMIT 1`,
      [1, 1]
    );
    const after = Number(afterRows[0]?.total_heures_equiv || 0);

    // 2h CM avec coeff 1.5 => +3h equivalentes
    expect(after).toBeCloseTo(before + 3, 2);
  });
});
