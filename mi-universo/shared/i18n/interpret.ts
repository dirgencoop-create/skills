/** Composición de interpretaciones a partir de la carta calculada. */
import type { NatalChart, PlanetId, SignId } from '../astro';
import { t } from './index';

export interface Interpretation {
  key: string;
  title: string;
  text: string;
}

export function interpretChart(chart: NatalChart, name: string, locale = 'es') {
  const L = t(locale);
  const sign = (s: SignId) => L.signs[s];
  const find = (id: PlanetId) => chart.planets.find((p) => p.id === id)!;
  const sun = find('sun');
  const moon = find('moon');

  const pillars: Interpretation[] = [
    { key: 'sun', title: `Sol en ${sign(sun.sign)}`, text: L.sunText[sun.sign] },
    moon.possibleSigns
      ? { key: 'moon', title: `Luna en ${sign(moon.possibleSigns[0])} o ${sign(moon.possibleSigns[1])}`, text: `${L.moonText[moon.possibleSigns[0]]} / ${L.moonText[moon.possibleSigns[1]]}` }
      : { key: 'moon', title: `Luna en ${sign(moon.sign)}`, text: L.moonText[moon.sign] },
  ];
  if (chart.angles) pillars.push({ key: 'asc', title: `Ascendente en ${sign(chart.angles.ascSign)}`, text: L.ascText[chart.angles.ascSign] });

  const planets: Interpretation[] = chart.planets
    .filter((p) => p.id !== 'sun' && p.id !== 'moon')
    .map((p) => {
      const st = L.signStyle[p.sign];
      const signLabel = p.possibleSigns ? `${sign(p.possibleSigns[0])} o ${sign(p.possibleSigns[1])}` : sign(p.sign);
      let text = `${L.planets[p.id]} habla de ${L.planetMeaning[p.id]}. En ${sign(p.sign)} se expresa ${st.how}. Un recurso: ${st.gift}. Algo para observar con cariño: ${st.care}.`;
      if (p.house) text += ` Ubicado en tu casa ${p.house}, este tema se pone en juego en el área de ${L.houseMeaning[p.house - 1]}.`;
      if (p.retrograde) text += ' Está retrógrado: una invitación simbólica a vivir esta energía de forma más introspectiva.';
      return { key: p.id, title: `${L.planets[p.id]} en ${signLabel}`, text };
    });

  const aspects: Interpretation[] = chart.aspects.slice(0, 8).map((a) => ({
    key: `${a.a}-${a.b}`,
    title: `${L.planets[a.a]} ${L.aspects[a.type].toLowerCase()} ${L.planets[a.b]}`,
    text: `Estas dos energías ${L.aspectMeaning[a.type]} (orbe ${a.orb.toFixed(1)}°).`,
  }));

  const b = chart.balance;
  const summary = [
    `${name}, tu Sol en ${sign(sun.sign)} ${chart.angles ? `y tu Ascendente en ${sign(chart.angles.ascSign)} dibujan` : 'dibuja'} una forma de estar en el mundo ${L.signStyle[sun.sign].how}.`,
    moon.possibleSigns ? '' : `Tu Luna en ${sign(moon.sign)} sugiere que para sentirte bien necesitás ${L.signStyle[moon.sign].gift.toLowerCase()} y un entorno que lo permita.`,
    L.elementText[b.dominantElement],
    L.modalityText[b.dominantModality],
    'Tomá estas lecturas como preguntas para explorar, no como definiciones: vos sos quien decide qué resuena.',
  ].filter(Boolean).join(' ');

  return { pillars, planets, aspects, summary, disclaimer: L.disclaimer };
}
