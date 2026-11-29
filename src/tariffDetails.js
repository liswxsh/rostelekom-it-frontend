const ACCENT_LABELS = { purple: 'Фиолетовый', blue: 'Синий', orange: 'Оранжевый' };

function parseTariffDetails(value = '') {
  const lines = value.split(/\r?\n/);
  const packageIndex = lines.findIndex((line) => line.startsWith('Пакет: '));
  if (packageIndex < 0) return { description: value, speed: '', features: [], accent: '' };

  const featuresIndex = lines.findIndex((line, index) => index > packageIndex && line === 'Возможности:');
  const colorIndex = lines.findIndex((line, index) => index > packageIndex && line.startsWith('Цвет карточки: '));
  const endIndex = [featuresIndex, colorIndex].filter((index) => index >= 0);
  const featureEnd = colorIndex >= 0 ? colorIndex : lines.length;
  const color = colorIndex >= 0 ? lines[colorIndex].slice('Цвет карточки: '.length) : '';

  return {
    description: lines.slice(0, packageIndex).join('\n').trim(),
    speed: lines.slice(packageIndex, endIndex.length ? Math.min(...endIndex) : lines.length)
      .join(' ').replace(/^Пакет: /, '').trim(),
    features: featuresIndex >= 0
      ? lines.slice(featuresIndex + 1, featureEnd).filter((line) => line.startsWith('- ')).map((line) => line.slice(2).trim())
      : [],
    accent: Object.keys(ACCENT_LABELS).find((key) => ACCENT_LABELS[key] === color) || '',
  };
}

function buildTariffDescription({ description, speed, features, accent }) {
  const lines = [description.trim(), `Пакет: ${speed.trim()}`, 'Возможности:'];
  lines.push(...features.split(/\r?\n/).map((item) => item.trim()).filter(Boolean).map((item) => `- ${item}`));
  lines.push(`Цвет карточки: ${ACCENT_LABELS[accent] || ACCENT_LABELS.purple}`);
  return lines.join('\n').trim();
}

export { ACCENT_LABELS, parseTariffDetails, buildTariffDescription };
