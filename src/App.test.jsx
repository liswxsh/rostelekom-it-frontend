import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HelmetProvider } from 'react-helmet-async';
import App from './App.jsx';

vi.mock('./Dashboard.jsx', () => ({ default: () => <div>Личный кабинет открыт</div> }));

const ok = (data) => ({ status: 200, ok: true, json: async () => data });
const renderApp = () => render(<HelmetProvider><App /></HelmetProvider>);

describe('вход и регистрация', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal('fetch', vi.fn());
  });

  it('проверяет номер до отправки запроса', async () => {
    const user = userEvent.setup();
    renderApp();
    await user.type(screen.getByLabelText('Номер телефона'), '900123');
    await user.click(screen.getByRole('button', { name: 'Получить код' }));

    expect(screen.getByText('Введите номер полностью: +7 (999) 000-00-00')).toBeTruthy();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('не блокирует повторную попытку, если сервис недоступен', async () => {
    fetch.mockResolvedValueOnce({
      status: 503,
      ok: false,
      headers: { get: () => '32' },
      json: async () => ({}),
    });
    const user = userEvent.setup();
    renderApp();
    await user.type(screen.getByLabelText('Номер телефона'), '9001234567');
    await user.click(screen.getByRole('button', { name: 'Получить код' }));

    expect(await screen.findByText('Сервис временно недоступен. Попробуйте позже.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Получить код' }).disabled).toBe(false);
  });

  it('сбрасывает ожидание после смены номера', async () => {
    fetch.mockResolvedValueOnce({
      status: 429,
      ok: false,
      headers: { get: () => '30' },
      json: async () => ({}),
    }).mockResolvedValueOnce(ok({ phone: '+79007654321', code: '123456', resendAfterSeconds: 30 }));
    const user = userEvent.setup();
    renderApp();
    const phoneInput = screen.getByLabelText('Номер телефона');
    await user.type(phoneInput, '9001234567');
    await user.click(screen.getByRole('button', { name: 'Получить код' }));
    await screen.findByRole('button', { name: 'Повторить через 30 сек.' });

    await user.clear(phoneInput);
    await user.type(phoneInput, '9007654321');
    await user.click(screen.getByRole('button', { name: 'Получить код' }));

    await screen.findByText('Введите код из СМС');
    expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual({ phone: '+79007654321' });
  });

  it('отправляет телефон и шестизначный код, затем сохраняет токены', async () => {
    fetch.mockResolvedValueOnce(ok({ phone: '+79001234567', code: '123456', resendAfterSeconds: 30 }))
      .mockResolvedValueOnce(ok({ accessToken: 'access', refreshToken: 'refresh' }));
    const user = userEvent.setup();
    renderApp();
    await user.type(screen.getByLabelText('Номер телефона'), '9001234567');
    await user.click(screen.getByRole('button', { name: 'Получить код' }));
    await screen.findByText('Введите код из СМС');
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ phone: '+79001234567' });

    await user.type(screen.getByLabelText('Код подтверждения'), '123');
    await user.click(screen.getByRole('button', { name: 'Продолжить' }));
    expect(screen.getByText('Введите шестизначный код')).toBeTruthy();
    expect(fetch).toHaveBeenCalledTimes(1);

    await user.type(screen.getByLabelText('Код подтверждения'), '456');
    await user.click(screen.getByRole('button', { name: 'Продолжить' }));
    await screen.findByText('Личный кабинет открыт');
    expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual({ phone: '+79001234567', code: '123456' });
    expect(localStorage.getItem('accessToken')).toBe('access');
    expect(localStorage.getItem('refreshToken')).toBe('refresh');
  });

  it('новый номер направляет на регистрацию и нормализует ФИО', async () => {
    fetch.mockResolvedValueOnce(ok({ phone: '+79001234567', code: '123456' }))
      .mockResolvedValueOnce(ok({ registrationToken: 'registration' }))
      .mockResolvedValueOnce(ok({ accessToken: 'access', refreshToken: 'refresh' }));
    const user = userEvent.setup();
    renderApp();
    await user.type(screen.getByLabelText('Номер телефона'), '9001234567');
    await user.click(screen.getByRole('button', { name: 'Получить код' }));
    await screen.findByLabelText('Код подтверждения');
    await user.type(screen.getByLabelText('Код подтверждения'), '123456');
    await user.click(screen.getByRole('button', { name: 'Продолжить' }));
    await screen.findByText('Создание аккаунта');

    await user.type(screen.getByLabelText('Фамилия'), 'иванова');
    await user.type(screen.getByLabelText('Имя'), 'елизавета');
    await user.click(screen.getByRole('button', { name: 'Зарегистрироваться' }));
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(3));
    expect(JSON.parse(fetch.mock.calls[2][1].body)).toEqual({
      registrationToken: 'registration', lastName: 'Иванова', firstName: 'Елизавета', middleName: null,
    });
    await screen.findByText('Личный кабинет открыт');
  });
});
