import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SpeedTestPage from '../SpeedTestPage.jsx';

describe('тест скорости', () => {
  beforeEach(() => {
    localStorage.clear();
    delete window.Speedtest;
  });

  it('восстанавливает историю пользователя после перезагрузки и позволяет очистить её', async () => {
    localStorage.setItem('speedtest-history:user-1', JSON.stringify([
      { date: '2026-11-29T12:00:00.000Z', download: 80, upload: 25, ping: 20, jitter: 3 },
      { date: 'bad-date', download: -1, upload: 25, ping: 20, jitter: 3 },
    ]));
    const user = userEvent.setup();
    render(<SpeedTestPage userId="user-1" />);

    expect(screen.getAllByText('80,0').length).toBeGreaterThan(0);
    expect(screen.getAllByRole('listitem').length).toBe(1);
    await user.click(screen.getByRole('button', { name: 'Очистить историю' }));
    expect(localStorage.getItem('speedtest-history:user-1')).toBeNull();
    expect(screen.getByText('Здесь появятся результаты после первого теста.')).toBeTruthy();
  });

  it('сохраняет только завершённое измерение', async () => {
    let test;
    class FakeSpeedtest {
      constructor() { test = this; }
      setParameter() {}
      addTestPoint() {}
      setSelectedServer() {}
      start() {}
      abort() {}
    }
    window.Speedtest = FakeSpeedtest;
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }));
    const user = userEvent.setup();
    render(<SpeedTestPage userId="user-2" />);
    await user.click(screen.getByRole('button', { name: 'Начать тест' }));
    await waitFor(() => expect(test).toBeTruthy());

    act(() => {
      test.onupdate({ dlStatus: '91.9', ulStatus: '37.0', pingStatus: '76.0', jitterStatus: '9.6', testState: 3, ulProgress: 1 });
      test.onend(false);
    });
    expect(screen.getByText('Тест завершён')).toBeTruthy();
    expect(JSON.parse(localStorage.getItem('speedtest-history:user-2'))[0]).toMatchObject({
      download: 91.9, upload: 37, ping: 76, jitter: 9.6,
    });
  });
});
