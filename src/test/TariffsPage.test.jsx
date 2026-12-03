import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import TariffsPage from '../TariffsPage.jsx';

const tariffs = [
  { id: '1', name: 'Старт', category: 'MOBILE', price: 350, billingPeriod: 'MONTH', speed: '5 ГБ + 100 минут', features: ['50 SMS'] },
  { id: '2', name: 'Детский', category: 'MOBILE', price: 450, billingPeriod: 'MONTH', speed: '20 ГБ + 300 минут', features: ['100 SMS'] },
  { id: '3', name: 'Базовый', category: 'MOBILE', price: 550, billingPeriod: 'MONTH', speed: '10 ГБ + 200 минут', features: ['200 SMS'] },
  { id: '4', name: 'Онлайн', category: 'MOBILE', price: 650, billingPeriod: 'MONTH', speed: '30 ГБ + 500 минут', features: ['100 SMS'] },
  { id: '5', name: 'Премиум', category: 'MOBILE', price: 2000, billingPeriod: 'MONTH', speed: 'Безлимит ГБ и минут', features: ['Безлимит SMS'] },
];

const props = {
  hidden: false, tariffs, subscriptions: [], suspendedSubscriptions: [],
  tariffsMessage: '', isTariffsLoading: false, isSubscriptionsLoading: false,
  subscriptionsError: '', submittingTariffId: '', pendingCancellation: null,
  error: '', notice: '', onSubscribe: vi.fn(), onRequestCancel: vi.fn(), isCancelingTariff: false,
};

describe('каталог тарифов', () => {
  it('показывает четыре карточки и листает по одному тарифу с возвратом к началу', async () => {
    const user = userEvent.setup();
    const { container } = render(<TariffsPage {...props} />);
    expect(screen.getByText('1–4 / 5')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Следующий тариф' }));
    expect(screen.getByText('2–5 / 5')).toBeTruthy();
    expect(container.querySelector('.tariffs-track').style.getPropertyValue('--tariff-index')).toBe('1');
    await user.click(screen.getByRole('button', { name: 'Следующий тариф' }));
    expect(screen.getByText('1–4 / 5')).toBeTruthy();
  });

  it('показывает изменения пакета перед подтверждением смены тарифа', async () => {
    const user = userEvent.setup();
    const onSubscribe = vi.fn();
    const activeSubscription = { id: 'subscription-1', tariffId: '2', tariffName: 'Детский', tariffCategory: 'MOBILE', status: 'ACTIVE' };
    render(<TariffsPage {...props} subscriptions={[activeSubscription]} onSubscribe={onSubscribe} />);
    const startCard = screen.getByRole('heading', { name: 'Старт' }).closest('.tariff-card');
    await user.click(within(startCard).getByRole('button', { name: 'Подключить' }));
    const dialog = screen.getByRole('dialog', { name: 'Детский → Старт' });
    expect(within(dialog).getByText('20 ГБ → 5 ГБ').className).toContain('removed');
    expect(onSubscribe).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'Да, изменить' }));
    expect(onSubscribe).toHaveBeenCalledWith(tariffs[0], activeSubscription);
  });

  it('подключает тариф другой категории без отключения текущего', async () => {
    const user = userEvent.setup();
    const onSubscribe = vi.fn();
    const internet = { id: 'internet-1', name: 'Интернет 500', category: 'INTERNET', price: 700, billingPeriod: 'MONTH' };
    const mobile = { id: 'subscription-1', tariffId: '2', tariffName: 'Детский', tariffCategory: 'MOBILE', status: 'ACTIVE' };
    render(<TariffsPage {...props} tariffs={[...tariffs, internet]} subscriptions={[mobile]} onSubscribe={onSubscribe} />);
    const card = screen.getByRole('heading', { name: 'Интернет 500' }).closest('.tariff-card');
    await user.click(within(card).getByRole('button', { name: 'Подключить' }));
    expect(onSubscribe).toHaveBeenCalledWith(internet);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('передаёт приостановленную подписку на подтверждение отмены', async () => {
    const user = userEvent.setup();
    const onRequestCancel = vi.fn();
    const suspended = { id: 'subscription-2', tariffId: '2', tariffName: 'Детский', status: 'SUSPENDED' };
    render(<TariffsPage {...props} subscriptions={[suspended]} suspendedSubscriptions={[suspended]} onRequestCancel={onRequestCancel} />);
    const card = screen.getByRole('heading', { name: 'Детский' }).closest('.tariff-card');
    await user.click(within(card).getByRole('button', { name: 'Отменить ожидание' }));
    expect(onRequestCancel).toHaveBeenCalledWith(suspended);
  });
});
