import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import ProfilePage from '../ProfilePage.jsx';

const baseProps = {
  hidden: false,
  profile: { lastName: 'Иванова', firstName: 'Елизавета', middleName: 'Петровна', phone: '+79001234567' },
  account: { number: '100000001' },
  activeSubscriptions: [],
  suspendedSubscriptions: [],
  isSubscriptionsLoading: false,
  subscriptionsError: '',
};

describe('профиль', () => {
  it('показывает ФИО, телефон, лицевой счёт, подключённый тариф и карту покрытия', () => {
    render(<ProfilePage {...baseProps} activeSubscriptions={[{
      tariffName: 'Старт', price: 350, currency: 'RUB', billingPeriod: 'MONTH', nextChargeAt: '2026-12-29T12:00:00Z',
    }]} />);
    expect(screen.getByText('Иванова Елизавета Петровна')).toBeTruthy();
    expect(screen.getByText('+7 (900) 123-45-67')).toBeTruthy();
    expect(screen.getByText('100000001')).toBeTruthy();
    expect(screen.getByText('Подключён').className).toContain('active');
    expect(screen.getByText('Старт')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Открыть карту покрытия/ }).getAttribute('href'))
      .toBe('https://msk.rt.ru/map_mvno');
  });

  it('отличает приостановленный тариф от отсутствующего', () => {
    const { rerender } = render(<ProfilePage {...baseProps} suspendedSubscriptions={[{ id: 'suspended-1', tariffName: 'Детский', price: 450, currency: 'RUB', billingPeriod: 'MONTH' }]} />);
    expect(screen.getByText('Приостановлен').className).toContain('suspended');
    expect(screen.getByText('Детский')).toBeTruthy();
    expect(screen.getByText(/Ожидает оплаты/)).toBeTruthy();
    rerender(<ProfilePage {...baseProps} />);
    expect(screen.getByText('Не подключён').className).toContain('neutral');
  });

  it('показывает статус отдельно у каждого тарифа', () => {
    render(<ProfilePage {...baseProps}
      activeSubscriptions={[{ id: 'active-1', tariffName: 'Старт', price: 350, currency: 'RUB', billingPeriod: 'MONTH', nextChargeAt: '2026-12-29T12:00:00Z' }]}
      suspendedSubscriptions={[{ id: 'suspended-1', tariffName: 'Детский', price: 450, currency: 'RUB', billingPeriod: 'MONTH' }]}
    />);
    const activeCard = screen.getByText('Старт').closest('.profile-tariff-placeholder');
    const suspendedCard = screen.getByText('Детский').closest('.profile-tariff-placeholder');
    expect(within(activeCard).getByText('Подключён').className).toContain('active');
    expect(within(suspendedCard).getByText('Приостановлен').className).toContain('suspended');
    expect(screen.queryByText('Не подключён')).toBeNull();
  });
});
