import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import App from './App';

describe('App', () => {
  it('renders room tour and exposes debug API', async () => {
    render(<App />);
    expect(screen.getByText(/Aftermath Room Tour/)).toBeInTheDocument();
    expect(window.__APP_DEBUG__).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: /renovate/i }));
    expect(screen.getAllByText(/fresh paint|visibly changed/i).length).toBeGreaterThan(0);
  });
});
