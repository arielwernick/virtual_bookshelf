import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ShelfViewToggle } from './ShelfViewToggle';

describe('ShelfViewToggle', () => {
  it('marks the active view as pressed and fires onChange on click', async () => {
    const onChange = vi.fn();
    render(<ShelfViewToggle view="covers" onChange={onChange} />);

    const coversBtn = screen.getByRole('button', { name: /Covers/i });
    const spinesBtn = screen.getByRole('button', { name: /3D Spines/i });

    expect(coversBtn).toHaveAttribute('aria-pressed', 'true');
    expect(spinesBtn).toHaveAttribute('aria-pressed', 'false');

    await userEvent.click(spinesBtn);
    expect(onChange).toHaveBeenCalledWith('spines');
  });
});
