/** O player: antes do fim só minimiza, o `<video>` é o mesmo nos dois tamanhos, e no fim fecha. */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PlayerRetrospectiva, type PropsDoPlayer } from './PlayerRetrospectiva';

beforeEach(() => {
  HTMLMediaElement.prototype.play = vi.fn(async function (this: HTMLMediaElement) { fireEvent.play(this); });
  HTMLMediaElement.prototype.pause = vi.fn();
  URL.revokeObjectURL = vi.fn();
});

function abrir(p: Partial<PropsDoPlayer> = {}) {
  const props: PropsDoPlayer = {
    nome: 'Ana', montar: vi.fn(async () => 'blob:video'), jaCarregado: true,
    onEnviar: vi.fn(async () => {}), onFechar: vi.fn(), onEstado: vi.fn(), onComecar: vi.fn(), onAteOFim: vi.fn(), ...p,
  };
  render(<PlayerRetrospectiva {...props} />);
  return props;
}
const oVideo = () => document.querySelector('video') as HTMLVideoElement;

describe('PlayerRetrospectiva', () => {
  it('antes do fim não tem como fechar: só minimizar, e o vídeo continua o mesmo', async () => {
    const p = abrir();
    expect(screen.queryByRole('button', { name: 'Fechar' })).toBeNull();
    const antes = oVideo();
    await waitFor(() => expect(antes.getAttribute('src')).toBe('blob:video'));
    fireEvent.click(screen.getByRole('button', { name: /Assistir/ }));
    expect(p.onComecar).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(p.onFechar).not.toHaveBeenCalled();
    expect(screen.getByRole('region')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Fechar' })).toBeNull();
    expect(oVideo()).toBe(antes);
    expect(p.onEstado).toHaveBeenLastCalledWith(expect.objectContaining({ mini: true }));
    expect(document.documentElement.classList.contains('retro-cheia')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Aumentar' }));
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(oVideo()).toBe(antes);
  });

  it('minimizado, o teclado é da página, e o clique no mini não chega ao documento', async () => {
    abrir({ inicio: { t: 42, mini: true, canto: null } });
    expect(await screen.findByRole('button', { name: /Continuar de 0:42/ })).toBeTruthy();
    expect(fireEvent.keyDown(window, { key: ' ' })).toBe(true);
    const fora = vi.fn();
    document.addEventListener('pointerdown', fora);
    fireEvent.pointerDown(screen.getByRole('region'));
    document.removeEventListener('pointerdown', fora);
    expect(fora).not.toHaveBeenCalled();
  });

  it('acabou minimizado: oferece escrever ou fechar', async () => {
    const p = abrir({ inicio: { t: 0, mini: true, canto: null } });
    await waitFor(() => expect(oVideo().getAttribute('src')).toBe('blob:video'));
    fireEvent.click(screen.getByRole('button', { name: /Assistir/ }));
    fireEvent.ended(oVideo());
    expect(p.onAteOFim).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Escrever' }));
    fireEvent.click(screen.getByRole('button', { name: 'Agora não' }));
    expect(p.onFechar).toHaveBeenCalledTimes(1);
  });

  it('clicou antes de o vídeo estar pronto: prepara e toca sozinho; se falhar, deixa tentar de novo', async () => {
    const montar = vi.fn().mockRejectedValueOnce(new Error('rede')).mockResolvedValue('blob:video');
    const p = abrir({ jaCarregado: false, montar });
    expect(montar).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Assistir/ }));
    const deNovo = await screen.findByRole('button', { name: /Tentar de novo/ });
    expect(p.onComecar).not.toHaveBeenCalled();
    fireEvent.click(deNovo);
    await waitFor(() => expect(p.onComecar).toHaveBeenCalledTimes(1));
  });
});
