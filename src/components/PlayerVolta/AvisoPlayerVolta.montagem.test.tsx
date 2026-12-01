/**
 * O card «O player vai voltar» MONTA e se comporta como combinado? — banco e busca simulados.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const quem = vi.hoisted(() => ({ perfil: { id: 'eu', perfil: 'lider' } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => quem }));
const banco = vi.hoisted(() => ({ lerMinha: vi.fn(), enviar: vi.fn() }));
vi.mock('./banco', async importOriginal => ({ ...(await importOriginal<typeof import('./banco')>()), ...banco }));
const busca = vi.hoisted(() => ({ buscarMusicas: vi.fn() }));
vi.mock('@/components/SomAmbiente/youtube', async importOriginal => ({
  ...(await importOriginal<typeof import('@/components/SomAmbiente/youtube')>()), ...busca, buscaConfigurada: () => true,
}));
import { ErroBusca } from '@/components/SomAmbiente/youtube';
import { AvisoPlayerVolta } from './AvisoPlayerVolta';

const LIBERADO = { liberado_em: '2026-11-30T12:00:00Z', resposta: null };
const ESPERA = { timeout: 5000 };
const titulo = () => screen.findByText('O player vai voltar!', { selector: 'h1' }, ESPERA);
async function escolher(t: string) {
  const campo = screen.getByLabelText(/Buscar música/);
  fireEvent.change(campo, { target: { value: t } });
  const antes = busca.buscarMusicas.mock.calls.length;
  fireEvent.submit(campo.closest('form') as HTMLFormElement);
  expect(busca.buscarMusicas.mock.calls.length).toBe(antes + 1); // digitar não busca, só o Enter
  fireEvent.click(await screen.findByText(`Música ${t}`, undefined, ESPERA));
}

beforeEach(() => {
  sessionStorage.clear();
  quem.perfil = { id: 'eu', perfil: 'lider' };
  banco.lerMinha.mockReset().mockResolvedValue(LIBERADO);
  busca.buscarMusicas.mockReset().mockImplementation(async (t: string) => [{ video: `video-${t}`, titulo: `Música ${t}`, canal: 'Artista', capa: '' }]);
  banco.enviar.mockReset().mockResolvedValue(undefined);
});

describe('AvisoPlayerVolta', () => {
  it('abre sozinho, só envia com 3 músicas, e some depois', async () => {
    const { container } = render(<AvisoPlayerVolta />);
    await titulo();
    const botao = screen.getByRole('button', { name: /Enviar minhas músicas/ });
    expect(botao).toBeDisabled();
    await escolher('um1');
    await escolher('dois');
    await escolher('tres');
    // A animada é só aviso no card: não há o que marcar.
    expect(screen.getByText('1 delas precisa ser animada')).toBeInTheDocument();
    expect(screen.queryByText(/É animada/)).toBeNull();
    expect(botao).toBeEnabled();
    fireEvent.click(botao);
    await screen.findByText('Recebemos as suas músicas!');
    expect(banco.enviar.mock.calls[0][0].map((m: { titulo: string }) => m.titulo))
      .toEqual(['Música um1', 'Música dois', 'Música tres']);
    banco.lerMinha.mockResolvedValue({ ...LIBERADO, resposta: { musicas: [], enviada_em: 'x', devolvida_em: null, motivo: null } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Fechar' })[0]);
    await waitFor(() => expect(container).toBeEmptyDOMElement());
  }, 20_000);

  it('«Responder depois» deixa a chamada no pé e guarda o que já foi escolhido', async () => {
    render(<AvisoPlayerVolta />);
    await titulo();
    await escolher('um1');
    fireEvent.click(screen.getByText('Responder depois'));
    fireEvent.click(screen.getByText('Escolher músicas'));
    expect(await screen.findByText('Música um1')).toBeInTheDocument();
  }, 20_000);

  it('devolvida: abre de novo com o motivo, e a mesma resposta não vai outra vez', async () => {
    const musicas = ['a1', 'b2', 'c3'].map(t => ({ titulo: t, artista: 'Artista', capa: null, link: `https://www.youtube.com/watch?v=${t}`, origem: 'busca' }));
    banco.lerMinha.mockResolvedValue({ ...LIBERADO, resposta: { musicas, enviada_em: 'x', devolvida_em: '2026-11-30T13:00:00Z', motivo: 'asdf não é música.' } });
    render(<AvisoPlayerVolta />);
    expect(await screen.findByText(/asdf não é música/, undefined, ESPERA)).toBeInTheDocument();
    const botao = screen.getByRole('button', { name: /Enviar minhas músicas/ });
    expect(botao).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Tirar c3' }));
    await escolher('nova');
    expect(botao).toBeEnabled();
  });

  it('cota do dia no fim: avisa e o link colado resolve', async () => {
    busca.buscarMusicas.mockRejectedValue(new ErroBusca('x', 'cota'));
    render(<AvisoPlayerVolta />);
    await titulo();
    const campo = screen.getByLabelText(/Buscar música/);
    fireEvent.change(campo, { target: { value: 'happy' } });
    fireEvent.submit(campo.closest('form') as HTMLFormElement);
    expect(await screen.findByText(/As buscas de hoje acabaram/)).toBeInTheDocument();
    fireEvent.click(screen.getByText(/Cole um link do YouTube/));
    fireEvent.change(screen.getByLabelText('Nome da música'), { target: { value: 'Happy' } });
    fireEvent.change(screen.getByLabelText('Artista'), { target: { value: 'Pharrell Williams' } });
    fireEvent.change(screen.getByLabelText(/Link do YouTube/), { target: { value: 'https://youtu.be/y6Sxv-sUYtM' } });
    fireEvent.click(screen.getByText('Adicionar música'));
    expect(await screen.findByText('Pharrell Williams')).toBeInTheDocument();
  }, 20_000);

  it('operador não pergunta nada ao banco; recolhido não aparece', async () => {
    quem.perfil = { id: 'eu', perfil: 'operador' };
    const { container, unmount } = render(<AvisoPlayerVolta />);
    expect(banco.lerMinha).not.toHaveBeenCalled();
    expect(container).toBeEmptyDOMElement();
    unmount();
    quem.perfil = { id: 'eu', perfil: 'gerencia' };
    banco.lerMinha.mockResolvedValue(null);
    const g = render(<AvisoPlayerVolta />);
    await waitFor(() => expect(banco.lerMinha).toHaveBeenCalledTimes(1));
    expect(g.container).toBeEmptyDOMElement();
  });
});
