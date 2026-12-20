// Spieldaten: Einheiten, Gegner, Level, Shop
window.DATA = (function () {
  const UNITS = {
    streife: { name: 'Streifenpolizist', short: 'Streife', cost: 100, range: 9, dmg: 11, rate: 1.15, unlock: 0,
      desc: 'Allrounder mit Dienstpistole und Gummigeschossen. Günstig und zuverlässig.', type: 'gun' },
    bereitschaft: { name: 'Bereitschaftspolizei', short: 'Bereitschaft', cost: 160, range: 4.4, dmg: 24, rate: .85, splash: 2, stun: .7, unlock: 0,
      desc: 'Schild und Schlagstock. Trifft mehrere Hooligans im Nahbereich und hält sie kurz auf.', type: 'melee' },
    sek: { name: 'SEK-Schütze', short: 'SEK', cost: 280, range: 13.5, dmg: 7.5, rate: 6, unlock: 650,
      desc: 'Spezialeinheit mit Präzisionsgewehr. Sehr schnelle Feuerrate auf große Distanz.', type: 'gun' },
    gas: { name: 'Reizgas-Trupp', short: 'Reizgas', cost: 320, range: 11, dmg: 8, rate: .33, splash: 3.3, slow: .45, dur: 4, unlock: 950,
      desc: 'Verschießt Reizgas-Kartuschen. Die Wolke verlangsamt und zermürbt ganze Gruppen.', type: 'gas' },
    wawe: { name: 'Wasserwerfer', short: 'Wasserwerfer', cost: 480, range: 10, dmg: 30, rate: 0, slow: .62, unlock: 1500,
      desc: 'Fahrzeug mit Hochdruck-Wasserwerfer. Durchgehender Strahl, bremst stark und drängt zurück.', type: 'water', big: true },
    heli: { name: 'Polizeihubschrauber', short: 'Hubschrauber', cost: 760, range: 21, dmg: 36, rate: 1.5, unlock: 2300,
      desc: 'Lagebild aus der Luft. Riesige Reichweite, starker Schütze an Bord und Suchscheinwerfer.', type: 'gun', air: true }
  };
  const ORDER = ['streife', 'bereitschaft', 'sek', 'gas', 'wawe', 'heli'];

  const ENEMIES = {
    hool: { name: 'Hooligan', hp: 45, speed: 2.3, reward: 7, lives: 1 },
    ultra: { name: 'Ultra', hp: 32, speed: 3.5, reward: 8, lives: 1 },
    brute: { name: 'Schläger', hp: 190, speed: 1.6, reward: 18, lives: 2 },
    pyro: { name: 'Pyro-Werfer', hp: 75, speed: 2.1, reward: 14, lives: 1, throws: true },
    block: { name: 'Schwarzer Block', hp: 125, speed: 1.9, reward: 16, lives: 1, armor: .35 },
    boss: { name: 'Anführer', hp: 950, speed: 1.25, reward: 160, lives: 8, boss: true }
  };

  const CLUBS = [
    ['#c8102e', '#ffffff', 'ROTWEISS', 'HAFENARENA'],
    ['#0a3d91', '#f2c500', 'BLAUGELB', 'ALTSTADTSTADION'],
    ['#0b6b2e', '#ffffff', 'GRÜNWEISS', 'ARENA'],
    ['#4a1a6b', '#ffffff', 'LILAWEISS', 'PARKSTADION'],
    ['#111111', '#e0b800', 'SCHWARZGELB', 'DERBYARENA']
  ];

  const LEVELS = [
    { name: 'Stadionvorplatz', sub: 'Samstag, 14:30 · Hochrisikospiel', time: 'day', ground: 'paving', style: 'new', waves: 10, money: 340, lives: 20, club: CLUBS[0],
      paths: [[[-46, -18], [-22, -18], [-22, 10], [4, 10], [4, -12], [24, -12], [24, 4], [38, 4]]], goal: { type: 'stadium', x: 55, z: 4 } },
    { name: 'Altstadt', sub: 'Freitag, 19:00 · Fanmarsch durch die Gassen', time: 'dusk', ground: 'cobble', style: 'old', waves: 12, money: 380, lives: 20, club: CLUBS[1],
      paths: [[[-46, 20], [-28, 20], [-28, -4], [-12, -4], [-12, 18], [6, 18], [6, -16], [22, -16], [22, 8], [36, 8], [36, -2], [44, -2]]], goal: { type: 'building', x: 52, z: -2, name: 'RATHAUS', rot: -Math.PI / 2 } },
    { name: 'Hauptbahnhof', sub: 'Sonntag, 11:00 · Anreise mit Sonderzug', time: 'overcast', ground: 'asphalt', style: 'new', waves: 13, money: 440, lives: 20, club: CLUBS[2],
      paths: [[[-46, -22], [-26, -22], [-26, -6], [-6, -6], [-6, 6], [14, 6], [14, -6], [32, -6], [32, 0], [42, 0]],
              [[-46, 22], [-30, 22], [-30, 12], [-6, 12], [-6, 6]]], goal: { type: 'building', x: 52, z: 0, name: 'HAUPTBAHNHOF', rot: -Math.PI / 2 } },
    { name: 'Stadtpark', sub: 'Samstag, 17:45 · Treffpunkt der Gruppen', time: 'dusk', ground: 'grass', style: 'old', waves: 14, money: 480, lives: 20, club: CLUBS[3],
      paths: [[[-46, 0], [-34, 0], [-34, -20], [-16, -20], [-16, 20], [0, 20], [0, -10], [14, -10], [14, 18], [30, 18], [30, -12], [40, -12], [40, 2], [44, 2]]], goal: { type: 'stadium', x: 60, z: 2 } },
    { name: 'Derby-Nacht', sub: 'Flutlichtspiel, 20:30 · Höchste Alarmstufe', time: 'night', ground: 'paving', style: 'new', waves: 15, money: 560, lives: 25, club: CLUBS[4],
      paths: [[[-46, -24], [-24, -24], [-24, -8], [-4, -8], [-4, -20], [18, -20], [18, -2], [38, -2]],
              [[-46, 24], [-24, 24], [-24, 10], [-2, 10], [-2, 22], [18, 22], [18, -2]]], goal: { type: 'stadium', x: 55, z: -2 } }
  ];

  function waves(L) {
    const lv = LEVELS[L], N = lv.waves, out = [];
    for (let i = 0; i < N; i++) {
      const g = [];
      const last = i === N - 1;
      g.push({ type: 'hool', count: Math.min(34, 6 + i * 2 + L * 2), gap: Math.max(.35, 1.05 - i * .04 - L * .05) });
      if (i >= 1) g.push({ type: 'ultra', count: Math.min(18, 2 + i + L), gap: .5, delay: 3 });
      if (i >= 3 || (L >= 2 && i >= 2)) g.push({ type: 'brute', count: 1 + Math.floor(i / 3) + (L >= 3 ? 1 : 0), gap: 2.2, delay: 6 });
      if ((L >= 1 && i >= 4) || (L >= 3 && i >= 2)) g.push({ type: 'pyro', count: 1 + Math.floor(i / 4), gap: 1.8, delay: 8 });
      if (L >= 2 && i >= 3) g.push({ type: 'block', count: 3 + Math.floor(i / 3), gap: .55, delay: 10 });
      if (last || (L >= 3 && i === Math.floor(N / 2))) g.push({ type: 'boss', count: L >= 4 && last ? 2 : 1, gap: 5, delay: 14 });
      const hpM = (1 + L * .34) * (1 + i * .15 + i * i * .005);
      out.push({ groups: g, hpM, rewM: 1 + i * .04, bonus: 40 + i * 10 });
    }
    return out;
  }

  const GEAR = [
    { id: 'ausr', name: 'Schutzausrüstung', desc: '+8 % Durchsetzungskraft (Schaden) für alle Einheiten.', max: 5, cost: l => 300 + l * 260, icon: 'helm' },
    { id: 'funk', name: 'Digitalfunk', desc: '+6 % Reichweite durch bessere Koordination.', max: 4, cost: l => 260 + l * 240, icon: 'radio' },
    { id: 'etat', name: 'Haushaltsmittel', desc: '+60 € Einsatzmittel zu Beginn jedes Levels.', max: 5, cost: l => 200 + l * 180, icon: 'euro' },
    { id: 'ord', name: 'Absperrgitter', desc: '+3 Ordnung zu Beginn jedes Levels.', max: 4, cost: l => 240 + l * 220, icon: 'fence' },
    { id: 'train', name: 'Schnellausbildung', desc: '−8 % Kosten fürs Ausbilden von Einheiten.', max: 3, cost: l => 320 + l * 300, icon: 'star' },
    { id: 'zug', name: 'Einsatzzulage', desc: '+10 % Einsatzmittel pro Festnahme.', max: 3, cost: l => 360 + l * 320, icon: 'coin' }
  ];

  return { UNITS, ORDER, ENEMIES, LEVELS, waves, GEAR, CLUBS };
})();
