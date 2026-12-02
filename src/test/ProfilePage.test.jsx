import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import ProfilePage from '../ProfilePage.jsx';

const baseProps = {
  hidden: false,
  profile: { lastName: 'Иванова', firstName: 'Елизавета', middleName: 'Петровна', phone: '+79001234567' },
  account: { number: '100000001' },
  activeSubscription: null,
  suspendedSubscriptions: [],
  isSubscriptionsLoading: false,
  subscriptionsError: '',
};

describe('профиль', () => {
  it('показывает ФИО, телефон, лицевой счёт, подключённый тариф и карту покрытия', () => {
    render(<ProfilePage {...baseProps} activeSubscription={{
      tariffName: 'Старт', price: 350, currency: 'RUB', billingPeriod: 'MONTH', nextChargeAt: '2026-12-29T12:00:00Z',
    }} />);
    expect(screen.getByText('Иванова Елизавета Петровна')).toBeTruthy();
    expect(screen.getByText('+7 (900) 123-45-67')).toBeTruthy();
    expect(screen.getByText('100000001')).toBeTruthy();
    expect(screen.getByText('Подключён').className).toContain('active');
    expect(screen.getByText('Старт')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Открыть карту покрытия/ }).getAttribute('href'))
      .toBe('https://msk.rt.ru/map_mvno');
  });

  it('отличает приостановленный тариф от отсутствующего', () => {
    const { rerender } = render(<ProfilePage {...baseProps} suspendedSubscriptions={[{ tariffName: 'Детский' }]} />);
    expect(screen.getByText('Приостановлен').className).toContain('suspended');
    expect(screen.getByText(/Ожидают оплаты: Детский/)).toBeTruthy();
    rerender(<ProfilePage {...baseProps} />);
    expect(screen.getByText('Не подключён').className).toContain('neutral');
  });
});
