const {
  calculerHeuresEquivalentes,
  calculerComplementaires,
  calculerMontant,
} = require('../utils/calculs');

describe('Tests unitaires utils/calculs.js', () => {
  test('calculerHeuresEquivalentes avec CM=2h, TD=1h, TP=1h', () => {
    const heures = [
      { type_heure: 'CM', duree: 2 },
      { type_heure: 'TD', duree: 1 },
      { type_heure: 'TP', duree: 1 },
    ];
    const coeffs = { CM: 1.5, TD: 1.0, TP: 0.75 };

    const result = calculerHeuresEquivalentes(heures, coeffs);

    expect(result.totalCM).toBe(2);
    expect(result.totalTD).toBe(1);
    expect(result.totalTP).toBe(1);
    expect(result.totalBrut).toBe(4);
    expect(result.totalEquivalent).toBeCloseTo(4.75, 2); // 2*1.5 + 1*1 + 1*0.75
  });

  test('calculerComplementaires avec total=200, contrat=192 -> 8h comp.', () => {
    const result = calculerComplementaires(200, 192);

    expect(result.heuresNormales).toBe(192);
    expect(result.heuresComplementaires).toBe(8);
    expect(result.estEnDepassement).toBe(true);
  });

  test('calculerMontant avec 8h * 2500 FCFA -> 20000 FCFA', () => {
    const result = calculerMontant(8, 2500);

    expect(result.montantBrut).toBe(20000);
    expect(result.arrondi).toBe(20000);
  });
});
