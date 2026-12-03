import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HelmetProvider } from 'react-helmet-async';
import { ApiError, getJson, postJson } from '../api.js';
import Dashboard from '../Dashboard.jsx';

vi.mock('../AdminPage.jsx', () => ({ default: ({ isRoot }) => <div>Админ-панель тест: {isRoot ? 'ROOT' : 'ADMIN'}</div> }));

vi.mock('../api.js', async (importOriginal) => ({
  ...(await importOriginal()), getJson: vi.fn(), postJson: vi.fn(),
}));

const account = { id: 'account-1', number: '100000001', balance: 700, currency: 'RUB', status: 'ACTIVE' };
const renderDashboard = (onLogout = vi.fn()) => render(<HelmetProvider><Dashboard onLogout={onLogout} /></HelmetProvider>);

describe('личный кабинет', () => {
  beforeEach(() => {
    localStorage.clear();
    window.history.replaceState({}, '', '/');
    getJson.mockReset();
    postJson.mockReset();
    getJson.mockImplementation((path) => {
      if (path.startsWith('/api/admin/admins')) return Promise.resolve({ content: [], page: { totalPages: 1 } });
      if (path === '/api/users/me') return Promise.resolve({ id: 'user-1', firstName: 'Елизавета' });
      if (path === '/api/billing/accounts/me') return Promise.resolve(account);
      if (path.includes('/transactions')) return Promise.resolve({ content: [] });
      if (path.includes('/subscriptions/my')) return Promise.resolve({ content: [] });
      if (path.includes('/tariffs?')) return Promise.resolve({ content: [] });
      throw new Error(`Неожиданный запрос: ${path}`);
    });
  });

  it('открывает скрытую админку только с ролью из токена', async () => {
    window.history.replaceState({}, '', '/admin');
    const { unmount } = renderDashboard();
    await screen.findByText('Текущий баланс');
    expect(window.location.pathname).toBe('/');
    expect(screen.queryByText(/Админ-панель тест/)).toBeNull();
    unmount();

    localStorage.setItem('accessToken', `x.${btoa(JSON.stringify({ roles: ['ADMIN', 'ROOT'] }))}.x`);
    window.history.replaceState({}, '', '/admin');
    renderDashboard();
    expect(await screen.findByText('Админ-панель тест: ROOT')).toBeTruthy();
  });

  it('не выдаёт роль через старый адрес /admin/setup', async () => {
    window.history.replaceState({}, '', '/admin/setup');
    renderDashboard();
    await screen.findByText('Текущий баланс');
    expect(window.location.pathname).toBe('/');
    expect(postJson).not.toHaveBeenCalledWith('/api/users/admin', expect.anything(), expect.anything());
  });

  it('закрывает админку, если бэкенд отозвал права', async () => {
    localStorage.setItem('accessToken', `x.${btoa(JSON.stringify({ roles: ['ADMIN'] }))}.x`);
    window.history.replaceState({}, '', '/admin');
    getJson.mockImplementation((path) => path.startsWith('/api/admin/admins')
      ? Promise.reject(new ApiError('Нет доступа', { status: 403 }))
      : Promise.resolve({ content: [] }));
    renderDashboard();
    await screen.findByText('Нет доступа к админке.');
    expect(window.location.pathname).toBe('/admin');
    expect(screen.queryByText(/Админ-панель тест/)).toBeNull();
  });

  it('показывает счёт и профиль, даже если история операций недоступна', async () => {
    getJson.mockImplementation((path) => {
      if (path.includes('/transactions')) return Promise.reject(new Error('История недоступна'));
      if (path === '/api/users/me') return Promise.resolve({ id: 'user-1', firstName: 'Елизавета' });
      if (path === '/api/billing/accounts/me') return Promise.resolve(account);
      return Promise.resolve({ content: [] });
    });
    renderDashboard();
    await screen.findByText('Текущий баланс');
    const home = within(document.querySelector('#dashboard'));
    expect(home.getByText('100000001')).toBeTruthy();
    expect(home.getByText('История недоступна')).toBeTruthy();
  });

  it('проверяет сумму и подтверждает тестовое пополнение', async () => {
    postJson.mockImplementation((path) => {
      if (path === '/api/billing/payments') return Promise.resolve({ id: 'payment-1', confirmationUrl: '/api/billing/stub/pay/payment-1' });
      if (path === '/api/billing/stub/pay/payment-1') return Promise.resolve({ status: 'SUCCEEDED' });
      throw new Error(`Неожиданный запрос: ${path}`);
    });
    const user = userEvent.setup();
    renderDashboard();
    await screen.findByLabelText('Сумма пополнения');
    const home = within(document.querySelector('#dashboard'));
    await user.click(screen.getByRole('button', { name: 'Пополнить' }));
    expect(home.getByText('Введите сумму больше нуля, не более двух знаков после запятой')).toBeTruthy();
    expect(postJson).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText('Сумма пополнения'), '500');
    await user.click(screen.getByRole('button', { name: 'Пополнить' }));
    await waitFor(() => expect(postJson).toHaveBeenCalledTimes(2));
    expect(postJson.mock.calls[0][0]).toBe('/api/billing/payments');
    expect(postJson.mock.calls[0][1]).toEqual({ amount: 500 });
    expect(postJson.mock.calls[0][2].headers['Idempotency-Key']).toBeTruthy();
    expect(postJson.mock.calls[1][0]).toBe('/api/billing/stub/pay/payment-1');
    await home.findByText('Баланс успешно пополнен');
  });

  it('повторяет платёж с тем же ключом после ошибки сети', async () => {
    postJson.mockRejectedValue(new Error('Нет соединения'));
    const user = userEvent.setup();
    renderDashboard();
    await screen.findByLabelText('Сумма пополнения');
    const home = within(document.querySelector('#dashboard'));
    await user.type(screen.getByLabelText('Сумма пополнения'), '500');
    await user.click(screen.getByRole('button', { name: 'Пополнить' }));
    await home.findByText('Нет соединения');
    await user.click(screen.getByRole('button', { name: 'Пополнить' }));
    await waitFor(() => expect(postJson).toHaveBeenCalledTimes(2));
    expect(postJson.mock.calls[1][2].headers['Idempotency-Key'])
      .toBe(postJson.mock.calls[0][2].headers['Idempotency-Key']);
  });

  it('выходит локально при ошибке запроса logout', async () => {
    localStorage.setItem('refreshToken', 'refresh');
    postJson.mockRejectedValue(new Error('Сервер недоступен'));
    const onLogout = vi.fn();
    const user = userEvent.setup();
    renderDashboard(onLogout);
    await screen.findByRole('button', { name: 'Выйти' });
    await user.click(screen.getByRole('button', { name: 'Выйти' }));
    await waitFor(() => expect(onLogout).toHaveBeenCalledTimes(1));
  });

  it('проверяет актуальную цену и баланс перед подключением тарифа', async () => {
    const tariff = { id: 'tariff-1', name: 'Старт', category: 'MOBILE', price: 350, currency: 'RUB', billingPeriod: 'MONTH', active: true };
    getJson.mockImplementation((path) => {
      if (path === '/api/users/me') return Promise.resolve({ id: 'user-1' });
      if (path === '/api/billing/accounts/me') return Promise.resolve(account);
      if (path === '/api/services/tariffs/tariff-1') return Promise.resolve(tariff);
      if (path.includes('/tariffs?')) return Promise.resolve({ content: [tariff] });
      return Promise.resolve({ content: [] });
    });
    postJson.mockResolvedValue({ id: 'subscription-1', tariffId: 'tariff-1', status: 'ACTIVE', lastChargeTransactionId: 'charge-1' });
    const user = userEvent.setup();
    renderDashboard();
    await screen.findByText('Текущий баланс');
    await user.click(screen.getByRole('button', { name: 'Тарифы' }));
    const card = (await screen.findByRole('heading', { name: 'Старт' })).closest('.tariff-card');
    await user.click(within(card).getByRole('button', { name: 'Подключить' }));
    await waitFor(() => expect(postJson).toHaveBeenCalledWith(
      '/api/services/subscriptions', { tariffId: 'tariff-1' }, { auth: true },
    ));
    expect(getJson).toHaveBeenCalledWith('/api/services/tariffs/tariff-1');
    expect(getJson).toHaveBeenCalledWith('/api/billing/accounts/me', { auth: true });
  });

  it('не подключает тариф, если на балансе недостаточно денег', async () => {
    const tariff = { id: 'tariff-1', name: 'Старт', category: 'MOBILE', price: 350, currency: 'RUB', billingPeriod: 'MONTH', active: true };
    getJson.mockImplementation((path) => {
      if (path === '/api/users/me') return Promise.resolve({ id: 'user-1' });
      if (path === '/api/billing/accounts/me') return Promise.resolve({ ...account, balance: 100 });
      if (path === '/api/services/tariffs/tariff-1') return Promise.resolve(tariff);
      if (path.includes('/tariffs?')) return Promise.resolve({ content: [tariff] });
      return Promise.resolve({ content: [] });
    });
    const user = userEvent.setup();
    renderDashboard();
    await screen.findByText('Текущий баланс');
    await user.click(screen.getByRole('button', { name: 'Тарифы' }));
    const card = (await screen.findByRole('heading', { name: 'Старт' })).closest('.tariff-card');
    await user.click(within(card).getByRole('button', { name: 'Подключить' }));
    await waitFor(() => expect(getJson).toHaveBeenCalledWith('/api/services/tariffs/tariff-1'));
    expect(postJson).not.toHaveBeenCalled();
    expect(within(document.querySelector('.tariffs-page')).getByText(/Недостаточно средств/)).toBeTruthy();
  });

  it('показывает условия отмены и отключает тариф только после подтверждения', async () => {
    const user = userEvent.setup();
    const tariff = { id: 'tariff-1', name: 'Старт', category: 'MOBILE', price: 350, currency: 'RUB', billingPeriod: 'MONTH', active: true, description: 'Тариф для связи\nПакет: 5 ГБ + 100 минут\nВозможности:\n- 50 SMS' };
    const subscription = { id: 'subscription-1', userId: 'user-1', tariffId: 'tariff-1', tariffName: 'Старт', tariffCategory: 'MOBILE', price: 350, currency: 'RUB', billingPeriod: 'MONTH', status: 'ACTIVE', nextChargeAt: '2026-12-10T12:00:00Z', createdAt: '2026-12-01T12:00:00Z' };
    let currentSubscription = subscription;
    getJson.mockImplementation((path) => {
      if (path === '/api/users/me') return Promise.resolve({ id: 'user-1', firstName: 'Елизавета' });
      if (path === '/api/billing/accounts/me') return Promise.resolve(account);
      if (path.includes('/transactions')) return Promise.resolve({ content: [] });
      if (path.includes('/subscriptions/my')) return Promise.resolve({ content: [currentSubscription] });
      if (path.includes('/tariffs?')) return Promise.resolve({ content: [tariff] });
      throw new Error(`Неожиданный запрос: ${path}`);
    });
    postJson.mockImplementation((path) => {
      if (path === '/api/services/subscriptions/subscription-1/cancel?immediate=true') {
        currentSubscription = { ...subscription, status: 'CANCELED' };
        return Promise.resolve(currentSubscription);
      }
      throw new Error(`Неожиданный запрос: ${path}`);
    });

    renderDashboard();
    await screen.findByText('Текущий баланс');
    await user.click(screen.getByRole('button', { name: 'Открыть профиль' }));
    await user.click(within(document.querySelector('.profile-page')).getByRole('button', { name: 'Отменить тариф' }));
    const dialog = screen.getByRole('dialog', { name: 'Старт' });
    expect(within(dialog).getByText(/деньги не возвращаются/)).toBeTruthy();
    expect(within(dialog).getByText('5 ГБ + 100 минут')).toBeTruthy();
    expect(postJson).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'Оставить тариф' }));
    expect(postJson).not.toHaveBeenCalled();
    await user.click(within(document.querySelector('.profile-page')).getByRole('button', { name: 'Отменить тариф' }));
    await user.click(within(screen.getByRole('dialog', { name: 'Старт' })).getByRole('button', { name: 'Да, отменить' }));
    await waitFor(() => expect(postJson).toHaveBeenCalledWith(
      '/api/services/subscriptions/subscription-1/cancel?immediate=true', undefined, { auth: true },
    ));
    expect(await within(document.querySelector('.profile-page')).findByText(/Новых списаний не будет/)).toBeTruthy();
    expect(within(document.querySelector('.profile-page')).getByText('Не подключён')).toBeTruthy();
  });
});
