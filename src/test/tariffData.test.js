import { describe, expect, it } from 'vitest';
import { buildTariffDescription, parseTariffDetails } from '../tariffDetails.js';
import { getTariffOptions, mergeTariffData } from '../tariffData.js';

describe('данные карточки тарифа', () => {
  const form = {
    description: 'Для общения и интернета.',
    speed: '20 ГБ + 300 минут',
    features: '100 SMS\nРодительский контроль\nГеолокация ребёнка',
    accent: 'blue',
  };

  it('сохраняет пакет, возможности и цвет в описании и читает их обратно', () => {
    expect(parseTariffDetails(buildTariffDescription(form))).toEqual({
      description: form.description,
      speed: form.speed,
      features: ['100 SMS', 'Родительский контроль', 'Геолокация ребёнка'],
      accent: 'blue',
    });
  });

  it('не теряет обычное описание старого тарифа', () => {
    expect(parseTariffDetails('Старое описание')).toEqual({
      description: 'Старое описание', speed: '', features: [], accent: '',
    });
  });

  it('использует новые детали карточки из API', () => {
    const tariff = mergeTariffData({
      id: 'new', name: 'Новый', category: 'MOBILE', price: 600, currency: 'RUB',
      billingPeriod: 'MONTH', description: buildTariffDescription(form),
    });
    expect(tariff).toMatchObject({ description: form.description, speed: form.speed, accent: 'blue' });
    expect(tariff.features).toEqual(['100 SMS', 'Родительский контроль', 'Геолокация ребёнка']);
    expect(getTariffOptions(tariff, [tariff])).toEqual({
      gigabytes: 20, minutes: 300, sms: 100,
      features: ['Родительский контроль', 'Геолокация ребёнка'],
    });
  });

  it('подставляет старые локальные данные для существующего тарифа', () => {
    const tariff = mergeTariffData({ name: 'Старт', category: 'MOBILE', price: 350, billingPeriod: 'MONTH' });
    expect(tariff.speed).toBe('5 ГБ + 100 минут');
    expect(tariff.features).toContain('50 SMS');
  });

  it('не подставляет мобильный пакет интернет-тарифу с таким же названием', () => {
    const tariff = mergeTariffData({ name: 'Старт', category: 'INTERNET', price: 350, billingPeriod: 'MONTH' });
    expect(tariff.speed).toBe('');
    expect(tariff.features).toEqual([]);
  });
});
