/**
 * Férias do setor (02/12/2026, ticket 21): Marília trabalha até 18/12.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { DialogFeriasDoSetor } from './DialogFeriasDoSetor';

function montar(extra: Partial<Parameters<typeof DialogFeriasDoSetor>[0]> = {}) {
  const onSalvar = vi.fn().mockResolvedValue(true);
  render(
    <DialogFeriasDoSetor aberto setorNome="Play 5" mes="2026-12"
      feriadosGerais={['2026-12-25']} feriadosDoSetor={['2026-12-25']}
      onSalvar={onSalvar} onFechar={vi.fn()} {...extra} />,
  );
  return { onSalvar };
}

describe('DialogFeriasDoSetor', () => {
  it('«Último dia de trabalho» 18/12 dá 14 dias e salva só até o dia 18', async () => {
    const { onSalvar } = montar();
    fireEvent.change(screen.getByLabelText('Último dia de trabalho'), { target: { value: '2026-12-18' } });
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar' }));
    expect(screen.getByText(/A meta diária vira a meta ÷ 14/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(onSalvar).toHaveBeenCalled());
    const [trabalha, tambem] = onSalvar.mock.calls[0];
    expect(trabalha).toHaveLength(14);
    expect(trabalha[trabalha.length - 1]).toBe('2026-12-18');
    expect(tambem).toEqual([]);
  });

  it('a gestão marca todos da mesma cidade de uma vez', async () => {
    const { onSalvar } = montar({
      cidadeDoSetor: 'Marília',
      outrosSetores: [
        { id: 'mix', nome: 'Play Mix Marília', cidade: 'Marília' },
        { id: 'night', nome: 'Play Night', cidade: 'Marília' },
        { id: 'b1', nome: 'Play 1', cidade: 'Birigui' },
      ],
    });
    fireEvent.click(screen.getByRole('button', { name: 'Marcar todos de Marília' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(onSalvar).toHaveBeenCalled());
    expect([...onSalvar.mock.calls[0][1]].sort()).toEqual(['mix', 'night']);
  });
});
