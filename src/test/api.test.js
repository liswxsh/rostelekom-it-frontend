import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, getJson, postJson } from '../api.js';

const response = (status, data, headers = {}) => ({
  status,
  ok: status >= 200 && status < 300,
  headers: { get: (name) => headers[name] ?? null },
  json: async () => data,
});

describe('API', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal('fetch', vi.fn());
  });

  it('передаёт тело, заголовок авторизации и возвращает JSON', async () => {
    localStorage.setItem('accessToken', 'access');
    fetch.mockResolvedValue(response(200, { id: 1 }));

    await expect(postJson('/api/example', { amount: 10 }, { auth: true })).resolves.toEqual({ id: 1 });
    expect(fetch).toHaveBeenCalledWith('/api/example', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer access' },
      body: JSON.stringify({ amount: 10 }),
    });
  });

  it('показывает detail и ошибки конкретных полей', async () => {
    fetch.mockResolvedValue(response(400, {
      detail: 'Проверьте данные',
      errors: [{ amount: 'Сумма должна быть больше нуля' }],
    }));

    await expect(postJson('/api/example', { amount: 0 })).rejects.toMatchObject({
      status: 400,
      message: 'Проверьте данные',
      fieldErrors: { amount: 'Сумма должна быть больше нуля' },
    });
  });

  it('использует Retry-After для ограничения запросов', async () => {
    fetch.mockResolvedValue(response(429, {}, { 'Retry-After': '30' }));
    await expect(getJson('/api/example')).rejects.toMatchObject({ status: 429, retryAfterSeconds: 30 });
  });

  it('обновляет токены после 401 и повторяет запрос', async () => {
    localStorage.setItem('accessToken', 'old');
    localStorage.setItem('refreshToken', 'refresh-old');
    fetch.mockResolvedValueOnce(response(401, {}))
      .mockResolvedValueOnce(response(200, { accessToken: 'new', refreshToken: 'refresh-new' }))
      .mockResolvedValueOnce(response(200, { name: 'Пользователь' }));

    await expect(getJson('/api/users/me', { auth: true })).resolves.toEqual({ name: 'Пользователь' });
    expect(localStorage.getItem('accessToken')).toBe('new');
    expect(localStorage.getItem('refreshToken')).toBe('refresh-new');
    expect(fetch.mock.calls[2][1].headers.Authorization).toBe('Bearer new');
  });

  it('сохраняет токены при сетевой ошибке обновления', async () => {
    localStorage.setItem('accessToken', 'old');
    localStorage.setItem('refreshToken', 'refresh-old');
    fetch.mockResolvedValueOnce(response(401, {})).mockRejectedValueOnce(new Error('offline'));

    await expect(getJson('/api/users/me', { auth: true })).rejects.toBeInstanceOf(ApiError);
    expect(localStorage.getItem('accessToken')).toBe('old');
    expect(localStorage.getItem('refreshToken')).toBe('refresh-old');
  });

  it('очищает токены, если refresh отклонён сервером', async () => {
    localStorage.setItem('accessToken', 'old');
    localStorage.setItem('refreshToken', 'refresh-old');
    fetch.mockResolvedValueOnce(response(401, {})).mockResolvedValueOnce(response(401, {}));

    await expect(getJson('/api/users/me', { auth: true })).rejects.toMatchObject({ status: 401 });
    expect(localStorage.getItem('accessToken')).toBeNull();
    expect(localStorage.getItem('refreshToken')).toBeNull();
  });
});
